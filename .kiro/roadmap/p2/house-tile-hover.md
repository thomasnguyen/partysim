# house-tile-hover: the house tile just picked stays lit under the pointer
- **Why:** on stage 1, picking a house tile (Corner Cottage, Long Bungalow, Lantern Court, My house) makes it the chosen, cream tile. But the pointer is still on it, and the hover rule wins over the chosen look: the tile turns dark like the others, its plan drawing goes dark plum on dark glass and its "Sample · 6 rooms" line nearly disappears. So right after the click it looks as if nothing was picked, until the pointer moves away. The date, hour and budget pills already handle this (`.pill.on:hover` keeps the cream).
- **Size:** S · **After:** none · **Overlaps lane:** setup-short-screen (same file `src/ui/setup.css`, other lines; merge clean in any order)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=setup` at 1440x900, `setup-plan-cottage`, then `setup-plan-longhouse`: `setup-plan-longhouse` has class `house on` but its background is `rgba(255, 227, 207, 0.18)` (the hover chip) instead of the cream `rgb(255, 227, 207)`, and its small line is `rgba(42, 21, 38, .7)` on that dark chip.
- **Read first:**
  - `src/ui/setup.css` line 182:
    ```css
    button.house:hover { background: var(--chip-hover); color: var(--peach); transform: translateY(-2px); }
    ```
    `button.house:hover` (two classes' worth plus an element) outranks `.house.on` (line 185, `color: var(--ink); background: var(--peach); ...`).
  - `src/ui/setup.css` lines 306-309 (read only), the pills' answer: `.pill:hover { ... }`, `.pill.on { background: var(--peach); ... }`, `.pill.on:hover { background: #fff0e4; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=setup" --click setup-plan-cottage --click setup-plan-longhouse --focus setup-houses --note "the just-picked Long Bungalow tile stays cream under the pointer" --only before`
- **Steps:**
1. `src/ui/setup.css`. Find:
```css
button.house:hover { background: var(--chip-hover); color: var(--peach); transform: translateY(-2px); }
```
Replace with:
```css
/* the chosen tile keeps its cream under the pointer, as a chosen pill does (.pill.on:hover): just picked, the pointer is still on it */
button.house:not(.on):hover { background: var(--chip-hover); color: var(--peach); transform: translateY(-2px); }
button.house.on:hover { background: #fff0e4; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then a plain hover: `node scripts/shots.mjs --tag hover --url "/?stage=setup" --click setup-plan-cottage --hover setup-plan-lanterncourt --focus setup-houses --same --note "an unchosen tile still lifts and lightens under the pointer"`. Open `docs/local/evidence/house-tile-hover/compare.png` and `compare-hover.png`:
  - after: the Long Bungalow tile is cream with dark plum text and drawing, like the chosen tile in any other moment. Before: it is dark glass with a dark drawing and a nearly invisible "Sample · 6 rooms".
  - hover (`--same`): on both sides the Lantern Court tile is lightened and lifted 2 px; the chosen Corner Cottage tile is cream.
  - unchanged: the other tiles, the plan card above, the photos and night cards.
- **Watch out:**
  - Replace the one line with the two rules plus the comment, exactly. `#fff0e4` is the same lamp-lit cream `.pill.on:hover` uses (line 309); do not swap in another colour.
  - Do not touch `button.house:active` (line 183) or `button.house:hover .house__art` (line 195).
- **Do not touch:** `src/ui/Setup.tsx`, the `.house.on` rule, the pill rules.
- **Stop and set the row to `blocked` if:** `grep -cF "button.house:hover { background: var(--chip-hover); color: var(--peach); transform: translateY(-2px); }" src/ui/setup.css` does not print 1.
- **Done when:** at 1440x900, right after clicking `setup-plan-longhouse`, that tile shows cream with readable text while the pointer is still on it.
- **Report:** row id `house-tile-hover`; lane `lane/house-tile-hover`; commit hash; evidence `docs/local/evidence/house-tile-hover/` (compare.png, compare-hover.png); not verified: touch screens (no hover there).
