// Three one-tap looks. Each is a pure function of the house: which toys go in which rooms, which bought things go
// in the yard, and how dressed the yard decor is, plus what a look costs. Applying one to the store is
// src/state/lookActions.ts.
import { totalFor } from './catalog'
import type { Layout, PlacedProp, PlacedYardProp, PropKind, Room, Site, SiteZone } from '../layout/types'
import { alongWall, frontPathOf, openingPoint, sidePassageOf } from '../layout/derive'
import { STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { hash01 as hash } from '../sim/rng'
import { FOG_CUE_DEFAULT } from '../sim/tuning'
import { yardSpot, type DecorLevel } from './decorPlan'

export type LookId = 'pumpkin-patch' | 'graveyard' | 'full-haunt'

export interface LookResult {
  props: PlacedProp[]
  yardProps: PlacedYardProp[]
  decorLevel: DecorLevel
}

export interface Look {
  id: LookId
  name: string
  line: string
  build: (layout: Layout, site: Site) => LookResult
}

/* ---------------- deterministic bits ---------------- */


type P2 = [number, number]

/* ---------------- where the furniture is (mirrors Furniture.tsx's Planner and kit) ---------------- */

type Side = 'n' | 'e' | 's' | 'w'
/** a keep-out rectangle in plan space */
interface Box {
  x0: number
  y0: number
  x1: number
  y1: number
}

/**
 * Furniture.tsx keeps its planner private, so this repeats its decisions: the same wall spans, door and chimney
 * blocks, the same take() order per room kind, the same depths. The output is just footprints. If the kit
 * changes, change this with it (or export the footprints from Furniture.tsx and drop this).
 */
class Spans {
  spans: Record<Side, [number, number][]>
  doors: Box[] = []
  private room: Room
  constructor(layout: Layout, room: Room) {
    this.room = room
    const r = room
    this.spans = { n: [[r.x, r.x + r.w]], s: [[r.x, r.x + r.w]], w: [[r.y, r.y + r.d]], e: [[r.y, r.y + r.d]] }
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
        if (o.kind === 'window') continue
        this.block(hit[0], hit[1] - o.width / 2 - pad, hit[1] + o.width / 2 + pad)
        // the walk line through the door stays clear of toys too
        this.doors.push(this.box(hit[0], hit[1] - o.width / 2 - 0.15, hit[1] + o.width / 2 + 0.15, o.front ? 1.1 : 0.85))
      }
    }
    for (const f of layout.features) {
      if (f.kind !== 'chimney') continue
      const hit = edge(f.x, f.y)
      if (hit) this.block(hit[0], hit[1] - 0.72, hit[1] + 0.72)
    }
  }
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
  /** the footprint of a piece standing against `side` over [a, b], `depth` deep */
  box(side: Side, a: number, b: number, depth: number): Box {
    const r = this.room
    if (side === 'n') return { x0: a, x1: b, y0: r.y, y1: r.y + depth }
    if (side === 's') return { x0: a, x1: b, y0: r.y + r.d - depth, y1: r.y + r.d }
    if (side === 'w') return { x0: r.x, x1: r.x + depth, y0: a, y1: b }
    return { x0: r.x + r.w - depth, x1: r.x + r.w, y0: a, y1: b }
  }
  take(width: number, prefs: Side[], align: 'center' | 'start' = 'center', minWidth = 0.4) {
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
    return { side, a, b, c, width, reach: side === 'n' || side === 's' ? r.d : r.w }
  }
}

const around = (x: number, y: number, hx: number, hy: number): Box => ({ x0: x - hx, x1: x + hx, y0: y - hy, y1: y + hy })

/** keep-out boxes for a room: every furniture piece plus the walk line through each door */
export function furnitureBoxes(layout: Layout, room: Room): Box[] {
  const p = new Spans(layout, room)
  const out: Box[] = [...p.doors]
  // a chimney breast stands in the room's wall
  for (const f of layout.features) if (f.kind === 'chimney') out.push(around(f.x, f.y, 0.75, 0.62))
  const minDim = Math.min(room.w, room.d)
  const cx = room.x + room.w / 2
  const cy = room.y + room.d / 2
  const piece = (s: ReturnType<Spans['take']>, depth: number) => s && out.push(p.box(s.side, s.a, s.b, depth + 0.02))
  /** a point `v` in from the wall a piece stands on, at its middle */
  const inward = (s: NonNullable<ReturnType<Spans['take']>>, v: number): P2 => {
    if (s.side === 'n') return [s.c, room.y + v]
    if (s.side === 's') return [s.c, room.y + room.d - v]
    if (s.side === 'w') return [room.x + v, s.c]
    return [room.x + room.w - v, s.c]
  }
  switch (room.kind) {
    case 'living':
    case 'family':
    case 'garage': {
      const s = p.take(2.5, ['n'], 'center', 1.5) ?? p.take(Math.min(2.5, Math.max(room.w, room.d) * 0.48), ['w', 'e'], 'center', 1.2)
      if (s) {
        piece(s, 1.04)
        const rugD = Math.min(1.45, s.reach - 1.04 - 0.55)
        if (rugD > 0.6) {
          const horizontal = s.side === 'n' || s.side === 's'
          const [ix, iy] = inward(s, 1.04 + 0.22 + rugD / 2)
          const rugW = Math.min(Math.max(s.width * 1.15, 2), horizontal ? room.w - 0.5 : room.d - 0.5)
          const hx = (horizontal ? rugW : rugD) / 2 + 0.2
          const hy = (horizontal ? rugD : rugW) / 2 + 0.2
          const x = Math.min(room.x + room.w - hx, Math.max(room.x + hx, ix))
          const y = Math.min(room.y + room.d - hy, Math.max(room.y + hy, iy))
          // the ottoman on the rug
          out.push(around(x, y, horizontal ? 0.36 : 0.28, horizontal ? 0.28 : 0.36))
        }
        piece(p.take(0.56, [s.side], 'start'), 0.58)
      }
      break
    }
    case 'kitchen': {
      const s = p.take(Math.min(2.7, Math.max(room.w, room.d) * 0.55), ['n', 'w', 'e'], 'start', 1.2)
      if (s) {
        piece(s, 0.64)
        piece(p.take(0.74, [s.side, 'e', 'w'], 'start', 0.74), 0.68)
        const r = Math.min(0.68, minDim * 0.19)
        const horizontal = s.side === 'n' || s.side === 's'
        const v = 0.62 + (s.reach - 0.62) * 0.46
        const [x, y] = horizontal ? [cx, s.side === 'n' ? room.y + v : room.y + room.d - v] : [cx, cy]
        out.push(around(x, y, r + 0.3 + 0.28, Math.max(r, 0.3)))
      }
      break
    }
    case 'dining': {
      const r = Math.min(0.7, minDim * 0.2)
      out.push(around(cx, cy, r + 0.3 + 0.28, Math.max(r, 0.3)))
      piece(p.take(1.5, ['n', 'w', 'e'], 'center', 0.8), 0.48)
      break
    }
    case 'entry': {
      piece(p.take(Math.min(1.5, room.w * 0.4), ['n', 'w', 'e'], 'center', 0.7), 0.48)
      piece(p.take(0.5, ['n', 'w', 'e'], 'start', 0.4), 0.44)
      break
    }
    case 'hall': {
      piece(p.take(0.9, ['n', 'w', 'e'], 'center', 0.5), 0.36)
      break
    }
    case 'bedroom': {
      const s = p.take(Math.min(1.5, minDim * 0.6), ['n', 'w', 'e'], 'center', 0.9)
      if (s && s.reach > 2.05) piece(s, 2.0)
      else if (s) piece(p.take(2.0, [s.side, 'n', 'w', 'e'], 'center', 1.6) ?? s, 1.07)
      piece(p.take(0.46, ['n', 'w', 'e'], 'start', 0.4), 0.44)
      break
    }
    case 'study': {
      const s = p.take(1.15, ['n', 'w', 'e'], 'center', 0.8)
      piece(s, 1.04)
      piece(p.take(0.56, s ? [s.side, 'w', 'e'] : ['w', 'e', 'n'], 'start', 0.4), 0.58)
      break
    }
    case 'bath': {
      piece(p.take(Math.min(1.5, Math.max(room.w, room.d) * 0.5), ['n', 'w', 'e'], 'center', 0.9), 0.84)
      piece(p.take(0.42, ['n', 'w', 'e'], 'start', 0.36), 0.44)
      break
    }
    case 'laundry':
    case 'stairs':
    case 'other':
      // no furniture is drawn in these rooms, so nothing to keep clear but the doors
      break
    default: {
      const unhandled: never = room.kind
      return unhandled
    }
  }
  return out
}

/* ---------------- free floor in a room ---------------- */

const CLEAR: Record<PropKind, number> = { pumpkin: 0.34, candle: 0.24, ghost: 0.34, fog: 0.2 }

const boxDist = (b: Box, x: number, y: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1))

/** Picks free floor spots in rooms, remembering what it already used so toys never stack. */
class Floor {
  private boxes = new Map<string, Box[]>()
  private used: { x: number; y: number }[] = []
  private layout: Layout
  constructor(layout: Layout) {
    this.layout = layout
  }
  private boxesOf(room: Room) {
    let b = this.boxes.get(room.id)
    if (!b) this.boxes.set(room.id, (b = furnitureBoxes(this.layout, room)))
    return b
  }
  /** the free spot nearest `target` (plan point), or null when the room is full */
  near(room: Room, kind: PropKind, target: P2): P2 | null {
    const c = CLEAR[kind]
    const m = Math.max(0.32, c)
    let best: P2 | null = null
    let bd = Infinity
    for (let y = room.y + m; y <= room.y + room.d - m + 1e-6; y += 0.1) {
      for (let x = room.x + m; x <= room.x + room.w - m + 1e-6; x += 0.1) {
        const d = Math.hypot(x - target[0], y - target[1])
        if (d >= bd) continue
        if (this.boxesOf(room).some((b) => boxDist(b, x, y) < c)) continue
        if (this.used.some((u) => Math.hypot(u.x - x, u.y - y) < 0.62)) continue
        best = [x, y]
        bd = d
      }
    }
    if (best) this.used.push({ x: best[0], y: best[1] })
    return best
  }
  /** is the wall along the room's south (or east) edge a low cutaway the camera sees over? */
  private low(room: Room, side: 's' | 'e') {
    return this.layout.walls.some((w) => {
      if (!w.low) return false
      if (side === 's') return Math.abs(w.from[1] - w.to[1]) < 0.01 && Math.abs(w.from[1] - (room.y + room.d)) < 0.4
      return Math.abs(w.from[0] - w.to[0]) < 0.01 && Math.abs(w.from[0] - (room.x + room.w)) < 0.4
    })
  }
  /**
   * The room's most visible free corner. The camera sits to the south-east, high, so a full-height wall on a
   * room's south or east edge hides the floor just inside it: corners there cost extra, the far (north-west)
   * corner is the one in plain view.
   */
  corner(room: Room, kind: PropKind): P2 | null {
    const hideS = this.low(room, 's') ? 0 : 2
    const hideE = this.low(room, 'e') ? 0 : 2
    const corners: [P2, number][] = [
      [[room.x, room.y], 0],
      [[room.x + room.w, room.y], hideE],
      [[room.x, room.y + room.d], hideS],
      [[room.x + room.w, room.y + room.d], hideS + hideE],
    ]
    let pick: { p: P2; d: number } | null = null
    for (const [c, cost] of corners) {
      const p = this.peek(room, kind, c)
      if (!p) continue
      const d = Math.hypot(p[0] - c[0], p[1] - c[1]) + cost
      if (!pick || d < pick.d - 0.05) pick = { p, d }
    }
    if (!pick) return null
    return this.near(room, kind, pick.p)
  }
  /** like near, without claiming the spot */
  private peek(room: Room, kind: PropKind, target: P2) {
    const p = this.near(room, kind, target)
    if (p) this.used.pop()
    return p
  }
}

/* ---------------- the pieces every look is made of ---------------- */

const roomsOf = (layout: Layout, ...kinds: Room['kind'][]) => layout.rooms.filter((r) => kinds.includes(r.kind))
const biggest = (rooms: Room[]) => [...rooms].sort((a, b) => b.w * b.d - a.w * a.d)[0]

class Builder {
  props: PlacedProp[] = []
  yard: PlacedYardProp[] = []
  floor: Floor
  private layout: Layout
  private look: LookId
  constructor(layout: Layout, look: LookId) {
    this.layout = layout
    this.look = look
    this.floor = new Floor(layout)
  }
  private seed = (n: number) => hash(`${this.layout.id}:${this.look}:${n}`)
  put(kind: PropKind, room: Room | undefined, at: P2 | null) {
    if (!room || !at) return
    const n = this.props.length
    this.props.push({ id: `${this.look}-${n}`, kind, roomId: room.id, x: +at[0].toFixed(2), y: +at[1].toFixed(2), seed: this.seed(n) })
  }
  /** a toy at a fraction of the room (0..1 each way), moved to the nearest free floor */
  at(kind: PropKind, room: Room | undefined, u: number, v: number) {
    if (room) this.put(kind, room, this.floor.near(room, kind, [room.x + room.w * u, room.y + room.d * v]))
  }
  corner(kind: PropKind, room: Room | undefined) {
    if (room) this.put(kind, room, this.floor.corner(room, kind))
  }
  /** two pumpkins on every tread of the front steps, either side of the walk line */
  porch() {
    const f = openingPoint(this.layout, 'front')
    const entry = this.layout.rooms.find((r) => f && f[0] >= r.x - 0.4 && f[0] <= r.x + r.w + 0.4 && r.y + r.d >= this.layout.depth - 0.6)
    if (!f || !entry) return
    const D = this.layout.depth
    const tiers = 3
    for (let i = 0; i < tiers; i++) {
      const half = STEPS_HALF_W + 0.05 + (i * 0.3) / (tiers - 1)
      const y = D + (STEPS_DEPTH * (i + 0.55)) / tiers
      for (const s of [-1, 1]) this.put('pumpkin', entry, [f[0] + s * (half - 0.3), y])
    }
  }
  pathLights(site: Site) {
    const z = sidePath(this.layout, site)
    if (!z) return
    const D = this.layout.depth
    // stakes along both edges, from the foot of the steps (or the house) to the gate; yaw 0 runs south (+y)
    const y0 = Math.max(z.y, D + STEPS_DEPTH + 0.25)
    const y1 = z.y + z.d - 0.35
    if (y1 - y0 < 1) return
    for (const x of [z.x + 0.12, z.x + z.w - 0.12]) {
      const n = this.yard.length
      this.yard.push({ id: `${this.look}-y${n}`, kind: 'pathlights', x: +x.toFixed(2), y: +y0.toFixed(2), yaw: 0, length: +(y1 - y0).toFixed(2), seed: this.seed(100 + n) })
    }
  }
  fogMachine(site: Site, level: DecorLevel, cue?: number) {
    const g = frontPathOf(this.layout, site)
    if (!g) return
    // on the lawn just inside the gate, on the side away from the mailbox
    const target: P2 = [g.x + g.w + 0.9, g.y + g.d - 0.9]
    const p = yardSpot(this.layout, level, target, 0.4)
    if (!p) return
    const n = this.yard.length
    this.yard.push({ id: `${this.look}-y${n}`, kind: 'fogmachine', x: p[0], y: p[1], yaw: -Math.PI / 4, seed: this.seed(100 + n), cue })
  }
  result(decorLevel: DecorLevel): LookResult {
    // back to front: the order they land in, the same sweep the arrival uses
    const props = [...this.props].sort((a, b) => a.y - b.y || a.x - b.x)
    return { props, yardProps: this.yard, decorLevel }
  }
}

/** the side passage guests can take round the house when the plan has one, else the front path */
export const sidePath = (layout: Layout, site: Site): SiteZone | null => sidePassageOf(layout, site) ?? frontPathOf(layout, site)

const ghostRooms = (layout: Layout) => {
  const out = roomsOf(layout, 'hall', 'entry', 'family')
  // a house without them still gets two: the coolest room, then the living room
  for (const r of [...roomsOf(layout, 'study', 'bedroom', 'bath'), ...roomsOf(layout, 'living')]) {
    if (out.length >= 2) break
    if (!out.includes(r)) out.push(r)
  }
  return out
}

/* ---------------- the three looks ---------------- */

const pumpkinPatch = (layout: Layout): LookResult => {
  const b = new Builder(layout, 'pumpkin-patch')
  const living = biggest(roomsOf(layout, 'living', 'family'))
  const dining = biggest(roomsOf(layout, 'dining')) ?? biggest(roomsOf(layout, 'kitchen'))
  b.at('candle', living, 0.7, 0.55)
  b.at('candle', dining, 0.62, 0.3)
  for (const r of layout.rooms) b.corner('pumpkin', r)
  b.porch()
  return b.result(1)
}

const graveyardProps = (b: Builder, layout: Layout) => {
  for (const r of ghostRooms(layout)) b.at('ghost', r, 0.45, 0.45)
}

const graveyard = (layout: Layout, site: Site): LookResult => {
  const b = new Builder(layout, 'graveyard')
  graveyardProps(b, layout)
  b.fogMachine(site, 3, FOG_CUE_DEFAULT)
  return b.result(3)
}

const fullHaunt = (layout: Layout, site: Site): LookResult => {
  const b = new Builder(layout, 'full-haunt')
  graveyardProps(b, layout)
  // fog in the living room and the biggest other room
  const living = biggest(roomsOf(layout, 'living', 'family')) ?? biggest(layout.rooms)
  const other = biggest(layout.rooms.filter((r) => r !== living))
  b.at('fog', living, 0.4, 0.62)
  b.at('fog', other, 0.5, 0.5)
  // candles in every room, two in the living room
  for (const r of layout.rooms) b.at('candle', r, 0.72, 0.4)
  b.at('candle', living, 0.25, 0.4)
  b.porch()
  b.pathLights(site)
  b.fogMachine(site, 3, FOG_CUE_DEFAULT)
  return b.result(3)
}

export const LOOKS: Look[] = [
  { id: 'pumpkin-patch', name: 'Pumpkin patch', line: 'Warm porch, lit windows', build: pumpkinPatch },
  { id: 'graveyard', name: 'Graveyard', line: 'Graves, ghosts, a foggy gate', build: graveyard },
  { id: 'full-haunt', name: 'Full haunt', line: 'Every room, every path', build: fullHaunt },
]

export const lookById = (id: string | null) => LOOKS.find((l) => l.id === id) ?? null

/* ---------------- what a look costs ---------------- */

/** "about $N": the catalog's checked prices for everything this look places, rounded to $5 */
export const lookTotal = (r: LookResult, layout: Layout, lookId: LookId | null = null) =>
  Math.round(totalFor({ props: r.props, yardProps: r.yardProps, layout, lookId }) / 5) * 5
