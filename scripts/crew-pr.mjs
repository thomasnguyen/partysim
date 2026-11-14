#!/usr/bin/env node
// Turns reviewed lanes into pull requests, ready for review, with before and after pictures. Costs no credits and never merges.
//   node scripts/crew-pr.mjs                 list lanes the Reviewer passed that have no PR yet
//   node scripts/crew-pr.mjs --open          push each one's branch and open a PR, ready for review, from its review.md
//   node scripts/crew-pr.mjs <lane> --open   only that lane
//   node scripts/crew-pr.mjs --needs-review  lanes the Reviewer should take, newest first: a worktree, commits not on main,
//                                            no review.md newer than the last commit
//   node scripts/crew-pr.mjs <lane> --refresh  re-upload the lane's compare pictures and rewrite its open PR's title and body
//   node scripts/crew-pr.mjs --dry           everything but publishing: pictures and the PR text land in
//                                            docs/local/evidence/<lane>/pr-preview/ (pr.md, pr.html)
// A lane is ready when its branch has commits not on main and docs/local/evidence/<lane>/review.md says PASS.
// Pictures: each docs/local/evidence/<lane>/compare*.png becomes a JPEG on the `pr-shots` branch (pictures only, never
// merged) and the PR body shows it. Pushes go from the main checkout, so the pre-push leak guard checks them.
// The repo is public: --open publishes the branch and the pictures. The Ferryman job in crew-nightly.mjs runs it.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

// Crew runs this from a LaunchAgent whose PATH may lack Homebrew; git's credential helper needs gh on PATH too
process.env.PATH = `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ''}`
// Crew starts command jobs outside the repo; git and gh both read the repo from the working directory
process.chdir(join(import.meta.dirname, '..'))
const run = (cmd, a, env) => execFileSync(cmd, a, { encoding: 'utf8', env: env ? { ...process.env, ...env } : undefined }).trim()
// GitHub's API times out now and then (TLS handshake, connection reset); one flaky call must not end the whole run
const sh = (cmd, a, env) => {
  for (let attempt = 1; ; attempt++) {
    try {
      return run(cmd, a, env)
    } catch (e) {
      const flaky = /TLS handshake timeout|connection reset|i\/o timeout|EOF|502|503|504/i.test(String(e.stderr ?? e.message))
      if (cmd !== 'gh' || !flaky || attempt === 3) throw e
      execFileSync('sleep', [String(attempt * 5)])
    }
  }
}
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const open = args.includes('--open') && !dry
const refresh = args.includes('--refresh') && !dry
const only = args.find((a) => !a.startsWith('--'))
const root = join(sh('git', ['rev-parse', '--path-format=absolute', '--git-common-dir']), '..')
const git = (...a) => sh('git', ['-C', root, ...a])
const repo = sh('gh', ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner'])
const lanes = git('branch', '--list', 'lane/*', '--format=%(refname:short)').split('\n').filter(Boolean)
if (args.includes('--needs-review')) {
  const due = lanes
    .map((branch) => ({ lane: branch.slice('lane/'.length), at: Number(git('log', '-1', '--format=%ct', branch)) }))
    .filter(({ lane }) => existsSync(join(root, '.claude/worktrees', lane)))
    .filter(({ lane }) => unlanded(`lane/${lane}`) > 0)
    .filter(({ lane, at }) => {
      const review = join(root, 'docs/local/evidence', lane, 'review.md')
      return !existsSync(review) || statSync(review).mtimeMs / 1000 < at
    })
    .sort((a, b) => b.at - a.at)
  console.log(due.length ? due.map(({ lane }) => lane).join('\n') : 'No lane needs review.')
  process.exit(0)
}
git('fetch', '-q', 'origin', 'main')

let ready = 0
for (const branch of lanes) {
  const lane = branch.slice('lane/'.length)
  if (only && only !== lane) continue
  if (!unlanded(branch)) continue
  const evidence = join(root, 'docs/local/evidence', lane)
  const review = join(evidence, 'review.md')
  if (!existsSync(review)) continue
  const text = readFileSync(review, 'utf8')
  const verdict = /\b(PASS|FAIL)\b/i.exec(text)?.[1]?.toUpperCase()
  if (verdict !== 'PASS') {
    console.log(`${lane}: review says ${verdict ?? 'no verdict'}, skipped`)
    continue
  }
  const existing = sh('gh', ['pr', 'list', '--head', branch, '--state', 'open', '--json', 'number', '--jq', '.[0].number // empty'])
  if (refresh) {
    if (!existing) {
      console.log(`${lane}: no open PR to refresh`)
      continue
    }
    const shots = existsSync(evidence) ? readdirSync(evidence).filter((f) => /^compare(-[\w-]+)?\.png$/.test(f)).sort() : []
    const pictures = shots.length ? publishShots(lane, evidence, shots) : []
    // keep a title the owner or an earlier run wrote; only add the ghost
    const current = sh('gh', ['pr', 'view', existing, '--json', 'title', '--jq', '.title'])
    const title = current.startsWith('👻') ? current : `👻 ${current}`
    sh('gh', ['pr', 'edit', existing, '--title', title, '--body', bodyOf(lane, branch, text, pictures)])
    console.log(`${lane}: PR #${existing} refreshed, ${pictures.length} picture(s)`)
    ready++
    continue
  }
  if (existing || sh('gh', ['pr', 'list', '--head', branch, '--state', 'all', '--json', 'number', '--jq', 'length']) !== '0') continue
  // a lane cut from local commits GitHub has not seen would drag them all into its PR: wait until main is pushed
  try {
    git('merge-base', '--is-ancestor', git('merge-base', 'main', branch), 'origin/main')
  } catch {
    console.log(`${lane}: PASS, but it starts from local commits not on GitHub yet; push main first`)
    continue
  }
  ready++
  const shots = existsSync(evidence) ? readdirSync(evidence).filter((f) => /^compare(-[\w-]+)?\.png$/.test(f)).sort() : []
  console.log(`${lane}: PASS, no PR yet, ${shots.length} compare picture(s)`)
  if (!open && !dry) continue

  if (!dry) git('push', '-u', 'origin', branch)
  const pictures = shots.length ? publishShots(lane, evidence, shots) : []
  const title = titleOf(branch)
  const body = bodyOf(lane, branch, text, pictures)
  if (dry) {
    preview(evidence, title, body, pictures)
    continue
  }
  console.log(sh('gh', ['pr', 'create', '--base', 'main', '--head', branch, '--title', title, '--body', body]))
}
if (!ready) console.log(refresh ? 'Nothing refreshed.' : 'No passed lane is waiting for a PR.')
else if (!open && !dry) console.log('\nOpen the PRs with: node scripts/crew-pr.mjs --open')

// Add <lane>/<compare>.jpg to the pictures-only `pr-shots` branch without touching any checkout: a private index,
// write-tree and commit-tree, then one push. Returns each picture's permanent URL (pinned to the commit).
function publishShots(lane, evidence, shots) {
  if (dry) {
    const out = join(evidence, 'pr-preview')
    mkdirSync(out, { recursive: true })
    return shots.map((png) => {
      const jpg = join(out, png.replace(/\.png$/, '.jpg'))
      sh('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '72', join(evidence, png), '--out', jpg])
      return { name: png.replace(/\.png$/, ''), url: png.replace(/\.png$/, '.jpg') }
    })
  }
  const tmp = mkdtempSync(join(tmpdir(), 'pr-shots-'))
  const index = { GIT_INDEX_FILE: join(tmp, 'index') }
  try {
    let parent = ''
    try {
      git('fetch', '-q', 'origin', 'pr-shots')
      parent = git('rev-parse', 'FETCH_HEAD')
      sh('git', ['-C', root, 'read-tree', parent], index)
    } catch {
      // first picture ever: the branch starts empty
    }
    const files = shots.map((png) => {
      const jpg = join(tmp, png.replace(/\.png$/, '.jpg'))
      sh('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '72', join(evidence, png), '--out', jpg])
      const blob = git('hash-object', '-w', jpg)
      const path = `${lane}/${png.replace(/\.png$/, '.jpg')}`
      sh('git', ['-C', root, 'update-index', '--add', '--cacheinfo', `100644,${blob},${path}`], index)
      return { name: png.replace(/\.png$/, ''), path }
    })
    const tree = sh('git', ['-C', root, 'write-tree'], index)
    const commit = git('commit-tree', tree, ...(parent ? ['-p', parent] : []), '-m', `Before and after pictures for lane/${lane}`)
    git('push', 'origin', `${commit}:refs/heads/pr-shots`)
    return files.map(({ name, path }) => ({ name, url: `https://raw.githubusercontent.com/${repo}/${commit}/${path}` }))
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

// --dry: the PR as GitHub would show it, on disk. pr.md is the exact body; pr.html is a quick look with the pictures.
function preview(evidence, title, body, pictures) {
  const out = join(evidence, 'pr-preview')
  mkdirSync(out, { recursive: true })
  writeFileSync(join(out, 'pr.md'), `# ${title}\n\n${body}\n`)
  const esc = (t) => t.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  writeFileSync(join(out, 'pr.html'), `<body style="font:15px system-ui;max-width:900px;margin:32px auto;background:#0d1117;color:#e6edf3">
<p style="color:#8b949e">PR preview, nothing was published</p><h1>${esc(title)}</h1>
${pictures.map((p) => `<h3>${esc(p.name)}</h3><img src="${p.url}" style="width:100%;border-radius:8px">`).join('\n')}
<pre style="white-space:pre-wrap">${esc(body.split('## Review')[1] ?? '')}</pre></body>`)
  console.log(`  preview: ${join(out, 'pr.html')}`)
}

// The ghost marks a PR the Crew opened (GitHub shows the owner's account as author; the title and first line say who).
function titleOf(branch) {
  return `👻 ${git('log', '-1', '--no-merges', '--format=%s', branch)}` // a "Merge branch 'main'" subject says nothing
}

function bodyOf(lane, branch, review, pictures) {
  // credit Kiro only where its commits say it built them
  const byKiro = git('log', '--format=%B', `origin/main..${branch}`).includes('Built by Kiro')
  const brief = `.kiro/roadmap/p2/${lane}.md`
  const evidence = join(root, 'docs/local/evidence', lane)
  // shots.json says, per picture, what to look at (note) and whether it proves that nothing changed (same)
  const saved = existsSync(join(evidence, 'shots.json')) ? JSON.parse(readFileSync(join(evidence, 'shots.json'), 'utf8')) : {}
  const meta = (name) => saved[name === 'compare' ? 'default' : name.replace(/^compare-/, '')] ?? {}
  const show = ({ name, url }) => `${meta(name).note ? `**${meta(name).note}**` : `**${name}**`}\n\n![${name}](${url})\n`
  const changed = pictures.filter((p) => !meta(p.name).same)
  const same = pictures.filter((p) => meta(p.name).same)
  const notes = existsSync(join(evidence, 'notes.md')) ? readFileSync(join(evidence, 'notes.md'), 'utf8').trim() : ''
  return [
    `> 👻 Opened by **Ferryman**, the PartySim Crew's PR job.${byKiro ? ' Built by **Frankenstein** (Kiro).' : ''} Reviewed by **Grim Reaper** (Kiro): PASS.\n`,
    notes ? `## Open questions\n\n${notes}\n` : '',
    changed.length ? '## Before and after\n\nClose-up first, then the full screen. Before is `main`, after is this branch: same URL, same steps.\n' : '',
    ...changed.map(show),
    same.length ? `<details><summary>Unchanged, on purpose (${same.length})</summary>\n\n${same.map(show).join('\n')}\n</details>\n` : '',
    existsSync(join(root, brief)) ? `Brief: [\`${brief}\`](https://github.com/${repo}/blob/main/${brief})\n` : '',
    '## Review\n',
    review.slice(0, 4000),
    '\nReady for review. The owner merges.',
  ].join('\n')
}

// commits of the branch whose change is not on main yet (git cherry: a commit main already has, cherry-picked or
// merged by another route, does not count), so a lane that already landed is neither reviewed nor opened again
function unlanded(branch) {
  return git('cherry', 'main', branch).split('\n').filter((l) => l.startsWith('+')).length
}
