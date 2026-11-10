# ros-print-2: one printed rules card per game
- **Why:** the printout includes a rules card per game to tape to the table.
- **Size:** M · **After:** ros-print-1 · **Overlaps lane:** none
- **Read first:**
  - `src/ui/RunOfShow.tsx`: the games import (on main `import { rulesOf, twistOf } from '../sim/games'`, line 7; ros-prep may have changed it to `import { twistOf } from '../sim/games'`); `import { detailOf, lightsSays, runOfShowText, whereWord } from '../sim/runOfShow'` (line 8); `import type { PartyEvent } from '../sim/types'` (line 9); `export function RunOfShow({ onDone }: { onDone: () => void }) {`; `const sorted = [...events].sort((a, b) => a.at - b.at)`; the end of the rows `</ol>` followed by `<div className="tl-fpop__row ros__foot">`; and `data-testid="ros-print"` from ros-print-1.
  - `src/sim/games.ts`: `export interface GameRules {` (about line 48) with `players: string`, `setup: string`, `steps: readonly [string, string, string]`, `twists: readonly Twist[]`, `supplies: readonly Supply[]`. `Supply` is `{ id, item: string, qty: string, twist?: string }`. `export const rulesOf = (e: { preset?: PresetId }) => ...` (returns the rules or `undefined`) and `export const twistOf = ...` (about lines 211-213). `Twist` is `{ id, name, text, fx? }`. Beer pong's supplies (about lines 76-78): `Party cups` / `40 cups`, `Ping pong balls` / `6 balls`, `Glow-in-the-dark balls` / `6 balls, for Blackout` (twist `blackout`).
  - `src/sim/types.ts` line 144: the default night's `{ ...fromPreset('beer-pong', 'ev-game', 75), twist: 'blackout' }`. `PARTY_START_MIN = 20 * 60`.
  - `src/sim/runOfShow.ts`: `detailOf(ev).runBy` ('' when the host runs it).
  - `src/ui/runofshow.css`: the `.ros__printhead { display: none; }` line and the `@media print {` line that ros-print-1 added.
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --tag cards --url "/?stage=plan&p=local" --click timeline-show --eval "(() => { for (const s of document.styleSheets) { let rules; try { rules = s.cssRules } catch (e) { continue } for (const r of rules) { if (r instanceof CSSMediaRule && r.media.mediaText === 'print') { const el = document.createElement('style'); el.textContent = Array.from(r.cssRules, (x) => x.cssText).join(' '); document.head.append(el) } } } document.querySelector('.ros__list').style.display = 'none' })()" --only before`
  `node scripts/shots.mjs --tag screen --url "/?stage=plan&p=local" --click timeline-show --only before`
- **Steps:**
  1. Run `grep -n 'ros-print' src/ui/RunOfShow.tsx` and `grep -n '@media print {' src/ui/runofshow.css`. If either prints nothing, stop (see Stop).
  2. `src/ui/RunOfShow.tsx`. Run `grep -n "from '../sim/games'" src/ui/RunOfShow.tsx`. Replace the one line it prints (whatever it reads now) with:
     ```tsx
     import { rulesOf, twistOf, type GameRules } from '../sim/games'
     ```
  3. `src/ui/RunOfShow.tsx`. Find:
     ```tsx
     export function RunOfShow({ onDone }: { onDone: () => void }) {
     ```
     Replace with:
     ```tsx
     /** a game's supplies for the twist in play, each with how many ("Party cups (40 cups)"), for the printed rules card */
     const suppliesWithQty = (ev: PartyEvent, rules: GameRules) =>
       rules.supplies
         .filter((s) => !s.twist || s.twist === ev.twist)
         .map((s) => (s.qty ? `${s.item} (${s.qty})` : s.item))
         .join(', ')

     export function RunOfShow({ onDone }: { onDone: () => void }) {
     ```
  4. `src/ui/RunOfShow.tsx`. Find:
     ```tsx
           </ol>
           <div className="tl-fpop__row ros__foot">
     ```
     Replace with:
     ```tsx
           </ol>
           <div className="ros__cards" data-testid="ros-cards">
             {sorted.map((ev) => {
               const rules = rulesOf(ev)
               if (!rules) return null
               const twist = twistOf(ev)
               return (
                 <article key={ev.id} className="ros__card">
                   <h3>{`${ev.label} · ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}`}</h3>
                   <p>
                     <b>Players:</b> {rules.players}
                   </p>
                   <p>
                     <b>Set up:</b> {rules.setup}
                   </p>
                   <ol>
                     {rules.steps.map((step) => (
                       <li key={step}>{step}</li>
                     ))}
                   </ol>
                   {twist && (
                     <p>
                       <b>{twist.name}:</b> {twist.text}
                     </p>
                   )}
                   <p>You need: {suppliesWithQty(ev, rules)}</p>
                   <p>Runs it: {detailOf(ev).runBy || 'the host'}</p>
                 </article>
               )
             })}
           </div>
           <div className="tl-fpop__row ros__foot">
     ```
  5. `src/ui/runofshow.css`. Find:
     ```css
     .ros__printhead { display: none; }
     ```
     Replace with:
     ```css
     .ros__printhead { display: none; }
     .ros__cards { display: none; }
     ```
  6. `src/ui/runofshow.css`. Find the line:
     ```css
     @media print {
     ```
     Replace it with (the first line is unchanged; the other five are new, inside the block):
     ```css
     @media print {
       .ros .ros__cards { display: block; break-before: page; }
       .ros .ros__card { break-inside: avoid; padding: 14pt 0; border-bottom: 1px dashed var(--pen); font-size: 11pt; }
       .ros .ros__card h3 { margin: 0 0 6pt; font-size: 15pt; }
       .ros .ros__card p { margin: 3pt 0; }
       .ros .ros__card ol { margin: 6pt 0; padding-left: 18pt; }
     ```
  7. Create `docs/local/evidence/ros-print-2/pdf.mjs` (gitignored, never committed) with exactly this text:
     ```js
     // Saves the run of show as the browser prints it, from this checkout: node docs/local/evidence/ros-print-2/pdf.mjs (run from the lane's root)
     import { mkdtempSync } from 'node:fs'
     import { tmpdir } from 'node:os'
     import { join } from 'node:path'
     import { pathToFileURL } from 'node:url'

     const root = process.cwd()
     const out = join(root, 'docs/local/evidence/ros-print-2/after.pdf')
     const { createServer } = await import(pathToFileURL(join(root, 'node_modules/vite/dist/node/index.js')).href)
     const { chromium } = await import(pathToFileURL(join(root, 'node_modules/playwright-core/index.mjs')).href)
     const server = await createServer({
       root,
       configFile: join(root, 'vite.config.ts'),
       cacheDir: mkdtempSync(join(tmpdir(), 'pdf-vite-')),
       logLevel: 'error',
       server: { host: '127.0.0.1', port: 5400, strictPort: false, hmr: false, fs: { strict: false } },
     })
     await server.listen()
     const base = server.resolvedUrls.local[0].replace(/\/$/, '')
     const browser = await chromium
       .launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] })
       .catch(() => chromium.launch({ args: ['--ignore-gpu-blocklist'] }))
     try {
       const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
       await page.goto(base + '/?stage=plan&p=local', { waitUntil: 'load', timeout: 120000 })
       await page.waitForTimeout(3000)
       await page.goto(base + '/?stage=plan&p=local', { waitUntil: 'load', timeout: 120000 })
       await page.waitForTimeout(8000)
       await page.locator('[data-testid="timeline-show"]').click({ timeout: 5000 })
       await page.waitForTimeout(1500)
       await page.emulateMedia({ media: 'print' })
       await page.pdf({ path: out, format: 'Letter', printBackground: true })
       console.log(out)
     } finally {
       await browser.close()
       await server.close()
     }
     ```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs --tag cards`
  - `node scripts/shots.mjs --tag screen`
  - `node docs/local/evidence/ros-print-2/pdf.mjs`
  - `node -e "const b = require('fs').readFileSync('docs/local/evidence/ros-print-2/after.pdf', 'latin1'); console.log((b.match(/\/Type\s*\/Page\b/g) || []).length)"`. It must print 2 or more.

  Open `docs/local/evidence/ros-print-2/compare-cards.png` and check:
  - The after half shows, under the date line, a card headed "Beer pong · 9:15 pm" (the default night: Beer pong at minute 75 from an 8 pm start).
  - The card has a "Players:" line, a "Set up:" line, three numbered steps and "Blackout:" with its rule.
  - It shows "You need: Party cups (40 cups), Ping pong balls (6 balls), Glow-in-the-dark balls (6 balls, for Blackout)" and "Runs it: the host".
  Then open `compare-screen.png`: the after half looks the same as the before half, with no cards on screen.
- **Watch out:**
  - This row needs ros-print-1 merged to main. On today's main, step 1 finds no `ros-print` and no `@media print {`, and you must stop. That is expected, not a brief error.
  - Corrected: the original brief pointed at `needsOf` "lines 21-28" for the supply filter. ros-prep may have moved that into `src/shop/prep.ts`. This brief writes its own `suppliesWithQty` and anchors it on `export function RunOfShow(`, so it works either way. Do not edit `needsOf` or `suppliesOf`.
  - Step 2 replaces the games import whatever it reads now, because ros-prep may have dropped `rulesOf` from it. `GameRules` is a type, so it must be written `type GameRules` inside the braces (`verbatimModuleSyntax`). `detailOf`, `formatClock` and `PartyEvent` are already imported in this file.
  - `.ros__cards` must stay `display: none` on screen. In print it is `display: block` with `break-before: page`, which only works because ros-print-1 makes `.tl-fpop.ros` `display: block` in print. The cards screenshot hides `.ros__list` in the eval only so the cards fit in the frame. Do not hide it in the CSS.
  - `docs/local/` is gitignored. `pdf.mjs` and the PDF stay out of the commit.
- **Do not touch:** `src/sim/games.ts`, `src/sim/runOfShow.ts`, the rows of the sheet, the screen look; no images.
- **Stop and set the row to `blocked` if:** `ros-print` is not in `src/ui/RunOfShow.tsx` or `@media print {` is not in `src/ui/runofshow.css`; a "find" snippet is not in the file even after a grep; the page count prints 1 (say so: the card did not break to page 2); the count prints 0 (say so, open `after.pdf` with your file reader if you can, and report what page 2 shows).
- **Done when:** with print media emulated after `timeline-show`, `docs/local/evidence/ros-print-2/after.pdf` has a second page with a Beer pong card listing numbered steps and supplies, and the normal 1440x900 screen shows no cards.
- **Report:** ros-print-2 · lane/ros-print-2 · <commit sha> · docs/local/evidence/ros-print-2/ (compare-cards.png, compare-screen.png, after.pdf, the page count printed) · not verified: a real printer, or a night with more than one game.
