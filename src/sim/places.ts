// Named places -> plan points, so an event can say "on the patio", and the one rule for where an event gathers.
import { WALL_DEFAULTS, type Layout, type PlacedYardProp, type Room, type Site } from '../layout/types'
import { alongWall, courtStepsOf, pointInRoom, siteOf, tablesOf, roomCenter } from '../layout/derive'
import { PLINTH_MARGIN, STEPS_DEPTH } from './elevation'
import { siteNav, type SiteNav } from './siteNav'
import { BAR_BOX_R, BOOTH_HALF_D, BOOTH_HALF_W, BOOTH_R, DJ_FLOOR_R0, FOG_BOX_R, FOOD_CLEAR_PLACES, FOOD_DOOR_CLEAR, FOOD_FRONT_OPEN, FOOD_HALF_D, FOOD_LANE_CLEAR, FOOD_ROOM_FREE, FOOD_HALF_W, FOOD_LOBE_OFF, FOOD_LOBE_R, FOOD_ROW, FOOD_RUN, FOOD_SERVE_OFF, FOOD_SERVERS, MAX_FOODS, QUEUE_DRAWN, QUEUE_SPACING, QUEUE_START, SPEAKER_BOX_R, TRIGGER_OFFSET, TRIGGER_RADIUS, VIEW_AZ, VIEW_POL } from './tuning'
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

/** the patio's centre (else a court's: a courtyard house gathers in its courtyard), or null when the yard has neither */
const patioSpot = (site: Site): Spot | null => {
  const z = site.zones.find((z) => z.kind === 'patio') ?? site.zones.find((z) => z.kind === 'court')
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
 * `yardProps` are the props out now (a DJ set stands at the speaker, "Food's out" at the food table).
 */
export function eventSpotOf(ev: PartyEvent, layout: Layout, attraction?: Spot, yardProps: readonly PlacedYardProp[] = NO_PROPS): Spot {
  // "Food's out" is the food table being served: wherever the (first) table in effect stands
  if (ev.preset === 'food') {
    const t = foodTablesOf(layout, yardProps)[0]
    return { x: t.x, y: t.y }
  }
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

/** the three circles that block a food table's top, along its long axis (plan (cos yaw, -sin yaw)) */
export function foodLobes(t: TableSpot, out: { x: number; y: number; r: number }[]) {
  const ax = Math.cos(t.yaw)
  const ay = -Math.sin(t.yaw)
  for (const s of [-1, 0, 1]) out.push({ x: t.x + ax * FOOD_LOBE_OFF * s, y: t.y + ay * FOOD_LOBE_OFF * s, r: FOOD_LOBE_R })
}

const lobesHit = (grid: SimGrid, t: TableSpot) => {
  const ax = Math.cos(t.yaw) * FOOD_LOBE_OFF
  const ay = -Math.sin(t.yaw) * FOOD_LOBE_OFF
  return grid.circleHitsStatic(t.x - ax, t.y - ay, FOOD_LOBE_R) || grid.circleHitsStatic(t.x, t.y, FOOD_LOBE_R) || grid.circleHitsStatic(t.x + ax, t.y + ay, FOOD_LOBE_R)
}

const roomHolding = (layout: Layout, x: number, y: number) => layout.rooms.find((r) => pointInRoom(r, x, y)) ?? null

/**
 * A food table's line, into xs / ys (`cap` places). The first `servers` places stand side by side along the table's
 * front, filling plates; the line runs on along the front past the end with more room (a buffet line) and, after
 * FOOD_RUN places, snakes back on itself a row further out, turning the same way where a wall, furniture or the edge
 * of the table's room stops it. Single file, QUEUE_SPACING apart, never a heap. `blocked` is the walk grid layer to
 * respect (the static one when judging a spot, the live one in the world); `avoid` is ground the line keeps off (the
 * reaper's trigger). Returns how many places fit before the rest have to wait at the last one, how many serve at once,
 * whether the serving spots are open (else the head waits on the nearest open cell), and whether that cell is walked
 * from the street.
 */
export function layFoodLine(layout: Layout, grid: SimGrid, blocked: Uint8Array, reachable: Uint8Array, t: TableSpot, xs: Float32Array, ys: Float32Array, o: number, cap: number, avoid?: (x: number, y: number) => boolean): { places: number; servers: number; reach: boolean; head: boolean } {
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
  const cx = t.x + fx * (FOOD_HALF_D + SERVE_GAP)
  const cy = t.y + fy * (FOOD_HALF_D + SERVE_GAP)
  // along the front toward the end with more room
  const room = (s: number) => {
    let n = 0
    for (let k = 0; k < 5; k++) if (ok(cx + ax * s * (FOOD_SERVE_OFF + k * QUEUE_SPACING), cy + ay * s * (FOOD_SERVE_OFF + k * QUEUE_SPACING))) n++
    else break
    return n
  }
  const s0 = room(-1) > room(1) ? -1 : 1
  let dx = ax * s0
  let dy = ay * s0
  // the serving spots: the far one first, then the one nearer the line; one only when the far one is walled off
  let x = cx - dx * FOOD_SERVE_OFF
  let y = cy - dy * FOOD_SERVE_OFF
  const far = FOOD_SERVERS > 1 && ok(x, y)
  const servers = far ? FOOD_SERVERS : 1
  let places = 0
  if (far) {
    xs[o] = x
    ys[o] = y
    places = 1
  }
  x = cx + dx * FOOD_SERVE_OFF
  y = cy + dy * FOOD_SERVE_OFF
  if (servers === 1) {
    x = cx
    y = cy
  }
  const head = ok(x, y)
  let reach = head
  if (!reach) {
    ;[x, y] = grid.nearestFree(x, y)
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    reach = grid.inBounds(col, row) && reachable[grid.cellIndex(col, row)] === 1
  }
  xs[o + places] = x
  ys[o + places] = y
  places++
  // the side the line snakes to: away from the table (the front), else behind it round the end
  let sx = fx
  let sy = fy
  let run = 1
  let stuck = false
  for (let s = places; s < cap; s++) {
    if (!stuck) {
      let nx = x + dx * QUEUE_SPACING
      let ny = y + dy * QUEUE_SPACING
      if (run >= FOOD_RUN || !ok(nx, ny)) {
        // fold: a row over, then back the other way; boxed in, the rest of the line waits at the last place
        stuck = true
        for (const side of [1, -1]) {
          const tx = x + sx * side * FOOD_ROW
          const ty = y + sy * side * FOOD_ROW
          if (!ok(tx, ty) || !ok(tx - dx * QUEUE_SPACING, ty - dy * QUEUE_SPACING)) continue
          sx *= side
          sy *= side
          nx = tx
          ny = ty
          dx = -dx
          dy = -dy
          run = 0
          stuck = false
          break
        }
        // no room to fold: carry straight on, turning a corner when that is the way
        if (stuck && run >= FOOD_RUN && ok(x + dx * QUEUE_SPACING, y + dy * QUEUE_SPACING)) {
          nx = x + dx * QUEUE_SPACING
          ny = y + dy * QUEUE_SPACING
          stuck = false
        }
        if (stuck) {
          for (const [tx, ty] of [[sx, sy], [-sx, -sy]]) {
            if (!ok(x + tx * QUEUE_SPACING, y + ty * QUEUE_SPACING)) continue
            dx = tx
            dy = ty
            nx = x + dx * QUEUE_SPACING
            ny = y + dy * QUEUE_SPACING
            run = 0
            stuck = false
            break
          }
        }
      }
      if (!stuck) {
        x = nx
        y = ny
        run++
        places++
      }
    }
    xs[o + s] = x
    ys[o + s] = y
  }
  return { places, servers, reach, head }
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

/** within `r` of the broad steps down from a court's open side (a doorway as wide as the court) */
const nearCourtSteps = (layout: Layout, x: number, y: number, r: number) => {
  for (const s of courtStepsOf(layout)) {
    const dx = Math.max(s.x0 - x, 0, x - s.x1)
    const dy = s.side === 'back' ? Math.max(-STEPS_DEPTH - y, 0, y) : Math.max(layout.depth - y, 0, y - layout.depth - STEPS_DEPTH)
    if (Math.hypot(dx, dy) < r) return true
  }
  return false
}

/** the default camera's direction in plan (from the scene toward it): a table's serving side facing it hides the table */
const VIEW_X = Math.sin(VIEW_AZ)
const VIEW_Y = Math.cos(VIEW_AZ)
/** how far behind the house a table stays hidden from the default camera: the walls' height over the view's slope */
const WALL_SHADE = WALL_DEFAULTS.height * Math.tan(VIEW_POL)

/** the house stands between (x, y) and the default camera (its walls hide the ground there) */
const behindHouse = (layout: Layout, x: number, y: number) => {
  for (let s = 0; s <= WALL_SHADE + FOOD_HALF_W; s += 0.25) {
    const px = x + VIEW_X * s
    const py = y + VIEW_Y * s
    if (px >= -0.2 && px <= layout.width + 0.2 && py >= -0.2 && py <= layout.depth + 0.2) return true
  }
  return false
}

const segDist = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
  const vx = bx - ax
  const vy = by - ay
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy || 1)))
  return Math.hypot(x - ax - vx * t, y - ay - vy * t)
}

/**
 * What a default food line keeps clear of, as one test of a point: doorways and their approach, hangout rings, the drinks
 * line, where the timeline's events gather (the patio, the long table) and the reaper's trigger. A line that stands in
 * any of them jams it or is jammed by it.
 */
function laneTest(layout: Layout, nav: SiteNav) {
  const site = nav.site
  const doors = doorsOf(layout)
  const dfx = Math.sin(site.drinks.yaw)
  const dfy = Math.cos(site.drinks.yaw)
  const d0x = site.drinks.x + dfx * 0.5
  const d0y = site.drinks.y + dfy * 0.5
  const d1x = site.drinks.x + dfx * (QUEUE_START + QUEUE_DRAWN * QUEUE_SPACING)
  const d1y = site.drinks.y + dfy * (QUEUE_START + QUEUE_DRAWN * QUEUE_SPACING)
  const a = site.attraction
  const tx = a.x + Math.sin(a.yaw) * TRIGGER_OFFSET
  const ty = a.y + Math.cos(a.yaw) * TRIGGER_OFFSET
  const spots = [patioSpot(site), tableSpot(site)].filter((p): p is Spot => p !== null)
  const c = FOOD_LANE_CLEAR
  return (x: number, y: number) =>
    !doors.some(([dx, dy]) => Math.hypot(x - dx, y - dy) < FOOD_DOOR_CLEAR) &&
    !nearCourtSteps(layout, x, y, FOOD_DOOR_CLEAR) &&
    !nav.hangouts.some((h) => Math.hypot(x - h.x, y - h.y) < h.r + c) &&
    segDist(x, y, d0x, d0y, d1x, d1y) >= c &&
    Math.hypot(x - tx, y - ty) >= TRIGGER_RADIUS + c &&
    !spots.some((p) => Math.hypot(x - p.x, y - p.y) < GATHER_CLEAR)
}
/** metres a default food table's line keeps from where an event gathers (the crowd stands a few rows deep round it) */
const GATHER_CLEAR = 2.2

/** open ground in front of a table's serving side, FOOD_FRONT_OPEN deep and a little wider than the table: room for the
 *  line to stand in single file with guests carrying plates past it, not a strip against a wall */
function frontOpen(nav: SiteNav, t: TableSpot): boolean {
  const fx = Math.sin(t.yaw)
  const fy = Math.cos(t.yaw)
  const ax = Math.cos(t.yaw)
  const ay = -Math.sin(t.yaw)
  for (let d = FOOD_HALF_D + 0.25; d <= FOOD_HALF_D + FOOD_FRONT_OPEN; d += 0.25) {
    for (let a = -FOOD_HALF_W - 0.3; a <= FOOD_HALF_W + 0.3; a += 0.25) {
      if (nav.grid.isBlocked(t.x + fx * d + ax * a, t.y + fy * d + ay * a)) return false
    }
  }
  return true
}

const clearX = new Float32Array(FOOD_CLEAR_PLACES)
const clearY = new Float32Array(FOOD_CLEAR_PLACES)

/**
 * The best spot for a table in a rectangle (a room or a lawn): its top clear of walls, furniture and doorways, the most
 * room for its line, its serving side turned away from the camera (the line stands behind the table, which stays in
 * view), then near the drinks table and (indoors) hugging a wall. `strict` 1: the table and its line's first places keep
 * clear of `laneTest` (a default never stands in anyone's way), its serving side faces away from the camera and the ground
 * in front is open; 2: also the line's first row runs straight. `keepOff` keeps it that far from the north, west and east walls:
 * the furniture planner (scene/Furniture.tsx) lines those with the counter, the fridge and the sideboard in a kitchen or
 * dining room, and the walk grid does not know them. Null when nothing fits.
 */
function bestIn(layout: Layout, nav: SiteNav, z: { x: number; y: number; w: number; d: number }, minLine: number, away: readonly TableSpot[], keepOff: number, strict: 0 | 1 | 2): TableSpot | null {
  const doors = doorsOf(layout)
  const site = nav.site
  const trees = layout.features.filter((f) => f.kind === 'tree')
  const clear = strict ? laneTest(layout, nav) : null
  const tidy = strict === 2
  let best: TableSpot | null = null
  let bestScore = -Infinity
  const m = FOOD_LOBE_R + 0.05
  for (let x = z.x + m; x <= z.x + z.w - m; x += 0.25) {
    for (let y = z.y + m; y <= z.y + z.d - m; y += 0.25) {
      if (doors.some(([dx, dy]) => Math.hypot(x - dx, y - dy) < FOOD_DOOR_CLEAR + FOOD_HALF_W)) continue
      if (nearCourtSteps(layout, x, y, FOOD_DOOR_CLEAR + FOOD_HALF_W)) continue
      if (Math.hypot(x - site.drinks.x, y - site.drinks.y) < 3) continue
      // clear of the reaper's default spot and its trigger, or every hungry guest gets a fright on the way
      if (Math.hypot(x - site.attraction.x, y - site.attraction.y) < 4) continue
      if (away.some((t) => Math.hypot(x - t.x, y - t.y) < 3.5)) continue
      // out from under a tree's canopy, where the camera could not see it, and off the rings where guests stand and chat
      if (trees.some((f) => Math.hypot(x - f.x, y - f.y) < 2.6)) continue
      if (nav.hangouts.some((h) => Math.hypot(x - h.x, y - h.y) < h.r + 1)) continue
      if (clear && !clear(x, y)) continue
      // in the camera's view, not in the shade of the house's walls
      if (clear && behindHouse(layout, x, y)) continue
      const edge = Math.min(x - z.x, z.x + z.w - x, y - z.y, z.y + z.d - y)
      // in front of the walls the furniture planner lines (the counter, the fridge, the sideboard): never
      if (keepOff > 0 && Math.min(y - z.y, x - z.x, z.x + z.w - x) < keepOff) continue
      for (const yaw of YAWS) {
        const n = lineRoom(layout, nav, { x, y, yaw })
        if (n < minLine) continue
        if (clear && !frontOpen(nav, { x, y, yaw })) continue
        const facing = Math.sin(yaw) * VIEW_X + Math.cos(yaw) * VIEW_Y
        if (clear) {
          // a default turns its serving side away from the camera, and its line stands in one straight row before it
          // folds, clear of everyone else's ground
          if (facing > 0.05) continue
          const r = layFoodLine(layout, nav.grid, nav.grid.blockedStatic, nav.reachable, { x, y, yaw }, clearX, clearY, 0, FOOD_CLEAR_PLACES)
          let fine = r.places >= FOOD_CLEAR_PLACES
          if (tidy) {
            const run = Math.min(FOOD_RUN, FOOD_CLEAR_PLACES - r.servers)
            const k1 = r.servers - 1
            const k2 = k1 + run - 1
            fine &&= r.servers === FOOD_SERVERS && Math.abs(Math.hypot(clearX[k2] - clearX[k1], clearY[k2] - clearY[k1]) - (run - 1) * QUEUE_SPACING) < 0.05
          }
          for (let k = 0; k < FOOD_CLEAR_PLACES && fine; k++) fine = clear(clearX[k], clearY[k]) && (!tidy || k >= FOOD_RUN || !behindHouse(layout, clearX[k], clearY[k]))
          if (!fine) continue
        }
        // near the drinks table, where the party already is: a walk across the yard is minutes of party time
        const score = Math.min(n, 6) * 2 - edge * (keepOff > 0 ? 1.5 : 0.2) - Math.hypot(x - site.drinks.x, y - site.drinks.y) * 0.7 - Math.max(0, facing) * 6
        if (score > bestScore) {
          bestScore = score
          best = { x: +x.toFixed(2), y: +y.toFixed(2), yaw }
        }
      }
    }
  }
  return best
}

/** square metres of a room a guest could stand in (open walk-grid cells) beside a table at t and its first line places */
function roomFree(layout: Layout, nav: SiteNav, r: Room, t: TableSpot): number {
  const grid = nav.grid
  let n = 0
  for (let row = Math.max(0, grid.rowOf(r.y)); row <= Math.min(grid.rows - 1, grid.rowOf(r.y + r.d)); row++) {
    for (let col = Math.max(0, grid.colOf(r.x)); col <= Math.min(grid.cols - 1, grid.colOf(r.x + r.w)); col++) {
      const [cx, cy] = grid.worldOf(col, row)
      if (!pointInRoom(r, cx, cy) || grid.blockedStatic[grid.cellIndex(col, row)]) continue
      if (Math.abs((cx - t.x) * Math.cos(t.yaw) - (cy - t.y) * Math.sin(t.yaw)) < FOOD_HALF_W + 0.2 && Math.abs((cx - t.x) * Math.sin(t.yaw) + (cy - t.y) * Math.cos(t.yaw)) < FOOD_HALF_D + 0.2) continue
      n++
    }
  }
  const r2 = layFoodLine(layout, grid, grid.blockedStatic, nav.reachable, t, clearX, clearY, 0, FOOD_CLEAR_PLACES)
  return n * grid.cell * grid.cell - r2.places * QUEUE_SPACING * FOOD_ROW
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
  const spot = lawn ? (bestIn(layout, nav, lawn, 6, away, 0, 2) ?? bestIn(layout, nav, lawn, 6, away, 0, 1) ?? bestIn(layout, nav, lawn, 3, away, 0, 0)) : null
  if (spot) return spot
  const [x, y] = nav.grid.nearestFree(nav.site.drinks.x + 3, nav.site.drinks.y)
  return { x: +x.toFixed(2), y: +y.toFixed(2), yaw: 0 }
}

const defaults = new WeakMap<Layout, TableSpot>()

/**
 * Where a house's own food table stands: in the dining room, else the kitchen (the bigger one first), against a wall
 * the furniture leaves free, when its whole line fits clear of every door's approach and the room keeps FOOD_ROOM_FREE
 * to stand in beside it; else on the back lawn. A default is never a bad placement (the host can still drag it into
 * one). Derived from layout data alone and the same for the world and the scene (cached per layout; `nav` is the
 * world's own walk grid, built from the same layout).
 */
function defaultFoodSpot(layout: Layout, nav?: SiteNav): TableSpot {
  const hit = defaults.get(layout)
  if (hit) return hit
  const n = nav ?? foodNavOf(layout)
  const byArea = (a: Room, b: Room) => b.w * b.d - a.w * a.d
  const rooms = [...layout.rooms.filter((r) => r.kind === 'dining').sort(byArea), ...layout.rooms.filter((r) => r.kind === 'kitchen').sort(byArea)]
  let spot: TableSpot | null = null
  for (const r of rooms) {
    if ((r.level ?? 0) !== 0) continue
    spot = bestIn(layout, n, r, FOOD_CLEAR_PLACES, [], 0.95, 2)
    if (spot && roomFree(layout, n, r, spot) >= FOOD_ROOM_FREE) break
    spot = null
  }
  spot ??= lawnFoodSpot(layout, n)
  defaults.set(layout, spot)
  return spot
}

let foodPropsMemo: { all: readonly PlacedYardProp[]; foods: readonly PlacedYardProp[] } = { all: NO_PROPS, foods: NO_PROPS }
/**
 * The food tables among the yard props, as the same array until one is put out, moved or taken away (a selector can
 * return it: a speaker dragged about does not rebuild what only the food tables shape)
 */
export function foodPropsOf(props: readonly PlacedYardProp[]): readonly PlacedYardProp[] {
  if (props === foodPropsMemo.all) return foodPropsMemo.foods
  const next = props.filter((p) => p.kind === 'food')
  const was = foodPropsMemo.foods
  const same = next.length === was.length && next.every((p, k) => p.x === was[k].x && p.y === was[k].y && p.yaw === was[k].yaw)
  foodPropsMemo = { all: props, foods: same ? was : next }
  return foodPropsMemo.foods
}

/** the food tables in effect: the host's (yard props of kind 'food', at most MAX_FOODS), or the house's default one */
export function foodTablesOf(layout: Layout, props: readonly PlacedYardProp[], nav?: SiteNav): TableSpot[] {
  const placed = props.filter((p) => p.kind === 'food').slice(0, MAX_FOODS)
  return placed.length ? placed.map((p) => ({ x: p.x, y: p.y, yaw: p.yaw })) : [defaultFoodSpot(layout, nav)]
}

const keepOuts = new WeakMap<Layout, { x: number; y: number; r: number }[]>()
/**
 * What decor must leave clear for the food tables in effect (the house's own, or the host's moved one and a second):
 * each top and the first places of its line, as circles. `yardProps` are the props out now; the house's own table's
 * circles are cached per layout.
 */
export function foodKeepOut(layout: Layout, yardProps: readonly PlacedYardProp[] = NO_PROPS): readonly { x: number; y: number; r: number }[] {
  const placed = yardProps.some((p) => p.kind === 'food')
  const hit = placed ? null : keepOuts.get(layout)
  if (hit) return hit
  const nav = foodNavOf(layout)
  const xs = new Float32Array(FOOD_CLEAR_PLACES)
  const ys = new Float32Array(FOOD_CLEAR_PLACES)
  const out: { x: number; y: number; r: number }[] = []
  for (const t of foodTablesOf(layout, yardProps, nav)) {
    const { places } = layFoodLine(layout, nav.grid, nav.grid.blockedStatic, nav.reachable, t, xs, ys, 0, FOOD_CLEAR_PLACES)
    out.push({ x: t.x, y: t.y, r: FOOD_HALF_W + 0.35 })
    for (let k = 0; k < places; k++) out.push({ x: xs[k], y: ys[k], r: 0.45 })
  }
  if (!placed) keepOuts.set(layout, out)
  return out
}

/** can a food table stand here (turned whichever way fits): inside a room, or on a lawn, the patio or a court */
export function foodPlaceable(layout: Layout, x: number, y: number): boolean {
  const nav = foodNavOf(layout)
  if (foodYawAt(layout, nav, x, y) === null) return false
  if (layout.rooms.some((q) => pointInRoom(q, x, y))) return true
  return siteOf(layout).zones.some((z) => (z.kind === 'lawn' || z.kind === 'patio' || z.kind === 'court') && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d)
}
