# touch-icon: the little house on a phone's home screen and bookmarks
- **Why:** a guest who adds the invite to their iPhone's home screen, or saves it as a favourite, gets a screenshot or a grey letter today: `index.html` has a 64 px favicon and the night `theme-color`, but no `apple-touch-icon`, and `public/` has none (iOS also asks `/apple-touch-icon.png` on its own and gets a 404). One 180 px picture of the brand mark on the loader's plum fixes it.
- **Size:** S · **After:** none · **Overlaps lane:** `link-preview` edits the same `<head>` (it adds lines after `<title>`); this brief adds one line after `theme-color`, so the two merge without a conflict.
- **Read first:**
  - `index.html` lines 4-8: `<meta charset="UTF-8" />`, the viewport, `<link rel="icon" type="image/png" href="/src/assets/brand/favicon.png" />` (line 6), `<meta name="theme-color" content="#1c0f1a" />` (line 7), `<title>PartySim</title>` (line 8). The favicon and the theme colour are already right; leave them.
  - `index.html` `<style>`: `html, body { ... background: radial-gradient(70% 80% at 56% 52%, #3a1c30 0%, #2a1526 40%, #1c0f1a 100%) #1c0f1a; }`, the loader's plum, which the icon's ground copies.
  - `src/assets/brand/mark.png` (256 x 256, transparent): the clay haunted house with the hooked purple roof. `src/assets/brand/README.md` says what it is.
  - `public/` holds only `samples/` today. Vite copies `public/` to the root of `dist/`, so `public/apple-touch-icon.png` is served at `/apple-touch-icon.png` in dev and on the live site.
- **Before you change code, record the before:** `npm run build && grep -c 'apple-touch-icon' dist/index.html; ls dist/apple-touch-icon.png` prints `0` and "No such file or directory".
- **Steps:**
1. Make the picture. Save this throwaway script as `/tmp/touch-icon/make.mjs` (never in the repo):
```js
// Throwaway (not part of the repo): the home screen icon, public/apple-touch-icon.png. The brand mark on the loader's plum, 180 x 180,
// opaque (iOS paints a transparent corner black) and with room round the house (iOS rounds the corners).
//   node /tmp/touch-icon/make.mjs            run from the repo root; writes public/apple-touch-icon.png
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const root = resolve('.')
const out = join(root, 'public/apple-touch-icon.png')
const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const mark = readFileSync(join(root, 'src/assets/brand/mark.png')).toString('base64')
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  const page = await browser.newPage({ viewport: { width: 180, height: 180 }, deviceScaleFactor: 1 })
  await page.setContent(`<!doctype html><html><head><style>
    html, body { margin: 0; width: 180px; height: 180px; overflow: hidden; }
    /* the loader's ground (index.html): plum pool to plum deep */
    body { background: radial-gradient(70% 70% at 50% 46%, #3a1c30 0%, #2a1526 55%, #1c0f1a 100%) #1c0f1a; }
    img { position: absolute; left: 16px; top: 12px; width: 148px; height: 148px; }
  </style></head><body><img src="data:image/png;base64,${mark}" alt=""></body></html>`)
  await page.evaluate(() => document.querySelector('img')?.decode())
  await page.screenshot({ path: out, type: 'png', omitBackground: false })
  console.log(out)
} finally {
  await browser.close()
}
```
Run exactly `node /tmp/touch-icon/make.mjs` from the repo root. It prints the path of `public/apple-touch-icon.png` (about 32 KB). Then `git add public/apple-touch-icon.png`.
2. `index.html`. Find:
```html
    <meta name="theme-color" content="#1c0f1a" />
```
Replace with:
```html
    <meta name="theme-color" content="#1c0f1a" />
    <!-- the home screen and bookmark icon on a phone: the mark on the loader's plum, 180 px, opaque (public/apple-touch-icon.png) -->
    <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
```
- **Check:** `npm run check` passes. Then:
  - `grep -c 'rel="apple-touch-icon" href="/apple-touch-icon.png"' dist/index.html` prints `1`.
  - `ls -l dist/apple-touch-icon.png` shows the file (about 32000 bytes).
  - `sips -g pixelWidth -g pixelHeight -g hasAlpha public/apple-touch-icon.png` prints `pixelWidth: 180`, `pixelHeight: 180` and `hasAlpha: no`.
  - For the record, a 3x copy: `mkdir -p docs/local/evidence/touch-icon && sips -z 540 540 public/apple-touch-icon.png --out docs/local/evidence/touch-icon/icon-3x.png`. Open it and check:
    - the clay house with the purple hooked roof, the pennant and the lit door, whole, centred, with plum on every side and the roof's hook clear of the top-right corner.
    - the ground is dark plum all the way to the edges, lighter in the middle; no white, no black, no checkerboard, no orange fill.
  - unchanged: `git status --short` lists only ` M index.html` and `A  public/apple-touch-icon.png`; `git diff --stat` shows `index.html | 2 ++`; the favicon line and `theme-color` are as they were.
- **Watch out:**
  - The picture must be opaque: iOS paints transparent pixels black. Keep `omitBackground: false` and the `body` background.
  - The href is `/apple-touch-icon.png` (root, the `public/` copy), not `/src/assets/...`: iOS also fetches that root path by itself, so it must exist there.
  - No `sizes` attribute is needed for a single 180 px icon. Do not add a web app manifest or `apple-mobile-web-app-capable`: the page is a link, not an installed app.
  - The script uses only `playwright-core` from `node_modules` (no new package) and stays in `/tmp`.
- **Do not touch:** the favicon `<link rel="icon" ...>` line, `<meta name="theme-color" ...>`, `<title>`, any og/twitter meta (the `link-preview` row), the loader `<style>` and `#boot` markup, `src/assets/brand/*`, `vite.config.ts`.
- **Stop and set the row to `blocked` if:** `src/assets/brand/mark.png` is missing; the theme-color line is not found exactly once (`grep -cF '<meta name="theme-color" content="#1c0f1a" />' index.html` prints 1); `node_modules/playwright-core/index.mjs` is missing; or `sips` reports `hasAlpha: yes`.
- **Done when:** `dist/index.html` links `/apple-touch-icon.png`, and `dist/apple-touch-icon.png` is a 180 x 180 opaque picture of the mark on plum.
- **Report:** row id `touch-icon`; lane `lane/touch-icon`; commit hash; the `sips` and `ls -l dist/apple-touch-icon.png` lines; evidence `docs/local/evidence/touch-icon/icon-3x.png`; not verified: a real iPhone home screen or Android shortcut (add the live link to a home screen after the deploy).
