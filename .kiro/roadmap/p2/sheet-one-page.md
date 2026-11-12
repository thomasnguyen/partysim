# sheet-one-page: the printed setup sheet fits on one page
- **Why:** the host prints one sheet for party day; with every yard prop placed it runs to two US Letter pages and page 1 ends in the middle of the shopping list.
- **Size:** M (8 CSS lines and a 50-line check script) · **After:** none · **Overlaps lane:** none (sheet-pins-apart and sheet-title-nowrap edit `src/ui/SetupSheet.tsx`, not this file)
- **Read first:**
  - `src/ui/setupSheet.css`: `@page { size: auto; margin: .5in; }` (line 79) and the `@media print {` block (lines 80-99). Its last rule is `  .sheet__table td, .sheet__shop li { border-color: #999; }` (line 98), then the closing `}` (line 99). The screen rules this brief tightens for print only: `.sheet h2 { margin: 16px 0 6px; ... }` (line 24), `.sheet__mapwrap { ... margin-top: 12px; ... }` (line 29), `.sheet__legend li { ... padding: 4px 0; ... }` (line 51), `.sheet__table td { padding: 4px 6px 4px 0; ... }` (line 60), `.sheet__shop li { ... padding: 4px 0; ... break-inside: avoid; }` (line 65), `.sheet__foot { margin-top: 14px; ... }` (line 72).
  - `src/ui/SetupSheet.tsx` (read only): the shopping list is `<ul className="sheet__shop" data-testid="setup-sheet-shop">` (line 255), one `<li>` per line.
  - `scripts/shots.mjs` (read only): how it runs Vite inside the script and loads playwright-core. The new `scripts/sheet-pdf.mjs` copies that pattern.
  - Dev globals (`docs/FEATURES.md`, "Dev globals for scripts"): `__music.addSpeaker()`, `__music.addBar()`, `__music.addFood()`, and `__toyStore.getState().addYardProp(kind, x, y, yaw, length)` for path lights and the fog machine. All five work on the `/?sheet=1` boot.
- **Before you change code, shoot the before (the screen view, which must not change):** `node scripts/shots.mjs --url "/?sheet=1" --eval "__music.addSpeaker(); __music.addBar(); __music.addFood(); __toyStore.getState().addYardProp('pathlights', 1.6, -1.4, Math.PI, 4); __toyStore.getState().addYardProp('fogmachine', 1.2, -1.4)" --only before`
- **Steps:**
1. Create the new file `scripts/sheet-pdf.mjs` with exactly this content:
```js
#!/usr/bin/env node
// The setup sheet as the printer sees it: Vite runs inside this script, the page boots `/?sheet=1`, the steps run,
// then print media is emulated and the sheet is saved as a US Letter PDF. Prints how many pages it took.
//   node scripts/sheet-pdf.mjs --name sheet-one-page --eval "__music.addSpeaker()"
// Writes docs/local/evidence/<name>/sheet.pdf and print.png (the print layout at the page's 7.5 in width).
import { mkdirSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const one = (n) => args[args.indexOf(n) + 1]
const root = resolve(import.meta.dirname, '..')
const out = join(root, 'docs/local/evidence', args.includes('--name') ? one('--name') : 'sheet-pdf')
mkdirSync(out, { recursive: true })
const evals = args.flatMap((a, i) => (a === '--eval' && args[i + 1] ? [args[i + 1]] : []))

const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
const server = await createServer({
  root,
  configFile: join(root, 'vite.config.ts'),
  cacheDir: mkdtempSync(join(tmpdir(), 'sheet-pdf-vite-')),
  logLevel: 'error',
  server: { host: '127.0.0.1', port: 5300, strictPort: false, hmr: false, fs: { strict: false } },
})
await server.listen()
const base = server.resolvedUrls.local[0].replace(/\/$/, '')
const browser = await chromium.launch({ channel: 'chrome' }).catch(() => chromium.launch())
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.on('pageerror', (e) => console.log(`page error: ${e.message}`))
  // twice: the first load may reload while Vite optimizes dependencies
  await page.goto(`${base}/?sheet=1`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(3000)
  await page.goto(`${base}/?sheet=1`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForTimeout(8000)
  for (const js of evals) await page.evaluate(js)
  await page.waitForTimeout(1500)
  await page.emulateMedia({ media: 'print' })
  const pdf = await page.pdf({ path: join(out, 'sheet.pdf'), format: 'Letter', preferCSSPageSize: true })
  // Letter less the sheet's .5 in margins is 7.5 x 10 in: 720 x 960 css px
  await page.setViewportSize({ width: 720, height: 960 })
  await page.screenshot({ path: join(out, 'print.png'), fullPage: true })
  const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
  console.log(`sheet-pdf: ${pages} page${pages === 1 ? '' : 's'} · ${join(out, 'sheet.pdf')} · ${join(out, 'print.png')}`)
} finally {
  await browser.close()
  await server.close()
}
```
Then run it once on the unchanged CSS to record the problem:
`node scripts/sheet-pdf.mjs --name sheet-one-page-before --eval "__music.addSpeaker(); __music.addBar(); __music.addFood(); __toyStore.getState().addYardProp('pathlights', 1.6, -1.4, Math.PI, 4); __toyStore.getState().addYardProp('fogmachine', 1.2, -1.4)"`
It must print `sheet-pdf: 2 pages ...`. If it prints `1 page`, stop (see below).
2. `src/ui/setupSheet.css`. Find:
```css
  .sheet__table td, .sheet__shop li { border-color: #999; }
}
```
Replace with:
```css
  .sheet__table td, .sheet__shop li { border-color: #999; }
  /* one sheet of paper with every yard prop placed: tighter rows, and the shopping list in two columns */
  .sheet h2 { margin: 10px 0 4px; }
  .sheet__mapwrap { margin-top: 8px; }
  .sheet__legend li { padding: 2px 0; }
  .sheet__table td { padding: 2px 6px 2px 0; }
  .sheet__shop { columns: 2; column-gap: 24px; }
  .sheet__shop li { padding: 2px 0; }
  .sheet__foot { margin-top: 8px; }
}
```
- **Check:** `npm run check` passes and `npm run unused` reports nothing new. Then:
  1. `node scripts/sheet-pdf.mjs --name sheet-one-page --eval "__music.addSpeaker(); __music.addBar(); __music.addFood(); __toyStore.getState().addYardProp('pathlights', 1.6, -1.4, Math.PI, 4); __toyStore.getState().addYardProp('fogmachine', 1.2, -1.4)"` must print `sheet-pdf: 1 page ...`.
  2. Open `docs/local/evidence/sheet-one-page/print.png` (the print layout, 720 px wide) and check:
     - the whole sheet is on it: title, map with pins 1 to 14, "Set up before doors" (8 rows), "Where it happens" (6 rows), Run of show (Doors open plus 6 rows), Shopping list, the Total line, "Prices checked ...", and the "Illustrative plan from PartySim" footer.
     - the shopping list is in two columns, each line with its tick box on the left and "about $N" on the right; a long name may wrap to a second line inside its column.
     - black ink on white, no Back or Print button.
  3. `node scripts/shots.mjs` (re-runs the saved before settings for the after) and open `docs/local/evidence/sheet-one-page/compare.png`:
     - unchanged: the on-screen sheet looks the same before and after (row spacing, one-column shopping list, map). Every new rule is inside `@media print`.
- **Watch out:**
  - Every new rule goes inside the existing `@media print { ... }` block, before its closing `}`. Nothing outside it changes; the screen view must stay identical.
  - `.sheet__shop li` already has `break-inside: avoid` (line 65), which keeps a line whole inside a column. Do not remove it.
  - The page count comes from counting `/Type /Page` objects in the PDF bytes; it matched the real page count (2 before, 1 after) in the dry run. Do not change the counting line.
  - The dry run of this brief left about 100 px (1 in) of room at the foot of the page. A look applied on top of every yard prop adds many shopping lines and may still run to two pages; that case is not part of this row.
  - `docs/local/` is gitignored; the evidence files are not committed. `scripts/sheet-pdf.mjs` is committed (knip already treats `scripts/*.mjs` as entries).
- **Do not touch:** `src/ui/SetupSheet.tsx`, the screen rules above line 79 in `src/ui/setupSheet.css`, the `@page` rule, `scripts/shots.mjs`.
- **Stop and set the row to `blocked` if:** the line `  .sheet__table td, .sheet__shop li { border-color: #999; }` is not in `src/ui/setupSheet.css` (`grep -n "border-color: #999" src/ui/setupSheet.css`); step 1's run already prints `1 page`; or after step 2 the PDF is still 2 pages (report the print.png and stop; do not shrink the map or the type further).
- **Done when:** `node scripts/sheet-pdf.mjs --name sheet-one-page --eval "..."` prints `1 page` with every yard prop placed, and the on-screen sheet is unchanged.
- **Report:** row id `sheet-one-page`; lane `lane/sheet-one-page`; commit hash; the two `sheet-pdf:` lines (before 2 pages, after 1 page); evidence `docs/local/evidence/sheet-one-page/` (print.png, sheet.pdf, compare.png) and `docs/local/evidence/sheet-one-page-before/`; not verified: A4 paper, and a look applied on top of every yard prop.
