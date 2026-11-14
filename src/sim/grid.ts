// Static + one dynamic layer of a 2D walk grid over the site. Pure TypeScript: it reads only the layout
// model (src/layout) and the plinth/steps sizes in ./elevation.
import type { Layout, Room, Site } from '../layout/types'
import { doorKey } from '../layout/arrange'
import { alongWall, courtStepsOf, gatesOf, inHouse, openingPoint, wallAngle, wallPieces, wallThickness } from '../layout/derive'
import { isPushed, pushedPieces } from '../layout/pushBack'
import { PLINTH_MARGIN, STEPS_DEPTH, STEPS_HALF_W } from './elevation'
import type { SimGrid } from './types'

export const CELL = 0.25

export interface ExtraObstacle {
  x: number
  y: number
  /** axis-aligned-after-rotation rectangle: angle is the direction of the "along" axis */
  rect?: { angle: number; halfAlong: number; halfAcross: number }
  circle?: { r: number }
}

/** a lit cell costs this much to walk through: guests prefer a lit route that is up to ~1.6x longer */
export const LIT_COST = 0.6
/** half-width of the lit corridor either side of a run's centreline (the stakes stand inside it; their pools reach this far) */
export const LIT_HALF = 1.0

/**
 * A galley kitchen: narrow, and at least GALLEY_RATIO times as long as it is wide. Its counters run down both long walls
 * (COUNTER_DEPTH deep, galleyRun long, centred) with the aisle clear between them and the doorways at its ends free.
 * scene/Furniture.tsx draws it so; the walk grid below and the looks' toys (shop/looks.ts) keep to the same pieces.
 */
const GALLEY_MAX_W = 3.3
const GALLEY_RATIO = 1.8
export const COUNTER_DEPTH = 0.62
export const isGalley = (r: Room) => r.kind === 'kitchen' && Math.min(r.w, r.d) <= GALLEY_MAX_W && Math.max(r.w, r.d) >= GALLEY_RATIO * Math.min(r.w, r.d)
/** the galley's two long walls, the sides its counters run down */
export const galleySides = (r: Room): readonly ['n', 's'] | readonly ['w', 'e'] => (r.w >= r.d ? (['n', 's'] as const) : (['w', 'e'] as const))
/** each counter's length: the long wall less room to turn in at either end */
export const galleyRun = (r: Room) => Math.max(1.2, Math.max(r.w, r.d) - 1.8)

const ROOM_FURNITURE_FRACTION: Partial<Record<string, [number, number]>> = {
  living: [0.6, 0.5],
  kitchen: [0.75, 0.6],
  dining: [0.4, 0.4],
  entry: [0.4, 0.3],
  hall: [0.3, 0.25],
  bedroom: [0.55, 0.6],
  study: [0.4, 0.35],
  bath: [0.5, 0.4],
  family: [0.6, 0.5],
}

export function buildGrid(layout: Layout, site: Site, extraObstacles: ExtraObstacle[] = []): SimGrid {
  const cell = CELL
  const x0 = site.x
  const y0 = site.y
  const cols = Math.max(1, Math.ceil(site.w / cell))
  const rows = Math.max(1, Math.ceil(site.d / cell))
  const n = cols * rows
  const blockedStatic = new Uint8Array(n)
  const dynMask = new Uint8Array(n)
  const blocked = new Uint8Array(n)
  const lit = new Uint8Array(n)
  const cost = new Float32Array(n).fill(1)
  // the dynamic layer: the animatronic plus any blocking yard props, rebuilt together
  const attr = { x: 0, y: 0, r: 0 }
  let propCircles: readonly { x: number; y: number; r: number }[] = []
  const rebuildDynamic = () => {
    dynMask.fill(0)
    if (attr.r > 0) markCircle(dynMask, attr.x, attr.y, attr.r)
    for (const c of propCircles) markCircle(dynMask, c.x, c.y, c.r)
    for (let i = 0; i < n; i++) blocked[i] = blockedStatic[i] | dynMask[i]
  }

  const cellIndex = (col: number, row: number) => row * cols + col
  const colOf = (x: number) => Math.floor((x - x0) / cell)
  const rowOf = (y: number) => Math.floor((y - y0) / cell)
  const inBounds = (col: number, row: number) => col >= 0 && col < cols && row >= 0 && row < rows
  const worldOf = (col: number, row: number): [number, number] => [x0 + (col + 0.5) * cell, y0 + (row + 0.5) * cell]

  const markRect = (target: Uint8Array, cx: number, cy: number, angle: number, halfAlong: number, halfAcross: number) => {
    const span = Math.hypot(halfAlong, halfAcross)
    const c0 = Math.max(0, colOf(cx - span))
    const c1 = Math.min(cols - 1, colOf(cx + span))
    const r0 = Math.max(0, rowOf(cy - span))
    const r1 = Math.min(rows - 1, rowOf(cy + span))
    const ca = Math.cos(angle)
    const sa = Math.sin(angle)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const [wx, wy] = worldOf(col, row)
        const dx = wx - cx
        const dy = wy - cy
        const along = dx * ca + dy * sa
        const across = -dx * sa + dy * ca
        if (Math.abs(along) <= halfAlong && Math.abs(across) <= halfAcross) target[cellIndex(col, row)] = 1
      }
    }
  }

  const markCircle = (target: Uint8Array, cx: number, cy: number, r: number) => {
    const c0 = Math.max(0, colOf(cx - r))
    const c1 = Math.min(cols - 1, colOf(cx + r))
    const r0 = Math.max(0, rowOf(cy - r))
    const r1 = Math.min(rows - 1, rowOf(cy + r))
    const r2 = r * r
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const [wx, wy] = worldOf(col, row)
        if ((wx - cx) ** 2 + (wy - cy) ** 2 <= r2) target[cellIndex(col, row)] = 1
      }
    }
  }

  // 1. walls: only the floor-level (bottom === 0) solid pieces block pedestrians;
  // openings (doors/arches) lack one, windows keep one up to the sill, so windows stay solid.
  // A door the host shut for the night (layout.arrangement.doorsShut) blocks like a solid piece.
  const shut = layout.arrangement?.doorsShut
  for (const w of layout.walls) {
    const half = wallThickness(w) / 2 + 0.12
    const angle = wallAngle(w)
    const solid = (start: number, end: number) => {
      const [ax, ay] = alongWall(w, start)
      const [bx, by] = alongWall(w, end)
      markRect(blockedStatic, (ax + bx) / 2, (ay + by) / 2, angle, Math.hypot(bx - ax, by - ay) / 2, half)
    }
    for (const piece of wallPieces(w)) if (piece.bottom === 0) solid(piece.start, piece.end)
    if (shut?.length) for (const o of w.openings ?? []) if (o.kind === 'door' && shut.includes(doorKey(w, o))) solid(o.at - o.width / 2, o.at + o.width / 2)
  }

  // 2. plinth ring: footprint grown by PLINTH_MARGIN, minus the footprint, minus the two steps cut-outs and the
  //    steps down from any court open to the yard
  const W = layout.width
  const D = layout.depth
  const front = openingPoint(layout, 'front')
  const back = openingPoint(layout, 'back')
  const courtSteps = courtStepsOf(layout)
  {
    const c0 = Math.max(0, colOf(-PLINTH_MARGIN))
    const c1 = Math.min(cols - 1, colOf(W + PLINTH_MARGIN))
    const r0 = Math.max(0, rowOf(-PLINTH_MARGIN))
    const r1 = Math.min(rows - 1, rowOf(D + PLINTH_MARGIN))
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const [wx, wy] = worldOf(col, row)
        const inFootprint = wx >= 0 && wx <= W && wy >= 0 && wy <= D
        if (inFootprint) continue
        const onFrontSteps = front && Math.abs(wx - front[0]) <= STEPS_HALF_W && wy > D && wy <= D + STEPS_DEPTH
        const onBackSteps = back && Math.abs(wx - back[0]) <= STEPS_HALF_W && wy < 0 && wy >= -STEPS_DEPTH
        if (onFrontSteps || onBackSteps) continue
        if (courtSteps.some((s) => wx >= s.x0 && wx <= s.x1 && (s.side === 'back' ? wy < 0 && wy >= -STEPS_DEPTH : wy > D && wy <= D + STEPS_DEPTH))) continue
        blockedStatic[cellIndex(col, row)] = 1
      }
    }
  }

  // 3. furniture: conservative per-room-kind central footprint (reproduces Furniture.tsx's intent,
  // not its exact wall-span placement; prefer blocking slightly more than the real piece).
  //    In a narrow room the block shrinks so at least CORRIDOR metres stay clear on every side; two guests
  //    must be able to pass between the furniture and the wall, or a crowd jams against it.
  const CORRIDOR = 1.0
  for (const r of layout.rooms) {
    if (isGalley(r)) {
      // the two counter runs, a hair long and deep; the aisle between them stays open
      const along = (galleyRun(r) + 0.2) / 2
      const deep = (COUNTER_DEPTH + 0.04) / 2
      if (r.w >= r.d) {
        markRect(blockedStatic, r.x + r.w / 2, r.y + deep, 0, along, deep)
        markRect(blockedStatic, r.x + r.w / 2, r.y + r.d - deep, 0, along, deep)
      } else {
        markRect(blockedStatic, r.x + deep, r.y + r.d / 2, 0, deep, along)
        markRect(blockedStatic, r.x + r.w - deep, r.y + r.d / 2, 0, deep, along)
      }
      continue
    }
    // a pushed-back room: exactly the pushed pieces as drawn (layout/pushBack.ts), and its middle is floor again
    const pushed = isPushed(layout, r.id) ? pushedPieces(layout, r) : null
    if (pushed) {
      for (const p of pushed) markRect(blockedStatic, p.x, p.y, p.yaw, p.halfAlong, p.halfAcross)
      continue
    }
    const frac = ROOM_FURNITURE_FRACTION[r.kind]
    if (!frac) continue
    const cx = r.x + r.w / 2
    const cy = r.y + r.d / 2
    const halfW = Math.min((r.w * frac[0]) / 2, r.w / 2 - CORRIDOR)
    const halfD = Math.min((r.d * frac[1]) / 2, r.d / 2 - CORRIDOR)
    if (halfW < 0.2 || halfD < 0.2) continue
    markRect(blockedStatic, cx, cy, 0, halfW, halfD)
  }

  // 4. tree/shrub/chimney features
  for (const f of layout.features) {
    if (f.kind === 'tree') markCircle(blockedStatic, f.x, f.y, 0.6)
    else if (f.kind === 'shrub') markCircle(blockedStatic, f.x, f.y, 0.5)
    else if (f.kind === 'chimney') markCircle(blockedStatic, f.x, f.y, 0.6)
  }

  // 5. 'bed' site zones (flower beds etc.), fully blocked
  for (const z of site.zones) {
    if (z.kind !== 'bed') continue
    markRect(blockedStatic, z.x + z.w / 2, z.y + z.d / 2, 0, z.w / 2, z.d / 2)
  }

  // 6. caller-supplied static extras (the drinks table footprint)
  for (const o of extraObstacles) {
    if (o.rect) markRect(blockedStatic, o.x, o.y, o.rect.angle, o.rect.halfAlong, o.rect.halfAcross)
    if (o.circle) markCircle(blockedStatic, o.x, o.y, o.circle.r)
  }

  // 7. the yard fence along the front-lawn/street boundary, one cell thick, open at every path gate
  //    (the front path, a driveway, a side passage), matching Yard.tsx's fence gaps
  {
    const streetZone = site.zones.find((z) => z.kind === 'street')
    if (streetZone) {
      const gates = gatesOf(site)
      const row = rowOf(streetZone.y)
      if (row >= 0 && row < rows) {
        for (let col = 0; col < cols; col++) {
          const [wx] = worldOf(col, row)
          if (gates.some((z) => wx >= z.x && wx <= z.x + z.w)) continue
          blockedStatic[cellIndex(col, row)] = 1
        }
      }
    }
  }

  // 8. 0.3 m margin around the outside of the site rect
  {
    const margin = 0.3
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const [wx, wy] = worldOf(col, row)
        if (wx < x0 + margin || wx > x0 + site.w - margin || wy < y0 + margin || wy > y0 + site.d - margin) {
          blockedStatic[cellIndex(col, row)] = 1
        }
      }
    }
  }

  blocked.set(blockedStatic)

  const grid: SimGrid = {
    cell,
    x0,
    y0,
    cols,
    rows,
    blocked,
    blockedStatic,
    lit,
    cost,
    minCost: 1,
    cellIndex,
    colOf,
    rowOf,
    worldOf,
    inBounds,
    isBlocked(x: number, y: number) {
      const col = colOf(x)
      const row = rowOf(y)
      if (!inBounds(col, row)) return true
      return blocked[cellIndex(col, row)] === 1
    },
    circleHitsStatic(cx: number, cy: number, r: number) {
      const c0 = Math.max(0, colOf(cx - r))
      const c1 = Math.min(cols - 1, colOf(cx + r))
      const r0 = Math.max(0, rowOf(cy - r))
      const r1 = Math.min(rows - 1, rowOf(cy + r))
      if (c0 > c1 || r0 > r1) return true
      const r2 = r * r
      for (let row = r0; row <= r1; row++) {
        for (let col = c0; col <= c1; col++) {
          const [wx, wy] = worldOf(col, row)
          if ((wx - cx) ** 2 + (wy - cy) ** 2 <= r2 && blockedStatic[cellIndex(col, row)] === 1) return true
        }
      }
      return false
    },
    setAttractionFootprint(x: number, y: number, r: number) {
      attr.x = x
      attr.y = y
      attr.r = r
      rebuildDynamic()
    },
    setPropFootprints(circles) {
      propCircles = circles
      rebuildDynamic()
    },
    setLit(runs) {
      lit.fill(0)
      cost.fill(1)
      let count = 0
      const h2 = LIT_HALF * LIT_HALF
      for (const run of runs) {
        const ux = Math.sin(run.yaw)
        const uy = Math.cos(run.yaw)
        const len = Math.max(0, run.length)
        const bx = run.x + ux * len
        const by = run.y + uy * len
        const c0 = Math.max(0, colOf(Math.min(run.x, bx) - LIT_HALF))
        const c1 = Math.min(cols - 1, colOf(Math.max(run.x, bx) + LIT_HALF))
        const r0 = Math.max(0, rowOf(Math.min(run.y, by) - LIT_HALF))
        const r1 = Math.min(rows - 1, rowOf(Math.max(run.y, by) + LIT_HALF))
        for (let row = r0; row <= r1; row++) {
          for (let col = c0; col <= c1; col++) {
            const k = cellIndex(col, row)
            if (lit[k] || blockedStatic[k]) continue
            const [wx, wy] = worldOf(col, row)
            // outdoor cells only: a run that strays over the house never makes a shortcut through it
            if (inHouse(layout, wx, wy)) continue
            const t = Math.max(0, Math.min(len, (wx - run.x) * ux + (wy - run.y) * uy))
            const dx = wx - (run.x + ux * t)
            const dy = wy - (run.y + uy * t)
            if (dx * dx + dy * dy > h2) continue
            lit[k] = 1
            cost[k] = LIT_COST
            count++
          }
        }
      }
      grid.minCost = count > 0 ? LIT_COST : 1
      return count
    },
    nearestFree(x: number, y: number) {
      const c0 = colOf(x)
      const r0 = rowOf(y)
      if (inBounds(c0, r0) && blocked[cellIndex(c0, r0)] === 0) return worldOf(c0, r0)
      for (let radius = 1; radius < Math.max(cols, rows); radius++) {
        for (let dr = -radius; dr <= radius; dr++) {
          for (let dc = -radius; dc <= radius; dc++) {
            if (Math.max(Math.abs(dr), Math.abs(dc)) !== radius) continue
            const col = c0 + dc
            const row = r0 + dr
            if (!inBounds(col, row)) continue
            if (blocked[cellIndex(col, row)] === 0) return worldOf(col, row)
          }
        }
      }
      return [x, y]
    },
  }
  return grid
}
