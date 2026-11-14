// Where a room's centre pieces stand when the host pushes the room back: the ottoman, or the table with its chairs
// tucked, slid against the room's south wall. Pure. The scene draws them here, the walk grid blocks them here and the
// looks keep toys off them here, so what is drawn is what is walked. The south wall because the furniture planner
// (scene/Furniture.tsx) never stands a wall piece on it in a room that has a centre piece.
import type { Layout, Room } from './types'
import { alongWall } from './derive'

export type CentreKind = 'ottoman' | 'table'

export interface PushedPiece {
  kind: CentreKind
  /** plan centre of the footprint */
  x: number
  y: number
  /** angle of the footprint's long side; 0 along x, which is every piece against a south wall */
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
/** the free floor the pieces leave between them and the wall */
const WALL_GAP = 0.04
/** a span must beat the pieces by this much */
const SPARE = 0.2
/** how close a door or chimney must be to an edge to count as on it (the planner's `near`) */
const NEAR = 0.42

type Side = 'n' | 'w' | 'e' | 's'
/** all a push reads of a layout (the scene memoises on these parts) */
type HouseShape = Pick<Layout, 'walls' | 'features'>

/** the free spans along each edge of `room`: the edge less every door and arch (padded as the planner pads them) and chimney */
function freeSpans(layout: HouseShape, room: Room): Record<Side, [number, number][]> {
  const r = room
  const spans: Record<Side, [number, number][]> = {
    n: [[r.x, r.x + r.w]],
    s: [[r.x, r.x + r.w]],
    w: [[r.y, r.y + r.d]],
    e: [[r.y, r.y + r.d]],
  }
  const edge = (x: number, y: number): [Side, number] | null => {
    if (x < r.x - NEAR || x > r.x + r.w + NEAR || y < r.y - NEAR || y > r.y + r.d + NEAR) return null
    if (Math.abs(y - r.y) < NEAR) return ['n', x]
    if (Math.abs(y - (r.y + r.d)) < NEAR) return ['s', x]
    if (Math.abs(x - r.x) < NEAR) return ['w', y]
    if (Math.abs(x - (r.x + r.w)) < NEAR) return ['e', y]
    return null
  }
  const cut = (side: Side, a: number, b: number) => {
    const out: [number, number][] = []
    for (const [s, e] of spans[side]) {
      if (b <= s || a >= e) out.push([s, e])
      else {
        if (a > s) out.push([s, a])
        if (b < e) out.push([b, e])
      }
    }
    spans[side] = out
  }
  for (const w of layout.walls) {
    for (const o of w.openings ?? []) {
      if (o.kind === 'window') continue
      const [px, py] = alongWall(w, o.at)
      const hit = edge(px, py)
      if (!hit) continue
      const pad = o.front ? 0.7 : 0.22
      cut(hit[0], hit[1] - o.width / 2 - pad, hit[1] + o.width / 2 + pad)
    }
  }
  // a chimney stands in the wall, with its fireplace in front of it (1.3 wide)
  for (const f of layout.features) {
    if (f.kind !== 'chimney') continue
    const hit = edge(f.x, f.y)
    if (hit) cut(hit[0], hit[1] - 0.75, hit[1] + 0.75)
  }
  return spans
}

const longest = (spans: [number, number][]): [number, number] | null =>
  spans.reduce<[number, number] | null>((best, s) => (!best || s[1] - s[0] > best[1] - best[0] ? s : best), null)
const lenOf = (s: [number, number] | null) => (s ? s[1] - s[0] : 0)

/** a dining or kitchen table's radius, as `Furniture.tsx` sizes it */
const tableR = (room: Room) => Math.min(room.kind === 'dining' ? 0.7 : 0.68, Math.min(room.w, room.d) * (room.kind === 'dining' ? 0.2 : 0.19))

/** the room's centre piece and how far a wall piece on the west or east wall may reach the south corners; null when it has none */
function centreOf(room: Room, spans: Record<Side, [number, number][]>, layout: HouseShape): { kind: CentreKind; inset: number } | null {
  if (room.kind === 'living' || room.kind === 'family') {
    // the sofa takes the north wall when 1.5 m of it is free, else the west or east; the ottoman stands on its rug
    const north = lenOf(longest(spans.n)) >= 1.7
    const side = !north && Math.max(lenOf(longest(spans.w)), lenOf(longest(spans.e))) >= 1.4
    if (!north && !side) return null
    const reach = north ? room.d : room.w
    if (Math.min(1.45, reach - 1.04 - 0.55) <= 0.6) return null
    const chimneySide = layout.features.some((f) => f.kind === 'chimney' && (Math.abs(f.x - room.x) < 0.95 || Math.abs(f.x - room.x - room.w) < 0.95) && f.y > room.y && f.y < room.y + room.d)
    return { kind: 'ottoman', inset: side ? 1.15 : chimneySide ? 0.75 : 0.15 }
  }
  if (room.kind === 'kitchen') {
    // a galley (sim/grid.ts isGalley, which this layer cannot import) has no table; another kitchen has one when its
    // counter found a wall
    const galley = Math.min(room.w, room.d) <= 3.3 && Math.max(room.w, room.d) >= 1.8 * Math.min(room.w, room.d)
    if (galley) return null
    const counter = (['n', 'w', 'e'] as const).some((s) => lenOf(longest(spans[s])) >= 1.4)
    return counter ? { kind: 'table', inset: 0.7 } : null
  }
  if (room.kind === 'dining') return { kind: 'table', inset: 0.5 }
  return null
}

/** the room's Centre_Pieces as they stand pushed against its south wall, or null when it cannot be pushed */
export function pushedPieces(layout: HouseShape, room: Room): PushedPiece[] | null {
  const spans = freeSpans(layout, room)
  const centre = centreOf(room, spans, layout)
  if (!centre) return null
  const lo = room.x + centre.inset
  const hi = room.x + room.w - centre.inset
  const span = longest(spans.s.map(([a, b]): [number, number] => [Math.max(a, lo), Math.min(b, hi)]).filter(([a, b]) => b > a))
  if (!span) return null
  const wall = room.y + room.d
  let piece: PushedPiece
  if (centre.kind === 'ottoman') piece = { kind: 'ottoman', x: 0, y: wall - WALL_GAP - OTTOMAN.halfAcross, yaw: 0, ...OTTOMAN }
  else {
    const r = tableR(room)
    // the round top against the wall, a chair tucked half under it at either end; the chair backs stand 0.215 out
    piece = { kind: 'table', x: 0, y: wall - WALL_GAP - r, yaw: 0, halfAlong: r - CHAIR_TUCK + 0.27, halfAcross: r + 0.02, r }
  }
  if (lenOf(span) < piece.halfAlong * 2 + SPARE) return null
  piece.x = (span[0] + span[1]) / 2
  return [piece]
}

export const canPushBack = (layout: Layout, room: Room): boolean => pushedPieces(layout, room) !== null

export const isPushed = (layout: Layout, roomId: string): boolean => !!layout.arrangement?.pushedBack?.includes(roomId)
