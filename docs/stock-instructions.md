# Editing the stock file

The shop sheet's stock check reads `src/shop/stock.ts`. You edit that file by hand. The app never writes to it.

## Add or change one check

1. Find the product's `id` in `src/shop/catalog.ts` (for example `fog-400`).
2. In `src/shop/stock.ts`, find that id in `STOCK`. Add or edit its retailer key: `'home-depot'`, `lowes`, or
   `'spirit-halloween'`. There is at most one entry per product and retailer.
3. Fill in the entry:
   - `url`: the product page on that retailer's site.
   - `price`: US dollars for the pack the catalog's unit column names, as the page shows it.
   - `stock`: `'in'`, `'out'`, or `'unknown'`, from the page.
   - `checkedOn`: the date you checked the page, as `'YYYY-MM-DD'`.
   - `store` (optional): a store name or ZIP label, if the page was for one store.
4. Run `npm run check`. The build fails on a wrong product id, a duplicate retailer for one product, an unknown
   retailer or stock value, or a date that is not `YYYY-MM-DD`.

## What the dashboard does with it

- An entry older than one calendar day is marked stale and shows its age. Stale entries do not count toward the total.
- The counted price for a product is the lowest `in` price that is not stale. Ties go to Home Depot, then Lowe's,
  then Spirit Halloween.
- A price of zero or less is treated as no price.

## Example

```ts
'fog-400': {
  'home-depot': {
    url: 'https://www.homedepot.com/p/...',
    price: 72.99,
    stock: 'in',
    checkedOn: '2026-11-12',
  },
},
```

Prices are read off a page on a date. They can change after that date. The dashboard says so.
