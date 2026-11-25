// looks: a look prices only catalog products, and the decor planner keeps clear of the food tables.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { siteOf } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import type { Layout, PlacedYardProp } from '../../src/layout/types'
import { foodKeepOut, foodPlaceable } from '../../src/sim/places'
import { CATALOG, linesFor, LOOK_DECOR } from '../../src/shop/catalog'
import { planDecor, type P2 } from '../../src/shop/decorPlan'
import { dressPlace, freeSpot, LOOKS, type LookId, type LookResult } from '../../src/shop/looks'
import { property } from '../shared/fcConfig'
import { courtDecorCase, decorCase, frontDecorCase, layoutAndLook, unpricedYardProps } from './arbitraries'

describe('looks', () => {
  it('LOOKS build — the three looks exist and place something on every sample layout, so the pricing property never passes over nothing', () => {
    expect(LOOKS.map((l) => l.id)).toEqual(['pumpkin-patch', 'graveyard', 'full-haunt'])
    for (const look of LOOKS) {
      for (const layout of [...new Set(fc.sample(layoutAndLook, { seed: 1, numRuns: 60 }).map((c) => c.layout))]) {
        const r = look.build(layout, siteOf(layout))
        expect(r.props.length + r.yardProps.length, `${look.id} on ${layout.id}`).toBeGreaterThan(0)
      }
    }
  })

  /** what `countsFor` should report for the things a look placed, worked out here from the placed things themselves */
  const placedCounts = (layout: Layout, look: LookId, r: LookResult): Map<string, number> => {
    const want = new Map<string, number>()
    const add = (key: string, n: number) => want.set(key, (want.get(key) ?? 0) + n)
    const fogRooms = new Set<string>()
    for (const p of r.props) {
      if (p.kind === 'fog') fogRooms.add(p.roomId)
      else add(`prop:${p.kind}`, 1)
    }
    add('prop:fog', fogRooms.size)
    // a stake about every 1.5 m with both ends lit, and at least four
    for (const y of r.yardProps) add(`yard:${y.kind}`, y.kind === 'pathlights' ? Math.max(4, Math.ceil((y.length ?? 6) / 1.5) + 1) : 1)
    // a look that dresses the gate also puts its pumpkins on the list
    if (LOOK_DECOR[look].includes('gatepumpkins')) add('prop:pumpkin', planDecor(layout).gatePumpkins.length)
    return want
  }

  property(
    'property: LOOKS build, linesFor — every toy and yard prop a look places is priced, in the right quantity',
    fc.property(layoutAndLook, unpricedYardProps, ({ layout, look }, unpriced) => {
      const result = LOOKS.find((l) => l.id === look)!.build(layout, siteOf(layout))
      const where = `${look} on ${layout.id}`
      const rows = new Set<string>(CATALOG.map((p) => p.mapsTo))
      for (const p of result.props) expect(rows.has(`prop:${p.kind}`), `${where}: toy ${p.kind} has a row`).toBe(true)
      for (const y of result.yardProps) {
        // a look drops path lights and a fog machine; a speaker, a drinks table or a food table is never its to place
        expect(['pathlights', 'fogmachine'], `${where}: yard prop ${y.kind}`).toContain(y.kind)
        expect(rows.has(`yard:${y.kind}`), `${where}: yard prop ${y.kind} has a row`).toBe(true)
      }
      const lines = linesFor({ props: result.props, yardProps: result.yardProps, layout, lookId: look })
      expect(lines.length, `${where}: a look has something to buy`).toBeGreaterThan(0)
      // each placed kind has exactly one line, whose product maps to that kind and whose quantity is what was placed
      for (const [mapsTo, qty] of placedCounts(layout, look, result)) {
        if (qty === 0) continue
        const own = lines.filter((l) => l.item.mapsTo === mapsTo)
        expect(own.map((l) => l.qty), `${where}: lines for ${mapsTo}`).toEqual([qty])
      }
      // a speaker, a drinks table and a food table stand in no catalog row: put out beside the look they add no line
      for (const kind of ['speaker', 'bar', 'food']) expect(rows.has(`yard:${kind}`), `a ${kind} has no row`).toBe(false)
      const withExtras = linesFor({ props: result.props, yardProps: [...result.yardProps, ...unpriced], layout, lookId: look })
      expect(withExtras.map((l) => [l.key, l.qty, l.cost]), `${where}: unpriced yard props change nothing`).toEqual(lines.map((l) => [l.key, l.qty, l.cost]))
    }),
  )

  /** throws when the point is inside a keep-out circle (on the edge is outside); a plain Error so no assertion library shortens the text */
  const clearOf = (label: string, p: readonly [number, number], keep: readonly { x: number; y: number; r: number }[]): void => {
    for (const c of keep) {
      const d = Math.hypot(p[0] - c.x, p[1] - c.y)
      if (d < c.r) throw new Error(`${label}: (${p[0]}, ${p[1]}) is ${d.toFixed(2)} m from the food keep-out at (${c.x.toFixed(2)}, ${c.y.toFixed(2)}), radius ${c.r.toFixed(2)}`)
    }
  }

  it('foodKeepOut — the generated food tables stand where the sim allows one, and the keep-out has circles to test against', () => {
    const cases = fc.sample(decorCase, { seed: 1, numRuns: 60 })
    expect(cases.some((c) => c.food.length > 0)).toBe(true)
    for (const c of cases) expect(foodKeepOut(c.layout, c.food).length, c.layout.id).toBeGreaterThan(0)
  })

  it('foodKeepOut — every court case has a table standing in the courtyard, so the court toys are tested beside one', () => {
    const cases = fc.sample(courtDecorCase, { seed: 1, numRuns: 50 })
    expect(cases.filter((c) => c.food.length > 0).length).toBeGreaterThan(30)
    expect(new Set(cases.map((c) => c.layout.id))).toEqual(new Set(['lanterncourt']))
  })

  /** every harvest piece the planner placed, with a name for the message */
  const harvest = (plan: ReturnType<typeof planDecor>) => [['hay bale', plan.hay], ['corn stook', plan.corn]] as const

  property(
    'property: planDecor — tombstones stay out of the food keep-out circles',
    fc.property(decorCase, ({ layout, level, food }) => {
      const keep = foodKeepOut(layout, food)
      for (const p of planDecor(layout, level, food).tombstones) clearOf(`tombstone on ${layout.id} at level ${level}`, [p.x, p.y], keep)
    }),
  )

  property(
    'property: planDecor — hay bales and corn stooks stay out of the food keep-out circles',
    fc.property(frontDecorCase, ({ layout, level, food }) => {
      const keep = foodKeepOut(layout, food)
      for (const [name, placed] of harvest(planDecor(layout, level, food))) {
        for (const p of placed) clearOf(`${name} on ${layout.id} at level ${level}`, [p.x, p.y], keep)
      }
    }),
  )

  it('planDecor — a hay stack with a bale inside a food keep-out circle goes to the next corner or is left out', () => {
    // The property above puts tables on whole metres, where the cleared-cell test already turns the stack away. Here a
    // table goes on every quarter metre near the stack's own corner, and only the tables whose circle holds one of its
    // bale centres count: the stack is checked by the bale test alone there.
    let inCircle = 0
    for (const layout of layouts) {
      for (const level of [1, 2, 3] as const) {
        const bales = planDecor(layout, level, []).hay
        expect(bales.length, `${layout.id} at level ${level} has a hay stack with no table out`).toBeGreaterThan(0)
        const near = (x: number, y: number) => bales.some((b) => Math.hypot(b.x - x, b.y - y) < 3)
        const site = siteOf(layout)
        for (let y = site.y; y <= site.y + site.d; y += 0.25) {
          for (let x = site.x; x <= site.x + site.w; x += 0.25) {
            if (!near(x, y) || !foodPlaceable(layout, x, y)) continue
            const food: PlacedYardProp[] = [{ id: 'food-0', kind: 'food', x, y, yaw: 0, seed: 0.5 }]
            const keep = foodKeepOut(layout, food)
            if (!bales.some((b) => keep.some((c) => Math.hypot(b.x - c.x, b.y - c.y) < c.r))) continue
            inCircle++
            for (const b of planDecor(layout, level, food).hay) clearOf(`hay bale on ${layout.id} at level ${level}, table at (${x}, ${y})`, [b.x, b.y], keep)
          }
        }
      }
    }
    // a table that puts a bale inside a circle exists on every sample, so this cannot pass by never meeting one
    expect(inCircle).toBeGreaterThan(0)
  })

  property(
    'property: dressPlace, freeSpot — a toy dressed on the back yard, or one more placed on either yard, stays out of the food keep-out circles',
    fc.property(decorCase, ({ layout, level, food, look, side, toy }) => {
      const keep = foodKeepOut(layout, food)
      const site = siteOf(layout)
      const where = `${look} ${side} yard of ${layout.id} at level ${level}`
      const back = dressPlace(layout, site, look, 'back', level, [], food)
      for (const p of back.props) clearOf(`dressPlace ${look} back yard of ${layout.id} at level ${level}`, [p.x, p.y], keep)
      // one more toy, with the others already standing
      const taken: P2[] = back.props.map((p) => [p.x, p.y])
      const spot = freeSpot(layout, site, toy, side, level, taken, food)
      if (spot) clearOf(`freeSpot ${toy} on the ${where}`, spot.at, keep)
    }),
  )

  property(
    'property: dressPlace, freeSpot — a toy dressed or placed in a court stays out of the food keep-out circles of a table standing in it',
    fc.property(courtDecorCase, ({ layout, level, food, look, toy }) => {
      const keep = foodKeepOut(layout, food)
      const site = siteOf(layout)
      const courts = site.zones.filter((z) => z.kind === 'court')
      expect(courts.length, `${layout.id} has a court`).toBeGreaterThan(0)
      for (const court of courts) {
        const dressed = dressPlace(layout, site, look, court, level, [], food)
        for (const p of dressed.props) clearOf(`dressPlace ${look} court ${court.id} of ${layout.id} at level ${level}`, [p.x, p.y], keep)
        const spot = freeSpot(layout, site, toy, court, level, dressed.props.map((p): P2 => [p.x, p.y]), food)
        if (spot) clearOf(`freeSpot ${toy} court ${court.id} of ${layout.id} at level ${level}`, spot.at, keep)
      }
    }),
  )

  property(
    'property: dressPlace — a toy dressed on the front yard stays out of the food keep-out circles',
    fc.property(decorCase, ({ layout, level, food, look }) => {
      const keep = foodKeepOut(layout, food)
      for (const p of dressPlace(layout, siteOf(layout), look, 'front', level, [], food).props) {
        clearOf(`dressPlace ${look} front yard of ${layout.id} at level ${level}`, [p.x, p.y], keep)
      }
    }),
  )
})
