# Implementation Plan: Retailer Inventory Dashboard

## Overview

Build a read-only host dashboard that shows hand-entered Home Depot, Lowe's, and Spirit Halloween stock and prices next to the shop sheet's lines. The order is: catalog ids and the stock file, then pure logic, then the store and line hook, then the dashboard view, then the shop sheet chip and HUD mount, then verification. Each task is small, builds with `npm run check`, and is checked by looking at the result. There is no test framework (tech.md). Optional polish is last and can be skipped.

## Tasks

- [ ] 1. Catalog ids and the stock file
  - [x] 1.1 Make the catalog ids a type
    - In `src/shop/catalog.ts`, make `CATALOG` `as const satisfies readonly Product[]`, make `Product.noun` a readonly tuple, and export `type ProductId = (typeof CATALOG)[number]['id']`
    - Change no product row
    - Check: `npm run check` passes
    - _Requirements: 7.1_

  - [x] 1.2 Create the stock file types and header
    - Create `src/shop/stock.ts` with a first-line comment saying what it is, and a pointer to `docs/stock-instructions.md`
    - Add `Retailer` (`home-depot`, `lowes`, or `spirit-halloween`), `StockStatus`, `IsoDay` (the `YYYY-MM-DD` template literal type), `StockEntry`, and `StockMap` (keyed by `ProductId`, then `Retailer`)
    - Export `STOCK: StockMap = {}` for now
    - Check: `npm run check` passes; a deliberately wrong id or retailer in a scratch edit fails the build (revert the scratch edit)
    - _Requirements: 1.1, 1.2, 1.3, 7.1, 7.2, 7.3_

  - [x] 1.3 Seed STOCK with the nine catalog rows
    - Add one row each for `jack-o-lanterns`, `fog-400`, `path-lights`, `string-lights`, `reaper`, `fog-1200` (`home-depot`), and `flying-ghost`, `webbing`, `fog-fluid` (`spirit-halloween`)
    - Copy `url`, `price`, and `checked` (as `checkedOn`) from each product's `catalog.ts` row, and check each value against the catalog
    - Set every `stock` to `'unknown'`. Add no `store` labels.
    - Check: `npm run check` passes
    - _Requirements: 1.2, 1.3, 4.3_

  - [-] 1.4 Write the owner's instructions doc
    - Create `docs/stock-instructions.md`: find the id in `catalog.ts`, add or edit the retailer key (`home-depot`, `lowes`, or `spirit-halloween`), enter the price for the pack the catalog's unit column names, set `stock` to `'in'`, `'out'`, or `'unknown'`, set `checkedOn` to the check date, run `npm run check`
    - Say that the app never writes to the file. Include no private data.
    - Check: the doc's steps match the file's actual shape in `stock.ts`
    - _Requirements: 1.5, 5.1_

  - [ ] 1.5 Fill STOCK from the stock check file
    - Add the 12 rows of the "Ready for `STOCK`" table in `stock-checks.md` (all `same` matches with a price): `productId`, `retailer`, `price`, `stock`, and `url` as the table gives them
    - Set `checkedOn: '2026-11-12'` on every entry. Add no `store` label, because the check file records no store, city, or ZIP.
    - These entries replace the catalog seed values from task 1.3 for the same keys. Every seed key appears in the Ready table.
    - Enter no Lowe's row recorded as `not opened`. The Ready table has none.
    - Check: `npm run check` passes; the build checks every `productId` and `retailer`
    - _Requirements: 1.2, 1.3, 1.7_

- [ ] 2. Pure stock logic (no React, no store)
  - [x] 2.1 Date helpers and constants in stockCheck.ts
    - Create `src/shop/stockCheck.ts` with `CHECK_FRESH_DAYS = 1`, `RETAILERS` (`home-depot`, `lowes`, `spirit-halloween`, in that order), and `RETAILER_NAME` (`lowes` shows as "Lowe's")
    - Add `localDay(now: Date): IsoDay` (the only function that reads the clock or time zone) and `daysBetween(from, to)` that works on UTC midnights
    - Check: `npm run check` passes; the logic is pure (no imports from `ui/`, `state/`, or React)
    - _Requirements: 2.1, 2.2, 2.4_

  - [-] 2.2 Build stockRows
    - Add the `Cell`, `StockRow` types and `stockRows(lines, stock, today)`, with one `Cell` per entry of `RETAILERS` (three per row)
    - Type the `lines` input as a structural `StockLine` interface in this file (only the fields used: key, item, packs, and the caption fields). Do not import `Line` from `src/ui/`: domain code cannot import views (ARCHITECTURE.md layer order).
    - Apply the rules: `priced` needs an entry with a positive finite price; `stale` is `ageDays > CHECK_FRESH_DAYS`; `counted` is the lowest-price cell with `stock === 'in'`, not stale, and priced, with ties going to the first retailer in `RETAILERS`; `countedCost` is `price × packs` rounded to cents, or null
    - Check: `npm run check` passes
    - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3_

  - [~] 2.3 Build stockSummary
    - Add `StockSummary` and `stockSummary(rows, shopTotal, budget)`: total of `countedCost`, priced and unpriced counts, shop total, budget
    - Leave exports with no caller for now. `npm run unused` runs after the dashboard exists (task 7.1).
    - Check: `npm run check` passes
    - _Requirements: 4.2, 4.3, 4.4_

- [ ] 3. Store and line hook
  - [x] 3.1 Add the stock view store
    - Create `src/ui/stockView.ts`: zustand store `useStockView` with `open` and `setOpen`, default closed
    - Check: `npm run check` passes
    - _Requirements: 3.6_

  - [~] 3.2 Add the stock rows hook
    - Create `src/ui/stockLines.ts`: `useStockRows()` calls `useShopLines()` (existing, in `src/ui/shopLines.ts`) and `stockRows` with `STOCK` and `localDay(new Date())`, memoised the same way as `shopLines.ts`
    - Read `shopLines.ts` first to confirm the `Line` fields that `StockLine` must match
    - Check: `npm run check` passes
    - _Requirements: 3.1, 5.2_

- [ ] 4. Dashboard view
  - [~] 4.1 Build the sheet shell and its base CSS
    - Create `src/ui/StockDashboard.tsx` that returns null when `open` is false, and renders the glass right-side sheet with the header "Stock check", the caption "Typed in by hand from the stock file. Not live.", and the `stock-close` button (`data-testid="stock-close"`)
    - Escape and `stock-close` call `setOpen(false)`
    - Create `src/ui/stock.css` with the sheet, using only `src/index.css` tokens and the glass recipe from `shop.css` (`--glass-hover`, `--glass-blur`, `--glass-edge`, `--r-card`)
    - Empty plan shows the shop sheet's empty caption and a $0 total
    - Check: `npm run check` passes; open it at `/?stage=plan` and look at the sheet at 1440x900 (it can be a temporary screenshot)
    - _Requirements: 3.6, 5.1_

  - [~] 4.2 Render the product rows and retailer cells
    - Add one row per shop line with `stock-row-<key>`: product name and pack caption, then three retailer columns, Home Depot, Lowe's, and Spirit Halloween, each cell with `stock-cell-<key>-<retailer>`
    - Each cell shows the price, the stock label with its dot (gold for `in`, peach for `out` and `unknown`), the `checkedOn` date, the `store` label if any, the stale marker (lavender) with age in days, and the retailer name as the buy link `stock-link-<key>-<retailer>` (`target="_blank"`, `rel="noopener noreferrer"`)
    - A missing entry shows "no check yet" with no price or stock
    - Add the "Counted" column: "$X × n from <retailer name>" or "unpriced"
    - Check: `npm run check` passes; look at the recorded state from task 1.5 at 1440x900, with three columns and no horizontal scroll
    - _Requirements: 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.5, 1.4, 6.1, 6.2_

  - [~] 4.3 Add the foot totals
    - Add `stock-total` (Stock_Total, captioned "about $X from N priced products"), `stock-unpriced` (count of unpriced products), the shop sheet total, and the budget
    - Use `--pumpkin` on the overrun figure only when the total is over budget
    - Add the last line "Prices were hand-entered on their check dates and may have changed."
    - Add the `stock-dashboard` test id on the sheet
    - Check: `npm run check` passes; the foot total equals the sum of the Counted column, and the unpriced count matches the rows marked "unpriced"
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 6.3, 5.1_

- [ ] 5. Entry point and HUD mount
  - [-] 5.1 Add the "Check stock" chip to the shop sheet
    - In `src/ui/ShopList.tsx`, add a "Check stock" chip beside "Copy list" in `.shop__foot`, with `data-testid="stock-open"`
    - On click: `setShopOpen(false)` on `useToy` and `setOpen(true)` on `useStockView`
    - Check: `npm run check` passes; the chip opens the dashboard and closes the shop sheet
    - _Requirements: 3.6_

  - [~] 5.2 Mount the dashboard in the HUD plan stage
    - In `src/ui/Hud.tsx`, render `<StockDashboard />` in the plan-stage branch beside `<Vibe />`, not in the editing branch
    - Confirm the guest tree (`GuestPage`) does not import it
    - Check: `npm run check` passes; `/?invite=1&to=Priya` shows no stock entry point
    - _Requirements: 3.6_

  - [~] 5.3 Log the file and logic in ARCHITECTURE.md
    - Add a row to "Where a concept lives" for the stock file and logic (`src/shop/stock.ts`, `src/shop/stockCheck.ts`)
    - Add a row to the stores table for `useStockView` (`src/ui/stockView.ts`)
    - Check: `npm run check` passes; the rows name the real file paths
    - _Requirements: 5.2_

- [~] 6. Checkpoint - Ensure all checks pass, ask the user if questions arise.
  - Ensure `npm run check` passes and `npm run unused` reports nothing new, ask the user if questions arise.

- [ ] 7. Final verification
  - [~] 7.1 Run the checks and capture the screenshots
    - Run `npm run build`, `npm run lint` (zero warnings), and `npm run unused`. Fix any unused export from the logic files now that its callers exist.
    - Screenshot the dashboard at 1440x900 in the recorded state from task 1.5 (on 2026-11-13 or earlier, or the entries show as stale), and save it under `docs/local/evidence/retailer-inventory-dashboard/`
    - Confirm no horizontal scroll at 1440 px
    - _Requirements: 3.5, 4.3, 5.1_

  - [~] 7.2 Check the build rejects bad stock entries
    - Temporarily add a bad product id, a duplicate `productId`/`retailer` pair, and a bad `checkedOn` to `stock.ts`. Confirm `npm run build` fails for each one.
    - Revert every scratch edit. Confirm `stock.ts` matches the entries from task 1.5.
    - _Requirements: 7.1, 7.2, 7.3_

  - [~] 7.3 Check the states that the recorded entries cannot show, and log the work
    - Temporarily set one `in` price, one check dated two days ago (stale), and one price that puts the total over budget. Screenshot the dashboard at 1440x900 and confirm the gold dot, the lavender stale marker with age, and the pumpkin overrun. Revert the temporary values.
    - Append one line to `docs/local/status.md` saying the step finished.
    - Log decisions D4 (entry point) and D6 (visual language) in `.design/decisions.md`. Read `.design/vetoes.md` first.
    - _Requirements: 2.2, 2.3, 4.3, 6.1, 6.2_

- [ ] 8. Optional polish (the owner can skip this section)
  - [ ]* 8.1 Stagger the rows and respect reduced motion
    - Give rows the `--i` stagger with the shop sheet's `shop-in` motion, using transform and opacity only
    - Remove the stagger under `prefers-reduced-motion`
    - Check: `npm run check` passes; the screenshot in 7.1 still matches
    - _Requirements: 3.5_

  - [ ]* 8.2 Give the buy links hover and focus states
    - Add hover and `:focus-visible` styling to the buy links, using existing tokens
    - Check: `npm run check` passes; tab through the links and look at the focus ring
    - _Requirements: 3.4_

  - [ ]* 8.3 Make the sheet fit smaller windows
    - Let the sheet shrink to the viewport minus padding and scroll its body, keeping the header and foot visible
    - Check: `npm run check` passes; look at 1280x800
    - _Requirements: 3.5_

  - Re-run `npm run check` and the 1440x900 screenshot from task 7.1 after any polish task.

## Notes

- [ ] 9. Confirm the source stock file does not contain a local store label that changes the dashboard claim.
  - Open because the current stock rows must be read with their original check notes before this can be marked done.
  - _Requirements: 1.6_

- Tasks marked with `*` are optional and can be skipped.
- The shop sheet's prices, total, and budget do not change. The dashboard only reads them.
- The design's Correctness Properties section is absent by design, so no property-based test tasks exist.
- Task 2.2 uses the structural `StockLine` type from design decision D9, so `shop/` never imports from `ui/`.
- Lowe's rows recorded as `not opened` are not entered; their cells show "no check yet" until re-checked. Target and Amazon are not retailers in this spec. A product with no entry in a column shows "no check yet" there.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "3.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3", "2.1"] },
    { "id": 3, "tasks": ["1.4", "1.5", "2.2", "5.1"] },
    { "id": 4, "tasks": ["2.3", "3.2"] },
    { "id": 5, "tasks": ["4.1", "5.3"] },
    { "id": 6, "tasks": ["4.2"] },
    { "id": 7, "tasks": ["4.3"] },
    { "id": 8, "tasks": ["5.2"] },
    { "id": 9, "tasks": ["7.1"] },
    { "id": 10, "tasks": ["7.2", "7.3"] },
    { "id": 11, "tasks": ["8.1"] },
    { "id": 12, "tasks": ["8.2"] },
    { "id": 13, "tasks": ["8.3"] }
  ]
}
```
