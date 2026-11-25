# phone-thumb-clear: on a phone the plan thumb and its picker stand clear of the timeline
- **Why:** on a 390x844 phone the bottom-left plan thumb (`plan-button`) slides under the timeline: the thumb spans y 672-716 and the timeline starts at y 710, so its bottom edge is cut off by the timeline's glass. The plan picker it opens (`plan-picker`, bottom at y 694) then covers the top of the thumb that opened it. The phone's offsets (`.plan { bottom: 128px }`, `.plan-pick { bottom: 150px }`) predate the timeline's foot row (date, invited, budget pill), which made the timeline 134 px tall.
- **Size:** S · **After:** none · **Overlaps lane:** plan-error-shows and plan-pick-over-tags (same file `src/ui/planthumb.css`, other lines; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 390x844: `plan-button` box y 672-716, `timeline` y 710-834 (6 px under). With `plan-button` clicked, `plan-picker` spans y 235-694 and lies over the thumb's top 22 px. The one-time sample hint (`first-visit-hint`, shown on a sample house) stands at y 615-662, 10 px above the thumb.
- **Read first:**
  - `src/ui/planthumb.css` lines 59-64, the phone block:
    ```css
    @media (max-width: 720px) {
      .plan { bottom: 128px; gap: 8px; }
      .plan__thumb { width: 44px; height: 44px; border-radius: 9px; }
      .plan__text { display: none; }
      .plan__sub { display: none; }
      .plan-pick { bottom: 150px; flex-wrap: wrap; max-width: calc(100vw - 32px); }
    ```
    The thumb is 44 px; at `bottom: 146px` it spans 654-698, 12 px above the timeline; the picker at `bottom: 200px` ends 10 px above the thumb.
  - `src/ui/firstvisit.css` line 27, the hint that stands over the thumb on a phone (its notch points down at it):
    ```css
      .firstvisit { left: var(--pad); bottom: 182px; padding: 7px 12px; }
    ```
    It must move up by the same 18 px, or it would sit on the raised thumb.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --phone --focus plan-button --note "the plan thumb stands whole above the timeline, a small gap between them" --only before`
- **Steps:**
1. `src/ui/planthumb.css`. Find:
```css
  .plan { bottom: 128px; gap: 8px; }
```
Replace with:
```css
  /* the phone's timeline stands 134 px tall with its foot row: the thumb keeps 12 px above it */
  .plan { bottom: 146px; gap: 8px; }
```
2. `src/ui/planthumb.css`. Find:
```css
  .plan-pick { bottom: 150px; flex-wrap: wrap; max-width: calc(100vw - 32px); }
```
Replace with:
```css
  .plan-pick { bottom: 200px; flex-wrap: wrap; max-width: calc(100vw - 32px); }
```
3. `src/ui/firstvisit.css`. Find:
```css
  .firstvisit { left: var(--pad); bottom: 182px; padding: 7px 12px; }
```
Replace with:
```css
  .firstvisit { left: var(--pad); bottom: 200px; padding: 7px 12px; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the picker: `node scripts/shots.mjs --tag pick --phone --url "/?stage=plan" --click plan-button --focus plan-button --note "the open picker ends above the thumb, which shows whole"`, then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=plan" --focus plan-button --same --note "the desktop thumb does not move"`. Open `docs/local/evidence/phone-thumb-clear/compare.png`, `compare-pick.png` and `compare-desk.png`:
  - after: the thumb's rounded square is whole, with a thin dark gap between its bottom edge and the timeline's top edge. Before: the timeline's glass cuts across its bottom.
  - pick after: the picker's bottom edge ends above the thumb, which shows whole under it; the picker's top stays below the rail of tiles (Decor ... Shop). Pick before: the picker overlaps the top of the thumb.
  - desk (`--same`): nothing moves at 1440x900.
- **Watch out:**
  - All three edits are inside `@media (max-width: 720px)` blocks; do not touch the desktop rules (`.plan` at line 2 of planthumb.css, `.plan-pick` at line 35, `.firstvisit` at line 2 of firstvisit.css).
  - Do not change `.plan__error` (another row moves it).
  - The hint (`first-visit-hint`) only shows on a sample house on a first visit; it is not in these shots. Moving it with the thumb is enough.
- **Do not touch:** `src/ui/PlanThumb.tsx`, `src/ui/FirstVisit.tsx`, `src/ui/timeline.css`.
- **Stop and set the row to `blocked` if:** any Find above is not found exactly once (`grep -cF` prints 1).
- **Done when:** at 390x844 `/?stage=plan`, the plan thumb shows whole above the timeline with a visible gap.
- **Report:** row id `phone-thumb-clear`; lane `lane/phone-thumb-clear`; commit hash; evidence `docs/local/evidence/phone-thumb-clear/` (compare.png, compare-pick.png, compare-desk.png); not verified: the sample hint on a phone (it needs a first visit on a sample house; measured in a dry run at y 597-644, 10 px over the raised thumb).
