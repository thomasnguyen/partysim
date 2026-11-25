# setup-short-screen: on a 1366x768 laptop stage 1's plan card stays under the headline
- **Why:** on a common short laptop screen (1366x768) stage 1's plan card rises over the page's own headline. With the owner's house, its top edge cuts through "Start with your house." and hides "The plan, a few photos, the night. Then watch it happen."; with a sample house picked (the "Drop your floor plan" tile and the sample line make the card taller) it covers the headline and the wordmark entirely and reaches the stepper. The card is bottom-anchored and its house tiles take two rows (three across, the fourth below); on a short screen there is room for all four in one row.
- **Size:** S · **After:** none · **Overlaps lane:** house-tile-hover (same file `src/ui/setup.css`, other lines; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=setup` at 1366x768: the plan card's top is at y 112 and the headline's first line ends at y 120. After `setup-plan-cottage`: the card's top is at y 36, over the wordmark. At 1280x800 with the cottage: y 70, over the headline. At 1440x900 the card's top is at y 242 (the owner's house), clear.
- **Read first:**
  - `src/ui/setup.css` line 171, the tiles' grid:
    ```css
    .houses { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 4px; }
    ```
  - `src/ui/setup.css` line 373, where the phone block begins (the new block goes just before it):
    ```css
    /* ---------- phone: an accordion, one card open at a time ---------- */
    ```
  - `src/ui/rail.css` lines 66 and 71 (read only): the rail already has short-screen rules with the same media form, `@media (min-width: 721px) and (max-height: 820px)`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --size 1366x768 --url "/?stage=setup" --click setup-plan-cottage --focus ".stage-hero" --note "on a 1366x768 screen the headline reads whole above the plan card; the four house tiles share one row" --only before`
- **Steps:**
1. `src/ui/setup.css`. Find:
```css
/* ---------- phone: an accordion, one card open at a time ---------- */
```
Replace with:
```css
/* a short laptop screen (1366 x 768): the four house tiles share one row, so the plan card stays clear of the headline */
@media (min-width: 721px) and (max-height: 820px) {
  .houses { grid-template-columns: repeat(4, 1fr); }
}

/* ---------- phone: an accordion, one card open at a time ---------- */
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the owner's house: `node scripts/shots.mjs --tag mine --size 1366x768 --url "/?stage=setup" --focus ".stage-hero" --note "with the owner's house the headline reads whole too"`, then the usual laptop: `node scripts/shots.mjs --tag desk --url "/?stage=setup" --focus setup-houses --same --note "at 1440x900 the tiles stay three across"`. Open the three compare pngs in `docs/local/evidence/setup-short-screen/`:
  - after: "Start with your house." and the line under it read whole; the plan card's top edge is below them; the tiles Corner Cottage, Long Bungalow, Lantern Court and the dashed "Drop your floor plan" tile stand in one row. Before: the card covers the headline and the wordmark.
  - mine after: the headline reads whole; the four tiles (three samples and My house) in one row. Before: the card's top cuts the headline.
  - desk (`--same`): three tiles in the first row and the fourth under them, as before.
- **Watch out:**
  - The new block goes before the phone block, not inside it, and keeps `min-width: 721px` so the phone's accordion is not touched.
  - Change only the grid's columns. Do not shrink the paper (`.setup__planart` height) or the tiles.
  - In the four-across row the Drop tile's title may wrap to two lines ("Drop your / floor plan"); that is fine.
- **Do not touch:** `src/ui/Setup.tsx`, the `.houses` rule at line 171, the phone block.
- **Stop and set the row to `blocked` if:** `grep -cF "/* ---------- phone: an accordion, one card open at a time ---------- */" src/ui/setup.css` does not print 1.
- **Done when:** at 1366x768 with a sample house picked, the headline and its line read whole above the plan card.
- **Report:** row id `setup-short-screen`; lane `lane/setup-short-screen`; commit hash; evidence `docs/local/evidence/setup-short-screen/` (compare.png, compare-mine.png, compare-desk.png); not verified: a picture being read on a short screen (the reading stage takes the whole stage and does not use the tiles' grid).
