// Where a room's centre pieces stand when the host pushes the room back: the ottoman, or the table with its chairs
// tucked, slid against a wall. Pure. The scene draws them here, the walk grid blocks them here and the looks keep toys
// off them here, so what is drawn is what is walked. The wall is chosen, not fixed: any free span of the room's walls,
// clear of doors and the space in front of them and of the wall furniture the planner stood there (the planner lives
// here too, so scene/Furniture.tsx and the push read one set of spans), preferring the walls the default camera sees
// the room's floor in front of. A wall nearer the camera than the piece hides it when the wall is full height.
import type { Layout, Room, Wall } from './types'
import { WALL_DEFAULTS } from './types'
import { alongWall, siteOf } from './derive'

/** what the furniture planner reads of a layout: memoising on these, not the whole layout, keeps a moved yard table
    from refurnishing every room */
export type HouseShape = Pick<Layout, 'walls' | 'features'>

export type Side = 'n' | 'e' | 's' | 'w'
const YAW: Record<Side, number> = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }

export interface Spot {
  side: Side
  /** plan point on the wall face at the middle of the piece */
  x: number
  y: number
  yaw: number
  width: number
  a: number
  b: number
  /** room depth available from this wall */
  reach: number
}

/** Tracks which stretches of each room edge are still free: the furniture planner's spans, for the scene and the push. */
class WallPlanner {
  spans: Record<Side, [number, number][]>
  windows: Record<Side, [number, number][]> = { n: [], e: [], s: [], w: [] }
  private room: Room
  constructor(layout: HouseShape, room: Room) {
    this.room = room
    const r = room
    this.spans = {
      n: [[r.x, r.x + r.w]],
      s: [[r.x, r.x + r.w]],
      w: [[r.y, r.y + r.d]],
      e: [[r.y, r.y + r.d]],
    }
    const near = 0.42
    const edge = (x: number, y: number): [Side, number] | null => {
      if (x < r.x - near || x > r.x + r.w + near || y < r.y - near || y > r.y + r.d + near) return null
      if (Math.abs(y - r.y) < near) return ['n', x]
      if (Math.abs(y - (r.y + r.d)) < near) return ['s', x]
      if (Math.abs(x - r.x) < near) return ['w', y]
      if (Math.abs(x - (r.x + r.w)) < near) return ['e', y]
      return null
    }
    for (const w of layout.walls) {
      for (const o of w.openings ?? []) {
        const [px, py] = alongWall(w, o.at)
        const hit = edge(px, py)
        if (!hit) continue
        const pad = o.front ? 0.7 : 0.22
        const range: [number, number] = [hit[1] - o.width / 2 - pad, hit[1] + o.width / 2 + pad]
        if (o.kind === 'window') this.windows[hit[0]].push(range)
        else this.block(hit[0], range[0], range[1])
      }
    }
    for (const f of layout.features) {
      if (f.kind !== 'chimney') continue
      const hit = edge(f.x, f.y)
      if (hit) this.block(hit[0], hit[1] - 0.72, hit[1] + 0.72)
    }
  }
  /** length of the longest free span on a side */
  spanLen(side: Side) {
    const s = this.longest(side)
    return s ? s[1] - s[0] : 0
  }
  /** a wall-face spot of `width` centred at `at` along `side`, blocking it */
  spotAt(side: Side, at: number, width: number): Spot {
    const r = this.room
    const horizontal = side === 'n' || side === 's'
    const c = Math.min((horizontal ? r.x + r.w : r.y + r.d) - width / 2 - 0.05, Math.max((horizontal ? r.x : r.y) + width / 2 + 0.05, at))
    this.block(side, c - width / 2 - 0.1, c + width / 2 + 0.1)
    return {
      side,
      x: horizontal ? c : side === 'w' ? r.x : r.x + r.w,
      y: horizontal ? (side === 'n' ? r.y : r.y + r.d) : c,
      yaw: YAW[side],
      width,
      a: c - width / 2,
      b: c + width / 2,
      reach: horizontal ? r.d : r.w,
    }
  }
  /** longest free span on a side; near-equal spans resolve to the far one, which walls hide less */
  private longest(side: Side) {
    return [...this.spans[side]].sort((p, q) => {
      const diff = q[1] - q[0] - (p[1] - p[0])
      return Math.abs(diff) > 0.05 ? diff : p[0] - q[0]
    })[0]
  }
  block(side: Side, a: number, b: number) {
    const out: [number, number][] = []
    for (const [s, e] of this.spans[side]) {
      if (b <= s || a >= e) out.push([s, e])
      else {
        if (a > s) out.push([s, a])
        if (b < e) out.push([b, e])
      }
    }
    this.spans[side] = out
  }
  /** the longest stretch of [a, b] with no window over it */
  clearOfWindows(side: Side, a: number, b: number): [number, number] {
    let parts: [number, number][] = [[a, b]]
    for (const [ws, we] of this.windows[side]) {
      const next: [number, number][] = []
      for (const [s, e] of parts) {
        if (we <= s || ws >= e) next.push([s, e])
        else {
          if (ws > s) next.push([s, ws])
          if (we < e) next.push([we, e])
        }
      }
      parts = next
    }
    return parts.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0] ?? [a, a]
  }
  /** take `width` from the first side that fits; shrink onto the largest span if none does */
  take(width: number, prefs: Side[], align: 'center' | 'start' = 'center', minWidth = 0.4): Spot | null {
    const margin = 0.1
    let pick: { side: Side; s: number; e: number } | null = null
    for (const side of prefs) {
      const span = this.longest(side)
      if (span && span[1] - span[0] >= width + margin * 2) {
        pick = { side, s: span[0], e: span[1] }
        break
      }
    }
    if (!pick) {
      // nothing fits at full size: shrink onto the first preferred side that can still hold the piece
      for (const side of prefs) {
        const span = this.longest(side)
        if (span && span[1] - span[0] - margin * 2 >= minWidth) {
          pick = { side, s: span[0], e: span[1] }
          width = Math.min(width, span[1] - span[0] - margin * 2)
          break
        }
      }
      if (!pick) return null
    }
    const { side, s, e } = pick
    const c = align === 'center' ? (s + e) / 2 : s + margin + width / 2
    const a = c - width / 2
    const b = c + width / 2
    this.block(side, a - 0.06, b + 0.06)
    const r = this.room
    const horizontal = side === 'n' || side === 's'
    return {
      side,
      x: horizontal ? c : side === 'w' ? r.x : r.x + r.w,
      y: horizontal ? (side === 'n' ? r.y : r.y + r.d) : c,
      yaw: YAW[side],
      width,
      a,
      b,
      reach: horizontal ? r.d : r.w,
    }
  }
}

/* ---- the wall pieces of a room that has a centre piece, in the planner's order (scene/Furniture.tsx draws these) ---- */

export interface WallPieces {
  planner: WallPlanner
  fireplace?: Spot
  sofa?: Spot
  side?: Spot
  counter?: Spot
  fridge?: Spot
  sideboard?: Spot
}

/** a galley kitchen: narrow and long (sim/grid.ts isGalley, which this layer cannot import; keep the two together) */
const galley = (r: Room) => r.kind === 'kitchen' && Math.min(r.w, r.d) <= 3.3 && Math.max(r.w, r.d) >= 1.8 * Math.min(r.w, r.d)

/** the fireplace under a chimney on one of a living or family room's walls */
function fireplaceOf(layout: HouseShape, room: Room, p: WallPlanner): Spot | undefined {
  for (const f of layout.features) {
    if (f.kind !== 'chimney') continue
    const sides: [Side, number, number][] = [
      ['n', Math.abs(f.y - room.y), f.x],
      ['s', Math.abs(f.y - (room.y + room.d)), f.x],
      ['w', Math.abs(f.x - room.x), f.y],
      ['e', Math.abs(f.x - (room.x + room.w)), f.y],
    ]
    const hit = sides
      .filter(([side, dist, at]) => {
        const horizontal = side === 'n' || side === 's'
        const lo = horizontal ? room.x : room.y
        const hi = horizontal ? room.x + room.w : room.y + room.d
        return dist < 0.95 && at > lo + 0.5 && at < hi - 0.5
      })
      .sort((a, b) => a[1] - b[1])[0]
    if (hit) return p.spotAt(hit[0], hit[2], 1.3)
  }
  return undefined
}

/** the planner's wall pieces for a room, taken in the order the scene takes them; other kinds get the bare planner */
export function wallPiecesOf(layout: HouseShape, room: Room): WallPieces {
  const p = new WallPlanner(layout, room)
  const out: WallPieces = { planner: p }
  if (room.kind === 'living' || room.kind === 'family') {
    out.fireplace = fireplaceOf(layout, room, p)
    // the sofa wants to face the camera from the back wall, even if that makes it smaller
    const s = p.take(2.5, ['n'], 'center', 1.5) ?? p.take(Math.min(2.5, Math.max(room.w, room.d) * 0.48), ['w', 'e'], 'center', 1.2) ?? undefined
    out.sofa = s
    if (s) out.side = p.take(0.56, [s.side], 'start') ?? undefined
  } else if (room.kind === 'kitchen' && !galley(room)) {
    const s = p.take(Math.min(2.7, Math.max(room.w, room.d) * 0.55), ['n', 'w', 'e'], 'start', 1.2) ?? undefined
    out.counter = s
    if (s) out.fridge = p.take(0.74, [s.side, 'e', 'w'], 'start', 0.74) ?? undefined
  } else if (room.kind === 'dining') {
    out.sideboard = p.take(1.5, ['n', 'w', 'e'], 'center', 0.8) ?? undefined
  }
  return out
}

/** the ottoman stands on the rug in front of the sofa when the sofa leaves this much reach */
export const ottomanFits = (sofa: Spot) => Math.min(1.45, sofa.reach - 1.04 - 0.55) > 0.6

/* ---- the push ---- */

export type CentreKind = 'ottoman' | 'table'

export interface PushedPiece {
  kind: CentreKind
  /** plan centre of the footprint */
  x: number
  y: number
  /** plan angle of the footprint's long side, which runs along the wall: 0 on a north or south wall, PI/2 on west or east */
  yaw: number
  halfAlong: number
  halfAcross: number
  /** the table top's radius (a table only) */
  r?: number
}

/** the ottoman, 0.72 by 0.56: `Furniture.tsx` draws it this size */
export const OTTOMAN = { halfAlong: 0.36, halfAcross: 0.28 }
/** a tucked chair's centre sits this far in from the table's edge, along the wall */
export const CHAIR_TUCK = 0.05
/** a dining or kitchen table's radius, as `Furniture.tsx` sizes it */
export const tableRadius = (room: Room) => Math.min(room.kind === 'dining' ? 0.7 : 0.68, Math.min(room.w, room.d) * (room.kind === 'dining' ? 0.2 : 0.19))
/** how tall each piece stands: what must show over a wall nearer the camera */
const TOP: Record<CentreKind, number> = { ottoman: 0.39, table: 0.59 }
/** the free floor the pieces leave between them and the wall */
const WALL_GAP = 0.04
/** clear floor kept in front of every door and arch, and round each wall piece */
const DOOR_APPROACH = 0.9
const ARCH_APPROACH = 0.6
const CLEAR = 0.08
/** the least share of a piece's top the default camera must see over the house in front of it; below it the spot is
    refused. Behind a low cutaway wall (0.8 m) the home view sees a third of the ottoman's top and the close-up two
    thirds; behind a full-height wall or the front door's portal it sees none, so those never take a piece */
const MIN_SEEN = 0.3

/**
 * The default camera's bearing and tilt for a house: the home view in trailer/framing.ts (homeAz at 16:10, POL0),
 * which this layer cannot import. Plan space: the camera stands along (sin az, cos az) from the house.
 */
const AZ0 = (23 * Math.PI) / 180
const AZ_DEEP = (40 * Math.PI) / 180
const POL0 = (41 * Math.PI) / 180
function cameraOf(layout: Layout): { cx: number; cy: number; tanUp: number } {
  const s = siteOf(layout)
  const deep = Math.min(1, Math.max(0, (s.d / Math.max(1, s.w) - 1.45) / 0.35))
  const az = AZ0 + (AZ_DEEP - AZ0) * deep
  // the camera looks down at 90 deg less the polar angle
  return { cx: Math.sin(az), cy: Math.cos(az), tanUp: Math.tan(Math.PI / 2 - POL0) }
}

interface Box { x0: number; x1: number; y0: number; y1: number }
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1

/** the footprint of something `depth` deep standing against `side` over [a, b] */
function against(room: Room, side: Side, a: number, b: number, depth: number): Box {
  if (side === 'n') return { x0: a, x1: b, y0: room.y, y1: room.y + depth }
  if (side === 's') return { x0: a, x1: b, y0: room.y + room.d - depth, y1: room.y + room.d }
  if (side === 'w') return { x0: room.x, x1: room.x + depth, y0: a, y1: b }
  return { x0: room.x + room.w - depth, x1: room.x + room.w, y0: a, y1: b }
}

/** what a pushed piece must keep off: the wall pieces, and the floor in front of every door and arch into the room */
function obstaclesOf(layout: HouseShape, room: Room, w: WallPieces): Box[] {
  const out: Box[] = []
  const add = (s: Spot | undefined, depth: number, wider = 0) => s && out.push(against(room, s.side, s.a - wider, s.b + wider, depth))
  add(w.fireplace, 0.7, 0.11)
  add(w.sofa, 1.04)
  add(w.side, 0.58)
  add(w.counter, 0.66)
  add(w.fridge, 0.68)
  add(w.sideboard, 0.48)
  const near = 0.42
  const r = room
  for (const wall of layout.walls) {
    for (const o of wall.openings ?? []) {
      if (o.kind === 'window') continue
      const [x, y] = alongWall(wall, o.at)
      if (x < r.x - near || x > r.x + r.w + near || y < r.y - near || y > r.y + r.d + near) continue
      const half = o.width / 2 + 0.22
      // a door's leaf swings into the room; an arch has no leaf, only the step through
      const reach = o.kind === 'door' ? DOOR_APPROACH : ARCH_APPROACH
      if (Math.abs(y - r.y) < near) out.push(against(r, 'n', x - half, x + half, reach))
      else if (Math.abs(y - r.y - r.d) < near) out.push(against(r, 's', x - half, x + half, reach))
      else if (Math.abs(x - r.x) < near) out.push(against(r, 'w', y - half, y + half, reach))
      else if (Math.abs(x - r.x - r.w) < near) out.push(against(r, 'e', y - half, y + half, reach))
    }
  }
  return out
}

/** the walls along `side` of the room over [a, b], or null when no wall stands there (an open side) */
function wallAlong(layout: HouseShape, room: Room, side: Side, a: number, b: number): Wall[] | null {
  const horizontal = side === 'n' || side === 's'
  const line = side === 'n' ? room.y : side === 's' ? room.y + room.d : side === 'w' ? room.x : room.x + room.w
  let covered = 0
  const out: Wall[] = []
  for (const w of layout.walls) {
    const [fx, fy] = w.from
    const [tx, ty] = w.to
    if (horizontal ? Math.abs(fy - ty) > 0.01 || Math.abs(fy - line) > 0.42 : Math.abs(fx - tx) > 0.01 || Math.abs(fx - line) > 0.42) continue
    const lo = Math.max(a, horizontal ? Math.min(fx, tx) : Math.min(fy, ty))
    const hi = Math.min(b, horizontal ? Math.max(fx, tx) : Math.max(fy, ty))
    if (hi <= lo) continue
    covered += hi - lo
    out.push(w)
  }
  return covered >= b - a - 0.05 ? out : null
}

/** how tall the house stands at plan point (x, y) on the room's `side`, as buildHouse.ts and Features.tsx draw it: a
    low cutaway wall is 0.8 m, any other wall full height, and the front door's portal rises over either */
function heightAt(layout: HouseShape, room: Room, side: Side, x: number, y: number): number {
  const along = side === 'n' || side === 's' ? x : y
  const walls = wallAlong(layout, room, side, along - 0.01, along + 0.01)
  if (!walls?.length) return 0
  let h = 0
  for (const w of walls) {
    h = Math.max(h, w.low ? WALL_DEFAULTS.lowHeight : WALL_DEFAULTS.height)
    for (const o of w.openings ?? []) {
      if (!o.front) continue
      const [ox, oy] = alongWall(w, o.at)
      // the portal: the opening plus 0.37 m of jamb either side, its peak 0.82 m over the door (Features.tsx FrontDoor)
      if (Math.hypot(ox - x, oy - y) <= o.width / 2 + 0.37) h = Math.max(h, (o.height ?? WALL_DEFAULTS.doorHeight) + 0.82)
    }
  }
  return h
}

/**
 * How much of a piece's top the default camera sees: points over the top are traced toward the camera to where they
 * leave the room, and a point counts when it clears the house there. 1 when no wall between stands in the way.
 */
function seenShare(layout: HouseShape, room: Room, cam: ReturnType<typeof cameraOf>, box: Box, top: number): number {
  let seen = 0
  let n = 0
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const px = box.x0 + ((box.x1 - box.x0) * (i + 0.5)) / 5
      const py = box.y0 + ((box.y1 - box.y0) * (j + 0.5)) / 3
      n++
      // the horizontal distance to each edge the ray crosses on its way to the camera; the nearest is where it leaves
      let t = Infinity
      let side: Side = 's'
      if (cam.cy > 1e-6) { const k = (room.y + room.d - py) / cam.cy; if (k < t) { t = k; side = 's' } }
      if (cam.cy < -1e-6) { const k = (room.y - py) / cam.cy; if (k < t) { t = k; side = 'n' } }
      if (cam.cx > 1e-6) { const k = (room.x + room.w - px) / cam.cx; if (k < t) { t = k; side = 'e' } }
      if (cam.cx < -1e-6) { const k = (room.x - px) / cam.cx; if (k < t) { t = k; side = 'w' } }
      const h = heightAt(layout, room, side, px + cam.cx * t, py + cam.cy * t)
      if (top + t * cam.tanUp >= h) seen++
    }
  }
  return seen / n
}

/** the room's centre piece, if it has one */
function centreOf(room: Room, w: WallPieces): CentreKind | null {
  if (room.kind === 'living' || room.kind === 'family') return w.sofa && ottomanFits(w.sofa) ? 'ottoman' : null
  if (room.kind === 'kitchen') return w.counter ? 'table' : null
  if (room.kind === 'dining') return 'table'
  return null
}

/** the room's Centre_Pieces as they stand pushed against a wall, or null when no wall can take them in view */
export function pushedPieces(layout: Layout, room: Room): PushedPiece[] | null {
  const w = wallPiecesOf(layout, room)
  const kind = centreOf(room, w)
  if (!kind) return null
  const r = kind === 'table' ? tableRadius(room) : 0
  // a table: the round top against the wall, a chair tucked half under it at either end (backs 0.215 out)
  const halfAlong = kind === 'table' ? r - CHAIR_TUCK + 0.27 : OTTOMAN.halfAlong
  const halfAcross = kind === 'table' ? r + 0.02 : OTTOMAN.halfAcross
  const depth = halfAcross * 2
  const blocks = obstaclesOf(layout, room, w)
  const cam = cameraOf(layout)
  let best: { piece: PushedPiece; score: number } | null = null
  for (const side of ['n', 'w', 'e', 's'] as const) {
    for (const [s, e] of w.planner.spans[side]) {
      if (e - s < halfAlong * 2 + 0.2) continue
      // the middle of the span, then either end of it (a corner is fine)
      for (const c of [(s + e) / 2, s + 0.1 + halfAlong, e - 0.1 - halfAlong]) {
        const a = c - halfAlong
        const b = c + halfAlong
        const box = against(room, side, a, b, WALL_GAP + depth)
        if (blocks.some((o) => overlaps(box, { x0: o.x0 - CLEAR, x1: o.x1 + CLEAR, y0: o.y0 - CLEAR, y1: o.y1 + CLEAR }))) continue
        if (!wallAlong(layout, room, side, a, b)) continue
        const seen = seenShare(layout, room, cam, box, TOP[kind])
        if (seen < MIN_SEEN) continue
        const horizontal = side === 'n' || side === 's'
        const inward = WALL_GAP + halfAcross
        const x = horizontal ? c : side === 'w' ? room.x + inward : room.x + room.w - inward
        const y = !horizontal ? c : side === 'n' ? room.y + inward : room.y + room.d - inward
        // most in view first; then the far side of the room, which nothing in front of the house (a porch, the guests
        // in the doorway) stands between the camera and; then the longer free span
        const toward = (x - room.x - room.w / 2) * cam.cx + (y - room.y - room.d / 2) * cam.cy
        const score = seen * 100 - toward * 3 + (e - s) * 0.1
        if (best && score <= best.score + 1e-6) continue
        const piece: PushedPiece = {
          kind,
          x,
          y,
          yaw: horizontal ? 0 : Math.PI / 2,
          halfAlong,
          halfAcross,
        }
        if (kind === 'table') piece.r = r
        best = { piece, score }
      }
    }
  }
  return best ? [best.piece] : null
}

export const canPushBack = (layout: Layout, room: Room): boolean => pushedPieces(layout, room) !== null

export const isPushed = (layout: Layout, roomId: string): boolean => !!layout.arrangement?.pushedBack?.includes(roomId)
