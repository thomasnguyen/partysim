# link-preview: a pasted invite link unfurls with the house at night
- **Why:** the invite link (`/?invite=1&to=Name...`) is pasted into iMessage, WhatsApp and Slack, and today it shows as a bare URL: `index.html` has only `<title>PartySim</title>`. With Open Graph and Twitter tags and one picture, it unfurls as the house at night, the name and one plain line.
- **Size:** S · **After:** none · **Overlaps lane:** none (`index.html` head only; `docs/FEATURES.md` one line in "Guest page")
- **Read first:**
  - `index.html` lines 4-8: `<meta charset="UTF-8" />`, the viewport, `<link rel="icon" ... favicon.png" />`, `<meta name="theme-color" content="#1c0f1a" />`, `<title>PartySim</title>` (line 8). Nothing else in the head is a meta tag.
  - `README.md` line 7: `**Live app:** [hauntplan-kiro.netlify.app](https://hauntplan-kiro.netlify.app/)`, the canonical site. `netlify.toml` publishes `dist`, so `public/og.jpg` is served at `https://hauntplan-kiro.netlify.app/og.jpg`.
  - `scripts/shots.mjs` (read only): how a script runs Vite in-process (`createServer` from `node_modules/vite/dist/node/index.js`) and Chrome through `node_modules/playwright-core/index.mjs`. The new script copies that pattern.
  - `vite.config.ts` (read only): `const dir = resolve(process.env.LOCAL_PREVIEWS ?? resolve(__dirname, 'docs/local/previews'))` (line 39). The new script points `LOCAL_PREVIEWS` at an empty folder so no private photo can load.
  - `src/App.tsx` (read only): the `Canvas` has `gl={{ antialias: true, preserveDrawingBuffer: true }}` inside `<div className=... data-canvas-root>`, so the canvas can be read with `toDataURL` with no HUD in it.
  - `src/state/store.ts` (read only): `seekParty: (minute) => {` (line 393) and `exposeDev('__toyStore', useToy)` (line 603, dev only). `useToy.plan` is null in a fresh browser until the owner's house loads (`bootLocalPlan`, line 586).
  - `docs/FEATURES.md` line 336, the Guest page "Gotchas" bullet, which ends `The page seeks the party to 10:30 pm about 2 s after the scene is ready.`
- **Before you change code, shoot the before:** nothing on screen changes. Record the head instead: `npm run build && grep -c 'og:' dist/index.html` prints `0`.
- **Steps:**
1. Create `scripts/og-image.mjs` with exactly this content (a new file):
```js
#!/usr/bin/env node
// The link preview picture (public/og.jpg, 1200x630): the house at night with the wordmark, for iMessage, WhatsApp and Slack.
// JPEG, not PNG: about 110 KB instead of about 770 KB, because some chat apps skip a large preview image.
// Vite runs inside this script, like shots.mjs; the owner's private photo previews are switched off before it starts.
//   node scripts/og-image.mjs            writes public/og.jpg
//   node scripts/og-image.mjs --minute 150 --out /tmp/og.jpg
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const one = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const root = resolve(import.meta.dirname, '..')
const out = resolve(one('--out') ?? join(root, 'public/og.jpg'))
// 10:30 pm: the yard is full and the house is fully haunted
const minute = Number(one('--minute') ?? 150)
const [W, H] = [1200, 630]

// an empty folder for the dev server's photo previews (vite.config.ts reads LOCAL_PREVIEWS), so no private photo can load
process.env.LOCAL_PREVIEWS = mkdtempSync(join(tmpdir(), 'og-no-previews-'))

const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  cacheDir: mkdtempSync(join(tmpdir(), 'og-vite-')),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
})
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
  .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))

try {
  // 1. the house at night, rendered at 2x so the scaled-down picture is crisp
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
  page.on('pageerror', (e) => console.log(`og: page error: ${e.message}`))
  // the first load may reload while Vite optimizes dependencies, so load twice (as shots.mjs does)
  await page.goto(`${base}/?stage=plan`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.goto(`${base}/?stage=plan`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction(() => window.__sceneReady && window.__toyStore?.getState().phase === 'live', null, { timeout: 60000 })
  // the owner's house, never a sample: a fresh browser only has a plan when the dev draft or Convex answered
  if (!(await page.evaluate(() => !!window.__toyStore?.getState().plan))) {
    throw new Error("og: the owner's house did not load (no docs/local/house/my-house.plan.json and no VITE_CONVEX_URL); not writing a sample")
  }
  await page.evaluate((m) => window.__toyStore?.getState().seekParty(m), minute)
  // the seek replays the night and the house eases into the dark
  await page.waitForTimeout(8000)
  // the WebGL canvas alone (it keeps its drawing buffer): no HUD, no tags, no pins
  const scene = await page.evaluate(() => document.querySelector('[data-canvas-root] canvas')?.toDataURL('image/png'))
  await page.close()
  if (!scene) throw new Error('og: no canvas found')

  // 2. the picture with the wordmark and the one line, drawn by the same browser so no image library is needed
  const file = (p) => readFileSync(join(root, p)).toString('base64')
  const fredoka = file('node_modules/@fontsource/fredoka/files/fredoka-latin-600-normal.woff2')
  const nunito = file('node_modules/@fontsource-variable/nunito/files/nunito-latin-wght-normal.woff2')
  const mark = file('src/assets/brand/mark.png')
  const card = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
  await card.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: 'Fredoka'; font-weight: 600; src: url(data:font/woff2;base64,${fredoka}) format('woff2'); }
    @font-face { font-family: 'Nunito Variable'; font-weight: 200 1000; src: url(data:font/woff2;base64,${nunito}) format('woff2-variations'); }
    html, body { margin: 0; width: ${W}px; height: ${H}px; overflow: hidden; background: #1c0f1a; }
    .scene { position: absolute; inset: 0; width: ${W}px; height: ${H}px; object-fit: cover; }
    /* a plum shade under the words so they read over any part of the house */
    .shade { position: absolute; inset: 0; background: linear-gradient(90deg, rgba(28, 15, 26, .92) 0%, rgba(28, 15, 26, .72) 34%, rgba(28, 15, 26, 0) 62%); }
    .words { position: absolute; left: 64px; bottom: 64px; width: 540px; color: #ffe3cf; }
    .brand { display: flex; align-items: center; gap: 14px; }
    .brand img { width: 88px; height: 88px; }
    .name { font-family: 'Fredoka', sans-serif; font-weight: 600; font-size: 76px; line-height: 1; letter-spacing: -.01em; }
    .sim { color: #cfbaff; }
    .line { margin: 22px 0 0; font-family: 'Nunito Variable', sans-serif; font-weight: 800; font-size: 32px; line-height: 1.2; }
  </style></head><body>
    <img class="scene" src="${scene}" alt="">
    <div class="shade"></div>
    <div class="words">
      <div class="brand"><img src="data:image/png;base64,${mark}" alt=""><span class="name">Party<span class="sim">Sim</span></span></div>
      <p class="line">Your party invite is a horror movie trailer set in your real house.</p>
    </div>
  </body></html>`)
  await card.evaluate(() => document.fonts.ready)
  await card.screenshot({ path: out, type: 'jpeg', quality: 85, clip: { x: 0, y: 0, width: W, height: H } })
  await card.close()
  console.log(out)
} finally {
  await browser.close()
  await server.close()
}
```
2. `index.html`. Find:
```html
    <title>PartySim</title>
```
Replace with:
```html
    <title>PartySim</title>
    <!-- the link preview (iMessage, WhatsApp, Slack): one static picture and line for every link, host or guest; the picture is
         public/og.jpg, made by scripts/og-image.mjs. The image URL must be absolute, so it names the live site. -->
    <meta name="description" content="Your party invite is a horror movie trailer set in your real house." />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="PartySim" />
    <meta property="og:title" content="PartySim" />
    <meta property="og:description" content="Your party invite is a horror movie trailer set in your real house." />
    <meta property="og:image" content="https://hauntplan-kiro.netlify.app/og.jpg" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="A toy house at night, guests in costume in the yard, and the PartySim name." />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="PartySim" />
    <meta name="twitter:description" content="Your party invite is a horror movie trailer set in your real house." />
    <meta name="twitter:image" content="https://hauntplan-kiro.netlify.app/og.jpg" />
```
3. `docs/FEATURES.md`. Find (the end of line 336):
```md
The page seeks the party to 10:30 pm about 2 s after the scene is ready.
```
Replace with:
```md
The page seeks the party to 10:30 pm about 2 s after the scene is ready.
- **Link preview:** a pasted link (host or guest) unfurls with one static picture, `public/og.jpg` (1200x630: the owner's house at 10:30 pm with the wordmark and the line), and the line "Your party invite is a horror movie trailer set in your real house." The tags are in `index.html` and name the live site in the image URL. `node scripts/og-image.mjs` re-makes the picture (dev Vite in-process, photo previews switched off, the canvas alone with no HUD); `--minute` and `--out` change the moment and the file. No per-guest picture: there is no server to make one.
```
4. Make the picture. Run exactly: `node scripts/og-image.mjs`. It prints the path of `public/og.jpg` and takes about 15 s. Then `git add public/og.jpg scripts/og-image.mjs`.
- **Check:** `npm run check` passes (its lint covers `scripts/`, so the new script is linted too). Then:
  - `grep -o 'property="og:[a-z:_]*"\|name="twitter:[a-z]*"\|name="description"' dist/index.html | wc -l` prints `14`.
  - `grep -c 'https://hauntplan-kiro.netlify.app/og.jpg' dist/index.html` prints `2`.
  - `ls -l dist/og.jpg` shows about 112000 bytes (two dry runs made 112159 and 112205; the fire and the guests move a little between runs).
  - `sips -g pixelWidth -g pixelHeight public/og.jpg` prints `pixelWidth: 1200` and `pixelHeight: 630`.
  - Copy it for the record: `mkdir -p docs/local/evidence/link-preview && cp public/og.jpg docs/local/evidence/link-preview/og.jpg`. Open it and check:
    - the owner's house at night fills the right two thirds: lit windows, string lights, the fire pit, guests in costume in the yard.
    - bottom left: the house mark, "PartySim" ("Party" in cream, "Sim" in lavender) and, on two lines, "Your party invite is a horror movie trailer set in your real house."
    - no HUD: no pills, no rail, no timeline, no room or event tags, no camera-shaped photo pins, no guest names.
    - no photo of a real house anywhere, no address.
- **Watch out:**
  - The file is `og.jpg`, not `og.png`: the same picture as PNG is about 770 KB, and some chat apps skip a large preview image. Keep `type: 'jpeg', quality: 85`.
  - The script must show the owner's house, never a sample. It throws "the owner's house did not load" when neither `docs/local/house/my-house.plan.json` (linked into a lane by `npm run lane`) nor `VITE_CONVEX_URL` in `.env.local` answered. If that happens, stop (see below); never edit the check out.
  - The guests stand where the seeded night puts them at minute 150, so a re-run gives the same picture. Do not change `--minute` without a reason in the report.
  - One picture for every guest. Do not add the guest's name, a date or a per-guest image: there is no server to make one, and a crawler never runs the app's script.
  - The image URL is absolute (crawlers need it) and names `hauntplan-kiro.netlify.app`, the README's live site. A link shared from `hauntplan-kiro.pages.dev` still shows the same picture from Netlify.
  - The words in the picture use the brand's colours as hex (`#ffe3cf` cream, `#cfbaff` lavender, `#1c0f1a` plum): the picture is a static file, not app CSS, so the tokens in `src/index.css` cannot reach it. No orange in it.
  - Never start a dev server by hand; the script runs its own and closes it.
- **Do not touch:** the loader `<style>` and `#boot` markup in `index.html`, `<title>`, the favicon line, `vite.config.ts`, `netlify.toml`, anything in `src/`.
- **Stop and set the row to `blocked` if:** the script throws "the owner's house did not load"; `node_modules/playwright-core/index.mjs` is missing; the picture shows a HUD pill, a photo pin, a real photo or a sample house; or `npm run check` fails on `scripts/og-image.mjs`.
- **Done when:** `dist/index.html` carries the 14 tags with the absolute `og.jpg` URL, and `public/og.jpg` is 1200x630 and shows the owner's house at night with the wordmark and the line.
- **Report:** row id `link-preview`; lane `lane/link-preview`; commit hash; the `wc -l` and `ls -l dist/og.jpg` lines; evidence `docs/local/evidence/link-preview/og.jpg`; not verified: a real unfurl in iMessage, WhatsApp or Slack (it needs the change deployed; after the deploy, paste `https://hauntplan-kiro.netlify.app/?invite=1&to=Mabel` into a chat to see it).
