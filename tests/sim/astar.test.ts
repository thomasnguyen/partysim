// makePathFinder().findPath: a found route is walkable and straight-segmented, a blocked end finds nothing, and the
// answer agrees with a plain flood fill. Run on the walk grids of the sample houses, with generated extra walls so
// there are pockets a route cannot reach.
import * as fc from 'fast-check'
import { describe, expect } from 'vitest'
import { layouts } from '../../src/layout/samples'
import { makePathFinder } from '../../src/sim/astar'
import { siteNav } from '../../src/sim/siteNav'
import type { SimGrid } from '../../src/sim/types'
import { property } from '../shared/fcConfig'

const BASE = new Map(layouts.map((l) => [l.id, siteNav(l).grid]))
const layoutId = fc.constantFrom(...layouts.map((l) => l.id))

/** a block of extra wall cells: where, and how big */
interface Rect {
  c: number
  r: number
  w: number
  h: number
}

/** the grid of a sample with extra wall blocks on a copy of its blocked layer. The path finder and the reference both read only `blocked`. */
function gridWith(id: string, rects: readonly Rect[]): SimGrid {
  const base = BASE.get(id)!
  const blocked = base.blocked.slice()
  for (const { c, r, w, h } of rects) {
    for (let row = r; row < r + h; row++) {
      for (let col = c; col < c + w; col++) if (base.inBounds(col, row)) blocked[base.cellIndex(col, row)] = 1
    }
  }
  return { ...base, blocked }
}

const blockedAt = (g: SimGrid, c: number, r: number): boolean => !g.inBounds(c, r) || g.blocked[g.cellIndex(c, r)] === 1

/** extra walls: scattered blocks that make a route bend, and full-width strips that cut the grid in two, some with a gap */
const cellRect = (w: fc.Arbitrary<number>, h: fc.Arbitrary<number>) =>
  fc.record({ c: fc.integer({ min: 0, max: 111 }), r: fc.integer({ min: 0, max: 122 }), w, h })
const blocks = fc.array(cellRect(fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 12 })), { minLength: 5, maxLength: 60 })
const strips = fc
  .array(
    fc.record({
      across: fc.boolean(),
      at: fc.integer({ min: 0, max: 122 }),
      /** where the gap starts, and how wide (0: sealed) */
      gap: fc.integer({ min: 0, max: 111 }),
      gapWidth: fc.constantFrom(0, 0, 1, 2, 5),
    }),
    { minLength: 1, maxLength: 3 },
  )
  .map((list) =>
    list.flatMap(({ across, at, gap, gapWidth }): Rect[] =>
      across
        ? [{ c: 0, r: at, w: gap, h: 1 }, { c: gap + gapWidth, r: at, w: 200, h: 1 }]
        : [{ c: at, r: 0, w: 1, h: gap }, { c: at, r: gap + gapWidth, w: 1, h: 200 }],
    ),
  )
const rects = fc.tuple(blocks, strips).map(([a, b]) => [...a, ...b])

/** a free cell from a 0..1 draw, so a failure prints two small numbers and not a cell list */
const unit = fc.double({ min: 0, max: 0.999, noNaN: true })
const freeCellsOf = (g: SimGrid): [number, number][] => {
  const out: [number, number][] = []
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) if (!blockedAt(g, c, r)) out.push([c, r])
  return out
}
/** the free cells inside a room: routes between these have to bend through doors */
const indoorCellsOf = (g: SimGrid, id: string): [number, number][] => {
  const rooms = layouts.find((l) => l.id === id)!.rooms
  return freeCellsOf(g).filter(([c, r]) => {
    const [x, y] = g.worldOf(c, r)
    return rooms.some((room) => x > room.x && x < room.x + room.w && y > room.y && y < room.y + room.d)
  })
}
/** where an endpoint comes from: anywhere free, or inside the house */
const place = fc.constantFrom('anywhere', 'indoors')
const endpoint = (g: SimGrid, id: string, where: string, frac: number): [number, number] =>
  pick(where === 'indoors' ? indoorCellsOf(g, id) : freeCellsOf(g), frac)
const pick = <T>(xs: readonly T[], frac: number): T => xs[Math.min(xs.length - 1, Math.floor(frac * xs.length))]

/** a point inside a cell, away from its edges, from two 0.05..0.95 draws */
const inside = fc.double({ min: 0.05, max: 0.95, noNaN: true })
const pointIn = (g: SimGrid, c: number, r: number, fx: number, fy: number): [number, number] => [g.x0 + (c + fx) * g.cell, g.y0 + (r + fy) * g.cell]

/** reference: is the goal cell reachable from the start cell by 8-neighbour moves that never cut a blocked corner */
function connected(g: SimGrid, sc: number, sr: number, gc: number, gr: number): boolean {
  const seen = new Uint8Array(g.cols * g.rows)
  const stack = [g.cellIndex(sc, sr)]
  seen[stack[0]] = 1
  while (stack.length) {
    const k = stack.pop()!
    const c = k % g.cols
    const r = (k - c) / g.cols
    if (c === gc && r === gr) return true
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue
        const nc = c + dc
        const nr = r + dr
        if (blockedAt(g, nc, nr) || seen[g.cellIndex(nc, nr)]) continue
        if (dc && dr && (blockedAt(g, c + dc, r) || blockedAt(g, c, r + dr))) continue
        seen[g.cellIndex(nc, nr)] = 1
        stack.push(g.cellIndex(nc, nr))
      }
    }
  }
  return false
}

describe('findPath', () => {
  property(
    'property: findPath — a found route is walkable and straight-segmented',
    fc.property(layoutId, rects, place, place, unit, unit, inside, inside, inside, inside, (id, extra, w1, w2, u1, u2, ax, ay, bx, by) => {
      const g = gridWith(id, extra)
      const [sc, sr] = endpoint(g, id, w1, u1)
      const [gc, gr] = endpoint(g, id, w2, u2)
      const [sx, sy] = pointIn(g, sc, sr, ax, ay)
      const [gx, gy] = pointIn(g, gc, gr, bx, by)
      const route = makePathFinder(g, g.cols * g.rows * 4).findPath(sx, sy, gx, gy)
      if (!route) return // not connected: Property 10 owns that answer
      const label = `${id} (${sc},${sr}) to (${gc},${gr})`
      if (sc === gc && sr === gr) {
        expect(route, label).toEqual([[sx, sy]])
        return
      }
      const [cx0, cy0] = g.worldOf(sc, sr)
      const [cx1, cy1] = g.worldOf(gc, gr)
      expect(route[0], `${label}: first waypoint`).toEqual([cx0, cy0])
      expect(route[route.length - 1], `${label}: last waypoint`).toEqual([cx1, cy1])
      for (const [x, y] of route) expect(blockedAt(g, g.colOf(x), g.rowOf(y)), `${label}: waypoint ${x},${y} is free`).toBe(false)
      // each segment, walked in steps of a quarter cell, stays on free cells
      for (let k = 1; k < route.length; k++) {
        const [x0, y0] = route[k - 1]
        const [x1, y1] = route[k]
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (g.cell / 4)))
        for (let s = 0; s <= steps; s++) {
          const x = x0 + ((x1 - x0) * s) / steps
          const y = y0 + ((y1 - y0) * s) / steps
          expect(blockedAt(g, g.colOf(x), g.rowOf(y)), `${label}: segment ${k} crosses a blocked cell at ${x.toFixed(2)},${y.toFixed(2)}`).toBe(false)
        }
      }
    }),
  )

  property(
    'property: findPath — a blocked or out-of-bounds endpoint finds no path',
    fc.property(
      layoutId,
      rects,
      unit,
      unit,
      fc.constantFrom('start', 'goal'),
      fc.constantFrom('blocked', 'left', 'right', 'above', 'below'),
      inside,
      inside,
      (id, extra, u1, u2, which, how, fx, fy) => {
        const g = gridWith(id, extra)
        const free = freeCellsOf(g)
        // a blocked cell next to a free one, and that free neighbour: with the neighbour as the other end, a search
        // that forgot to refuse the blocked end would find a one-step route, so each end's own guard is tested
        const edge: [number, number, number, number][] = []
        for (let r = 0; r < g.rows; r++) {
          for (let c = 0; c < g.cols; c++) {
            if (!blockedAt(g, c, r)) continue
            for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!blockedAt(g, c + dc, r + dr)) edge.push([c, r, c + dc, r + dr])
          }
        }
        const [oc, orow] = pick(free, u1)
        const [bc, br, nc, nr] = how === 'blocked' ? pick(edge, u2) : how === 'left' ? [-1, orow, oc, orow] : how === 'right' ? [g.cols, orow, oc, orow] : how === 'above' ? [oc, -1, oc, orow] : [oc, g.rows, oc, orow]
        const [ec, er] = which === 'start' ? [bc, br] : [nc, nr]
        const [gcol, fr] = which === 'start' ? [nc, nr] : [bc, br]
        const [sx, sy] = pointIn(g, ec, er, fx, fy)
        const [gx, gy] = pointIn(g, gcol, fr, fy, fx)
        expect(makePathFinder(g, g.cols * g.rows * 4).findPath(sx, sy, gx, gy), `${id} ${which} is ${how}`).toBeNull()
      },
    ),
  )

  property(
    'property: findPath — agrees with a reference flood fill',
    fc.property(layoutId, rects, place, place, unit, unit, (id, extra, w1, w2, u1, u2) => {
      const g = gridWith(id, extra)
      const [sc, sr] = endpoint(g, id, w1, u1)
      const [gc, gr] = endpoint(g, id, w2, u2)
      const [sx, sy] = g.worldOf(sc, sr)
      const [gx, gy] = g.worldOf(gc, gr)
      const route = makePathFinder(g, g.cols * g.rows * 4).findPath(sx, sy, gx, gy)
      expect(route !== null, `${id} (${sc},${sr}) to (${gc},${gr})`).toBe(connected(g, sc, sr, gc, gr))
    }),
  )
})
