# stock-none-priced: with nothing priced, the stock check stops saying "$400.00 under the budget"
- **Why:** the Stock check's foot reads "STOCK TOTAL $0.00 from 0 priced products" on the left and "$400.00 under the $400.00 budget" on the right. With no product priced, the "$400.00 under" is not a finding, it is the budget minus nothing; the line under it even says all 6 products are left out of the total. The product's rule is that numbers are honest, so with zero priced products the right side should say there is nothing to compare yet.
- **Size:** S · **After:** none · **Overlaps lane:** stock-focus-in (same file `src/ui/StockDashboard.tsx`, other lines; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `rail-shop`, `stock-open`: the foot reads "$0.00 / from 0 priced products" and, right, "$400.00 under the $400.00 budget" / "Shop sheet about $312"; under them "6 products have no in-stock price on a current check, so they are left out of the total."
- **Read first:**
  - `src/ui/StockDashboard.tsx` lines 88-95, the right-hand side of the totals:
    ```tsx
              <div className="stock__against" data-testid="stock-against">
                {over ? (
                  <span className="over">{cents(summary.total - summary.budget)} over the {cents(summary.budget)} budget</span>
                ) : (
                  <span>{cents(summary.budget - summary.total)} under the {cents(summary.budget)} budget</span>
                )}
                <span>Shop sheet {about(summary.shopTotal)}</span>
              </div>
    ```
  - `src/ui/StockDashboard.tsx` line 40 (read only): `const over = summary.total > summary.budget`. With 0 priced products the total is 0, so `over` is false and today's line is the "under" one.
  - `src/shop/stockCheck.ts` lines 73-76 (read only): the summary has `total`, `pricedCount`, `unpricedCount`, `shopTotal`, `budget`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click rail-shop --click stock-open --focus stock-foot --note "with 0 priced products the right side says nothing is priced yet, not '$400.00 under'" --only before`
- **Steps:**
1. `src/ui/StockDashboard.tsx`. Find:
```tsx
            ) : (
              <span>{cents(summary.budget - summary.total)} under the {cents(summary.budget)} budget</span>
            )}
```
Replace with:
```tsx
            ) : summary.pricedCount === 0 ? (
              // nothing counted yet: "$400.00 under" would claim a saving the sheet cannot back
              <span>Nothing priced yet to set against the {cents(summary.budget)} budget</span>
            ) : (
              <span>{cents(summary.budget - summary.total)} under the {cents(summary.budget)} budget</span>
            )}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/stock-none-priced/compare.png` (the foot close-up first): after, the right side reads "Nothing priced yet to set against the $400.00 budget" over "Shop sheet about $312"; before, "$400.00 under the $400.00 budget". Unchanged: "STOCK TOTAL $0.00 from 0 priced products", the "6 products have no in-stock price…" line, the fine print.
- **Watch out:**
  - Keep the `over` branch (the first one, with `className="over"`) exactly as it is; the new branch goes between it and the "under" branch.
  - The comment line inside the parentheses is a JS comment before the JSX, as written; keep it on its own line.
  - Once the owner types a current in-stock price into `src/shop/stock.ts`, `pricedCount` is 1 or more and the "under"/"over" line comes back on its own. Do not edit `src/shop/stock.ts` to test it.
- **Do not touch:** `src/shop/stock.ts`, `src/shop/stockCheck.ts`, `src/ui/stock.css`, `src/ui/stockLines.ts`.
- **Stop and set the row to `blocked` if:** the Find is not found exactly once in `src/ui/StockDashboard.tsx`; or the before shot does not read "from 0 priced products" (the stock file has changed; then the fix cannot be shown and the row needs a new look).
- **Done when:** with 0 priced products, `stock-against` reads "Nothing priced yet to set against the $400.00 budget".
- **Report:** row id `stock-none-priced`; lane `lane/stock-none-priced`; commit hash; evidence `docs/local/evidence/stock-none-priced/` (compare.png); not verified: the "under" and "over" lines with priced products (unchanged code, but no current price exists in the stock file to show them).
