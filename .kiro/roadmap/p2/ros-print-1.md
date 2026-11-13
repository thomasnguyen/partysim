# ros-print-1: a Print button and a paper sheet
- **Why:** the host prints the run of show for the fridge door.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/RunOfShow.tsx`: the import `import { clockLabel, dateLabel, formatClock } from '../sim/clock'` (line 6); `const startMin = useToy((s) => s.party.startMin)` and `const date = useToy((s) => s.party.date)` (lines 33-34); the root `<div className="tl-fpop ros" role="dialog" aria-label="Run of show" data-testid="run-of-show">` followed by `<div className="tl-fpop__title">` (lines 54-55); the foot `<div className="tl-fpop__row ros__foot">` followed by `<span className="tl-fpop__hint">Guests see the same night under Tonight on the invite.</span>` (lines 112-113).
  - `src/ui/runofshow.css`: the whole file (66 lines). The panel is `.tl-fpop.ros` (`max-height: calc(100vh - 190px)`). The list is `.ros__list` (it scrolls, and its rail is `.ros__list::before`). Rows are `.ros__row`, with the time cell `.ros__row time`. The doors dot is `.ros__dot::before`, the glyph button `.ros__glyph`, and the cues line `.ros__text .ros__cues`. The last block is `@media (prefers-reduced-motion: reduce) {` with `  .ros__row, .ros__copy.is-copied { animation: none; }`.
  - `src/ui/Timeline.tsx` and `src/ui/timeline.css`, read only. On desktop the sheet sits in `span.tl-fwrap` (`position: relative`) inside `div.tl__acts`, then `div.tl__bar` (relative, `backdrop-filter: blur(12px)`), `div.tl` (absolute) and `div.hud` (fixed, in `src/index.css`). `Timeline.tsx` imports `./RunOfShow` (line 10) before `./timeline.css` (line 21), so timeline.css comes later in the page's CSS.
  - `src/index.css` line 27: `--pen: #4a2640;` (the ink). `.tl-fpop__ghost` is in `src/ui/timeline.css` (about line 338).
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --url "/?stage=plan&p=local" --click timeline-show --eval "(() => { for (const s of document.styleSheets) { let rules; try { rules = s.cssRules } catch (e) { continue } for (const r of rules) { if (r instanceof CSSMediaRule && r.media.mediaText === 'print') { const el = document.createElement('style'); el.textContent = Array.from(r.cssRules, (x) => x.cssText).join(' '); document.head.append(el) } } } })()" --only before`
  `node scripts/shots.mjs --tag screen --url "/?stage=plan&p=local" --click timeline-show --only before`
- **Steps:**
  1. `src/ui/RunOfShow.tsx`. Find:
     ```tsx
         <div className="tl-fpop ros" role="dialog" aria-label="Run of show" data-testid="run-of-show">
           <div className="tl-fpop__title">
     ```
     Replace with:
     ```tsx
         <div className="tl-fpop ros" role="dialog" aria-label="Run of show" data-testid="run-of-show">
           <p className="ros__printhead">
             {dateLabel(date)} · doors open {formatClock(startMin, { minutes: 'nonzero' })}
           </p>
           <div className="tl-fpop__title">
     ```
  2. `src/ui/RunOfShow.tsx`. Find:
     ```tsx
           <div className="tl-fpop__row ros__foot">
             <span className="tl-fpop__hint">Guests see the same night under Tonight on the invite.</span>
     ```
     Replace with:
     ```tsx
           <div className="tl-fpop__row ros__foot">
             <span className="tl-fpop__hint">Guests see the same night under Tonight on the invite.</span>
             <button type="button" className="tl-fpop__ghost ros__print" onClick={() => window.print()} data-testid="ros-print">
               Print
             </button>
     ```
  3. `src/ui/runofshow.css`. Find the last block of the file:
     ```css
     @media (prefers-reduced-motion: reduce) {
       .ros__row, .ros__copy.is-copied { animation: none; }
     }
     ```
     Replace with (the first three lines are unchanged; the rest is new, at the end of the file):
     ```css
     @media (prefers-reduced-motion: reduce) {
       .ros__row, .ros__copy.is-copied { animation: none; }
     }
     /* on paper (Print): only this sheet, dark ink on white, the night's date on top, no buttons. The sheet's ancestors lose
        their position, transform and backdrop-filter in print, or the printed sheet would stay pinned inside the timeline bar.
        Their selectors carry .hud because timeline.css loads after this file and would win a tie */
     .ros__printhead { display: none; }
     .ros__print { flex: none; }
     @media print {
       html, body, #root { height: auto; overflow: visible; background: #fff; }
       body * { visibility: hidden; }
       .ros, .ros * { visibility: visible; }
       body .hud, .hud .tl, .hud .tl__bar, .hud .tl__acts, .hud .tl__foot, .hud .tl-fwrap { position: static; transform: none; filter: none; backdrop-filter: none; -webkit-backdrop-filter: none; animation: none; }
       .tl-fpop.ros {
         position: absolute; left: 0; top: 0; right: auto; bottom: auto; display: block; width: 100%; max-height: none; overflow: visible; padding: 0;
         background: #fff; color: var(--pen); box-shadow: none; animation: none;
       }
       .tl-fpop.ros * { color: var(--pen); background: none; box-shadow: none; animation: none; }
       .tl-fpop.ros > * + * { margin-top: 10pt; }
       .ros .ros__printhead { display: block; margin: 0 0 12pt; font-size: 16pt; font-weight: 800; }
       .ros .ros__list { --rail: 96px; overflow: visible; max-height: none; }
       .ros .ros__list::before { display: none; }
       .ros .ros__dot::before { background: var(--pen); box-shadow: none; }
       .ros .ros__row { break-inside: avoid; }
       .ros .ros__row.is-done { opacity: 1; }
       .tl-fpop.ros .ros__row time { font-size: 14pt; font-weight: 800; color: var(--pen); }
       .tl-fpop.ros .ros__row .ros__glyph { color: var(--pen); background: none; box-shadow: none; }
       .tl-fpop.ros .ros__row .ros__text small, .tl-fpop.ros .ros__row .ros__text b em { color: var(--pen); }
       .ros .ros__text .ros__cues { white-space: normal; text-wrap: pretty; }
       .ros .ros__foot, .ros .ros__fold, .ros .ros__prep { display: none; }
     }
     ```
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag screen`. Open `docs/local/evidence/ros-print-1/compare.png` and check:
  - The after half is a white page with only the run of show in dark plum ink, starting at the top-left.
  - The first line is the date and "doors open 8 pm" (or the night's start), large and bold.
  - Each row's time is large and bold, and no Print or Copy button shows.
  - Nothing of the house, the timeline bar or the HUD shows.
  Then open `docs/local/evidence/ros-print-1/compare-screen.png`: the after half matches the before half except for a "Print" button left of "Copy as text" in the sheet's foot.
- **Watch out:**
  - Corrected: `scripts/shots.mjs` cannot emulate print media (there is no `page.emulateMedia`). The `--eval` above copies every `@media print` rule into a plain `<style>` tag, so the screenshot shows the print look. Use it exactly as written.
  - Corrected: the reset of the ancestors now reads `body .hud, .hud .tl, .hud .tl__bar, ...` instead of `.hud, .tl, .tl__bar, ...`. `timeline.css` loads after `runofshow.css` and sets `position: relative` on `.tl__bar` and `.tl-fwrap`. With equal specificity, timeline.css would win on a real printer, even though the simulated screenshot (its rules appended last) would look right. Keep the selectors as given.
  - Corrected: the original print CSS used `.ros` with `position: fixed`. Fixed repeats on every printed page, and `.tl-fpop.ros` (two classes) beats `.ros` on `max-height`. The rules use `position: absolute` and `.tl-fpop.ros`. The Print button uses `tl-fpop__ghost ros__print`, not the `ros__copy` class, which carries icon and squash styles.
  - Checked: `.ros__list`, `.ros__dot`, `.ros__glyph`, `.ros__text .ros__cues`, `.ros__row time` and `.ros__row.is-done` all exist in today's `runofshow.css`. The `.ros__fold` / `.ros__prep` selectors are for ros-prep's checklist. They match nothing until that row lands, which is harmless.
  - `dateLabel`, `formatClock`, `date` and `startMin` are already imported or read in this component. Add no import.
- **Do not touch:** the sheet's screen look (no rule outside `@media print` changes, except the two new `display: none` and `flex: none` lines), `src/sim/runOfShow.ts`, `src/ui/Timeline.tsx`, `src/ui/timeline.css`, the "Copy as text" output.
- **Stop and set the row to `blocked` if:** a "find" snippet is not in the file even after a grep; in `compare.png` the after half still shows the sheet cut off, offset or inside the bar (report it with the picture instead of trying other CSS); the build needs another file.
- **Done when:** with print rules applied after `timeline-show`, a 1440x900 screenshot shows only the run of show, dark ink on white, with the date header on top and no buttons, and the normal screen view differs only by the new `ros-print` button.
- **Report:** ros-print-1 · lane/ros-print-1 · <commit sha> · docs/local/evidence/ros-print-1/ (compare.png, compare-screen.png) · not verified: a real print dialog or paper. Print was simulated by copying the `@media print` rules.
