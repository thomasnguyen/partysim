# stock-row-names: the stock check's product names read as names, not as column heads
- **Why:** in the host's Stock check sheet every product name is styled like a column heading: small, upper case, letter-spaced ("LED TAPER CANDLES, 4- / PACK", "PING PONG BALLS, 12- / PACK", which then break at the hyphen), with "1 CANDLE CLUSTER" under it in capitals too, on a darker plum band down the whole first column. The rule `.stock__table th` was written for the column heads, but each row's product cell is also a `<th scope="row">`, so it gets the heads' upper case, letter spacing, plum background and even `position: sticky; top: 0` (scrolled rows' names pile up under the header). The rule should only style the heads in `<thead>`.
- **Size:** S · **After:** none · **Overlaps lane:** none (`stock-none-priced` and `stock-focus-in` edit `src/ui/StockDashboard.tsx`, not this file)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `rail-shop`, `stock-open`: the Product column reads "LED TAPER CANDLES, 4-" / "PACK" / "1 CANDLE CLUSTER", "SMALL FLYING GHOST" / "1 GHOST", "7 FT ANIMATED GRIM REAPER" / "1 REAPER", on a darker band.
- **Read first:**
  - `src/ui/stock.css` lines 29-32, the heads' rule:
    ```css
    .stock__table th {
      position: sticky; top: 0; z-index: 2; padding: 10px 8px 6px; text-align: left; background: var(--plum);
      font-size: 11px; font-weight: 800; letter-spacing: .09em; text-transform: uppercase; color: var(--peach-faint);
    }
    ```
  - `src/ui/stock.css` lines 34-37 (read only), the row's own type, which the product cell should keep: `.stock__row > * { padding: 10px 8px; vertical-align: top; … text-align: left; }`, `.stock__product { font-weight: normal; }`, `.stock__name { display: block; font-size: 14px; font-weight: 800; color: var(--peach); }`, `.stock__pack { … font-size: 12px; … color: var(--peach-faint); }`.
  - `src/ui/StockDashboard.tsx` lines 64-71 (read only): the heads are `<thead><tr><th scope="col">Product</th> … <th scope="col">Counted</th>`; line 119: each row's name is `<th scope="row" className="stock__product">`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click rail-shop --click stock-open --focus stock-dashboard --note "product names in normal case on the row's background; the column heads unchanged" --only before`
- **Steps:**
1. `src/ui/stock.css`. Find:
```css
.stock__table th {
```
Replace with:
```css
/* the column heads only: each row's product name is a th too (scope="row") and keeps the row's own type */
.stock__table thead th {
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the scrolled table: `node scripts/shots.mjs --tag scroll --url "/?stage=plan" --wait 14000 --click rail-shop --click stock-open --eval "document.querySelector('.stock__body').scrollTop = 200" --focus stock-dashboard --note "scrolled: the header row stays on top, product names scroll under it"`. Open `docs/local/evidence/stock-row-names/compare.png`:
  - after: "LED taper candles, 4-pack" in 14 px bold peach on one line with "1 candle cluster" under it in small faint type, "Small flying ghost" / "1 ghost", "7 ft animated grim reaper" / "1 reaper"; no darker band down the Product column.
  - unchanged: the head row "PRODUCT · HOME DEPOT · LOWE'S · SPIRIT HALLOWEEN · COUNTED" in small faint capitals; the price cells; the totals at the foot.
  - `compare-scroll.png`: after, the head row stays pinned at the top and the rows scroll under it; no product name is stuck at the top.
- **Watch out:**
  - Change only the selector of this one rule (add `thead`). Do not edit `.stock__product`, `.stock__name` or `.stock__pack`: once the heads' rule stops matching, they already give the right look.
  - Keep `scope="row"` on the product cell in `StockDashboard.tsx`; it is what tells a screen reader the row's name.
- **Do not touch:** `src/ui/StockDashboard.tsx`, `src/ui/stockLines.ts`, `src/shop/stock.ts`.
- **Stop and set the row to `blocked` if:** `.stock__table th {` is not found exactly once in `src/ui/stock.css`; or the after shot's head row has lost its capitals.
- **Done when:** in the Stock check, "LED taper candles, 4-pack" reads in normal case on one line and the head row still reads "PRODUCT" in capitals.
- **Report:** row id `stock-row-names`; lane `lane/stock-row-names`; commit hash; evidence `docs/local/evidence/stock-row-names/` (compare.png, compare-scroll.png); not verified: the phone layout of the stock sheet.
