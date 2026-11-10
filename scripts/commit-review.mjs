#!/usr/bin/env node
// Reviews each commit minutes after it lands, so nothing waits for a nightly run. In the background it runs
// `npm run check` in that checkout, then sends the commit's diff to the Hauntplan Reviewer Bot (see
// scripts/crew-bots.mjs) with one Crew chat. One report per commit goes to .context/commit-reviews/ in the main
// checkout (gitignored), and a macOS notification says PASS or FAIL. See docs/kiroween/kiro-crew.md, "Commit review".
//   npm run crew:review -- --install      add the git post-commit hook (one hook serves every lane)
//   npm run crew:review -- --uninstall    remove it
//   npm run crew:review                   review HEAD now, in the foreground
//   npm run crew:review -- <sha>          review one commit now
//   npm run crew:review -- --dry-run      print what would be sent; run nothing
// The hook skips a commit that touches nothing under src/ or convex/, a message containing [skip review], and
// any commit while CREW_REVIEW=off. The check costs nothing; each review is one Reviewer chat (credits).
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { execFileSync, spawnSync } from 'node:child_process'

const AGENT = process.env.CREW_REVIEW_AGENT ?? 'hauntplan-reviewer'
const MARK = '# hauntplan commit-review hook'
const MAX_DIFF = 40_000

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 }).trim()
const args = process.argv.slice(2)
const flag = (f) => args.includes(f)
const commonDir = resolve(git('rev-parse', '--path-format=absolute', '--git-common-dir'))
const main = resolve(commonDir, '..')
const hookPath = join(commonDir, 'hooks', 'post-commit')

if (flag('--install') || flag('--uninstall')) {
  const ours = existsSync(hookPath) && readFileSync(hookPath, 'utf8').includes(MARK)
  if (flag('--uninstall')) {
    if (ours) rmSync(hookPath)
    console.log(ours ? `removed ${hookPath}` : 'no commit-review hook installed')
    process.exit(0)
  }
  if (existsSync(hookPath) && !ours) {
    console.error(`crew:review: ${hookPath} already exists and is not ours; add a line that runs scripts/commit-review.mjs --hook to it`)
    process.exit(1)
  }
  const hook = [
    '#!/bin/sh',
    MARK,
    '[ "$CREW_REVIEW" = off ] && exit 0',
    'S="$(git rev-parse --show-toplevel)/scripts/commit-review.mjs"',
    '[ -f "$S" ] || exit 0',
    'nohup node "$S" --hook "$(git rev-parse HEAD)" >/dev/null 2>&1 &',
    'exit 0',
    '',
  ].join('\n')
  writeFileSync(hookPath, hook)
  chmodSync(hookPath, 0o755)
  console.log(`installed ${hookPath}\nEvery commit that touches src/ or convex/ is now checked and reviewed in the background.\nReports: ${join(main, '.context/commit-reviews')}`)
  process.exit(0)
}

const hookMode = flag('--hook')
const dryRun = flag('--dry-run')
const sha = git('rev-parse', args.find((a) => !a.startsWith('--')) ?? 'HEAD')
const short = sha.slice(0, 8)
const top = git('rev-parse', '--show-toplevel')
const subject = git('log', '-1', '--format=%s', sha)
const files = git('diff-tree', '--no-commit-id', '--name-only', '-r', sha).split('\n').filter(Boolean)

if (hookMode) {
  if (!files.some((f) => /^(src|convex)\//.test(f))) process.exit(0)
  if (subject.includes('[skip review]')) process.exit(0)
}

// 1. The free check. One build at a time per checkout: a second commit while one runs skips its check.
const runCheck = () => {
  const lock = join(top, 'node_modules', '.commit-review.lock')
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > 15 * 60_000) rmSync(lock, { recursive: true })
  try {
    mkdirSync(lock)
  } catch {
    return { ok: null, tail: 'skipped: a check was already running in this checkout' }
  }
  try {
    const r = spawnSync('npm', ['run', 'check'], { cwd: top, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 })
    const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split('\n')
    return { ok: r.status === 0, tail: out.slice(-30).join('\n') }
  } finally {
    rmSync(lock, { recursive: true })
  }
}

// 2. The Reviewer reads the diff. It gets the diff inline, so it needs no tools and asks for no approvals.
let diff = git('show', '--stat', '--patch', '--no-color', sha)
if (diff.length > MAX_DIFF) diff = `${diff.slice(0, MAX_DIFF)}\n[diff cut at ${MAX_DIFF} characters]`
const prompt = `Review one commit of Hauntplan (repository at ${top}). This is a quick per-commit review, not the lane review:
do not open a browser, take screenshots, run commands or edit files.
Judge the diff below against the always-on steering (.kiro/steering/product.md, tech.md, structure.md), the
design rules (DESIGN.md, .design/vetoes.md) for any .tsx or .css change, and the layer rule in ARCHITECTURE.md ("Layers":
nothing imports upward); sim and layout stay pure, no allocation in step() or useFrame.
Reply in at most 9 lines. Line 1 is exactly PASS or FAIL. Then one finding per line, blocking first:
file:line - problem - fix. FAIL only for a broken rule or a likely bug; style opinions are not findings.

Commit ${short}: ${subject}

${diff}`

if (dryRun) {
  console.log(`would check ${top} and send ${prompt.length} characters to ${AGENT}:\n\n${prompt.slice(0, 2000)}${prompt.length > 2000 ? '\n...' : ''}`)
  process.exit(0)
}

const check = runCheck()
// One-shot form: `kirocrew chat --agent <bot> -m <prompt>` (documented as non-interactive). No stdin is attached.
const r = spawnSync('kirocrew', ['chat', '--agent', AGENT, '-m', prompt], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10 * 60_000 })
const used = AGENT
const noisy = /^(Cannot restrict|WARNING|Traceback|PermissionError|\s+File |\s+raise |\s+os\.chmod)/
const review = r.error
  ? `no review: ${r.error.message.includes('ENOENT') ? 'kirocrew is not installed or not on PATH' : r.error.message}`
  : r.status === 0
    ? r.stdout.split('\n').filter((l) => !noisy.test(l)).join('\n').trim()
    : `no review: kirocrew exited ${r.status}\n${(r.stderr ?? '').split('\n').filter((l) => !noisy.test(l)).slice(-6).join('\n')}`
const verdict = /^\s*(PASS|FAIL)\b/m.exec(review)?.[1] ?? 'NO REVIEW'
const checkWord = check.ok === null ? 'check skipped' : check.ok ? 'check passed' : 'CHECK FAILED'

const dir = join(main, '.context', 'commit-reviews')
mkdirSync(dir, { recursive: true })
const report = join(dir, `${short}.md`)
writeFileSync(
  report,
  `# ${short} ${subject}\n\n- When: ${new Date().toISOString()}\n- Checkout: ${top}\n- npm run check: ${checkWord} (on the working tree at review time)\n- Reviewer: ${used}\n- Verdict: ${verdict}\n\n## Review\n\n${review}\n\n## Check output (last 30 lines)\n\n\`\`\`\n${check.tail}\n\`\`\`\n`,
)

const line = `${short}: ${verdict}, ${checkWord}`
if (process.platform === 'darwin') {
  const q = (s) => s.replaceAll('\\', '\\\\').replaceAll('"', '\\"')
  spawnSync('osascript', ['-e', `display notification "${q(subject)}" with title "Hauntplan review" subtitle "${q(line)}"`])
}
console.log(`${line}\nreport: ${report}`)
if (!hookMode) console.log(`\n${review}`)
