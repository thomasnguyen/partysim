// catalog: the shop total is the sum of its lines, and every catalog row is a real, priced, dated product.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { CATALOG, linesFor, totalFor } from '../../src/shop/catalog'
import { property } from '../shared/fcConfig'
import { shopState } from './arbitraries'

/** dollars to whole cents, so sums compare as integers and a float's last bit never decides a test */
const cents = (dollars: number): number => Math.round(dollars * 100)

/** a real calendar day written YYYY-MM-DD: the text round-trips through a date, so 2026-02-30 is not one */
function isCalendarDay(text: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (!m) return false
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return d.toISOString().slice(0, 10) === text
}

describe('catalog', () => {
  it('isCalendarDay, the day check the catalog rows use, accepts a real day and rejects a date that is not on the calendar', () => {
    expect(isCalendarDay('2026-11-07')).toBe(true)
    expect(isCalendarDay('2028-02-29')).toBe(true)
    expect(isCalendarDay('2026-02-30')).toBe(false)
    expect(isCalendarDay('2026-13-01')).toBe(false)
    expect(isCalendarDay('2026-1-07')).toBe(false)
    expect(isCalendarDay('Nov 7, 2026')).toBe(false)
  })

  it('linesFor, totalFor — the generated shop states reach real lines, so the total property never passes over an empty list', () => {
    const states = fc.sample(shopState, { seed: 1, numRuns: 100 })
    const withLines = states.filter((s) => linesFor(s).length > 0).length
    const withGames = states.filter((s) => linesFor(s).some((l) => l.group === 'Games')).length
    expect(withLines).toBeGreaterThan(80)
    expect(withGames).toBeGreaterThan(10)
  })

  property(
    'property: totalFor, linesFor — the total is the sum of its lines, and each line is its packs times its price',
    fc.property(shopState, (s) => {
      const lines = linesFor(s)
      let sum = 0
      for (const l of lines) {
        expect(l.qty, `${l.key} qty`).toBeGreaterThan(0)
        expect(CATALOG.some((p) => p.id === l.item.id), `${l.key} is a catalog row`).toBe(true)
        // packs is the smallest whole number of purchases that covers the quantity
        expect(l.packs, `${l.key} packs for ${l.qty} at ${l.item.qtyPer} a pack`).toBe(Math.ceil(l.qty / l.item.qtyPer))
        expect(l.packs * l.item.qtyPer, `${l.key} covers the quantity`).toBeGreaterThanOrEqual(l.qty)
        expect((l.packs - 1) * l.item.qtyPer, `${l.key} has no spare pack`).toBeLessThan(l.qty)
        // the cost, as whole cents, so no float noise: packs times the price in cents
        expect(cents(l.cost), `${l.key} cost`).toBe(l.packs * cents(l.item.price))
        sum += cents(l.cost)
      }
      expect(cents(totalFor(s)), 'totalFor').toBe(sum)
    }),
  )

  it('CATALOG, the rows linesFor prices — every row has a unique id, an https url, a positive price, a whole pack size and a real day', () => {
    const ids = new Set<string>()
    for (const row of CATALOG) {
      expect(ids.has(row.id), `${row.id} is listed twice`).toBe(false)
      ids.add(row.id)
      // `new URL` throws on text that is not a URL, which fails the row with its own message
      expect(new URL(row.url).protocol, `${row.id} url ${row.url}`).toBe('https:')
      expect(Number.isFinite(row.price) && row.price > 0, `${row.id} price ${row.price}`).toBe(true)
      expect(Number.isInteger(row.qtyPer) && row.qtyPer >= 1, `${row.id} qtyPer ${row.qtyPer}`).toBe(true)
      expect(isCalendarDay(row.checked), `${row.id} checked ${row.checked}`).toBe(true)
    }
    expect(ids.size).toBe(CATALOG.length)
  })
})
