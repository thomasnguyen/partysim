// Named places -> plan points, so an event can say "on the patio", and the one rule for where an event gathers.
import type { Layout, PlacedYardProp, Room, Site } from '../layout/types'
import { alongWall, pointInRoom, siteOf, tablesOf, roomCenter } from '../layout/derive'
import { PLINTH_MARGIN } from './elevation'
import { siteNav, type SiteNav } from './siteNav'
import { BAR_BOX_R, BOOTH_HALF_D, BOOTH_HALF_W, BOOTH_R, DJ_FLOOR_R0, FOG_BOX_R, FOOD_DOOR_CLEAR, FOOD_HALF_D, FOOD_HALF_W, FOOD_LOBE_OFF, FOOD_LOBE_R, MAX_FOODS, QUEUE_SPACING, SPEAKER_BOX_R } from './tuning'
import { LONG_HALF_ALONG, ROUND_R, type PartyEvent, type PlaceId, type SimGrid, type TableSpot } from './types'

type Spot = { x: number; y: number }
const NO_PROPS: readonly PlacedYardProp[] = []

/**
 * How far a circle's centre at (x, y) stands clear of what a booth must not overlap: the edge of the lawn or patio it
 * is on (the fence), the house and its plinth, trees, shrubs and beds, the tables, the drinks table and the blocking
 * yard props (`skip` is the speaker it stands against). Negative = off the lawns or inside something.
 */
function clearance(layout: Layout, site: Site, props: readonly PlacedYardProp[], x: number, y: number, skip: PlacedYardProp | null): number {
  let c = -Infinity
  for (const z of site.zones) {
    if (z.kind !== 'lawn' && z.kind !== 'patio') continue
    c = Math.max(c, Math.min(x - z.x, z.x + z.w - x, y - z.y, z.y + z.d - y))
  }
  const m = PLINTH_MARGIN
  const hx = Math.max(-m - x, 0, x - layout.width - m)
  const hy = Math.max(-m - y, 0, y - layout.depth - m)
  c = Math.min(c, hx || hy ? Math.hypot(hx, hy) : -1)
  const away = (ox: number, oy: number, r: number) => {
    c = Math.min(c, Math.hypot(x - ox, y - oy) - r)
  }
  for (const f of layout.features) if (f.kind === 'tree' || f.kind === 'shrub') away(f.x, f.y, 0.7)
  for (const z of site.zones) if (z.kind === 'bed') away(Math.max(z.x, Math.min(x, z.x + z.w)), Math.max(z.y, Math.min(y, z.y + z.d)), 0.1)
  for (const t of tablesOf(site)) away(t.x, t.y, t.kind === 'long' ? LONG_HALF_ALONG + 0.3 : ROUND_R + 0.3)
  away(site.drinks.x, site.drinks.y, LONG_HALF_ALONG + 0.2)
  for (const p of props) {
    if (p === skip) continue
    if (p.kind === 'speaker') away(p.x, p.y, SPEAKER_BOX_R)
    else if (p.kind === 'bar') away(p.x, p.y, BAR_BOX_R)
    else if (p.kind === 'food') away(p.x, p.y, FOOD_HALF_W)
    else if (p.kind === 'fogmachine') away(p.x, p.y, FOG_BOX_R)
  }
  return c
}

/**
 * Where the DJ set's booth stands: against the side of the first speaker out (the other side, behind or in front when
 * that side is taken), else on the open middle of the back lawn, where the dance floor round it has the most room.
 */
function djSpot(layout: Layout, props: readonly PlacedYardProp[]): Spot {
  const site = siteOf(layout)
  const spk = props.find((p) => p.kind === 'speaker')
  if (spk) {
    const sx = Math.cos(spk.yaw)
    const sy = -Math.sin(spk.yaw)
    const fx = Math.sin(spk.yaw)
    const fy = Math.cos(spk.yaw)
    const side = SPEAKER_BOX_R + BOOTH_HALF_W
    const deep = SPEAKER_BOX_R + BOOTH_HALF_D + 0.1
    const tries: [number, number][] = [
      [sx * side, sy * side],
      [-sx * side, -sy * side],
      [-fx * deep, -fy * deep],
      [fx * deep, fy * deep],
    ]
    for (const [dx, dy] of tries) {
      const x = spk.x + dx
      const y = spk.y + dy
      if (clearance(layout, site, props, x, y, spk) >= BOOTH_R) return { x: +x.toFixed(2), y: +y.toFixed(2) }
    }
    return { x: +(spk.x + tries[0][0]).toFixed(2), y: +(spk.y + tries[0][1]).toFixed(2) }
  }
  const lawn = site.zones.find((z) => z.id === 'back-lawn') ?? site.zones.find((z) => z.kind === 'lawn' && z.y < 0) ?? site.zones.find((z) => z.kind === 'lawn')
  if (!lawn) return { x: site.drinks.x, y: site.drinks.y }
  // a grid of candidates over the lawn: room for the floor's first two rows is plenty, then the nearer the middle the better
  const room = DJ_FLOOR_R0 + 0.8
  const mx = lawn.x + lawn.w / 2
  const my = lawn.y + lawn.d / 2
  let best = -Infinity
  let bx = mx
  let by = my
  const N = 24
  for (let i = 1; i < N; i++) {
    for (let j = 1; j < N; j++) {
      const x = lawn.x + (lawn.w * i) / N
      const y = lawn.y + (lawn.d * j) / N
      const score = Math.min(room, clearance(layout, site, props, x, y, null)) - 0.04 * Math.hypot(x - mx, y - my)
      if (score > best) {
        best = score
        bx = x
        by = y
      }
    }
  }
  return { x: +bx.toFixed(2), y: +by.toFixed(2) }
}

/** the patio's centre, or null when the yard has none */
const patioSpot = (site: Site): Spot | null => {
  const z = site.zones.find((z) => z.kind === 'patio')
  return z ? { x: z.x + z.w / 2, y: z.y + z.d / 2 } : null
}

/** the long table (else the first table), or null when the yard has none */
const tableSpot = (site: Site): Spot | null => {
  const t = tablesOf(site).find((t) => t.kind === 'long') ?? tablesOf(site)[0]
  return t ? { x: t.x, y: t.y } : null
}

/** the plan-space point a named place means in this layout, or null for 'auto' / an unknown room */
function placeSpot(layout: Layout, place: PlaceId, attraction?: Spot): Spot | null {
  const site = siteOf(layout)
  switch (place) {
    case 'patio':
      return patioSpot(site)
    case 'tables':
      return tableSpot(site)
    case 'bar':
      return { x: site.drinks.x, y: site.drinks.y }
    case 'reaper':
      return attraction ? { x: attraction.x, y: attraction.y } : { x: site.attraction.x, y: site.attraction.y }
    case 'living':
    case 'kitchen': {
      const r = layout.rooms.find((r) => r.kind === place)
      if (!r) return null
      const [x, y] = roomCenter(r)
      return { x, y }
    }
    case 'back': {
      const z = site.zones.find((z) => z.kind === 'lawn' && z.y < 0) ?? site.zones.find((z) => z.y < 0)
      return z ? { x: z.x + z.w / 2, y: z.y + z.d / 2 } : null
    }
    case 'front': {
      const z = site.zones.find((z) => z.kind === 'lawn' && z.y > 0) ?? site.zones.find((z) => z.y > 0)
      return z ? { x: z.x + z.w / 2, y: z.y + z.d * 0.4 } : null
    }
    case 'auto':
    case 'pin':
      // not a named place: the style picks, or the event's own spot
      return null
    default: {
      const unhandled: never = place
      return unhandled
    }
  }
}

/**
 * Where an event gathers: its named place, else its spot (a pin, or one resolveEvents filled in), else the
 * style's natural spot. The world gathers guests round it and the scene draws the ring and frames the camera on
 * it, so they always agree. `attraction` is the reaper's live position (the site's default when omitted);
 * `yardProps` are the props out now (a DJ set stands at the speaker).
 */
export function eventSpotOf(ev: PartyEvent, layout: Layout, attraction?: Spot, yardProps: readonly PlacedYardProp[] = NO_PROPS): Spot {
  if (ev.place !== 'auto' && ev.place !== 'pin') {
    const p = placeSpot(layout, ev.place, attraction)
    if (p) return p
  }
  if (ev.spot) return ev.spot
  const site = siteOf(layout)
  switch (ev.style) {
    case 'stage':
    case 'circle': {
      // no patio: the first hangout (the world's hangouts start with the site's, then one per table)
      const h = site.hangouts[0] ?? tablesOf(site)[0]
      return patioSpot(site) ?? (h ? { x: h.x, y: h.y } : { x: site.drinks.x, y: site.drinks.y })
    }
    case 'table':
      return tableSpot(site) ?? { x: site.drinks.x, y: site.drinks.y }
    case 'reaper':
      return attraction ? { x: attraction.x, y: attraction.y } : { x: site.attraction.x, y: site.attraction.y }
    case 'dj':
      return djSpot(layout, yardProps)
    case 'bar':
    case 'none':
      return { x: site.drinks.x, y: site.drinks.y }
    default: {
      const unhandled: never = ev.style
      return unhandled
    }
  }
}

/**
 * Events as the world wants them: a named place becomes a spot, and so does a DJ set's booth at the speaker (so the
 * world re-gathers when the speaker moves); other 'auto' and 'pin' events pass through.
 */
export function resolveEvents(events: readonly PartyEvent[], layout: Layout, attraction?: Spot, yardProps: readonly PlacedYardProp[] = NO_PROPS): PartyEvent[] {
  return events.map((ev) => {
    if (ev.place === 'pin') return ev
    if (ev.place === 'auto') return ev.style === 'dj' && !ev.spot ? { ...ev, spot: djSpot(layout, yardProps) } : ev
    const spot = placeSpot(layout, ev.place, attraction)
    return spot ? { ...ev, spot } : ev
  })
}

/** the DJ sets on a timeline: their booths' spots, as eventSpotOf places them (deduplicated) */
export function boothSpotsOf(events: readonly PartyEvent[], layout: Layout, attraction?: Spot, yardProps: readonly PlacedYardProp[] = NO_PROPS): Spot[] {
  const out: Spot[] = []
  for (const ev of events) {
    if (ev.style !== 'dj') continue
    const p = eventSpotOf(ev, layout, attraction, yardProps)
    if (!out.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 0.05)) out.push(p)
  }
  return out
}

/* ---------- the food table ---------- */

const YAWS = [0, Math.PI / 2, Math.PI, -Math.PI / 2]
/** a guest filling a plate stands this far in front of the table's edge */
const SERVE_GAP = 0.32

/** the two circles that block a food table's top, at either end of its long axis (plan (cos yaw, -sin yaw)) */
export function foodLobes(t: TableSpot, out: { x: number; y: number; r: number }[]) {
  const ax = Math.cos(t.yaw)
  const ay = -Math.sin(t.yaw)
  for (const s of [-1, 1]) out.push({ x: t.x + ax * FOOD_LOBE_OFF * s, y: t.y + ay * FOOD_LOBE_OFF * s, r: FOOD_LOBE_R })
}

const lobesHit = (grid: SimGrid, t: TableSpot) => {
  const ax = Math.cos(t.yaw) * FOOD_LOBE_OFF
  const ay = -Math.sin(t.yaw) * FOOD_LOBE_OFF
  return grid.circleHitsStatic(t.x - ax, t.y - ay, FOOD_LOBE_R) || grid.circleHitsStatic(t.x + ax, t.y + ay, FOOD_LOBE_R)
}

const roomHolding = (layout: Layout, x: number, y: number) => layout.rooms.find((r) => pointInRoom(r, x, y)) ?? null

/**
 * A food table's line, into xs / ys (`cap` places): the head stands at the middle of the table's front filling a plate,
 * the line runs along the front and on past the end with more room (a buffet line), turning where a wall, furniture or
 * the edge of the table's room stops it. `blocked` is the walk grid layer to respect (the static one when judging a
 * spot, the live one in the world); `avoid` is ground the line keeps off (the reaper's trigger). Returns how many places fit before the rest have to wait at the last one, whether
 * the head's own spot is open (else it waits on the nearest open cell), and whether that cell is walked from the street.
 */
export function layFoodLine(layout: Layout, grid: SimGrid, blocked: Uint8Array, reachable: Uint8Array, t: TableSpot, xs: Float32Array, ys: Float32Array, o: number, cap: number, avoid?: (x: number, y: number) => boolean): { places: number; reach: boolean; head: boolean } {
  const home = roomHolding(layout, t.x, t.y)
  const fx = Math.sin(t.yaw)
  const fy = Math.cos(t.yaw)
  const ax = Math.cos(t.yaw)
  const ay = -Math.sin(t.yaw)
  const ok = (x: number, y: number) => {
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    if (!grid.inBounds(col, row)) return false
    const k = grid.cellIndex(col, row)
    if (blocked[k] || !reachable[k] || avoid?.(x, y)) return false
    // never on the table's own top
    const along = Math.abs((x - t.x) * ax + (y - t.y) * ay)
    const across = Math.abs((x - t.x) * fx + (y - t.y) * fy)
    if (along < FOOD_HALF_W + 0.12 && across < FOOD_HALF_D + 0.12) return false
    return roomHolding(layout, x, y) === home
  }
  let x = t.x + fx * (FOOD_HALF_D + SERVE_GAP)
  let y = t.y + fy * (FOOD_HALF_D + SERVE_GAP)
  const head = ok(x, y)
  let reach = head
  if (!reach) {
    ;[x, y] = grid.nearestFree(x, y)
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    reach = grid.inBounds(col, row) && reachable[grid.cellIndex(col, row)] === 1
  }
  // along the front toward the end with more room
  const room = (s: number) => {
    let n = 0
    for (let k = 1; k <= 4; k++) if (ok(x + ax * s * k * QUEUE_SPACING, y + ay * s * k * QUEUE_SPACING)) n++
    else break
    return n
  }
  let dx = room(-1) > room(1) ? -ax : ax
  let dy = room(-1) > room(1) ? -ay : ay
  xs[o] = x
  ys[o] = y
  let places = 1
  let stuck = false
  for (let s = 1; s < cap; s++) {
    if (!stuck) {
      let nx = x + dx * QUEUE_SPACING
      let ny = y + dy * QUEUE_SPACING
      if (!ok(nx, ny)) {
        // turn to the side with room; boxed in, the rest of the line waits at the last place
        stuck = true
        for (const [tx, ty] of [[-dy, dx], [dy, -dx]]) {
          if (!ok(x + tx * QUEUE_SPACING, y + ty * QUEUE_SPACING)) continue
          dx = tx
          dy = ty
          nx = x + dx * QUEUE_SPACING
          ny = y + dy * QUEUE_SPACING
          stuck = false
          break
        }
      }
      if (!stuck) {
        x = nx
        y = ny
        places++
      }
    }
    xs[o + s] = x
    ys[o + s] = y
  }
  return { places, reach, head }
}

const lineX = new Float32Array(8)
const lineY = new Float32Array(8)
/** how many line places a table at this spot would get (up to 8), judged on the static walk grid; -1 when its top hits something */
function lineRoom(layout: Layout, nav: SiteNav, t: TableSpot): number {
  if (lobesHit(nav.grid, t)) return -1
  const r = layFoodLine(layout, nav.grid, nav.grid.blockedStatic, nav.reachable, t, lineX, lineY, 0, 8)
  return r.head ? r.places : -1
}

/** the facing at (x, y) whose top fits and whose line gets the most room, its back to a wall on a tie; null when none fits */
export function foodYawAt(layout: Layout, nav: SiteNav, x: number, y: number): number | null {
  let best: number | null = null
  let bestScore = -Infinity
  for (const yaw of YAWS) {
    const n = lineRoom(layout, nav, { x, y, yaw })
    if (n < 0) continue
    const back = nav.grid.isBlocked(x - Math.sin(yaw) * (FOOD_HALF_D + 0.3), y - Math.cos(yaw) * (FOOD_HALF_D + 0.3)) ? 1 : 0
    const score = n * 2 + back
    if (score > bestScore) {
      bestScore = score
      best = yaw
    }
  }
  return best
}

const doorsOf = (layout: Layout) => {
  const out: [number, number][] = []
  for (const w of layout.walls) for (const o of w.openings ?? []) if (o.kind !== 'window') out.push(alongWall(w, o.at))
  return out
}

/**
 * The best spot for a table in a rectangle (a room or a lawn): its top clear of walls, furniture and doorways, the most
 * room for its line, then near the drinks table and (indoors) hugging a wall (a table stands against a wall, its line runs along it). `keepOff` keeps it
 * that far from the north, west and east walls: the furniture planner (scene/Furniture.tsx) lines those with the counter,
 * the fridge and the sideboard in a kitchen or dining room, and the walk grid does not know them. Null when nothing fits.
 */
function bestIn(layout: Layout, nav: SiteNav, z: { x: number; y: number; w: number; d: number }, minLine: number, away: readonly TableSpot[], keepOff: number): TableSpot | null {
  const doors = doorsOf(layout)
  const site = nav.site
  const trees = layout.features.filter((f) => f.kind === 'tree')
  let best: TableSpot | null = null
  let bestScore = -Infinity
  const m = FOOD_LOBE_R + 0.05
  for (let x = z.x + m; x <= z.x + z.w - m; x += 0.25) {
    for (let y = z.y + m; y <= z.y + z.d - m; y += 0.25) {
      if (doors.some(([dx, dy]) => Math.hypot(x - dx, y - dy) < FOOD_DOOR_CLEAR + FOOD_HALF_W)) continue
      if (Math.hypot(x - site.drinks.x, y - site.drinks.y) < 3) continue
      // clear of the reaper's default spot and its trigger, or every hungry guest gets a fright on the way
      if (Math.hypot(x - site.attraction.x, y - site.attraction.y) < 4) continue
      if (away.some((t) => Math.hypot(x - t.x, y - t.y) < 3.5)) continue
      // out from under a tree's canopy, where the camera could not see it, and off the rings where guests stand and chat
      if (trees.some((f) => Math.hypot(x - f.x, y - f.y) < 2.6)) continue
      if (nav.hangouts.some((h) => Math.hypot(x - h.x, y - h.y) < h.r + 1)) continue
      const edge = Math.min(x - z.x, z.x + z.w - x, y - z.y, z.y + z.d - y)
      // in front of the walls the furniture planner lines (the counter, the fridge, the sideboard): never
      if (keepOff > 0 && Math.min(y - z.y, x - z.x, z.x + z.w - x) < keepOff) continue
      for (const yaw of YAWS) {
        const n = lineRoom(layout, nav, { x, y, yaw })
        if (n < minLine) continue
        // near the drinks table, where the party already is: a walk across the yard is minutes of party time
        const score = Math.min(n, 6) * 2 - edge * (keepOff > 0 ? 1.5 : 0.2) - Math.hypot(x - site.drinks.x, y - site.drinks.y) * 0.7
        if (score > bestScore) {
          bestScore = score
          best = { x: +x.toFixed(2), y: +y.toFixed(2), yaw }
        }
      }
    }
  }
  return best
}

const backLawn = (site: Site) =>
  site.zones.find((z) => z.id === 'back-lawn') ?? site.zones.find((z) => z.kind === 'lawn' && z.y < 0) ?? site.zones.find((z) => z.kind === 'lawn') ?? null

const navs = new WeakMap<Layout, SiteNav>()
/** the walk grid and reach map a layout's tables are judged on (cached per layout; the world passes its own) */
export const foodNavOf = (layout: Layout) => {
  let n = navs.get(layout)
  if (!n) {
    n = siteNav(layout)
    navs.set(layout, n)
  }
  return n
}

/** a food table on the back lawn, clear of the drinks table and of `away`; beside the drinks table when nothing fits */
export function lawnFoodSpot(layout: Layout, nav: SiteNav = foodNavOf(layout), away: readonly TableSpot[] = []): TableSpot {
  const lawn = backLawn(nav.site)
  const spot = lawn ? (bestIn(layout, nav, lawn, 6, away, 0) ?? bestIn(layout, nav, lawn, 3, away, 0)) : null
  if (spot) return spot
  const [x, y] = nav.grid.nearestFree(nav.site.drinks.x + 3, nav.site.drinks.y)
  return { x: +x.toFixed(2), y: +y.toFixed(2), yaw: 0 }
}

const defaults = new WeakMap<Layout, TableSpot>()

/**
 * Where a house's own food table stands: in the dining room, else the kitchen (the bigger one first), against a wall
 * the furniture leaves free, with room for a line; else on the back lawn. Derived from layout data alone and the same
 * for the world and the scene (cached per layout; `nav` is the world's own walk grid, built from the same layout).
 */
function defaultFoodSpot(layout: Layout, nav?: SiteNav): TableSpot {
  const hit = defaults.get(layout)
  if (hit) return hit
  const n = nav ?? foodNavOf(layout)
  const byArea = (a: Room, b: Room) => b.w * b.d - a.w * a.d
  const rooms = [...layout.rooms.filter((r) => r.kind === 'dining').sort(byArea), ...layout.rooms.filter((r) => r.kind === 'kitchen').sort(byArea)]
  let spot: TableSpot | null = null
  for (const r of rooms) {
    spot = bestIn(layout, n, r, 4, [], 0.95)
    if (spot) break
  }
  spot ??= lawnFoodSpot(layout, n)
  defaults.set(layout, spot)
  return spot
}

/** the food tables in effect: the host's (yard props of kind 'food', at most MAX_FOODS), or the house's default one */
export function foodTablesOf(layout: Layout, props: readonly PlacedYardProp[], nav?: SiteNav): TableSpot[] {
  const placed = props.filter((p) => p.kind === 'food').slice(0, MAX_FOODS)
  return placed.length ? placed.map((p) => ({ x: p.x, y: p.y, yaw: p.yaw })) : [defaultFoodSpot(layout, nav)]
}

const keepOuts = new WeakMap<Layout, { x: number; y: number; r: number }[]>()
/**
 * What decor must leave clear for the house's own food table: its top and the first places of its line, as circles
 * (cached per layout). Like the drinks table, only the default: decor is planned from the layout, not the yard props.
 */
export function foodKeepOut(layout: Layout): readonly { x: number; y: number; r: number }[] {
  const hit = keepOuts.get(layout)
  if (hit) return hit
  const nav = foodNavOf(layout)
  const t = defaultFoodSpot(layout, nav)
  const xs = new Float32Array(6)
  const ys = new Float32Array(6)
  const { places } = layFoodLine(layout, nav.grid, nav.grid.blockedStatic, nav.reachable, t, xs, ys, 0, 6)
  const out = [{ x: t.x, y: t.y, r: FOOD_HALF_W + 0.35 }]
  for (let k = 0; k < places; k++) out.push({ x: xs[k], y: ys[k], r: 0.45 })
  keepOuts.set(layout, out)
  return out
}

/** can a food table stand here (turned whichever way fits): inside a room, or on a lawn or the patio */
export function foodPlaceable(layout: Layout, x: number, y: number): boolean {
  const nav = foodNavOf(layout)
  if (foodYawAt(layout, nav, x, y) === null) return false
  if (layout.rooms.some((q) => pointInRoom(q, x, y))) return true
  return siteOf(layout).zones.some((z) => (z.kind === 'lawn' || z.kind === 'patio') && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d)
}
