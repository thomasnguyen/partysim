// Moving the house's own drinks table, a yard party table or the fire pit: where each may stand, and the move itself.
// A move writes the arrangement (layout/arrange.ts folds it into the site, so the walk grid, the hangout rings, the
// decor and the food line all follow) and replays the same seed to the same minute (state/sameSeed.ts): the wait for a
// drink for the drinks table, the guests talking for a table or the fire.
import type { Arrangement, Layout, SiteZone } from '../layout/types'
import { alongWall, levelOf, openingPoint, courtStepsOf, siteOf, tablesOf } from '../layout/derive'
import { arrange, carryArrangement } from '../layout/arrange'
import { STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { foodKeepOut, foodPropsOf } from '../sim/places'
import { siteNav } from '../sim/siteNav'
import { FIRE_PIT_R } from '../sim/tuning'
import { firePitOf, planDecor, type DecorPlan } from '../shop/decorPlan'
import { drinkWait } from './musicBeat'
import { replaySameSeed } from './sameSeed'
import { useToy } from './store'

/** what is being moved: the house's drinks table, party table `i` (index into site.tables), or the fire pit */
export type Movable = { kind: 'drinks' } | { kind: 'table'; i: number } | { kind: 'pit' }

/** the clear radius each needs round its centre: a long table's corners, a round table's chairs, the pit's ring */
export const TABLE_CLEAR = { long: 1.0, round: 0.8 } as const
/** the radius shop/decorPlan.ts reserves for the fire pit */
export const PIT_CLEAR = 0.62
/** how far a table keeps from a door into the house (from the door's edge of the circle) */
const DOOR_CLEAR = 1
/** how far anything keeps from a path, a gate or a side passage, so it never stands in a way in */
const PATH_CLEAR = 0.4
/** the drinks line forms in front of the table: this far ahead must be open */
const LINE_AHEAD = 1.5

const inRect = (x: number, y: number, x0: number, y0: number, w: number, d: number) => x >= x0 && x <= x0 + w && y >= y0 && y <= y0 + d
const rectGap = (x: number, y: number, x0: number, y0: number, w: number, d: number) =>
  Math.hypot(Math.max(x0 - x, 0, x - x0 - w), Math.max(y0 - y, 0, y - y0 - d))

/** every point of the circle (centre and eight round its edge) on one of `kinds` of site zone and on none of `not`
 *  (zones overlap: a lawn runs on under the patio) */
function onGround(layout: Layout, x: number, y: number, r: number, kinds: readonly SiteZone['kind'][], not: readonly SiteZone['kind'][]): boolean {
  const zones = siteOf(layout).zones
  for (let k = -1; k < 8; k++) {
    const px = k < 0 ? x : x + Math.cos((k * Math.PI) / 4) * r
    const py = k < 0 ? y : y + Math.sin((k * Math.PI) / 4) * r
    const on = (z: SiteZone) => inRect(px, py, z.x, z.y, z.w, z.d)
    if (!zones.some((z) => kinds.includes(z.kind) && on(z)) || zones.some((z) => not.includes(z.kind) && on(z))) return false
  }
  return true
}
/** a table stands on a lawn, the patio or a court; the fire pit on a lawn only */
const TABLE_GROUND: SiteZone['kind'][] = ['lawn', 'patio', 'court']
const NOT_TABLE: SiteZone['kind'][] = ['bed', 'street']
const PIT_GROUND: SiteZone['kind'][] = ['lawn']
const NOT_PIT: SiteZone['kind'][] = ['patio', 'court', 'path', 'bed', 'street']

/** does the circle cross a blocked cell (walls, furniture, trees, the other tables, the reaper, yard props), leaving
 *  out the cells `own` says are the piece's own footprint where it stands now */
function hitsBlocked(x: number, y: number, r: number, own: (cx: number, cy: number) => boolean): boolean {
  const w = simFrame.world
  if (!w) return true
  const g = w.grid
  const c0 = Math.max(0, g.colOf(x - r))
  const c1 = Math.min(g.cols - 1, g.colOf(x + r))
  const r0 = Math.max(0, g.rowOf(y - r))
  const r1 = Math.min(g.rows - 1, g.rowOf(y + r))
  if (c0 > c1 || r0 > r1) return true
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      if (g.blocked[g.cellIndex(col, row)] !== 1) continue
      const [cx, cy] = g.worldOf(col, row)
      if ((cx - x) ** 2 + (cy - y) ** 2 <= r * r && !own(cx, cy)) return true
    }
  }
  return false
}

/** the ways into the house and the yard: door points, steps, paths and gates; true when the circle keeps clear of them */
function clearOfWays(layout: Layout, x: number, y: number, r: number): boolean {
  for (const wl of layout.walls) {
    if (!wl.exterior) continue
    for (const o of wl.openings ?? []) {
      if (o.kind !== 'door') continue
      const [dx, dy] = alongWall(wl, o.at)
      if (Math.hypot(dx - x, dy - y) < r + DOOR_CLEAR) return false
    }
  }
  const D = layout.depth
  const steps: [number, number, number, number][] = []
  const f = openingPoint(layout, 'front')
  const b = openingPoint(layout, 'back')
  if (f) steps.push([f[0] - STEPS_HALF_W, D, STEPS_HALF_W * 2, STEPS_DEPTH])
  if (b) steps.push([b[0] - STEPS_HALF_W, -STEPS_DEPTH, STEPS_HALF_W * 2, STEPS_DEPTH])
  for (const s of courtStepsOf(layout)) steps.push([s.x0, s.side === 'back' ? -STEPS_DEPTH : D, s.x1 - s.x0, STEPS_DEPTH])
  for (const [x0, y0, w, d] of steps) if (rectGap(x, y, x0, y0, w, d) < r + DOOR_CLEAR) return false
  for (const z of siteOf(layout).zones) if (z.kind === 'path' && rectGap(x, y, z.x, z.y, z.w, z.d) < r + PATH_CLEAR) return false
  return true
}

/** clear of the food tables in effect and their lines, the speaker and the second bar */
function clearOfProps(layout: Layout, x: number, y: number, r: number): boolean {
  const props = useToy.getState().yardProps
  for (const k of foodKeepOut(layout, foodPropsOf(props))) if (Math.hypot(k.x - x, k.y - y) < k.r + r) return false
  for (const p of props) if ((p.kind === 'speaker' || p.kind === 'bar') && Math.hypot(p.x - x, p.y - y) < r + 0.8) return false
  return true
}

/** where the piece stands now, and its footprint's own cells (so its own blocked cells never refuse it) */
function spotOf(layout: Layout, m: Movable): { x: number; y: number; yaw: number; r: number; own: (cx: number, cy: number) => boolean } | null {
  const site = siteOf(layout)
  if (m.kind === 'pit') {
    const p = pitNow(layout)
    if (!p) return null
    const [px, py] = p
    return { x: px, y: py, yaw: 0, r: PIT_CLEAR, own: (cx, cy) => Math.hypot(cx - px, cy - py) <= FIRE_PIT_R + 0.2 }
  }
  const t = m.kind === 'drinks' ? { ...site.drinks, kind: 'long' as const } : tablesOf(site)[m.i]
  if (!t) return null
  // in plan space a table's long axis points along angle -yaw; inflate by a cell so its rasterised edge is included
  const ca = Math.cos(-t.yaw)
  const sa = Math.sin(-t.yaw)
  const own =
    t.kind === 'long'
      ? (cx: number, cy: number) => {
          const u = (cx - t.x) * ca + (cy - t.y) * sa
          const v = -(cx - t.x) * sa + (cy - t.y) * ca
          return Math.abs(u) <= 0.9 + 0.3 && Math.abs(v) <= 0.4 + 0.3
        }
      : (cx: number, cy: number) => Math.hypot(cx - t.x, cy - t.y) <= 0.55 + 0.3
  return { x: t.x, y: t.y, yaw: t.yaw, r: TABLE_CLEAR[t.kind], own }
}

let planMemo: { layout: Layout | null; level: number; foods: unknown; plan: DecorPlan | null } = { layout: null, level: -1, foods: null, plan: null }
/** the decor plan the scene draws (the same inputs as scene/decor/Decor.tsx), cached while the house stands */
function decorPlanNow(layout: Layout): DecorPlan {
  const s = useToy.getState()
  const foods = foodPropsOf(s.yardProps)
  if (planMemo.plan && planMemo.layout === layout && planMemo.level === s.decorLevel && planMemo.foods === foods) return planMemo.plan
  const plan = planDecor(layout, s.decorLevel, foods)
  planMemo = { layout, level: s.decorLevel, foods, plan }
  return plan
}

/** where the fire pit is drawn and walked round now (shop/decorPlan.ts firePitOf), or null when the yard has none */
const pitNow = (layout: Layout) => firePitOf(layout, decorPlanNow(layout))

/** can `m` stand at (x, y): the ground it needs, nothing in the way, clear of doors, paths and gates, the food lines */
export function canStand(layout: Layout, m: Movable, x: number, y: number): boolean {
  const s = spotOf(layout, m)
  if (!s) return false
  if (m.kind === 'pit') {
    if (!onGround(layout, x, y, PIT_CLEAR, PIT_GROUND, NOT_PIT)) return false
    // the pit must stand where firePitOf leaves it (out from under a pergola), so the scene and the walk grid agree
    const at = firePitOf(layout, { ...decorPlanNow(layout), firePit: [x, y] })
    if (!at || Math.abs(at[0] - x) > 1e-6 || Math.abs(at[1] - y) > 1e-6) return false
  } else if (!onGround(layout, x, y, s.r, TABLE_GROUND, NOT_TABLE)) return false
  if (hitsBlocked(x, y, s.r, s.own)) return false
  if (!clearOfWays(layout, x, y, s.r) || !clearOfProps(layout, x, y, s.r)) return false
  if (m.kind === 'drinks') {
    // the line forms in front of the table (facing (sin yaw, cos yaw)): that ground must be open too
    const ax = x + Math.sin(s.yaw) * LINE_AHEAD
    const ay = y + Math.cos(s.yaw) * LINE_AHEAD
    if (!onGround(layout, ax, ay, 0.45, TABLE_GROUND, NOT_TABLE) || hitsBlocked(ax, ay, 0.45, s.own)) return false
  }
  return true
}

/** the arrangement with `m` at (x, y) */
function movedTo(a: Arrangement, layout: Layout, m: Movable, x: number, y: number): Arrangement {
  if (m.kind === 'pit') return { ...a, firePit: { x, y } }
  const s = spotOf(layout, m)
  const yaw = s ? s.yaw : 0
  if (m.kind === 'drinks') return { ...a, drinks: { x, y, yaw } }
  const tables = (a.tables ?? []).filter((t) => t.i !== m.i)
  tables.push({ i: m.i, x, y, yaw })
  tables.sort((p, q) => p.i - q.i)
  return { ...a, tables }
}

/** does the moved piece wall off ground guests could reach before (a corner of lawn behind it) */
function strands(next: Layout, now: Layout): boolean {
  const was = siteNav(now)
  const will = siteNav(next)
  if (was.grid.cols !== will.grid.cols || was.grid.rows !== will.grid.rows) return false
  let lost = 0
  for (let k = 0; k < was.reachable.length; k++) if (was.reachable[k] && !will.reachable[k] && !will.grid.blockedStatic[k]) lost++
  // a few cells round the new footprint's corners can come and go; a pocket of lawn is many more
  return lost > 6
}

/**
 * Move `m` to (x, y) and replay the same seed to the same minute with it there; false (and nothing written) when it
 * cannot stand there. @public: dev scripts drive a move by this
 */
export function moveTable(m: Movable, x: number, y: number): boolean {
  const s = useToy.getState()
  const layout = s.layout
  if (!canStand(layout, m, x, y)) return false
  const next = movedTo(s.arrangement, layout, m, +x.toFixed(2), +y.toFixed(2))
  const base = levelOf(s.house, 0)
  // a table can (no pit can: it does not block the walk grid's static layer)
  if (m.kind !== 'pit' && strands(arrange(base, carryArrangement(next, base)), layout)) return false
  const write = () => useToy.getState().setArrangement(next)
  if (m.kind === 'drinks') replaySameSeed(write, (w) => drinkWait(w.summary()), { label: 'minutes per drink by', at: [x, y], lowerIsBetter: true })
  else replaySameSeed(write, (w) => w.summary().talking, { label: 'talking at', at: [x, y], lowerIsBetter: false })
  return true
}
