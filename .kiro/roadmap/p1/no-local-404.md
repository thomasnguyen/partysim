# no-local-404: the live site's console has no 404 for photo previews
- **Why:** on the live site every host load asks for `/__local/previews/manifest.json`, a path only the owner's dev server answers, and picking the Cottage or the Longhouse asks for a manifest those samples do not ship. Each one is a red "Failed to load resource: 404" in the console in the first minute. The fix asks only where a manifest can exist; the owner's dev setup keeps its photos.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/preview/manifest.ts` and one line of `docs/FEATURES.md`)
- **Read first:**
  - `src/preview/manifest.ts`: `export const LOCAL_BASE = '/__local/previews/'` (line 11); `previewBaseOf` (lines 14-15) gives `LOCAL_BASE` for an imported house (the owner's house from Convex is one) and `` `/samples/${layout.id}/previews/` `` for a sample; `export const isOwnPreview = (base: string) => base === LOCAL_BASE` (line 17); `function loadPreviews(base: string)` (lines 126-140) fetches `base + 'manifest.json'` with no check. `usePreviews` (line 142) calls it.
  - Who calls it (read only): `src/ui/PhotoPins.tsx` line 81 `usePreviews(previewBaseOf(layout))`, `src/ui/PhotoPreview.tsx` line 105, `src/local/photos.ts` line 50 `usePreviews(LOCAL_BASE)` (stage 1's photo frames).
  - `vite.config.ts` (read only): the `localPreviews` plugin has `apply: 'serve'`, so only the dev server answers `/__local/previews/*`; a build never does.
  - `src/local/houseStorage.ts` line 88 (read only): `if (!import.meta.env.DEV) return null`, the same guard already used for `/__local/house.plan.json`.
  - `public/samples/`: only `lanterncourt/previews/manifest.json` exists. The cottage and the longhouse have no folder.
  - `docs/FEATURES.md` line 289, the "Photo pins + preview" Gotchas bullet, which starts `- **Gotchas:** a house with no manifest shows nothing (the cottage and longhouse today).`
- **Before you change code, record the before.** Save this throwaway script as `/tmp/no-local-404/console.mjs` (never in the repo):
```js
// Throwaway check (not part of the repo): load the app in headless Chrome and print every request for a photo manifest or /__local,
// every HTTP 400+ answer and every console error or warning. Run from the repo root.
//   node /tmp/no-local-404/console.mjs prod    the built dist/ (run npm run build first), served like Netlify: a missing file is a 404
//   node /tmp/no-local-404/console.mjs dev     the dev server, with the owner's docs/local
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve('.')
const mode = process.argv[2] === 'dev' ? 'dev' : 'prod'
const vite = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const opts = { root, configFile: join(root, 'vite.config.ts'), cacheDir: mkdtempSync(join(tmpdir(), 'nl404-vite-')), logLevel: 'error' }
const server = mode === 'prod'
  ? await vite.preview({ ...opts, appType: 'mpa', preview: { host: '127.0.0.1', port: 5400, strictPort: false } })
  : await vite.createServer({ ...opts, server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } } })
if (mode === 'dev') await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))
let bad = 0
let local = 0
const click = async (page, id) => {
  console.log(`  -- click ${id}`)
  await page.locator(`[data-testid="${id}"]`).first().click({ timeout: 5000 }).catch((e) => console.log(`  ! click ${id} failed: ${String(e.message).split('\n')[0]}`))
  await page.waitForTimeout(3000)
}
const visits = [
  { url: '/', steps: async (p) => { for (const id of ['plan-cottage', 'plan-longhouse', 'plan-lanterncourt']) { await click(p, 'plan-button'); await click(p, id) } } },
  { url: '/?stage=setup', steps: async () => {} },
]
try {
  for (const v of visits) {
    console.log(`== ${mode} ${v.url}`)
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
    // the dev server may reload once while it optimizes dependencies: load once unwatched
    if (mode === 'dev') {
      await page.goto(base + v.url, { waitUntil: 'load', timeout: 120000 })
      await page.waitForTimeout(3000)
    }
    page.on('request', (r) => {
      const u = r.url().replace(base, '')
      if (/__local|manifest\.json/.test(u)) console.log(`  [request] ${u}`)
      if (u.startsWith('/__local/previews/')) local++
    })
    page.on('response', (r) => {
      if (r.status() >= 400) {
        bad++
        console.log(`  [http ${r.status()}] ${r.url().replace(base, '')}`)
      }
    })
    page.on('console', (m) => {
      if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('THREE.Clock') && !m.text().includes('preloaded using link preload')) console.log(`  [${m.type()}] ${m.text().slice(0, 300)}`)
    })
    page.on('pageerror', (e) => console.log(`  [pageerror] ${e.message}`))
    await page.goto(base + v.url, { waitUntil: 'load', timeout: 120000 })
    await page.waitForTimeout(10000)
    await v.steps(page)
    await page.close()
  }
} finally {
  await browser.close()
  await server.close()
}
console.log(`${mode}: ${bad} answers of 400 or more, ${local} requests for /__local/previews/`)
```
  Then run exactly: `mkdir -p docs/local/evidence/no-local-404 && npm run build && node /tmp/no-local-404/console.mjs prod > docs/local/evidence/no-local-404/console-before-prod.txt 2>&1; tail -1 docs/local/evidence/no-local-404/console-before-prod.txt`. It takes about 90 s. The last line must read `prod: 4 answers of 400 or more, 2 requests for /__local/previews/` (the owner's house on `/` and on `/?stage=setup`, the cottage, the longhouse).
- **Steps:**
1. `src/preview/manifest.ts`. Find:
```ts
/** the owner's photos are of their own home; a sample's are generated pictures of an invented one */
export const isOwnPreview = (base: string) => base === LOCAL_BASE
```
Replace with:
```ts
/** the owner's photos are of their own home; a sample's are generated pictures of an invented one */
export const isOwnPreview = (base: string) => base === LOCAL_BASE
/**
 * The samples that ship a manifest in public/samples/<id>/previews/. Add the id here when scripts/placeholder-previews.mjs or
 * scripts/haunt-photo.mjs writes one for another sample; asking any other sample's folder is a 404 on the live site.
 */
const SAMPLES_WITH_PREVIEWS: readonly string[] = ['lanterncourt']
/** whether a manifest can exist at this base: the owner's folder only on the dev server (vite.config.ts serves /__local, a build
 * never does), a sample's folder only when it ships one */
const mayHavePreviews = (base: string) =>
  isOwnPreview(base) ? import.meta.env.DEV : SAMPLES_WITH_PREVIEWS.some((id) => base === `/samples/${id}/previews/`)
```
2. `src/preview/manifest.ts`. Find:
```ts
  let p = cache.get(base)
  if (!p) {
    p = fetch(base + 'manifest.json', { cache: 'no-store' })
```
Replace with:
```ts
  let p = cache.get(base)
  // never ask where no manifest can be: on the live site the answer is a 404 in the console
  if (!p && !mayHavePreviews(base)) {
    p = Promise.resolve(null)
    loadedBy.set(base, null)
    cache.set(base, p)
  }
  if (!p) {
    p = fetch(base + 'manifest.json', { cache: 'no-store' })
```
3. `docs/FEATURES.md`. Find:
```md
- **Gotchas:** a house with no manifest shows nothing (the cottage and longhouse today).
```
Replace with:
```md
- **Gotchas:** a house with no manifest shows nothing (the cottage and longhouse today). The app only asks for a manifest where one can be: a sample listed in `SAMPLES_WITH_PREVIEWS` (`preview/manifest.ts`; add the id when a sample gets previews), and the owner's `/__local/previews/` on the dev server only, so the live site logs no 404.
```
(The Find is the start of line 289; the rest of that line stays as it is.)
- **Check:** `npm run check` passes. Then:
  - `npm run build && node /tmp/no-local-404/console.mjs prod > docs/local/evidence/no-local-404/console-after-prod.txt 2>&1; tail -1 docs/local/evidence/no-local-404/console-after-prod.txt` prints `prod: 0 answers of 400 or more, 0 requests for /__local/previews/`. The file has no `[http 404]` and no `[error]` line, and still has `[request] /samples/lanterncourt/previews/manifest.json`.
  - `node /tmp/no-local-404/console.mjs dev > docs/local/evidence/no-local-404/console-after-dev.txt 2>&1; tail -1 docs/local/evidence/no-local-404/console-after-dev.txt` prints `dev: 0 answers of 400 or more, N requests for /__local/previews/` with N of 1 or more: the owner's dev setup still loads its photos. (The dev file also shows a React "same key" error after a sample is picked: that is the `feed-post-key` row, not this one; leave it.)
  - The pins still show on the sample that has photos: `node scripts/shots.mjs --only after --url "/?stage=plan" --eval "__toyStore.getState().setLayout('lanterncourt')" --eval "new Promise((r) => setTimeout(r, 9000))" --note "Lantern Court still shows its photo pins" --same`. Open `docs/local/evidence/no-local-404/after.png` and check:
    - Lantern Court is on screen ("Fictional sample · Lantern Court" bottom left) with seven or so small round glass camera pins over its rooms and yards.
    - unchanged: every other piece of chrome (rail, stepper, Vibe, feed, timeline) sits where it was.
- **Watch out:**
  - The owner's house on the live site comes from Convex and compiles with `source: 'imported'`, so it uses `LOCAL_BASE`. That is why the 404 shows on every host load, and why `prod` mode needs `.env.local` (a lane made by `npm run lane` has it linked). Without it the before file shows the cottage on `/` and 3 answers, not 4: still fine, say so in the report.
  - `import.meta.env.DEV` is replaced at build time, so in the build the owner's branch becomes `false` and never fetches. Keep `isOwnPreview(base) ? import.meta.env.DEV : ...` exactly; do not test `location.hostname`.
  - `vite preview` with `appType: 'mpa'` answers a missing file with a 404 like Netlify does; the default preview would answer with `index.html` and hide the bug. Keep `appType: 'mpa'` in the script.
  - The `/__local/previews/products/...` pictures in `src/ui/PhotoPreview.tsx` are only drawn when the owner's manifest loaded, so they need no change.
  - The script lives in `/tmp`, never in the repo, and is not committed.
- **Do not touch:** `vite.config.ts`, `src/ui/PhotoPins.tsx`, `src/ui/PhotoPreview.tsx`, `src/local/photos.ts`, `src/local/houseStorage.ts`, `previewBaseOf`, `normalise`, `usePreviews`, anything under `public/`, `src/layout/samples.ts`.
- **Stop and set the row to `blocked` if:** `function loadPreviews` or the `isOwnPreview` line is not in `src/preview/manifest.ts`; `public/samples/` holds a manifest for another sample than `lanterncourt` (then the list in step 1 is wrong); the after `prod` file still shows a 404; or the dev file shows 0 requests for `/__local/previews/` while `docs/local/previews/manifest.json` exists.
- **Done when:** the built app, served like Netlify, loads `/`, picks all three samples and opens stage 1 with no 404 and no request for `/__local/*`, and Lantern Court still shows its photo pins.
- **Report:** row id `no-local-404`; lane `lane/no-local-404`; commit hash; the last lines of `console-before-prod.txt`, `console-after-prod.txt` and `console-after-dev.txt`; evidence `docs/local/evidence/no-local-404/` (the three text files, after.png); not verified: the deployed Netlify site itself (check its console after the deploy).
