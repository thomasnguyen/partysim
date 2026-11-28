// Where the yard decorations go. Pure plan-space placement from the Site zones and layout features, so any
// layout (samples or an imported house) decorates itself. A coarse occupancy mask keeps every piece off paths,
// patios' walk lines, steps, the house, trees, the bar, the food table and its line, tables, the reaper and the guests' hangouts.
import type { Layout, PlacedYardProp, Site, SiteZone } from '../layout/types'
import { courtStepsOf, fenceRect, frontPathOf, gatesOf, isCoveredPatio, isSidePassage, openingPoint, siteOf, streetYOf, tablesOf } from '../layout/derive'
import { PLINTH_MARGIN, STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { foodKeepOut } from '../sim/places'
import { hash01 } from '../sim/rng'

const NO_YARD: readonly PlacedYardProp[] = []

export type P2 = [number, number]

const CELL = 0.25
const K = { none: 0, lawn: 1, paved: 2, street: 3, bed: 4 } as const
type Kind = (typeof K)[keyof typeof K]

class SiteMask {
  cols: number
  rows: number
  kind: Uint8Array
  blocked: Uint8Array
  private site: Site
  constructor(site: Site) {
    this.site = site
    this.cols = Math.ceil(site.w / CELL)
    this.rows = Math.ceil(site.d / CELL)
    this.kind = new Uint8Array(this.cols * this.rows)
    this.blocked = new Uint8Array(this.cols * this.rows)
    const order: SiteZone['kind'][] = ['lawn', 'bed', 'patio', 'path', 'street']
    for (const k of order) {
      for (const z of site.zones) {
        if (z.kind !== k) continue
        const v: Kind = k === 'lawn' ? K.lawn : k === 'bed' ? K.bed : k === 'street' ? K.street : K.paved
        this.fillRect(z.x, z.y, z.w, z.d, (i) => (this.kind[i] = v))
      }
    }
  }
  private fillRect(x: number, y: number, w: number, d: number, f: (i: number) => void) {
    const c0 = Math.max(0, Math.floor((x - this.site.x) / CELL))
    const c1 = Math.min(this.cols - 1, Math.floor((x + w - this.site.x) / CELL))
    const r0 = Math.max(0, Math.floor((y - this.site.y) / CELL))
    const r1 = Math.min(this.rows - 1, Math.floor((y + d - this.site.y) / CELL))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) f(r * this.cols + c)
  }
  blockRect(x: number, y: number, w: number, d: number) {
    this.fillRect(x, y, w, d, (i) => (this.blocked[i] = 1))
  }
  blockCircle(x: number, y: number, r: number) {
    this.each(x, y, r, (i) => {
      this.blocked[i] = 1
      return true
    })
  }
  private each(x: number, y: number, r: number, f: (i: number) => boolean) {
    const c0 = Math.floor((x - r - this.site.x) / CELL)
    const c1 = Math.floor((x + r - this.site.x) / CELL)
    const r0 = Math.floor((y - r - this.site.y) / CELL)
    const r1 = Math.floor((y + r - this.site.y) / CELL)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const cx = this.site.x + (col + 0.5) * CELL
        const cy = this.site.y + (row + 0.5) * CELL
        if ((cx - x) ** 2 + (cy - y) ** 2 > r * r + CELL * CELL * 0.25) continue
        if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) {
          if (!f(-1)) return false
          continue
        }
        if (!f(row * this.cols + col)) return false
      }
    }
    return true
  }
  /** every cell within r is one of `kinds` and not blocked, and the circle stays inside the fence */
  clear(x: number, y: number, r: number, kinds: Kind[] = [K.lawn]) {
    const s = this.site
    if (x - r < s.x + 0.2 || x + r > s.x + s.w - 0.2 || y - r < s.y + 0.2 || y + r > s.y + s.d - 0.2) return false
    return this.each(x, y, r, (i) => i >= 0 && !this.blocked[i] && kinds.includes(this.kind[i] as Kind))
  }
  kindAt(x: number, y: number): Kind {
    const c = Math.floor((x - this.site.x) / CELL)
    const r = Math.floor((y - this.site.y) / CELL)
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return K.none
    return this.kind[r * this.cols + c] as Kind
  }
  /** cell centres inside a rectangle, coarse step */
  grid(x0: number, y0: number, x1: number, y1: number, step = 0.25): P2[] {
    const out: P2[] = []
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) out.push([x, y])
    return out
  }
}

interface Swag {
  /** plan points with heights above the yard (metres) */
  a: [number, number, number]
  b: [number, number, number]
  sag: number
}
export interface Placed {
  x: number
  y: number
  yaw: number
  s: number
}
export interface DecorPlan {
  site: Site
  fence: { x0: number; x1: number; y0: number; y1: number }
  swags: Swag[]
  /** tall string-light posts (plan, height) */
  posts: [number, number, number][]
  /** lantern posts; the lantern hangs from a hook arm toward `yaw` */
  lanterns: Placed[]
  /** lanterns standing on a table top: plan point and the top height above the yard */
  tableLanterns: [number, number, number][]
  gatePumpkins: Placed[]
  tombstones: Placed[]
  deadTree: Placed | null
  firePit: P2 | null
  couches: Placed[]
  coffeeTable: Placed | null
  hay: Placed[]
  corn: Placed[]
  mailbox: Placed | null
  car: Placed | null
  cat: Placed | null
  cobwebs: Placed[]
  /** where the evening light chase starts (the gate guests use) */
  chaseFrom: P2
  /** circles the sim may block if it wants decorations to be solid (plan metres) */
  obstacles: { x: number; y: number; r: number }[]
}

/**
 * How dressed the yard is, set by a look (store.decorLevel):
 *   0 bare: only the furniture a party needs (tables, the patio lounge, the fire pit, the car and mailbox)
 *   1 warm: string lights, lanterns, gate pumpkins, hay and corn; no graves, no webs, no bats
 *   2 the default night (everything below, as it shipped)
 *   3 everything: a bigger graveyard (up to eight stones) and cobwebs on every tall post and the back fence
 */
export type DecorLevel = 0 | 1 | 2 | 3

/** `yardProps`: the props out now; decor keeps clear of the food tables in effect among them (else the house's own) */
/**
 * Where the fire pit stands as drawn: the plan's spot, moved out from under a covered patio's pergola behind the house
 * (the slats at 2.5 m would hang over it in the camera's view). The scene draws it here and the sim walks round it.
 */
export function firePitOf(layout: Layout, plan: DecorPlan): P2 | null {
  const site = plan.site
  const patio = site.zones.find(isCoveredPatio) ?? null
  if (!plan.firePit || !patio || patio.y + patio.d > 0.3) return plan.firePit
  const [fx, fy] = plan.firePit
  if (fy <= patio.y - 2.6) return plan.firePit
  const clearOfAll = (x: number, y: number) =>
    y > site.y + 1.3 &&
    tablesOf(site).every((t) => Math.hypot(t.x - x, t.y - y) > (t.kind === 'long' ? 2.4 : 1.9)) &&
    Math.hypot(site.drinks.x - x, site.drinks.y - y) > 2.6 &&
    Math.hypot(site.attraction.x - x, site.attraction.y - y) > 2 &&
    layout.features.every((f) => f.kind !== 'tree' || Math.hypot(f.x - x, f.y - y) > 1.8)
  for (let dy = 0.5; dy <= 3; dy += 0.25) {
    const y = Math.min(fy, patio.y - 2.6) - dy + 0.5
    if (clearOfAll(fx, y)) return [fx, y]
  }
  return plan.firePit
}

export function planDecor(layout: Layout, level: DecorLevel = 2, yardProps: readonly PlacedYardProp[] = NO_YARD): DecorPlan {
  return planWithMask(layout, level, yardProps).plan
}

/**
 * The nearest yard point to `target` that the decor at `level` leaves clear for a circle of radius r, on lawn or a
 * bed (or paved ground when `paved`). For bought yard things a look drops in (a fog machine by the gate).
 */
export function yardSpot(layout: Layout, level: DecorLevel, target: P2, r: number, paved = false, yardProps: readonly PlacedYardProp[] = NO_YARD): P2 | null {
  const { mask } = planWithMask(layout, level, yardProps)
  const kinds: Kind[] = paved ? [K.lawn, K.bed, K.paved] : [K.lawn, K.bed]
  let best: P2 | null = null
  let bd = Infinity
  for (let y = target[1] - 4; y <= target[1] + 4; y += CELL) {
    for (let x = target[0] - 4; x <= target[0] + 4; x += CELL) {
      const d = Math.hypot(x - target[0], y - target[1])
      if (d >= bd || !mask.clear(x, y, r, kinds)) continue
      best = [x, y]
      bd = d
    }
  }
  return best
}

function planWithMask(layout: Layout, level: DecorLevel, yardProps: readonly PlacedYardProp[]): { plan: DecorPlan; mask: SiteMask } {
  const site = siteOf(layout)
  const warm = level >= 1
  const spooky = level >= 2
  const all = level >= 3
  const W = layout.width
  const D = layout.depth
  const m = new SiteMask(site)
  const streetY = streetYOf(site)
  const fence = fenceRect(site)
  const front = openingPoint(layout, 'front')
  const back = openingPoint(layout, 'back')
  const paths = site.zones.filter((z) => z.kind === 'path')
  const gates = gatesOf(site)
  const frontPath = frontPathOf(layout, site)
  const passages = paths.filter((z) => isSidePassage(layout, z))
  const driveway = gates.find((z) => z !== frontPath && !passages.includes(z)) ?? null
  const patio = site.zones.find((z) => z.kind === 'patio') ?? null

  // ---- what may not be covered ----
  m.blockRect(-PLINTH_MARGIN - 0.15, -PLINTH_MARGIN - 0.15, W + 2 * PLINTH_MARGIN + 0.3, D + 2 * PLINTH_MARGIN + 0.3)
  if (front) m.blockRect(front[0] - STEPS_HALF_W - 0.5, D, STEPS_HALF_W * 2 + 1, STEPS_DEPTH + 0.9)
  if (back) m.blockRect(back[0] - STEPS_HALF_W - 0.5, -STEPS_DEPTH - 0.9, STEPS_HALF_W * 2 + 1, STEPS_DEPTH + 0.9)
  for (const s of courtStepsOf(layout)) m.blockRect(s.x0 - 0.5, s.side === 'back' ? -STEPS_DEPTH - 0.9 : D, s.x1 - s.x0 + 1, STEPS_DEPTH + 0.9)
  for (const f of layout.features) {
    if (f.kind === 'tree') m.blockCircle(f.x, f.y, 1.0)
    else if (f.kind === 'shrub') m.blockCircle(f.x, f.y, 0.75)
    else if (f.kind === 'chimney') m.blockCircle(f.x, f.y, 0.8)
  }
  m.blockCircle(site.drinks.x, site.drinks.y, 1.9)
  // the food tables in effect and their lines, where they stand outdoors
  for (const c of foodKeepOut(layout, yardProps)) m.blockCircle(c.x, c.y, c.r)
  m.blockCircle(site.attraction.x, site.attraction.y, 1.3)
  m.blockCircle(site.arrival.x, site.arrival.y, 1.2)
  for (const t of tablesOf(site)) m.blockCircle(t.x, t.y, t.kind === 'long' ? 1.6 : 1.0)
  for (const h of site.hangouts) m.blockCircle(h.x, h.y, h.r + 0.25)

  const obstacles: DecorPlan['obstacles'] = []
  const take = (x: number, y: number, r: number, solid = true) => {
    m.blockCircle(x, y, r + 0.15)
    if (solid) obstacles.push({ x, y, r })
  }
  const h = (k: string) => hash01(`${layout.id}:${k}`)

  // ---- string lights ----
  const swags: Swag[] = []
  const posts: [number, number, number][] = []
  const FENCE_TOP = 0.62
  const fenceRun = (a: P2, b: P2, span = 2.9) => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (len < 1) return
    const n = Math.max(1, Math.round(len / span))
    for (let i = 0; i < n; i++) {
      const t0 = i / n
      const t1 = (i + 1) / n
      swags.push({
        a: [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, FENCE_TOP],
        b: [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, FENCE_TOP],
        sag: 0.16,
      })
    }
  }
  const backEnd = Math.min(-PLINTH_MARGIN - 0.4, fence.y1)
  if (warm) {
    fenceRun([fence.x0, fence.y0], [fence.x1, fence.y0])
    fenceRun([fence.x0, fence.y0], [fence.x0, backEnd])
    fenceRun([fence.x1, fence.y0], [fence.x1, backEnd])
  }

  // heights here are above the yard surface, which sits 0.4 m below the floor
  const WALL_TOP = 2.7
  const tallWallAt = (x: number, y: number) =>
    layout.walls.some((w) => {
      if (w.low) return false
      const [ax, ay] = w.from
      const [bx, by] = w.to
      const dx = bx - ax, dy = by - ay
      const l2 = dx * dx + dy * dy || 1
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2))
      return Math.hypot(x - ax - dx * t, y - ay - dy * t) < 0.45
    })
  let patioPosts: P2[] = []
  if (patio && warm) {
    // outer edge is the one away from the house
    const outerY = patio.y + patio.d <= 0.3 ? patio.y + 0.25 : patio.y + patio.d - 0.25
    const pl: P2 = [patio.x + 0.25, outerY]
    const pr: P2 = [patio.x + patio.w - 0.25, outerY]
    patioPosts = [pl, pr]
    for (const p of patioPosts) posts.push([p[0], p[1], 2.4])
    const wy = patio.y + patio.d <= 0.3 ? -0.08 : D + 0.08
    const wl: P2 = [Math.max(0.4, Math.min(W - 0.4, patio.x + 0.7)), wy]
    const wr: P2 = [Math.max(0.4, Math.min(W - 0.4, patio.x + patio.w - 0.7)), wy]
    const wallH = (p: P2) => (tallWallAt(p[0], p[1] - Math.sign(wy) * 0.2) ? WALL_TOP : 1.1)
    swags.push({ a: [wl[0], wl[1], wallH(wl)], b: [pr[0], pr[1], 2.36], sag: 0.42 })
    swags.push({ a: [wr[0], wr[1], wallH(wr)], b: [pl[0], pl[1], 2.36], sag: 0.42 })
    swags.push({ a: [pl[0], pl[1], 2.36], b: [pr[0], pr[1], 2.36], sag: 0.3 })
    // on to the bar: the nearer patio post to the drinks station's nearer post
    const d = site.drinks
    const ca = Math.cos(d.yaw), sa = Math.sin(d.yaw)
    const barPosts: P2[] = [-1.15, 1.15].map((lx) => [d.x + lx * ca + -0.5 * sa, d.y - lx * sa + -0.5 * ca])
    let best: [P2, P2] | null = null
    for (const p of patioPosts) for (const q of barPosts) {
      if (!best || Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(best[0][0] - best[1][0], best[0][1] - best[1][1])) best = [p, q]
    }
    if (best) {
      const len = Math.hypot(best[0][0] - best[1][0], best[0][1] - best[1][1])
      if (len > 0.8 && len < 10) swags.push({ a: [best[0][0], best[0][1], 2.36], b: [best[1][0], best[1][1], 2.02], sag: Math.min(0.6, 0.12 + len * 0.06) })
    }
  }
  for (const z of warm ? passages : []) {
    const east = Math.abs(z.x - W) < 0.35
    const houseX = east ? W + 0.12 : -0.12
    const outerX = east ? z.x + z.w + 0.22 : z.x - 0.22
    const y0 = Math.max(z.y, 0) + 0.6
    const y1 = Math.min(z.y + z.d, D) - 0.6
    if (y1 - y0 < 2) continue
    const n = Math.max(1, Math.round((y1 - y0) / 3))
    const step = (y1 - y0) / n
    let prev: [number, number, number] | null = null
    for (let i = 0; i <= n * 2; i++) {
      const y = y0 + (step * i) / 2
      const onPost = i % 2 === 1
      let p: [number, number, number]
      if (onPost) {
        if (!m.clear(outerX, y, 0.12, [K.lawn, K.bed, K.paved])) continue
        posts.push([outerX, y, 2.4])
        p = [outerX, y, 2.36]
      } else p = [houseX, y, tallWallAt(east ? W : 0, y) ? WALL_TOP : 1.1]
      if (prev) swags.push({ a: prev, b: p, sag: 0.3 })
      prev = p
    }
  }

  // ---- lanterns on hook posts along the front path and the front run of any side passage ----
  const lanterns: Placed[] = []
  const lanternRun = (x: number, ya: number, yb: number, armYaw: number) => {
    const len = yb - ya
    if (len < 1 || !warm) return
    const n = Math.max(1, Math.floor(len / 2.1))
    for (let i = 0; i < n; i++) {
      const y = ya + (len * (i + 0.5)) / n
      if (lanterns.length >= 14) return
      if (!m.clear(x, y, 0.16, [K.lawn, K.bed])) continue
      lanterns.push({ x, y, yaw: armYaw, s: 1 })
      take(x, y, 0.12)
    }
  }
  if (frontPath) {
    const ya = Math.max(frontPath.y, D + PLINTH_MARGIN + (front ? STEPS_DEPTH : 0) + 0.3)
    lanternRun(frontPath.x - 0.3, ya, streetY - 0.6, Math.PI / 2)
    lanternRun(frontPath.x + frontPath.w + 0.3, ya, streetY - 0.6, -Math.PI / 2)
  }
  for (const z of passages) {
    if (z === frontPath) continue
    const east = Math.abs(z.x - W) < 0.35
    lanternRun(east ? z.x + z.w + 0.3 : z.x - 0.3, Math.max(z.y, D + PLINTH_MARGIN + 0.4), Math.min(z.y + z.d, streetY) - 0.6, east ? -Math.PI / 2 : Math.PI / 2)
  }

  // ---- jack-o'-lanterns at the gates, mailbox by the front gate ----
  const gatePumpkins: Placed[] = []
  let mailbox: Placed | null = null
  for (const g of gates) {
    if (g === driveway) continue
    const sides: [number, number][] = [
      [g.x - 0.42, -1],
      [g.x + g.w + 0.42, 1],
    ]
    sides.forEach(([sx, dir], si) => {
      if (g === frontPath && si === 0 && !mailbox && m.clear(sx, streetY - 0.42, 0.2, [K.lawn, K.bed])) {
        mailbox = { x: sx, y: streetY - 0.42, yaw: 0, s: 1 }
        take(sx, streetY - 0.42, 0.2)
        return
      }
      if (!warm) return
      const spots: [number, number, number][] = [
        [sx, streetY - 0.46, 1.25],
        [sx + dir * 0.55, streetY - 0.52, 0.95],
        [sx + dir * 0.2, streetY - 0.98, 0.78],
      ]
      for (const [x, y, s] of spots) {
        if (!m.clear(x, y, 0.2, [K.lawn, K.bed])) continue
        gatePumpkins.push({ x, y, yaw: (h(`gp${x}`) - 0.5) * 0.8, s })
        take(x, y, 0.22)
      }
    })
  }

  // ---- the graveyard corner: tombstones and a dead tree on the front lawn ----
  const tombstones: Placed[] = []
  let deadTree: Placed | null = null
  if (spooky) {
    const yTop = D + PLINTH_MARGIN + 1.0
    const yBot = streetY - 0.5
    const cands = m.grid(site.x + 0.5, yTop, site.x + site.w - 0.5, yBot, 0.25).filter((p) => m.clear(p[0], p[1], 0.38))
    // roomiest cell first: distance to the nearest non-lawn or blocked cell, up to 1.6 m
    const room = (p: P2) => {
      for (let r = 0.5; r <= 1.6; r += 0.25) if (!m.clear(p[0], p[1], r)) return r
      return 1.75
    }
    const scored = cands.map((p) => ({ p, s: room(p) + ((p[1] - yTop) / Math.max(1, yBot - yTop)) * 0.4 + h(`t${p[0]},${p[1]}`) * 0.05 }))
    scored.sort((a, b) => b.s - a.s)
    const first = scored[0]
    if (first) {
      const chosen: P2[] = [first.p]
      for (const c of scored) {
        if (chosen.length >= (all ? 8 : 4)) break
        const near = chosen.some((q) => Math.hypot(q[0] - c.p[0], q[1] - c.p[1]) < 0.72)
        const close = chosen.some((q) => Math.hypot(q[0] - c.p[0], q[1] - c.p[1]) < (all ? 2.3 : 1.7))
        if (!near && close && m.clear(c.p[0], c.p[1], 0.32)) chosen.push(c.p)
      }
      chosen.forEach((p, i) => {
        tombstones.push({ x: p[0], y: p[1], yaw: (h(`ts${i}`) - 0.5) * 0.5, s: 0.85 + h(`tsS${i}`) * 0.35 })
        take(p[0], p[1], 0.3)
      })
      const cx = chosen.reduce((a, p) => a + p[0], 0) / chosen.length
      const cy = chosen.reduce((a, p) => a + p[1], 0) / chosen.length
      const tc = m
        .grid(cx - 2.2, cy - 2.4, cx + 2.2, cy + 0.6, 0.25)
        .filter((p) => m.clear(p[0], p[1], 0.55))
        .sort((a, b) => Math.hypot(a[0] - cx, a[1] - (cy - 1.1)) - Math.hypot(b[0] - cx, b[1] - (cy - 1.1)))[0]
      if (tc) {
        deadTree = { x: tc[0], y: tc[1], yaw: h('tree') * 6.28, s: 1 }
        take(tc[0], tc[1], 0.45)
      }
    }
  }

  // ---- patio lounge: two couches and a coffee table in the patio corner furthest from the back steps ----
  const couches: Placed[] = []
  let coffeeTable: Placed | null = null
  if (patio) {
    const outerTop = patio.y + patio.d <= 0.3
    const oy = outerTop ? patio.y : patio.y + patio.d
    const iy = outerTop ? 1 : -1
    const corners: [number, number][] = [
      [patio.x, 1],
      [patio.x + patio.w, -1],
    ]
    const ok = (cx: number, dir: number) =>
      m.clear(cx + dir * 1.0, oy + iy * 0.6, 0.45, [K.paved, K.lawn]) &&
      m.clear(cx + dir * 0.55, oy + iy * 1.45, 0.45, [K.paved, K.lawn]) &&
      m.clear(cx + dir * 1.2, oy + iy * 1.3, 0.3, [K.paved, K.lawn])
    const bx = back ? back[0] : W / 2
    const pick = corners
      .filter(([cx, dir]) => ok(cx, dir))
      .sort((a, b) => Math.abs(b[0] - bx) - Math.abs(a[0] - bx))[0]
    if (pick) {
      const [cx, dir] = pick
      // one along the outer edge facing the house, one along the side edge facing in
      couches.push({ x: cx + dir * 1.15, y: oy + iy * 0.5, yaw: outerTop ? 0 : Math.PI, s: 1 })
      couches.push({ x: cx + dir * 0.48, y: oy + iy * 1.65, yaw: dir > 0 ? Math.PI / 2 : -Math.PI / 2, s: 1 })
      coffeeTable = { x: cx + dir * 1.35, y: oy + iy * 1.55, yaw: 0, s: 1 }
      take(cx + dir * 1.15, oy + iy * 0.5, 0.6)
      take(cx + dir * 0.48, oy + iy * 1.65, 0.6)
      take(cx + dir * 1.35, oy + iy * 1.55, 0.35)
    }
  }

  // ---- fire pit: where the site has its own (a court's), else on the back lawn, near the patio ----
  let firePit: P2 | null = null
  if (site.firePit) {
    firePit = [site.firePit.x, site.firePit.y]
    take(site.firePit.x, site.firePit.y, 0.62)
  } else {
    const target: P2 = patio
      ? [patio.x + patio.w / 2, (patio.y + patio.d <= 0.3 ? patio.y - 1.6 : patio.y + patio.d + 1.6)]
      : [W / 2, site.y + Math.min(3, -site.y / 2)]
    const c = m
      .grid(site.x + 1, site.y + 1, site.x + site.w - 1, -PLINTH_MARGIN - 1, 0.25)
      .filter((p) => m.clear(p[0], p[1], 0.95))
      .sort((a, b) => Math.hypot(a[0] - target[0], a[1] - target[1]) - Math.hypot(b[0] - target[0], b[1] - target[1]))[0]
    if (c) {
      firePit = c
      take(c[0], c[1], 0.62)
    }
  }

  // ---- tables: lanterns on the round ones ----
  const tableLanterns: [number, number, number][] = []
  for (const t of tablesOf(site)) if (warm && t.kind === 'round') tableLanterns.push([t.x + 0.12, t.y - 0.1, 1.08])

  // ---- harvest corner: hay bales and corn stalks by the driveway (or the open front corner) ----
  const hay: Placed[] = []
  const corn: Placed[] = []
  {
    const cands: [number, number, number][] = []
    if (driveway) {
      const y = Math.max(driveway.y, D + PLINTH_MARGIN) + 0.85
      cands.push([driveway.x + 0.75, y, Math.PI / 2], [driveway.x + driveway.w - 0.75, y, -Math.PI / 2])
    }
    const fx = frontPath ? frontPath.x + frontPath.w / 2 : W / 2
    const farX = fx > W / 2 ? site.x + 1.2 : site.x + site.w - 1.2
    cands.push([farX, D + PLINTH_MARGIN + 1.1, fx > W / 2 ? Math.PI / 2 : -Math.PI / 2])
    // the stooks stand up to 1.2 m from the spot that was cleared, so each piece is checked against the food tables' circles
    // itself: a bale is 0.45 m across, a stook 0.25
    const keep = foodKeepOut(layout, yardProps)
    const free = (p: Placed, r: number) => keep.every((c) => Math.hypot(c.x - p.x, c.y - p.y) >= c.r + r)
    for (const [x, y, yaw] of warm ? cands : []) {
      if (!m.clear(x, y, 0.62, [K.paved, K.lawn, K.bed])) continue
      const ax = Math.cos(yaw), az = -Math.sin(yaw)
      const bales: Placed[] = [
        { x: x - ax * 0.25, y: y - az * 0.25, yaw: yaw + Math.PI / 2, s: 1 },
        { x, y: y + 0.55, yaw: yaw + Math.PI / 2 + 0.12, s: 1 },
        { x, y: y + 0.27, yaw: yaw + Math.PI / 2 - 0.08, s: -1 }, // s < 0: stacked on top of the other two, so they stand or fall together
      ]
      // a stack with a bale in a circle moves to the next corner; a stook in one is left out
      if (!bales.every((b) => free(b, 0.45))) continue
      hay.push(...bales)
      const stooks: Placed[] = [
        { x: x + 0.62 * Math.sign(Math.cos(yaw) || 1), y: y - 0.35, yaw: 0, s: 1 },
        { x: x + 0.66 * Math.sign(Math.cos(yaw) || 1), y: y + 0.95, yaw: 1.2, s: 0.9 },
      ]
      corn.push(...stooks.filter((k) => free(k, 0.25)))
      take(x, y + 0.27, 0.8)
      break
    }
  }

  // ---- a parked car at the far end of the street, away from where guests arrive ----
  let car: Placed | null = null
  const street = site.zones.find((z) => z.kind === 'street')
  if (street) {
    const west = site.arrival.x > site.x + site.w / 2
    const x = west ? street.x + 2.3 : street.x + street.w - 2.3
    if (Math.abs(x - site.arrival.x) > 3.2) car = { x, y: street.y + street.d * 0.66, yaw: west ? 0 : Math.PI, s: 1 }
  }

  // ---- a cat on a back-fence post, a little right of centre ----
  let cat: Placed | null = null
  {
    const len = fence.x1 - fence.x0
    const n = Math.max(1, Math.round(len / 1.5))
    const want = fence.x0 + len * 0.62
    let best = -1
    for (let i = 1; i < n; i++) {
      const x = fence.x0 + (len * i) / n
      if (Math.hypot(x - site.drinks.x, fence.y0 - site.drinks.y) < 2.5) continue
      if (best < 0 || Math.abs(x - want) < Math.abs(fence.x0 + (len * best) / n - want)) best = i
    }
    if (best > 0 && spooky) cat = { x: fence.x0 + (len * best) / n, y: fence.y0, yaw: 0, s: 1 }
  }

  // ---- cobwebs: back fence corners and the patio posts ----
  const cobwebs: Placed[] = spooky
    ? [
        { x: fence.x0, y: fence.y0, yaw: Math.PI / 4, s: 0.75 },
        { x: fence.x1, y: fence.y0, yaw: -Math.PI / 4, s: 0.75 },
        ...patioPosts.map((p, i): Placed => ({ x: p[0], y: p[1], yaw: i === 0 ? Math.PI / 4 : -Math.PI / 4, s: -1 })),
      ]
    : []
  if (all) {
    // every other tall string-light post, and two back-fence posts either side of the cat
    const cx = site.x + site.w / 2
    for (const [x, y] of posts) {
      if (patioPosts.some((p) => Math.hypot(p[0] - x, p[1] - y) < 0.1)) continue
      cobwebs.push({ x, y, yaw: x > cx ? -Math.PI / 4 : Math.PI / 4, s: -1 })
    }
    const len = fence.x1 - fence.x0
    const n = Math.max(1, Math.round(len / 1.5))
    for (const i of [Math.round(n * 0.3), Math.round(n * 0.85)]) {
      const x = fence.x0 + (len * i) / n
      if (i <= 0 || i >= n || (cat && Math.abs((cat).x - x) < 0.5)) continue
      cobwebs.push({ x, y: fence.y0, yaw: 0, s: 0.75 })
    }
  }

  const sideGate = gates.find((g) => passages.includes(g))
  const chaseGate = sideGate ?? frontPath
  const chaseFrom: P2 = chaseGate ? [chaseGate.x + chaseGate.w / 2, streetY] : [W / 2, streetY]

  return {
    plan: {
      site, fence, swags, posts, lanterns, tableLanterns, gatePumpkins, tombstones, deadTree, firePit, couches, coffeeTable,
      hay, corn, mailbox, car, cat, cobwebs, chaseFrom, obstacles,
    },
    mask: m,
  }
}
