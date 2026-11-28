// Three one-tap looks. Each is a pure function of the house: which toys go in which rooms, which bought things go
// in the yard, and how dressed the yard decor is, plus what a look costs. Applying one to the store is
// src/state/lookActions.ts.
import { totalFor } from './catalog'
import type { Layout, PlacedProp, PlacedYardProp, PropKind, Room, Site, SiteZone } from '../layout/types'
import { alongWall, courtStepsOf, frontPathOf, openingPoint, sidePassageOf } from '../layout/derive'
import { isPushed, pushedPieces } from '../layout/pushBack'
import { STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { COUNTER_DEPTH, galleyRun, galleySides, isGalley } from '../sim/grid'
import { hash01 as hash } from '../sim/rng'
import { foodKeepOut } from '../sim/places'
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

/** keep-out boxes for a room: every furniture piece, the walk line through each door, and the food tables in effect
 *  (among `yardProps`, else the house's own) and their lines */
function furnitureBoxes(layout: Layout, room: Room, yardProps: readonly PlacedYardProp[] = []): Box[] {
  const p = new Spans(layout, room)
  const out: Box[] = [...p.doors]
  for (const c of foodKeepOut(layout, yardProps)) if (c.x >= room.x && c.x <= room.x + room.w && c.y >= room.y && c.y <= room.y + room.d) out.push(around(c.x, c.y, c.r, c.r))
  // a chimney breast stands in the room's wall
  for (const f of layout.features) if (f.kind === 'chimney') out.push(around(f.x, f.y, 0.75, 0.62))
  const minDim = Math.min(room.w, room.d)
  const cx = room.x + room.w / 2
  const cy = room.y + room.d / 2
  const piece = (s: ReturnType<Spans['take']>, depth: number) => s && out.push(p.box(s.side, s.a, s.b, depth + 0.02))
  // a pushed-back room's centre pieces stand against a wall (layout/pushBack.ts), in place of the ottoman or table
  const pushed = isPushed(layout, room.id) ? pushedPieces(layout, room) : null
  if (pushed) {
    for (const q of pushed) {
      const along = Math.abs(Math.sin(q.yaw)) < 0.5
      out.push(around(q.x, q.y, along ? q.halfAlong : q.halfAcross, along ? q.halfAcross : q.halfAlong))
    }
  }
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
          if (!pushed) out.push(around(x, y, horizontal ? 0.36 : 0.28, horizontal ? 0.28 : 0.36))
        }
        piece(p.take(0.56, [s.side], 'start'), 0.58)
      }
      break
    }
    case 'kitchen': {
      if (isGalley(room)) {
        for (const side of galleySides(room)) piece(p.take(galleyRun(room), [side], 'center', 1.2), COUNTER_DEPTH + 0.02)
        break
      }
      const s = p.take(Math.min(2.7, Math.max(room.w, room.d) * 0.55), ['n', 'w', 'e'], 'start', 1.2)
      if (s) {
        piece(s, 0.64)
        piece(p.take(0.74, [s.side, 'e', 'w'], 'start', 0.74), 0.68)
        const r = Math.min(0.68, minDim * 0.19)
        const horizontal = s.side === 'n' || s.side === 's'
        const v = 0.62 + (s.reach - 0.62) * 0.46
        const [x, y] = horizontal ? [cx, s.side === 'n' ? room.y + v : room.y + room.d - v] : [cx, cy]
        if (!pushed) out.push(around(x, y, r + 0.3 + 0.28, Math.max(r, 0.3)))
      }
      break
    }
    case 'dining': {
      const r = Math.min(0.7, minDim * 0.2)
      if (!pushed) out.push(around(cx, cy, r + 0.3 + 0.28, Math.max(r, 0.3)))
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
  private yardProps: readonly PlacedYardProp[]
  constructor(layout: Layout, yardProps: readonly PlacedYardProp[] = []) {
    this.layout = layout
    this.yardProps = yardProps
  }
  private boxesOf(room: Room) {
    let b = this.boxes.get(room.id)
    if (!b) this.boxes.set(room.id, (b = furnitureBoxes(this.layout, room, this.yardProps)))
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
  /** mark a spot as taken (a toy already standing there) */
  claim(x: number, y: number) {
    this.used.push({ x, y })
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
  /** keeps seeds apart when one look dresses several places separately */
  private tag: string
  /** the yard props out now: toys keep clear of the food tables among them */
  yardProps: readonly PlacedYardProp[]
  constructor(layout: Layout, look: LookId, tag = '', yardProps: readonly PlacedYardProp[] = []) {
    this.layout = layout
    this.look = look
    this.tag = tag
    this.yardProps = yardProps
    this.floor = new Floor(layout, yardProps)
  }
  private seed = (n: number) => hash(`${this.layout.id}:${this.look}${this.tag}:${n}`)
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
    // the treads are fixed, so a pumpkin on one a food table's circle covers is left off rather than moved
    const keep = foodKeepOut(this.layout, this.yardProps)
    for (let i = 0; i < tiers; i++) {
      const half = STEPS_HALF_W + 0.05 + (i * 0.3) / (tiers - 1)
      const y = D + (STEPS_DEPTH * (i + 0.55)) / tiers
      for (const s of [-1, 1]) {
        const x = f[0] + s * (half - 0.3)
        if (keep.every((c) => Math.hypot(c.x - x, c.y - y) >= c.r + 0.2)) this.put('pumpkin', entry, [x, y])
      }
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
    const p = yardSpot(this.layout, level, target, 0.4, false, this.yardProps)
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
const sidePath = (layout: Layout, site: Site): SiteZone | null => sidePassageOf(layout, site) ?? frontPathOf(layout, site)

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

/* ---------------- one place at a time ---------------- */

/** an outdoor place: the yard in front of the house (porch steps and front path included) or behind it */
export type YardSide = 'front' | 'back'

/** toys a yard dressing keeps this far apart, and off anything else standing on the lawn (m) */
const YARD_GAP = 0.75

/** the room a yard toy is filed under, so an edited plan keeps it: the room the nearest door opens from */
const yardRoomOf = (layout: Layout, side: YardSide): Room | undefined => {
  const door = openingPoint(layout, side)
  const y = side === 'front' ? layout.depth - 0.3 : 0.3
  const x = door?.[0] ?? layout.width / 2
  const dist = (r: Room) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.d))
  return [...layout.rooms].sort((a, b) => dist(a) - dist(b))[0]
}

/** where yard toys stand round each door: either side of its steps, then out at the corners of the lawn's nearest patio */
const yardTargets = (layout: Layout, site: Site, side: YardSide): P2[] => {
  const door = openingPoint(layout, side) ?? [layout.width / 2, side === 'front' ? layout.depth : 0]
  const dir = side === 'front' ? 1 : -1
  const edge = side === 'front' ? layout.depth : 0
  const step = (k: number, s: number): P2 => [door[0] + s * (STEPS_HALF_W + 0.7 + k * 0.9), edge + dir * (0.9 + k * 0.6)]
  const out: P2[] = [step(0, -1), step(0, 1), step(1, -1), step(1, 1)]
  const patio = site.zones.find((z) => z.kind === 'patio' && (side === 'back' ? z.y + z.d <= 0.2 : z.y >= layout.depth - 0.2))
  if (patio) out.push([patio.x - 0.6, patio.y + patio.d / 2], [patio.x + patio.w + 0.6, patio.y + patio.d / 2])
  out.push(step(2, -1), step(2, 1))
  return out
}

/** a free lawn spot near one of `targets` that the yard decor at `level` leaves clear and no other toy stands on */
function lawnSpot(layout: Layout, kind: PropKind, targets: P2[], level: DecorLevel, taken: P2[], yardProps: readonly PlacedYardProp[] = []): P2 | null {
  for (const t of targets) {
    for (let ring = 0; ring < 4; ring++) {
      const a = ring * 2.1
      const target: P2 = [t[0] + Math.cos(a) * ring * 0.8, t[1] + Math.sin(a) * ring * 0.8]
      const p = yardSpot(layout, level, target, CLEAR[kind] + 0.12, false, yardProps)
      if (p && !taken.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < YARD_GAP)) return [+p[0].toFixed(2), +p[1].toFixed(2)]
    }
  }
  return null
}

const isCourt = (w: Room | SiteZone | YardSide): w is SiteZone => typeof w !== 'string' && w.kind === 'court'

/** the room a court's toys are filed under (so an edited plan keeps them): the one nearest the court's middle */
const nearestRoom = (layout: Layout, x: number, y: number): Room | undefined => {
  const dist = (r: Room) => Math.hypot(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.d))
  return [...layout.rooms].sort((a, b) => dist(a) - dist(b))[0]
}

/** where a court's toys gather first: its four corners, then the middles of its sides */
const courtTargets = (z: SiteZone): P2[] => [
  [z.x, z.y + z.d],
  [z.x + z.w, z.y + z.d],
  [z.x, z.y],
  [z.x + z.w, z.y],
  [z.x + z.w / 2, z.y + z.d],
  [z.x, z.y + z.d / 2],
  [z.x + z.w, z.y + z.d / 2],
]

/**
 * A free spot in a court near one of `targets`: on its paving, never on its tree or fire pit, a doorway onto it, the
 * steps down from its open side, a food table's line or another toy. Null when the court is full.
 */
function courtSpot(layout: Layout, site: Site, z: SiteZone, kind: PropKind, targets: P2[], taken: P2[], yardProps: readonly PlacedYardProp[]): P2 | null {
  const c = CLEAR[kind] + 0.12
  const trees = layout.features.filter((f) => f.kind === 'tree')
  const doors: P2[] = []
  for (const w of layout.walls) for (const o of w.openings ?? []) if (o.kind !== 'window') doors.push(alongWall(w, o.at))
  const steps = courtStepsOf(layout)
  const keep = foodKeepOut(layout, yardProps)
  const ok = (x: number, y: number) =>
    trees.every((f) => Math.hypot(f.x - x, f.y - y) > 1.0 + c) &&
    (!site.firePit || Math.hypot(site.firePit.x - x, site.firePit.y - y) > 1.2 + c) &&
    doors.every(([dx, dy]) => Math.hypot(dx - x, dy - y) > 1.1 + c) &&
    steps.every((s) => x < s.x0 - c || x > s.x1 + c || (s.side === 'back' ? y > 1.2 + c : y < layout.depth - 1.2 - c)) &&
    keep.every((k) => Math.hypot(k.x - x, k.y - y) > k.r + c) &&
    taken.every((q) => Math.hypot(q[0] - x, q[1] - y) > YARD_GAP)
  for (const t of targets) {
    let best: P2 | null = null
    let bd = 2.6
    for (let y = z.y + c + 0.1; y <= z.y + z.d - c - 0.1; y += 0.2) {
      for (let x = z.x + c + 0.1; x <= z.x + z.w - c - 0.1; x += 0.2) {
        const d = Math.hypot(x - t[0], y - t[1])
        if (d < bd && ok(x, y)) {
          best = [+x.toFixed(2), +y.toFixed(2)]
          bd = d
        }
      }
    }
    if (best) return best
  }
  return null
}

/** what one look puts in a room on its own: the look's toys at the spots the whole look uses, never on a walk line */
const ROOM_SET: Record<LookId, (b: Builder, room: Room) => void> = {
  'pumpkin-patch': (b, r) => {
    b.corner('pumpkin', r)
    b.at('candle', r, 0.7, 0.55)
  },
  graveyard: (b, r) => {
    b.at('ghost', r, 0.45, 0.45)
    b.at('candle', r, 0.72, 0.4)
  },
  'full-haunt': (b, r) => {
    b.at('ghost', r, 0.45, 0.45)
    b.at('candle', r, 0.72, 0.4)
    b.corner('pumpkin', r)
    // fog only where there is floor for it to roll across
    if (r.w * r.d >= 12) b.at('fog', r, 0.4, 0.62)
  },
}

/** what one look puts on the back lawn: toys either side of the back steps and round the patio */
const BACK_SET: Record<LookId, PropKind[]> = {
  'pumpkin-patch': ['pumpkin', 'pumpkin', 'pumpkin', 'pumpkin', 'candle', 'candle'],
  graveyard: ['ghost', 'pumpkin', 'ghost', 'pumpkin'],
  'full-haunt': ['pumpkin', 'pumpkin', 'ghost', 'ghost', 'pumpkin', 'pumpkin', 'candle', 'candle'],
}

export interface PlaceDressing {
  props: PlacedProp[]
  yardProps: PlacedYardProp[]
}

/**
 * One look for one place: a room gets the look's toys on free floor (the same clearances and door walk lines as the
 * whole look); the front yard gets exactly the look's porch, path lights and fog machine; the back lawn gets the look's
 * toys either side of the back steps and round the patio, on lawn the yard decor at `level` leaves clear.
 * `taken` is every other toy standing in the yard, so nothing stacks; `yardProps` are the props out now (toys keep clear
 * of the food tables in effect, moved or a second one).
 */
export function dressPlace(layout: Layout, site: Site, look: LookId, where: Room | SiteZone | YardSide, level: DecorLevel, taken: P2[] = [], yardProps: readonly PlacedYardProp[] = []): PlaceDressing {
  const b = new Builder(layout, look, `:${typeof where === 'string' ? where : where.id}`, yardProps)
  if (isCourt(where)) {
    // a court gets the back lawn's toys, round its edges
    const room = nearestRoom(layout, where.x + where.w / 2, where.y + where.d / 2)
    const used = [...taken]
    const targets = courtTargets(where)
    BACK_SET[look].forEach((kind, i) => {
      const p = courtSpot(layout, site, where, kind, [...targets.slice(i % targets.length), ...targets.slice(0, i % targets.length)], used, yardProps)
      if (p) used.push(p)
      b.put(kind, room, p)
    })
    return { props: b.result(level).props, yardProps: [] }
  }
  if (typeof where !== 'string') {
    ROOM_SET[look](b, where)
    return { props: b.result(level).props, yardProps: [] }
  }
  if (where === 'front') {
    if (look !== 'graveyard') b.porch()
    if (look === 'full-haunt') b.pathLights(site)
    if (look !== 'pumpkin-patch') b.fogMachine(site, 3, FOG_CUE_DEFAULT)
    return { props: b.result(level).props, yardProps: b.yard }
  }
  const room = yardRoomOf(layout, 'back')
  const targets = yardTargets(layout, site, 'back')
  const used = [...taken]
  BACK_SET[look].forEach((kind, i) => {
    // each toy starts from its own target, so they spread round the steps and the patio instead of queueing at one
    const p = lawnSpot(layout, kind, [...targets.slice(i % targets.length), ...targets.slice(0, i % targets.length)], level, used, yardProps)
    if (p) used.push(p)
    b.put(kind, room, p)
  })
  return { props: b.result(level).props, yardProps: [] }
}

/** a free spot for one more toy: in a room, clear of its furniture and the toys already there; in a yard, on clear lawn */
export function freeSpot(layout: Layout, site: Site, kind: PropKind, where: Room | SiteZone | YardSide, level: DecorLevel, taken: P2[], yardProps: readonly PlacedYardProp[] = []): { at: P2; roomId: string } | null {
  if (isCourt(where)) {
    const room = nearestRoom(layout, where.x + where.w / 2, where.y + where.d / 2)
    const at = courtSpot(layout, site, where, kind, courtTargets(where), taken, yardProps)
    return at && room ? { at, roomId: room.id } : null
  }
  if (typeof where !== 'string') {
    const floor = new Floor(layout, yardProps)
    for (const [x, y] of taken) floor.claim(x, y)
    const r = where
    // the corner the camera sees best, else whatever floor is left
    const at = floor.corner(r, kind) ?? floor.near(r, kind, [r.x + r.w * 0.5, r.y + r.d * 0.42])
    return at ? { at, roomId: r.id } : null
  }
  const room = yardRoomOf(layout, where)
  const at = lawnSpot(layout, kind, yardTargets(layout, site, where), level, taken, yardProps)
  return at && room ? { at, roomId: room.id } : null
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
