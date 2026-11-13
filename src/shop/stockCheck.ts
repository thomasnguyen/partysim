// Pure stock-check logic: the retailer list, the freshness rule, and the date helpers. No React, no store, no DOM.
import type { IsoDay, Retailer, StockEntry, StockMap } from './stock'

/** a price check older than this many calendar days is stale: yesterday still counts as fresh */
export const CHECK_FRESH_DAYS = 1

/** the order the dashboard shows retailers in, and the tie-break for the counted cell */
export const RETAILERS: readonly Retailer[] = ['home-depot', 'lowes', 'spirit-halloween']

export const RETAILER_NAME: Record<Retailer, string> = {
  'home-depot': 'Home Depot',
  lowes: "Lowe's",
  'spirit-halloween': 'Spirit Halloween',
}

const DAY_MS = 86_400_000

/**
 * the owner's local calendar day for `now`. The only function here that reads the clock or the time zone,
 * so a caller decides when "today" is by passing the date in.
 */
export function localDay(now: Date): IsoDay {
  const y = String(now.getFullYear()).padStart(4, '0')
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}` as IsoDay
}

/** whole calendar days from `from` to `to` (negative if `to` is earlier). Computed on UTC midnights, so DST never shifts it. */
export function daysBetween(from: IsoDay, to: IsoDay): number {
  return Math.round((utcMidnight(to) - utcMidnight(from)) / DAY_MS)
}

function utcMidnight(day: IsoDay): number {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}

/**
 * The fields of a shop-sheet line this file reads. It matches `Line` in `shop/catalog.ts` structurally, so this
 * file never imports from `ui/`.
 */
export interface StockLine {
  key: string
  item: { id: string; name: string; unit: string }
  /** placed items this line covers */
  qty: number
  /** purchases needed */
  packs: number
}

export interface Cell {
  retailer: Retailer
  /** null: no check yet for this retailer */
  entry: StockEntry | null
  /** whole days since the check, or null with no entry. Negative when the check is dated after today. */
  ageDays: number | null
  stale: boolean
  /** the entry has a positive, finite price */
  priced: boolean
}

export interface StockRow<L extends StockLine = StockLine> {
  line: L
  cells: Record<Retailer, Cell>
  /** the lowest-priced usable cell, or null when the product is unpriced */
  counted: Cell | null
  /** the counted price times packs, rounded to cents; null when unpriced */
  countedCost: number | null
}

export interface StockSummary {
  /** sum of countedCost over the priced rows */
  total: number
  pricedCount: number
  unpricedCount: number
  /** the shop sheet's total for the same lines */
  shopTotal: number
  budget: number
}

const priceOk = (price: number) => Number.isFinite(price) && price > 0

function cellFor(retailer: Retailer, entry: StockEntry | undefined, today: IsoDay): Cell {
  if (!entry) return { retailer, entry: null, ageDays: null, stale: false, priced: false }
  // a check dated after today gives a negative age: it is not stale, and the date shows as written
  const ageDays = daysBetween(entry.checkedOn, today)
  return { retailer, entry, ageDays, stale: ageDays > CHECK_FRESH_DAYS, priced: priceOk(entry.price) }
}

/**
 * One row per shop line. The counted cell is the lowest price among entries that are in stock, not stale, and
 * priced. Strict `<` keeps the first retailer in RETAILERS order on a tie.
 */
export function stockRows<L extends StockLine>(lines: readonly L[], stock: StockMap, today: IsoDay): StockRow<L>[] {
  return lines.map((line) => {
    // the id comes from the shop sheet as a plain string, so index the map with a string key
    const byRetailer = (stock as Partial<Record<string, Partial<Record<Retailer, StockEntry>>>>)[line.item.id]
    const cells = {
      'home-depot': cellFor('home-depot', byRetailer?.['home-depot'], today),
      lowes: cellFor('lowes', byRetailer?.lowes, today),
      'spirit-halloween': cellFor('spirit-halloween', byRetailer?.['spirit-halloween'], today),
    } satisfies Record<Retailer, Cell>
    let counted: Cell | null = null
    let best = Infinity
    for (const r of RETAILERS) {
      const cell = cells[r]
      const entry = cell.entry
      if (!entry || entry.stock !== 'in' || cell.stale || !cell.priced) continue
      if (entry.price < best) {
        best = entry.price
        counted = cell
      }
    }
    const countedEntry = counted?.entry
    const countedCost = countedEntry ? Math.round(countedEntry.price * line.packs * 100) / 100 : null
    return { line, cells, counted, countedCost }
  })
}

/** the foot's totals: the Stock_Total over priced rows, the unpriced count, and the shop sheet's own total and budget */
export function stockSummary(rows: readonly StockRow[], shopTotal: number, budget: number): StockSummary {
  let total = 0
  let pricedCount = 0
  for (const row of rows) {
    if (row.countedCost === null) continue
    total += row.countedCost
    pricedCount++
  }
  return {
    total: Math.round(total * 100) / 100,
    pricedCount,
    unpricedCount: rows.length - pricedCount,
    shopTotal,
    budget,
  }
}
