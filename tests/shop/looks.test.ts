// looks: a look prices only catalog products, and the decor planner keeps clear of the food tables.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { siteOf } from '../../src/layout/derive'
import { foodKeepOut } from '../../src/sim/places'
import { CATALOG, linesFor } from '../../src/shop/catalog'
import { planDecor, type P2 } from '../../src/shop/decorPlan'
import { dressPlace, freeSpot, LOOKS } from '../../src/shop/looks'
import { knownBug, property } from '../shared/fcConfig'
import { decorCase, frontDecorCase, layoutAndLook, unpricedYardProps } from './arbitraries'

describe('looks', () => {
  it('the three looks exist and place something on every sample layout, so the pricing property never passes over nothing', () => {
    expect(LOOKS.map((l) => l.id)).toEqual(['pumpkin-patch', 'graveyard', 'full-haunt'])
    for (const look of LOOKS) {
      for (const layout of [...new Set(fc.sample(layoutAndLook, { seed: 1, numRuns: 60 }).map((c) => c.layout))]) {
        const r = look.build(layout, siteOf(layout))
        expect(r.props.length + r.yardProps.length, `${look.id} on ${layout.id}`).toBeGreaterThan(0)
      }
    }
  })

  property(
    'property: looks — a look places only toys and yard props the catalog prices, and its list holds only catalog rows',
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
      const ids = new Set<string>(CATALOG.map((p) => p.id))
      const lines = linesFor({ props: result.props, yardProps: result.yardProps, layout, lookId: look })
      expect(lines.length, `${where}: a look has something to buy`).toBeGreaterThan(0)
      for (const l of lines) {
        expect(ids.has(l.item.id), `${where}: line ${l.key}`).toBe(true)
        expect(CATALOG.find((p) => p.id === l.item.id), `${where}: line ${l.key} is the catalog's own row`).toBe(l.item)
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

  it('the generated food tables stand where the sim allows one, and the keep-out has circles to test against', () => {
    const cases = fc.sample(decorCase, { seed: 1, numRuns: 60 })
    expect(cases.some((c) => c.food.length > 0)).toBe(true)
    for (const c of cases) expect(foodKeepOut(c.layout, c.food).length, c.layout.id).toBeGreaterThan(0)
  })

  /** every harvest and graveyard piece the planner placed, with a name for the message */
  const harvest = (plan: ReturnType<typeof planDecor>) => [['hay bale', plan.hay], ['corn stook', plan.corn]] as const

  property(
    'property: decor — tombstones stay out of the food keep-out circles',
    fc.property(decorCase, ({ layout, level, food }) => {
      const keep = foodKeepOut(layout, food)
      for (const p of planDecor(layout, level, food).tombstones) clearOf(`tombstone on ${layout.id} at level ${level}`, [p.x, p.y], keep)
    }),
  )

  // Fails on unmodified code: planDecor tests that the circle round a harvest corner's first bale is clear, then stands
  // the corn stooks up to 1.2 m from that point, and the odd bale off it, so they can land inside a food table's circle.
  // The expectation is the requirement's (6.6); the code is wrong. Fix task: 8.5, to be added by the Lead (src/shop/decorPlan.ts).
  knownBug(
    'task 8.5',
    'from the food keep-out at',
    'property: decor — hay bales and corn stooks stay out of the food keep-out circles',
    fc.property(frontDecorCase, ({ layout, level, food }) => {
      const keep = foodKeepOut(layout, food)
      for (const [name, placed] of harvest(planDecor(layout, level, food))) {
        for (const p of placed) clearOf(`${name} on ${layout.id} at level ${level}`, [p.x, p.y], keep)
      }
    }),
  )

  property(
    'property: decor — a toy dressed on the back yard, or one more placed on either yard, stays out of the food keep-out circles',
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

  // Fails on unmodified code: dressPlace's front yard puts the look's porch pumpkins at fixed spots either side of the
  // steps and never asks foodKeepOut, so a food table whose circles or line reach the steps has a pumpkin inside one. The
  // expectation is the requirement's (6.7) and the doc comment's ("toys keep clear of the food tables in effect"); the
  // code is wrong. Fix task: 8.5, to be added by the Lead (src/shop/looks.ts).
  knownBug(
    'task 8.5',
    'from the food keep-out at',
    'property: decor — a toy dressed on the front yard stays out of the food keep-out circles',
    fc.property(decorCase, ({ layout, level, food, look }) => {
      const keep = foodKeepOut(layout, food)
      for (const p of dressPlace(layout, siteOf(layout), look, 'front', level, [], food).props) {
        clearOf(`dressPlace ${look} front yard of ${layout.id} at level ${level}`, [p.x, p.y], keep)
      }
    }),
  )
})
