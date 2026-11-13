# Requirements Document

## Introduction

The shop sheet (`src/shop/catalog.ts`, `src/shop/looks.ts`) lists the products a host needs for the night, each with a
price and a buy link. Stock and price at a retailer change, so the owner checks the buy pages by hand and records each
check in one data file, `src/shop/stock.ts`.

This feature adds a read-only host dashboard that shows, for each product on the shop sheet, the Home Depot, Lowe's, and Spirit
Halloween entries from that file: price, stock, the date it was checked, a stale flag, and a buy link. It also shows a
running total of the chosen prices against the budget.

Scope for this version:

- Retailers: Home Depot, Lowe's, and Spirit Halloween. Lowe's is a hand-checked retailer: no API, no partnership, no scraping.
- Values come from hand checks only. No retailer API, no scraping, no partner program.
- Data is hard-coded in the repo. No database table, no localStorage, no sign-in, no paid data vendor, no scheduled refresh.
- The owner edits `src/shop/stock.ts` by hand. The app never writes to it.

Every value is a hand-entered, dated record. The dashboard never presents a value as live.

## Glossary

- **Stock_File**: `src/shop/stock.ts`, the one data file the owner edits by hand. It holds a list of Stock_Entries.
- **Stock_Entry**: one row of the Stock_File. It has the fields listed in Requirement 1.
- **Catalog_Product**: one row of `CATALOG` in `src/shop/catalog.ts`, identified by its `id`.
- **Retailer**: one of three values: `home-depot` (Home Depot), `lowes` (Lowe's), or `spirit-halloween` (Spirit Halloween).
- **Stock_Status**: the stock value of a Stock_Entry: `in` (shown as "in stock"), `out` (shown as "out of stock"), or
  `unknown` (shown as "unknown").
- **Stale_Threshold**: a named constant of 24 hours. It is the one place the staleness age is set.
- **Stale_Entry**: a Stock_Entry whose `checkedOn` date is earlier than yesterday's date in the owner's local time zone.
  A `checkedOn` date holds no time of day, so the dashboard compares calendar dates, not hours. See open question 2.
- **Chosen_Price**: for one Catalog_Product, the lowest `price` among its Stock_Entries whose Stock_Status is `in` and
  which are not Stale_Entries. See open question 1.
- **Stock_Total**: the sum of Chosen_Prices, each multiplied by the pack count the shop sheet uses for that product.
- **Shop_Sheet_Total**: the total the shop sheet shows from catalog prices, computed by `totalFor` in
  `src/shop/catalog.ts`.
- **Host_Dashboard**: the desktop host view that shows the rows, the stock values, and the Stock_Total.

## Requirements

### Requirement 1: Stock file entries

**User Story:** As the owner, I want one plain data file with one row per product and retailer, so that I can record a check by editing one file.

#### Acceptance Criteria

1. THE Stock_File SHALL hold its Stock_Entries as one list in the TypeScript file `src/shop/stock.ts`.
2. THE Stock_Entry SHALL have these fields:
   - `productId`: text that matches an `id` in `CATALOG`
   - `retailer`: `'home-depot'`, `'lowes'`, or `'spirit-halloween'`
   - `url`: text, the product page on that retailer's site
   - `price`: a positive number of US dollars
   - `stock`: `'in'`, `'out'`, or `'unknown'`
   - `checkedOn`: text in `YYYY-MM-DD` form, the date the owner checked the page
   - `store`: optional free text, a store name or ZIP code label
3. THE Stock_File SHALL hold at most one Stock_Entry for each pair of `productId` and `retailer`.
4. WHERE a Stock_Entry has a `store` value, THE Host_Dashboard SHALL show that label beside the retailer name.
5. THE Stock_File SHALL change only when the owner edits it by hand.
6. THE Stock_Entry SHALL store only the fields in criterion 2, with no account, customer, or personal data.
7. WHILE a Lowe's check is recorded as `not opened` in `stock-checks.md`, THE Stock_File SHALL hold no `lowes` Stock_Entry for that product until the owner re-checks that page.

### Requirement 2: Stale marking

**User Story:** As the owner, I want old checks marked clearly, so that I do not shop from a price that may no longer hold.

#### Acceptance Criteria

1. THE Host_Dashboard SHALL read the Stale_Threshold of 24 hours from one named constant.
2. WHILE a Stock_Entry's `checkedOn` date is earlier than yesterday's date in the owner's local time zone, THE Host_Dashboard SHALL mark that entry as stale.
3. WHEN a Stock_Entry is marked stale, THE Host_Dashboard SHALL show its age in days beside the stale marker.
4. WHEN a Stock_Entry's `checkedOn` date is today's or yesterday's date, THE Host_Dashboard SHALL NOT mark that entry as stale.

### Requirement 3: Dashboard rows

**User Story:** As the owner, I want one page that shows each product, what each retailer has, and the buy link, so that I can buy in one pass.

#### Acceptance Criteria

1. THE Host_Dashboard SHALL list one row for each product the shop sheet lists, with the same quantity and pack count the shop sheet computes.
2. THE Host_Dashboard SHALL show three retailer columns, Home Depot, Lowe's, and Spirit Halloween, and for each row and each column the price, the Stock_Status, the `checkedOn` date, the `store` label if any, and the stale marker if any.
3. IF a Catalog_Product has no Stock_Entry for a Retailer, THEN THE Host_Dashboard SHALL show that retailer as `no check yet` and SHALL NOT show a price or a Stock_Status for it.
4. WHERE a Stock_Entry exists, THE Host_Dashboard SHALL link the Retailer name to the entry's `url` in a new tab with `rel="noopener noreferrer"`.
5. WHILE the viewport width is 1440 pixels, THE Host_Dashboard SHALL show every row without horizontal scrolling.
6. THE Host_Dashboard SHALL be reachable only from the host's own stages, and SHALL NOT appear on the guest page or in an invite link.

### Requirement 4: Running total against the budget

**User Story:** As the owner, I want one total of the best in-stock prices, so that I can see whether the night fits the budget.

#### Acceptance Criteria

1. THE Host_Dashboard SHALL compute the Chosen_Price for each Catalog_Product that has one.
2. THE Host_Dashboard SHALL compute the Stock_Total from the Chosen_Prices, using the same pack counts that the shop sheet uses.
3. WHEN a Catalog_Product has no Chosen_Price, THE Host_Dashboard SHALL leave that product out of the Stock_Total and SHALL show the number of such products beside the total.
4. THE Host_Dashboard SHALL show the Stock_Total beside the budget the shop sheet uses and beside the Shop_Sheet_Total.
5. THE Host_Dashboard SHALL state beside the Stock_Total that prices are hand-entered on their `checkedOn` dates and may have changed since.

### Requirement 5: Read-only view

**User Story:** As the owner, I want the dashboard to show values without changing them, so that every edit is a deliberate change in the file.

#### Acceptance Criteria

1. THE Host_Dashboard SHALL be read-only, and its only controls SHALL be the buy links in Requirement 3.4.
2. THE Host_Dashboard SHALL take every price and stock value from the Stock_File.

### Requirement 6: Honest labelling

**User Story:** As the owner, I want every value to show when and how it was recorded, so that I never mistake a hand check for a live price.

#### Acceptance Criteria

1. THE Host_Dashboard SHALL show the `checkedOn` date beside every price and Stock_Status.
2. THE Host_Dashboard SHALL label every price and Stock_Status as entered by hand.
3. THE Host_Dashboard SHALL show the date the page was viewed only in its own label, and SHALL NOT show it in place of a `checkedOn` date.

### Requirement 7: Build check of stock entries

**User Story:** As the owner, I want a broken or misspelled entry to stop the build, so that a wrong product id never reaches the host page.

#### Acceptance Criteria

1. WHEN `npm run build` runs and a `productId` in the Stock_File is not an `id` in `CATALOG`, THE build SHALL fail.
2. WHEN `npm run build` runs and a Stock_Entry has a `retailer`, `stock`, or field value outside the set in Requirement 1, THE build SHALL fail.
3. WHEN `npm run build` runs and two Stock_Entries share a `productId` and `retailer`, THE build SHALL fail.

## Out of scope for this version

- Retailer APIs, partner programs, and any scraping of retailer pages.
- Paid data vendors.
- A database table, localStorage storage, or any sign-in.
- Scheduled or automatic refresh.
- Snapshot history. The Stock_File holds one entry per product and retailer.
- A form in the app for recording checks. The owner edits the file.
- Target and Amazon, and any retailer other than the three in Requirement 1.
- Any guest-facing stock view.

## Open questions

1. **Which retailer price counts toward the total.** The proposed default is the lowest in-stock, non-stale price (the
   Chosen_Price). The alternative is that the owner marks one entry per product as the one to buy, which needs an extra
   field in Requirement 1. Which one applies?
2. **How "more than 24 hours" applies to a date.** `checkedOn` holds only a date, so the rule in Requirement 2 uses
   calendar days: an entry is stale when its date is before yesterday. An entry checked yesterday at 9 am could be
   about 33 hours old, and this rule would still count it as fresh. Is the calendar-day rule acceptable, or should the
   file hold a time as well?
3. **Checking the price and date format.** The build can check field types and product ids, but a TypeScript type cannot
   require a positive price or a `YYYY-MM-DD` string. Should those rules be enforced by a build step beyond the checks
   the project already runs, or left to the owner when editing?
