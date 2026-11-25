# phone-decor-fit: on a phone the Decor tray stops above the timeline and scrolls
- **Why:** on a phone the Decor tray stacks its four rows (room toys, yard things, scares, lights) under the rail and runs down over the timeline: at 390x844 its bottom is at y 722 while the timeline starts at y 710, so the tray's last row covers the playhead's time chip ("8:07 pm"). On a phone with the browser's bars showing (about 700 px tall) it covers half the timeline. The Events tray already has a height cap on a phone (`--lib-max`); the Decor tray has none.
- **Size:** S · **After:** none · **Overlaps lane:** phone-tray-nibs (same file `src/ui/rail.css`, other lines in the same phone block; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 390x844, click `rail-decor`: `tray-decor` spans y 188-722, `timeline` y 710-834; "Pick a light, then sweep it across rooms." sits on the time chip. At 390x700 the tray still ends at y 722 and the timeline starts at y 566.
- **Read first:**
  - `src/ui/rail.css` lines 144-149, inside `@media (max-width: 720px)` (line 131):
    ```css
      /* the decor tray's two halves stack on a phone */
      .tray--decor { grid-template-columns: auto; grid-template-rows: none; row-gap: 8px; width: auto; }
      .tray__half, .tray__rule { grid-row: auto; }
      .tray__half { grid-template-rows: none; }
      .tray__rule { width: auto; height: 1px; margin: 0 6px; }
    ```
  - `src/ui/rail.css` line 132 (read only): the rail sits at `top: calc(var(--pad) + 96px)` (y 112) and is 66 px tall, and the tray opens 10 px under it (y 188). The phone timeline is 134 px tall from the bottom of the screen. So the room for the tray is `100svh - 188px - 150px` (16 px clear of the timeline, past its time chip).
  - `src/ui/rail.css` line 139 (read only): `.tray::before { left: 36px; top: -6px; }`, the nib above the tray's top edge. A scrolling box clips anything outside it, so the nib has to go on this tray; the Decor tile already wears the orange underline that marks the open tray (`.rail__tile.open::after`, line 137).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --phone --click rail-decor --focus timeline --note "the Decor tray ends above the timeline; the time chip shows whole" --only before`
- **Steps:**
1. `src/ui/rail.css`. Find:
```css
  .tray--decor { grid-template-columns: auto; grid-template-rows: none; row-gap: 8px; width: auto; }
```
Replace with:
```css
  .tray--decor { grid-template-columns: auto; grid-template-rows: none; row-gap: 8px; width: auto; }
  /* its four rows are taller than the space between the rail and the timeline: the tray scrolls inside that space.
     Scrolling clips the nib, so it goes; the Decor tile's underline already marks what opened the tray */
  .tray--decor { max-height: calc(100svh - var(--pad) - 96px - 76px - 150px); overflow-y: auto; overscroll-behavior: contain; }
  .tray--decor::before { display: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the scrolled end: `node scripts/shots.mjs --tag end --phone --url "/?stage=plan" --click rail-decor --eval "document.querySelector('[data-testid=tray-decor]').scrollTop = 999" --focus tray-decor --note "scrolled to its end, the tray shows the lights row above the timeline"`, then a short phone: `node scripts/shots.mjs --tag short --size 390x700 --url "/?stage=plan" --click rail-decor --focus timeline --note "on a 700 px tall screen the tray still stops above the timeline"`, then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=plan" --click rail-decor --focus tray-decor --same --note "the desktop Decor tray is unchanged"`. Open the four compare pngs in `docs/local/evidence/phone-decor-fit/`:
  - after: the tray's bottom edge ends above the timeline with a gap; the orange "8:07 pm" chip (the time may differ) and the whole timeline show. Before: the tray's last row lies over the chip and the timeline's top.
  - end after: Bright, Cozy and Dark with "Pick a light, then sweep it across rooms." are visible at the tray's foot.
  - short after: the tray ends above the timeline at 390x700. Short before: it covers the timeline.
  - desk (`--same`): the desktop tray, beside the rail, with its nib, is unchanged.
- **Watch out:**
  - Add the two new lines inside the phone block, right after the existing `.tray--decor` phone line, exactly as written; do not edit the desktop `.tray--decor` rule at line 117.
  - `100svh` is intended (the visible height with the browser's bars), as the Events tray's `--lib-max` uses.
  - `.tray--decor::before { display: none; }` hides only the Decor tray's nib; other trays keep theirs.
- **Do not touch:** `src/ui/BuildRail.tsx`, `src/ui/timeline.css`, the desktop rules in `src/ui/rail.css`.
- **Stop and set the row to `blocked` if:** `grep -cF ".tray--decor { grid-template-columns: auto; grid-template-rows: none; row-gap: 8px; width: auto; }" src/ui/rail.css` does not print 1.
- **Done when:** at 390x844 with `rail-decor` open, the Decor tray ends above the timeline and the playhead's time chip shows whole.
- **Report:** row id `phone-decor-fit`; lane `lane/phone-decor-fit`; commit hash; evidence `docs/local/evidence/phone-decor-fit/` (compare.png, compare-end.png, compare-short.png, compare-desk.png); not verified: placing a toy after scrolling the tray on a real touch screen.
