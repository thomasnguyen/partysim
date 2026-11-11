#!/usr/bin/env node
// Before and after screenshots of one screen, with no dev server to start or stop: Vite runs inside this script.
// "Before" is the lane's merge base with main, checked out in a temporary worktree; "after" is this checkout.
//   node scripts/shots.mjs --url "/?stage=plan" --click rail-shop          shoot before + after, write compare.png
//   node scripts/shots.mjs --url "/?invite=1&to=Mabel" --phone --tag phone
//   node scripts/shots.mjs --url "/" --eval "__toyStore.getState().seekParty(175)" --click vibe
//   node scripts/shots.mjs                       re-shoot with the settings saved last time (shots.json)
//   node scripts/shots.mjs --only after          skip the before shot (compare.png still made if before.png exists)
//   node scripts/shots.mjs --compare --tag phone  shoot nothing, rebuild compare-phone.png from saved shots
//   node scripts/shots.mjs --pending             every lane with shots.json and no compare newer than its last commit
// Steps, run in the order given after the page loads: --click <testid> · --hover <testid> · --press <key> · --eval <js>.
// --checkout <dir>: shoot that checkout as "after" with this copy of the script (for lanes older than it).
// Options: --wait <ms> after load (default 8000), --size WxH (default 1440x900), --phone (390x844, touch, 2x),
// --name <id> (default: the lane's name from its branch lane/<name>), --tag <tag> (a second shot, files get -<tag>).
// What the reader should look at: --focus <testid or css> (a 2x close-up of that element, shown first in the compare),
// --note "<one line>" (the caption: what changed, or what must not), --same (this shot proves nothing changed;
// --differs undoes it). All are saved per tag in shots.json, so a re-run keeps them.
// Writes docs/local/evidence/<name>/before[-tag].png, after[-tag].png, -focus crops, compare[-tag].png and shots.json.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const all = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []))
const one = (name) => all(name)[0]

// the checkout to shoot as "after": this script's own, or --checkout <dir> (a lane made before this script existed)
const here = resolve(one('--checkout') ?? resolve(import.meta.dirname, '..'))
const git = (cwd, ...a) => execFileSync('git', ['-C', cwd, ...a], { encoding: 'utf8' }).trim()
const main = resolve(git(here, 'rev-parse', '--path-format=absolute', '--git-common-dir'), '..')
const STEP = ['--click', '--hover', '--press', '--eval']
const stepArgs = args.flatMap((a, i) => (STEP.includes(a) && args[i + 1] ? [{ [a.slice(2)]: args[i + 1] }] : []))

if (args.includes('--pending')) {
  pending()
  process.exit(0)
}

const branch = git(here, 'rev-parse', '--abbrev-ref', 'HEAD')
const name = one('--name') ?? (branch.startsWith('lane/') ? branch.slice(5) : branch.replaceAll('/', '-'))
const tag = one('--tag')
const suffix = tag ? `-${tag}` : ''
const out = join(here, 'docs/local/evidence', name)
mkdirSync(out, { recursive: true })

const saved = existsSync(join(out, 'shots.json')) ? JSON.parse(readFileSync(join(out, 'shots.json'), 'utf8')) : {}
const prev = saved[tag ?? 'default'] ?? {}
const phone = args.includes('--phone') || (!one('--size') && prev.phone === true)
const [w, h] = (phone ? '390x844' : (one('--size') ?? prev.size ?? '1440x900')).split('x').map(Number)
const shot = {
  url: one('--url') ?? prev.url,
  steps: stepArgs.length ? stepArgs : (prev.steps ?? []),
  size: `${w}x${h}`,
  phone,
  wait: Number(one('--wait') ?? prev.wait ?? 8000),
  focus: one('--focus') ?? prev.focus,
  note: one('--note') ?? prev.note,
  same: args.includes('--same') || (prev.same === true && !args.includes('--differs')),
}
if (!shot.url && !args.includes('--compare')) {
  console.error('shots: no --url and no saved shots.json for this lane. Example: node scripts/shots.mjs --url "/?stage=plan" --click rail-shop')
  process.exit(1)
}
saved[tag ?? 'default'] = shot
writeFileSync(join(out, 'shots.json'), JSON.stringify(saved, null, 2) + '\n')

// --compare: shoot nothing, only rebuild compare[-tag].png from the before and after already saved
const only = args.includes('--compare') ? 'none' : one('--only')
let tree // the before worktree, removed in cleanup()
const links = []
const baseRef = git(here, 'merge-base', 'HEAD', 'main')
const { chromium } = await import(pathToFileURL(join(here, 'node_modules/playwright-core/index.mjs')).href)
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))
const label = only === 'none'
  ? { before: 'before · main', after: `after · lane/${name}` }
  : { before: `before · main ${baseRef.slice(0, 7)}`, after: `after · ${branch} ${git(here, 'rev-parse', '--short', 'HEAD')}` }
const files = {}
try {
  if (only !== 'after' && only !== 'none') files.before = await shootIn(beforeTree(baseRef), 'before')
  if (only !== 'before' && only !== 'none') files.after = await shootIn(here, 'after')
  // a before and an after from separate runs (--only before, later --only after) still make a compare
  const kept = (kind) => files[kind] ?? (existsSync(join(out, `${kind}${suffix}.png`)) ? join(out, `${kind}${suffix}.png`) : undefined)
  const [b, a] = [kept('before'), kept('after')]
  if (b && a) files.compare = await compare(b, a)
  else if (only !== 'before') console.log(`shots: no compare yet: ${b ? 'after' : 'before'}${suffix}.png is missing`)
} finally {
  await browser.close()
  cleanup()
}
for (const f of Object.values(files)) console.log(f)

// One shot: Vite from `root` on a free port, load the URL twice (the first load may reload while Vite optimizes
// dependencies), run the steps in order, screenshot, stop Vite.
async function shootIn(root, kind) {
  const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
  const server = await createServer({
    root,
    configFile: join(root, 'vite.config.ts'),
    cacheDir: mkdtempSync(join(tmpdir(), 'shots-vite-')),
    logLevel: 'error',
    server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
  })
  await server.listen()
  const base = server.resolvedUrls.local[0].replace(/\/$/, '')
  // 2x pixels whenever there is a close-up to take; the full frame is still saved at CSS size
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: phone || shot.focus ? 2 : 1,
    ...(phone ? { isMobile: true, hasTouch: true } : {}),
  })
  page.on('pageerror', (e) => console.log(`${kind}: page error: ${e.message}`))
  try {
    await page.goto(base + shot.url, { waitUntil: 'load', timeout: 120000 })
    await page.waitForTimeout(3000)
    await page.goto(base + shot.url, { waitUntil: 'load', timeout: 120000 })
    await page.waitForTimeout(shot.wait)
    for (const step of shot.steps) {
      const [verb, value] = Object.entries(step)[0]
      const target = page.locator(`[data-testid="${value}"]`).first()
      const run =
        verb === 'eval' ? page.evaluate(value)
        : verb === 'press' ? page.keyboard.press(value)
        : verb === 'hover' ? target.hover({ timeout: 5000 })
        : target.click({ timeout: 5000 })
      // a missing test id in "before" is expected when the lane adds it
      await run.catch((e) => console.log(`${kind}: ${verb} ${value} failed: ${String(e.message).split('\n')[0]}`))
      await page.waitForTimeout(1500)
    }
    const file = join(out, `${kind}${suffix}.png`)
    await page.screenshot({ path: file, scale: phone ? 'device' : 'css' })
    if (shot.focus) await closeUp(page, kind)
    return file
  } finally {
    await page.close()
    await server.close()
  }
}

// The element named by --focus, scrolled into view (inside any scrolling panel) and cut out with some room around it.
async function closeUp(page, kind) {
  const target = page.locator(/^[a-z0-9-]+$/.test(shot.focus) ? `[data-testid="${shot.focus}"]` : shot.focus).first()
  await target.scrollIntoViewIfNeeded({ timeout: 3000 }).catch(() => undefined)
  const box = await target.boundingBox().catch(() => null)
  if (!box) {
    console.log(`${kind}: focus ${shot.focus} not found, no close-up`)
    return
  }
  const pad = { x: Math.min(160, w / 6), y: Math.min(70, h / 8) }
  const x = Math.max(0, box.x - pad.x)
  const y = Math.max(0, box.y - pad.y)
  const clip = { x, y, width: Math.min(w - x, box.width + pad.x * 2), height: Math.min(h - y, box.height + pad.y * 2) }
  await page.screenshot({ path: join(out, `${kind}-focus${suffix}.png`), clip, scale: 'device' })
}

// Before and after, labelled, drawn by the same browser so no image library is needed. The caption says what to look
// for; a close-up pair (side by side, large) comes first when there is one; then the full frames.
async function compare(before, after) {
  const src = (f) => `data:image/png;base64,${readFileSync(f).toString('base64')}`
  const esc = (t) => String(t).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const wide = w >= h
  const width = wide ? w : w * 2 + 72
  const zoom = ['before', 'after'].map((k) => join(out, `${k}-focus${suffix}.png`))
  const hasZoom = zoom.every((f) => existsSync(f))
  const head = shot.same ? `Unchanged on purpose${shot.note ? `: ${esc(shot.note)}` : ''}` : esc(shot.note ?? '')
  const page = await browser.newPage({ viewport: { width, height: 400 }, deviceScaleFactor: 1 })
  await page.setContent(`<body style="margin:0;background:#1c0f1a;color:#ffe3cf;font:700 22px system-ui;padding:24px">
    ${head ? `<p style="margin:0 0 18px;font-size:26px;color:${shot.same ? '#cfbaff' : '#ffc93f'}">${head}</p>` : ''}
    ${hasZoom ? `<div style="display:flex;gap:24px;margin-bottom:28px">
      ${['before', 'after'].map((k, i) => `<figure style="margin:0;flex:1"><figcaption style="margin-bottom:10px">${label[k]} · close-up</figcaption>
        <img src="${src(zoom[i])}" style="display:block;width:100%;border-radius:12px;outline:3px solid ${k === 'after' && !shot.same ? '#ffc93f' : 'transparent'}"></figure>`).join('')}
    </div>` : ''}
    <div style="display:flex;flex-direction:${wide ? 'column' : 'row'};gap:24px">
      ${['before', 'after'].map((k) => `<figure style="margin:0"><figcaption style="margin-bottom:10px">${label[k]}</figcaption>
        <img src="${src(k === 'before' ? before : after)}" style="display:block;width:${wide ? w - 48 : w}px;border-radius:12px"></figure>`).join('')}
    </div></body>`)
  const file = join(out, `compare${suffix}.png`)
  await page.screenshot({ path: file, fullPage: true })
  await page.close()
  return file
}

// A throwaway worktree of `ref` that borrows this checkout's node_modules, .env.local and docs/local.
function beforeTree(ref) {
  tree = mkdtempSync(join(tmpdir(), 'shots-before-'))
  rmSync(tree, { recursive: true })
  git(main, 'worktree', 'add', '--detach', tree, ref)
  for (const entry of ['node_modules', '.env.local', 'docs/local']) {
    const target = join(here, entry)
    const at = join(tree, entry)
    if (!existsSync(target) || existsSync(at)) continue
    mkdirSync(resolve(at, '..'), { recursive: true })
    symlinkSync(target, at)
    links.push(at)
  }
  return tree
}
function cleanup() {
  if (!tree) return
  // unlink the borrowed folders first so removing the worktree can never reach into them
  for (const at of links) unlinkSync(at)
  git(main, 'worktree', 'remove', '--force', tree)
  tree = undefined
}

// For the zero-credit check: re-shoot lanes whose saved shot is missing or older than their last commit, three at most.
function pending() {
  const lanes = join(main, '.claude/worktrees')
  let done = 0
  for (const lane of existsSync(lanes) ? readdirSync(lanes) : []) {
    if (done >= 3) break
    const dir = join(lanes, lane)
    const evidence = join(main, 'docs/local/evidence', lane)
    if (!existsSync(join(evidence, 'shots.json')) || !existsSync(join(dir, 'scripts/shots.mjs'))) continue
    const committed = Number(git(dir, 'log', '-1', '--format=%ct')) * 1000
    const shotAt = existsSync(join(evidence, 'compare.png')) ? statSync(join(evidence, 'compare.png')).mtimeMs : 0
    if (shotAt > committed) continue
    console.log(`shots: ${lane}`)
    try {
      execFileSync('node', ['scripts/shots.mjs'], { cwd: dir, stdio: 'inherit' })
      done++
    } catch {
      console.log(`shots: ${lane} failed`)
    }
  }
  if (!done) console.log('shots: nothing pending')
}
