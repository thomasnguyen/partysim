# feed-post-key: the party feed keeps a stable key when the house changes
- **Why:** picking another house from the plan picker logs React's "Encountered two children with the same key, `1`" in the console (dev builds), once per pick after the first. The feed keys each bubble by its beat's index in the night's story log, and a new house's log counts from 0 again while the old house's bubbles are still stepping out. React says duplicate keys may duplicate or drop a bubble. A key unique for the page fixes it.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/ui/PartyFeed.tsx` only)
- **Read first:**
  - `src/ui/PartyFeed.tsx`:
    - `interface Post {` (line 49), whose first field is `k: number` (line 50).
    - `feed` (lines 64-78): `count: 0,` (line 77), "posts made since the page loaded", never reset.
    - `function reset(w: World)` (line 80): on a new world it marks the old posts `leaving` but keeps them in `feed.posts` until their exit has played (`DUR_ARRIVE`, line 193-200), and sets `feed.since = GAP`, so the new house posts at once.
    - `function post(w: World, c: Candidate)` (line 92): `feed.posts.unshift({` (line 102), then `k: c.k,` (line 103), where `c.k` is the story log index; `feed.count++` (line 117) comes after the unshift.
    - The list: `<li key={p.k} data-k={p.k} ...` (line 247). The FLIP layout effect (lines 205-218) reads `li.dataset.k` to match a bubble to its old position, so it wants the same unique value.
  - `docs/FEATURES.md` line 191 (read only): `__feed.posts` and `__feed.count` are the dev handles.
- **Before you change code, record the before.** Save this throwaway script as `/tmp/feed-post-key/keys.mjs` (never in the repo):
```js
// Throwaway check (not part of the repo): on the dev server, pick each sample house from the plan picker and print React's
// "same key" errors.
//   node /tmp/feed-post-key/keys.mjs        run from the repo root
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve('.')
const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  cacheDir: mkdtempSync(join(tmpdir(), 'fpk-vite-')),
  logLevel: 'silent',
  server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
})
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))
let same = 0
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  // the dev server may reload once while it optimizes dependencies: load once unwatched
  await page.goto(base + '/', { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  page.on('console', (m) => {
    if (m.type() === 'error' && m.text().includes('same key')) {
      same++
      console.log(`  [error] ${m.text().slice(0, 160)}`)
    }
  })
  page.on('pageerror', (e) => console.log(`  [pageerror] ${e.message}`))
  await page.goto(base + '/', { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(10000)
  for (const id of ['plan-cottage', 'plan-longhouse', 'plan-lanterncourt', 'plan-cottage']) {
    await page.locator('[data-testid="plan-button"]').click({ timeout: 5000 })
    await page.waitForTimeout(1500)
    await page.locator(`[data-testid="${id}"]`).click({ timeout: 5000 })
    console.log(`-- picked ${id}`)
    await page.waitForTimeout(5000)
  }
  await page.close()
} finally {
  await browser.close()
  await server.close()
}
console.log(`same-key errors: ${same}`)
```
  Then run exactly: `mkdir -p docs/local/evidence/feed-post-key && node /tmp/feed-post-key/keys.mjs > docs/local/evidence/feed-post-key/keys-before.txt 2>&1; tail -1 docs/local/evidence/feed-post-key/keys-before.txt`. It takes about 50 s and must end with `same-key errors: N` where N is 1 or more (dry runs gave 2 and 3).
- **Steps:**
1. `src/ui/PartyFeed.tsx`. Find:
```ts
interface Post {
  k: number
```
Replace with:
```ts
interface Post {
  /** the bubble's list key: feed.count when it was posted, unique for the page (a story log index repeats once the house changes) */
  k: number
```
2. `src/ui/PartyFeed.tsx`. Find:
```ts
    k: c.k,
```
Replace with:
```ts
    k: feed.count,
```
- **Check:** `npm run check` passes. Then:
  - `node /tmp/feed-post-key/keys.mjs > docs/local/evidence/feed-post-key/keys-after.txt 2>&1; tail -1 docs/local/evidence/feed-post-key/keys-after.txt` prints `same-key errors: 0`, and the file has four `-- picked` lines and no `[pageerror]`.
  - The feed still posts and stacks after a house change: `node scripts/shots.mjs --only after --url "/?stage=plan" --eval "__toyStore.getState().setLayout('longhouse')" --eval "new Promise((r) => setTimeout(r, 12000))" --focus party-feed --note "the feed after a house change: two bubbles, newest on top" --same`. Open `docs/local/evidence/feed-post-key/compare.png` (or `after.png` and `after-focus.png`) and check:
    - under the bat and "Party feed", one or two paper speech bubbles, each with a first name, a line and a time beside the guest's face, newest on top.
    - no bubble drawn twice, no bubble overlapping another.
    - unchanged: the Vibe pill, the bat and the rest of the HUD sit where they were.
- **Watch out:**
  - `feed.count` is read before `feed.count++` (line 117), so the first post's key is 0 and every later one is one more. It is never reset (not by `reset`, not by muting), which is what makes it unique for the page. Do not reset it anywhere.
  - Keep the field name `k` and keep `data-k={p.k}`: the FLIP effect matches bubbles by `data-k`, and a unique value there also stops a new bubble gliding from an old bubble's place.
  - `Candidate.k` (the story log index) stays as it is: the pending queue sorts by it (`b.k - a.k`, line 157). Only the `Post` gets the new value.
  - The "same key" error exists only in dev builds (React strips it from production), so the check runs on the dev server. The `THREE.Clock` warning in the console comes from @react-three/fiber and is out of scope.
- **Do not touch:** `tick`, `reset`, the `Candidate` interface, the FLIP layout effect, `src/ui/feed.css`, `src/ui/feedWords.ts`, `src/sim/**`, `src/layout/samples.ts`.
- **Stop and set the row to `blocked` if:** `k: c.k,` is not found exactly once in `src/ui/PartyFeed.tsx` (`grep -cF "    k: c.k," src/ui/PartyFeed.tsx` prints 1); the before file shows `same-key errors: 0` (the bug is gone already: report it); or the after file still shows a "same key" error.
- **Done when:** picking four houses in a row logs no "same key" error, and the feed still shows its bubbles after a house change.
- **Report:** row id `feed-post-key`; lane `lane/feed-post-key`; commit hash; the last line of `keys-before.txt` and `keys-after.txt`; evidence `docs/local/evidence/feed-post-key/` (both text files, after.png, after-focus.png); not verified: whether the duplicate key ever drew a doubled or missing bubble on screen (it is a dev warning; React only says the result is unsupported).
