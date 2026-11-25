# phone-tray-nibs: on a phone the Events and Looks trays point at their own tiles
- **Why:** on a phone each rail tray opens under the row of tiles with a small nib on its top edge pointing up at the tile that opened it. The Events tray's nib points at the gap between Looks and Flow, and the Looks tray's nib points at Decor. The phone rules place the Events nib at `calc(50% - 26px)` and give Looks the Decor tray's `36px`; the rail has six tiles across now (Decor, Events, Looks | Flow, Plan, Shop).
- **Size:** S · **After:** none · **Overlaps lane:** phone-decor-fit (same file `src/ui/rail.css`, other lines in the same phone block; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 390x844. Tile centres: Decor x 48, Events 105, Looks 163, Flow 227. `rail-events`: the nib's centre is at x 175 (under the Looks/Flow divider). `rail-looks`: the nib's centre is at x 58 (under Decor).
- **Read first:**
  - `src/ui/rail.css` lines 138-143, inside `@media (max-width: 720px)` (line 131):
    ```css
      .tray { left: 0; right: 0; top: calc(100% + 10px); min-width: 0; }
      .tray::before { left: 36px; top: -6px; }
      .tray__items { justify-content: space-around; }
      .tray__hint { white-space: normal; }
      .tray.tray--lib { top: calc(100% + 10px); --lib-max: calc(100svh - var(--pad) - 96px - 90px - 190px); }
      .tray.tray--lib::before { top: -6px; left: calc(50% - 26px); }
    ```
    The tray spans the rail's full width (x 16-374, 358 px). Events' centre sits 89 px in (25 %), Looks' 147 px in (41 %). The nib is 12 px wide, so its `left` is the centre minus 6 px.
  - `src/ui/BuildRail.tsx` lines 365 and 370 (read only): the Events tray is `tray tray--lib` (`tray-events`), the Looks tray `tray tray--looks` (`tray-looks`).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --phone --click rail-events --focus rail-events --note "the Events tray's nib points up at the Events tile" --only before`
- **Steps:**
1. `src/ui/rail.css`. Find:
```css
  .tray.tray--lib::before { top: -6px; left: calc(50% - 26px); }
```
Replace with:
```css
  /* each nib under its own tile: Events sits about a quarter of the way across the rail, Looks about two fifths */
  .tray.tray--lib::before { top: -6px; left: calc(25% - 6px); }
  .tray.tray--looks::before { left: calc(41% - 6px); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then Looks: `node scripts/shots.mjs --tag looks --phone --url "/?stage=plan" --click rail-looks --focus rail-looks --note "the Looks tray's nib points up at the Looks tile"`, then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=plan" --click rail-events --focus tray-events --same --note "the desktop Events tray and its nib do not move"`. Open `docs/local/evidence/phone-tray-nibs/compare.png`, `compare-looks.png`, `compare-desk.png`:
  - after: the small diamond on the Events tray's top edge sits right under the Events tile (the ticket, with its orange underline). Before: it sits under the gap between Looks and Flow.
  - looks after: the diamond sits under the Looks tile (the ghost). Before: under Decor.
  - desk (`--same`): the desktop tray beside the rail and its nib are unchanged.
- **Watch out:**
  - Both lines go inside the phone block, replacing the one `.tray.tray--lib::before` line there. The desktop `.tray.tray--lib::before` rule at line 113 (`top: calc(7px + var(--art) / 2)`) stays as it is.
  - Keep the Decor nib (`.tray::before { left: 36px; top: -6px; }`, line 139) as it is; it already sits under the Decor tile.
  - Write the percentages exactly; the tray is as wide as the rail at every phone width, so they hold at 360 px too.
- **Do not touch:** `src/ui/BuildRail.tsx`, `src/ui/LooksTray.tsx`, `src/ui/looks.css`, the desktop rules in `src/ui/rail.css`.
- **Stop and set the row to `blocked` if:** `grep -cF ".tray.tray--lib::before { top: -6px; left: calc(50% - 26px); }" src/ui/rail.css` does not print 1.
- **Done when:** at 390x844 the open Events tray's nib sits under the Events tile and the open Looks tray's nib under the Looks tile.
- **Report:** row id `phone-tray-nibs`; lane `lane/phone-tray-nibs`; commit hash; evidence `docs/local/evidence/phone-tray-nibs/` (compare.png, compare-looks.png, compare-desk.png); not verified: a 430 px wide phone (the dry run checked 390 and 360).
