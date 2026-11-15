# Design Document: Retailer Inventory Dashboard

## Overview

The shop sheet (`src/ui/ShopList.tsx`) lists each product for the night with a catalog price and a buy link. The owner checks Home Depot, Lowe's, and Spirit Halloween pages by hand. This design adds a read-only host dashboard that shows those hand checks next to the shop sheet's lines: price, stock, the check date, a stale marker, and a buy link. It also gives a running total of the best in-stock prices against the budget.

The data lives in one typed file, `src/shop/stock.ts`, which the owner edits by hand. Its initial entries come from the "Ready for `STOCK`" table in `stock-checks.md`. Pure logic in `src/shop/stockCheck.ts` picks the counted price, decides staleness, and totals the list. A new `StockDashboard` view under `src/ui` reads that logic and the shop sheet's lines. Nothing writes back. The shop sheet's own prices, totals, and budget do not change.

Scope follows the requirements: Home Depot, Lowe's, and Spirit Halloween only, hand-entered values only, no retailer API, no scraping, no store state, no guest-facing view.

## Decisions

Each decision answers an open question in `requirements.md` or fixes a visible or structural choice. Nothing here is left open.

| # | Question | Decision | Why |
|---|---|---|---|
| D1 | Which price counts toward the total (open question 1) | The counted price is the lowest `price` among a product's entries whose `stock` is `'in'` and that are not stale. Ties go to the first retailer in the fixed order `home-depot`, `lowes`, `spirit-halloween`. If no entry qualifies, the product is unpriced and it is left out of the total. | Matches the requirement's default. No extra "buy here" field in the file. |
| D2 | Date precision and stale rule (open question 2) | `checkedOn` is a calendar date. An entry is stale when its age in days (today minus `checkedOn`, local calendar) is greater than `CHECK_FRESH_DAYS = 1`. The age is computed from two UTC-midnight dates made from the local calendar day, so DST shifts cannot change it. | A date-only field cannot give an hour count. One named constant sets the rule. |
| D3 | How the build checks the file (open question 3) | Types only, no new script. A `ProductId` union is derived from `CATALOG`. `Retailer` and `StockStatus` are string unions. `checkedOn` has a template-literal type, `` `${Digit}${Digit}${Digit}${Digit}-${Digit}${Digit}-${Digit}${Digit}` ``, which rejects anything that is not `YYYY-MM-DD`. The file is a keyed object (see below), so a duplicate pair is a duplicate object key, which TypeScript rejects. | Requirements 7.1–7.3 and the date format are covered by `npm run build` with no new check. Positive price cannot be typed; see D3a. |
| D3a | Positive price | Not enforced by the build. A price that is not a positive finite number is treated as no price: the cell shows "no price" and the product is unpriced. | A runtime rule is the only place this can go. It is visible to the owner, not silent. |
| D4 | Entry point | A "Check stock" chip beside "Copy list" in the shop sheet foot (`data-testid="stock-open"`). It closes the shop sheet and opens the dashboard as a right-side glass sheet in the same material as the shop sheet. Escape and the close button (`stock-close`) close it. | The shop sheet is where the owner already works. No modal (design bans). |
| D5 | Layout | One table: product (name and pack caption from the shop line), Home Depot cell, Lowe's cell, Spirit Halloween cell, counted price. Totals sit in a foot row. Desktop first, 880 px wide sheet, no horizontal scroll at 1440 px. | Fits the 1440×900 host view and the shop sheet's pattern. |
| D6 | Visual language | Stock `in` is a gold dot (`--sun`), `out` and `unknown` are peach text, stale is a lavender dot (`--moon`) with the age beside it. No red. Over budget uses `--pumpkin` on the overrun figure only, the same rule as the shop sheet. Numbers are captions, not hero numbers. | DESIGN.md: gripes are lavender, delight is gold, orange is for actions and live states only. |
| D7 | Where stock lives in code | `src/shop/stock.ts` holds the types and the data. The pure logic is `src/shop/stockCheck.ts`. The view state is `src/ui/stockView.ts` (a small zustand store beside the feature). | tech.md "small feature stores beside their feature"; ARCHITECTURE.md layers. |
| D8 | Initial entries | The initial `STOCK` entries come from the "Ready for `STOCK`" table in `stock-checks.md`, dated 2026-11-12. The table has 12 rows, each `stock: 'in'`, no `store` label. Lowe's checks recorded as `not opened` are not entered. Products with no row in a column show "no check yet". The earlier catalog-based seed (nine `'unknown'` rows) is dropped. | The checked data replaces placeholders. The nine seed keys all appear in the Ready table, so nothing is lost. |
| D9 | Line type in the stock logic | `stockCheck.ts` defines its own structural interface `StockLine`, with only the fields the logic and view read (`key`, `item`, `packs`). It is not imported from `src/ui/`. Any shop line with those fields satisfies it. | Keeps `src/shop/` free of `ui/` imports, per the layer order in ARCHITECTURE.md. |

### Requirement changes this design needs

The design departs from three requirement statements. Approve these in `requirements.md` before implementation:

1. **Requirements 1.1 and 1.2 (file shape).** The file is a keyed object, `productId` then `retailer`, not one flat list with `productId` and `retailer` fields. The keys are the identity, so requirement 7.3 (duplicates fail the build) and requirement 7.1 (unknown ids fail the build) are enforced by TypeScript. A flat list would need a runtime check, and the requirement forbids a new script. The other entry fields (`url`, `price`, `stock`, `checkedOn`, `store`) stay as written.
2. **Requirement 2.1 (24-hour threshold).** The threshold is a count of calendar days (`CHECK_FRESH_DAYS = 1`), because `checkedOn` has no time of day. This matches requirement 2.2 and 2.4 as written. The 33-hour example in open question 2 is accepted as the cost of a date-only field.
3. **Requirement 7.2 and open question 3.** Date shape is enforced by the build. Positive price is not (D3a).

## Architecture

```mermaid
flowchart LR
  subgraph Data
    CAT[catalog.ts CATALOG, ProductId]
    STK[stock.ts STOCK, types]
  end
  subgraph Domain pure
    LOGIC[stockCheck.ts stockRows, stockSummary, localDay]
  end
  subgraph Stores
    SHOP[useToy budget, party events, layout]
    VIEW[stockView.ts useStockView]
  end
  subgraph Views
    LINES[shopLines.ts useShopLines]
    SHEET[ShopList.tsx shop sheet]
    DASH[StockDashboard.tsx + stock.css]
    HUD[Hud.tsx]
  end
  CAT --> STK
  CAT --> LOGIC
  STK --> LOGIC
  LINES --> LOGIC
  SHOP --> LINES
  SHEET -- stock-open --> VIEW
  VIEW --> DASH
  HUD --> DASH
  DASH --> LOGIC
  DASH --> LINES
  DASH --> SHOP
```

Layer order (ARCHITECTURE.md): `shop/stock.ts` and `shop/stockCheck.ts` are layer 3 (domain, pure). They import only `shop/catalog.ts`, which is also layer 3, and `sim/` types if needed. `stockView.ts` is a store (layer 4). The React components are views (layer 5). Nothing imports upward.

## Data flow

1. Host opens the plan stage. `useShopLines()` already produces the shop sheet's `Line[]` for the current house and night.
2. The owner clicks "Check stock". `ShopList` calls `setOpen(true)` on `useStockView` and `setShopOpen(false)` on `useToy`.
3. `StockDashboard` mounts only while open. It computes `today = localDay(new Date())` once on mount.
4. `stockRows(lines, STOCK, today)` returns one row per line. For each retailer it attaches the entry (or null), `stale`, `ageDays`, and `priced`. It also picks the counted cell (D1).
5. `stockSummary(rows, budget, shopTotal)` returns the Stock_Total, the priced and unpriced counts, the shop sheet total, and the budget.
6. The view renders the rows and the foot. Buy links are the entry's `url`, opened in a new tab with `rel="noopener noreferrer"`.
7. Nothing in this path writes to the store, `localStorage`, or the file.

## Components and Interfaces

### File plan

| File | Action | Contents |
|---|---|---|
| `src/shop/catalog.ts` | edit | Make `CATALOG` `as const satisfies readonly Product[]`, make `Product.noun` a `readonly` tuple, export `type ProductId = (typeof CATALOG)[number]['id']`. No product rows change. |
| `src/shop/stock.ts` | new | Types (`Retailer`, `StockStatus`, `IsoDay`, `StockEntry`, `StockMap`) and the `STOCK` data object. Header comment points to `docs/stock-instructions.md`. |
| `src/shop/stockCheck.ts` | new | Pure logic: `CHECK_FRESH_DAYS`, `RETAILERS`, `RETAILER_NAME`, `localDay`, `daysBetween`, `stockRows`, `stockSummary`. No React, no store. |
| `src/ui/stockView.ts` | new | `useStockView`: `open`, `setOpen`. Feature store beside the feature. |
| `src/ui/stockLines.ts` | new | `useStockRows()`: calls `useShopLines()` and `stockRows` with `STOCK` and today. Memoised like `shopLines.ts`. |
| `src/ui/StockDashboard.tsx` | new | The read-only sheet. Returns null when `open` is false. Escape and `stock-close` close it. |
| `src/ui/stock.css` | new | Sheet, table, cells, dots, foot. Only the tokens from `src/index.css`. |
| `src/ui/ShopList.tsx` | edit | Add the "Check stock" chip in `.shop__foot` (`data-testid="stock-open"`). |
| `src/ui/Hud.tsx` | edit | Mount `<StockDashboard />` in the plan-stage branch, beside `<Vibe />`. Not in the editing branch. |
| `docs/stock-instructions.md` | new | How the owner edits `stock.ts`. Public, no private data. |
| `ARCHITECTURE.md` | edit | Add a row to "Where a concept lives" (stock file and logic) and to the stores table (`useStockView`), in the same commit. |
| `.design/decisions.md` | edit at build time | Log D4, D6. |
| `docs/local/status.md` | edit at build time | One line when the step finishes. |

## Data Models

### Types (`src/shop/stock.ts`)

```ts
import type { ProductId } from './catalog'

export type Retailer = 'home-depot' | 'lowes' | 'spirit-halloween'
export type StockStatus = 'in' | 'out' | 'unknown'

type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
/** a calendar date as the owner writes it: YYYY-MM-DD */
export type IsoDay = `${Digit}${Digit}${Digit}${Digit}-${Digit}${Digit}-${Digit}${Digit}`

export interface StockEntry {
  /** the product page on that retailer's site, for the same pack the catalog prices */
  url: string
  /** US dollars for that pack, as the page shows it */
  price: number
  stock: StockStatus
  checkedOn: IsoDay
  /** optional store name or ZIP label */
  store?: string
}

/** keyed by product id, then retailer: a duplicate pair or an unknown id is a build error */
export type StockMap = Partial<Record<ProductId, Partial<Record<Retailer, StockEntry>>>>

export const STOCK: StockMap = { /* initial entries from stock-checks.md, see below */ }
```

### Initial entries (`STOCK` at first commit)

The source is the "Ready for `STOCK`" table in `stock-checks.md`, dated 2026-11-12. The table holds 12 rows. Each row is a `same` match with a price, so each one's `productId`, `retailer`, `price`, `stock`, and `url` are copied as the table gives them. Every entry has `checkedOn: '2026-11-12'` and no `store` label, because the check file records no store, city, or ZIP. The design does not copy the URLs; the table is the source.

Effect: the 12 entries cover 12 different products, each with one in-stock entry. Each of those products has a Chosen_Price (D1) until the stale rule applies. The entries are fresh through 2026-11-13 and stale from 2026-11-14 (D2), so the dashboard shows them as unpriced after that date until the owner re-checks. Products with no row in a column show "no check yet" there. A Lowe's row recorded as `not opened` is left out (D8).

## Logic and View Interfaces

### Pure logic (`src/shop/stockCheck.ts`)

```ts
/** the one place the staleness rule is set: a check is current through this many calendar days back */
export const CHECK_FRESH_DAYS = 1

export const RETAILERS: readonly Retailer[] = ['home-depot', 'lowes', 'spirit-halloween']
/** 'home-depot': 'Home Depot', 'lowes': "Lowe's", 'spirit-halloween': 'Spirit Halloween' */
export const RETAILER_NAME: Record<Retailer, string>

/** structural (D9): the shop line fields this logic and the view read; no import from ui/ */
export interface StockLine {
  key: string
  item: string
  packs: number
}

export interface Cell {
  retailer: Retailer
  /** null: no check yet for this retailer */
  entry: StockEntry | null
  ageDays: number | null
  stale: boolean
  /** a usable price: positive, finite, and not null */
  priced: boolean
}

export interface StockRow {
  line: StockLine       // structural (D9): key, item, packs from the shop line
  cells: Record<Retailer, Cell>
  /** the counted cell (D1), or null when the product is unpriced */
  counted: Cell | null
  /** counted.entry.price × line.packs, rounded to cents; null when unpriced */
  countedCost: number | null
}

export interface StockSummary {
  /** sum of countedCost over priced rows */
  total: number
  pricedCount: number
  unpricedCount: number
  /** the shop sheet's total for the same lines */
  shopTotal: number
  budget: number
}

export function localDay(now: Date): IsoDay
export function daysBetween(from: IsoDay, to: IsoDay): number
export function stockRows(lines: readonly StockLine[], stock: StockMap, today: IsoDay): StockRow[]
export function stockSummary(rows: readonly StockRow[], shopTotal: number, budget: number): StockSummary
```

`daysBetween` and the staleness check work on `IsoDay` strings and UTC midnights, so they are deterministic and take `today` as an argument. Only `localDay` reads the clock or the time zone.

### Rules inside `stockRows`

- A cell is `priced` when `entry` exists, `entry.price` is a positive finite number.
- `stale` is `ageDays > CHECK_FRESH_DAYS`. A future `checkedOn` gives a negative age, so it is not stale. The dashboard shows the date as written; a typo is the owner's to fix.
- `counted` is the first cell in `RETAILERS` order that has the lowest price among cells with `entry.stock === 'in'`, `!stale`, and `priced`.
- A line whose `packs` is not an integer count cannot happen (`src/ui/ShopList.tsx` produces whole packs), so `countedCost` uses `packs` directly.

### View

`StockDashboard` (desktop-first):

- Sheet: right side, 880 px wide or the viewport minus padding, max height like `.shop`. Same glass recipe as `.shop` in `shop.css`: `--glass-hover`, `--glass-blur`, `--glass-edge`, radius `--r-card`.
- Header: "Stock check" (h2, 19 px, 900), a caption "Typed in by hand from the stock file. Not live." and the close button (`stock-close`).
- Table: columns are Product (name, pack caption from `lineDetail`), Home Depot, Lowe's, Spirit Halloween, Counted. Each retailer cell shows, in order: the price, the stock label with its dot, the check date, the store label if any, the stale marker with age, and the retailer name as the buy link (`stock-link-<key>-<retailer>`). A missing entry shows "no check yet" with no price or stock (requirement 3.3).
- Counted column: "$94.98 × 1 from Home Depot" for a priced row, "unpriced" otherwise.
- Foot: Stock_Total as a caption ("about $X from N priced products"), the unpriced count, the shop sheet total, and the budget ("$Y budget"). Over budget uses `--pumpkin` on the overrun figure only. A last line: "Prices were hand-entered on their check dates and may have changed."
- Motion: sheet arrives with the shop sheet's `shop-in` pattern; rows stagger with `--i`. Transforms and opacity only. Reduced motion removes the stagger.
- Test ids: `stock-dashboard`, `stock-close`, `stock-open` (shop sheet), `stock-row-<key>`, `stock-cell-<key>-<retailer>`, `stock-link-<key>-<retailer>`, `stock-total`, `stock-unpriced`.

## Error handling

| Case | Behaviour |
|---|---|
| Product id not in `CATALOG` | Build fails (excess key in a typed object). |
| Duplicate `productId` and `retailer` | Build fails (duplicate object key). |
| `retailer`, `stock`, or `checkedOn` format wrong | Build fails (type). |
| Positive price violated (0, negative, NaN) | Cell shows "no price", product unpriced, counted in `unpricedCount`. Not a build error (D3a). |
| No entry for a retailer | "no check yet"; the cell is not priced. |
| Every entry is `unknown` or stale | Product unpriced; total excludes it; the foot states the count. |
| Date in the future | Shown as written, not stale. |
| Lines empty (no toys placed) | The dashboard shows the empty caption from the shop sheet ("Drop a toy in a room to start a list.") and a total of $0. |

The dashboard never throws on bad data: every lookup returns null or a flag.

## Testing Strategy

This project has no test framework and none is wanted (tech.md). Verification is by looking, plus the build checks.

**Property-based testing does not apply.** The logic is small and deterministic, and the important correctness rules are enforced by the type system and the build. The Correctness Properties section is omitted for that reason.

Checks, in order:

1. `npm run check` (build then lint, zero warnings). The build is the test for requirements 7.1–7.3. Confirm by temporarily adding a bad id, a duplicate pair, and a bad date to `stock.ts`, watching the build fail, then reverting. Do not commit the bad edits.
2. `npm run unused`: `stockCheck.ts`'s exports (`localDay`, `daysBetween`, `RETAILER_NAME`) must each have a caller.
3. Look at it at 1440×900:
   - Recorded state (the 12 entries from `stock-checks.md`): three retailer columns, "no check yet" wherever a product has no row for that retailer, the Counted column, and the foot. Take this screenshot on 2026-11-13 or earlier, or the entries show as stale.
   - Temporary local edit (reverted before commit): one `in` price, one row checked two days ago (stale), one row over budget. Check the gold dot, the lavender stale marker, the pumpkin overrun.
   - Screenshots saved under `docs/local/evidence/retailer-inventory-dashboard/`.
4. Click through: the "Check stock" chip opens the dashboard and closes the shop sheet; Escape and `stock-close` close it; each buy link opens a new tab.
5. Guest page: `/?invite=1&to=Priya` shows no stock entry point (requirement 3.6). Confirm the component is not in the guest tree.

Unit tests are not added, per tech.md.

## Notes for implementation

- The shop sheet's price, total, and budget stay unchanged. The dashboard only reads.
- `docs/stock-instructions.md` tells the owner: find the product id in `catalog.ts`; add or edit its retailer key; enter the price for the pack the catalog's `unit` column names; set `stock` to `'in'`, `'out'`, or `'unknown'` from the page; set `checkedOn` to today's date. Run `npm run check`.
- Lowe's rows recorded as `not opened` in `stock-checks.md` are not entered. Their cells show "no check yet" until the owner re-checks the page. Target and Amazon are not retailers in this spec, so their products show "no check yet" in the three columns.
