# plan-pick-over-tags: the open plan picker covers the room tag instead of wearing it
- **Why:** with the plan picker open (`plan-picker`), the scene's anchored tags still draw on top of it. On a 390x844 phone the always-shown "Living room +" tag sits right across the middle of the picker, over the Lantern Court drawing and its name. The picker has no `z-index`, while every tag with controls is `z-index: 1` (`src/ui/tags.css` line 17). The rail's trays already sit over the tags with `z-index: 8`.
- **Size:** S · **After:** none · **Overlaps lane:** plan-error-shows and phone-thumb-clear (same file `src/ui/planthumb.css`, other lines; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 390x844, click `plan-button`: the `room-tag` pill "Living room +" (y about 415-445) stands over the picker, hiding most of the "Lantern Court" option's name and drawing.
- **Read first:**
  - `src/ui/planthumb.css` lines 35-41, the picker:
    ```css
    .plan-pick {
      position: absolute; left: var(--pad); bottom: calc(var(--pad) + 88px);
      display: flex; gap: 10px; padding: 10px; border-radius: var(--r-card);
      background: var(--glass-fill-hover); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur);
      box-shadow: var(--shadow-tray);
      animation: popin var(--dur-arrive) var(--ease-pop) both; transform-origin: 20% 100%;
    }
    ```
  - `src/ui/tags.css` line 17 (read only): `.tag-anchor:has(> .tag) { z-index: 1; }`.
  - `src/ui/rail.css` lines 112, 117 and 129 (read only): the Events, Decor and Looks trays use `z-index: 8` to sit over the tags. `.plan` (the picker's parent, line 2 of planthumb.css) has no z-index, so the picker's own z-index takes part in the HUD's stacking.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --phone --click plan-button --focus plan-picker --note "the Living room tag no longer stands over the open picker" --only before`
- **Steps:**
1. `src/ui/planthumb.css`. Find:
```css
  position: absolute; left: var(--pad); bottom: calc(var(--pad) + 88px);
```
Replace with:
```css
  /* over the scene's anchored tags (z-index 1), like the rail's trays */
  position: absolute; z-index: 8; left: var(--pad); bottom: calc(var(--pad) + 88px);
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=plan" --click plan-button --focus plan-picker --same --note "the desktop picker looks the same"`. Open `docs/local/evidence/plan-pick-over-tags/compare.png` and `compare-desk.png`:
  - after: the picker shows My house, Corner Cottage, Long Bungalow, Lantern Court and Import my house with nothing on top; "Lantern Court" and "11 rooms · 21×16 m" read in full. Before: the "Living room +" pill covers them.
  - desk (`--same`): the desktop picker is unchanged (the room tag hides there until the pointer comes near).
  - unchanged: the timeline, the rail, the thumb.
- **Watch out:**
  - Add `z-index: 8;` to the `.plan-pick` rule only (line 36), not to `.plan` (line 2): on `.plan` it would lift the thumb over every tag even when the picker is shut.
  - The Find text appears once; `.plan__error` (line 29) has `+ 96px`, not `+ 88px`.
- **Do not touch:** `src/ui/tags.css`, `src/ui/PlanThumb.tsx`, `src/ui/AnchorFrame.tsx`.
- **Stop and set the row to `blocked` if:** `grep -cF "position: absolute; left: var(--pad); bottom: calc(var(--pad) + 88px);" src/ui/planthumb.css` does not print 1.
- **Done when:** at 390x844 with `plan-button` clicked, no tag pill draws over the open plan picker.
- **Report:** row id `plan-pick-over-tags`; lane `lane/plan-pick-over-tags`; commit hash; evidence `docs/local/evidence/plan-pick-over-tags/` (compare.png, compare-desk.png); not verified: an event tag or the Flow sentence under the picker on the desktop (same stacking, so it is covered too).
