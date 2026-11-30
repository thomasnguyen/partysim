// One plain sentence from the crowd-flow field: where the night jams, when, and
// what to change. Looks only at NARROW walkable places (doors, gates, corridors past furniture), names the
// nearest landmark, and picks an action the host can actually take. O(cells); runs every couple of seconds.
import type { Layout, Site, SiteZone } from '../layout/types'
import { courtAt, courtsOf, frontPathOf, gatesOf, openingPoint, roomPhrase, siteOf, streetYOf, tablesOf, ZONE_ID, zoneName } from '../layout/derive'
import { GRIPE, type SimGrid, type World } from '../sim/types'
import { QUEUE_SPACING, QUEUE_START, SPEAKER_LOUD } from '../sim/tuning'
import { formatClock } from '../sim/clock'
import { PLINTH_MARGIN } from '../sim/elevation'
import { MAX_FOODS } from '../sim/tuning'
import { blurMasked, heat, LOG_K, quantile, RECENT_TAU, stuckNear } from './field'

/** a straight run of path lights: from (x, y) along facing yaw ((sin yaw, cos yaw)) for `length` metres */
interface PathRun {
  x: number
  y: number
  yaw: number
  length: number
}

/** what the advice's button does; the sentence says it in words */
export type InsightActionId = 'pathlights' | 'move-bar' | 'open-front' | 'prop-gate' | 'move-speaker' | 'cozy-room' | 'move-food' | 'add-food' | 'add-bar'
export interface InsightAction {
  id: InsightActionId | null
  /** where to put it: for 'pathlights', the run (feed straight into addYardProp('pathlights', x, y, yaw, length)) */
  spot?: PathRun
  /** for 'move-speaker': which yard prop, and the quieter spot (feed into moveYardProp(id, x, y)) */
  move?: { id: string; x: number; y: number }
  /** for 'cozy-room': the dark room to light cozy (feed into setRoomLight(id, 'cozy')) */
  room?: { id: string }
}

export interface Hot {
  /** plan-space metres */
  x: number
  y: number
  /** 0..1, normalised like the picture (98th percentile = 1) */
  v: number
}

export interface InsightResult {
  /** what the sentence is about: a jam in the flow, a speaker drowning out the talk, or a dark room nobody talks in */
  kind: 'jam' | 'loud' | 'dark'
  sentence: string
  /** the named place, e.g. "the side gate"; null when the flow is even */
  place: string | null
  /** party minute (minutes after the start) of the worst stretch; null when the flow is even */
  minute: number | null
  /** 0 = free-flowing, 1 = a hard jam */
  severity: number
  hot: Hot[]
  /** the advice as something the host can tap */
  action: InsightAction
  /** the problem's own count: different guests stuck within STUCK_RADIUS of the jam, from the start to now (0 when even);
   *  for 'loud', the guests drowned out by a speaker from the start to now */
  stuck: number
}

/** a cell is narrow when its free run across is at most this (metres) */
const NARROW = 1.25
/** fence gates at most this wide also count as pinch points */
const GATE_PINCH = 2.6
/** below this severity the night reads as even */
const CALM = 0.18
/** the jam's count covers guests stuck this close to its cell (metres): a doorway and the queue in front of it */
export const STUCK_RADIUS = 2

type PlaceKind = 'front-door' | 'back-door' | 'side-gate' | 'side-passage' | 'driveway' | 'front-path' | 'patio' | 'bar' | 'long-table' | 'room' | 'food'

interface Place {
  kind: PlaceKind
  name: string
  /** metres to the place plus a bias, so a point landmark beats the big rectangle it sits in */
  dist(x: number, y: number): number
}

interface Context {
  grid: SimGrid
  layout: Layout
  places: Place[]
  narrow: Uint8Array
  score: Float32Array
  occ: Float32Array
  sideGate: boolean
  front: boolean
  barInside: boolean
  barRoom: string | null
  /** where path lights would go round the house, or null when there is no way round */
  run: PathRun | null
  /** the rooms a food table stands in now (`the kitchen`), whether a second one can still go out, and whether one is outdoors */
  foodRooms: string[]
  foodSpare: boolean
  foodOut: boolean
}

const pointPlace = (kind: PlaceKind, name: string, px: number, py: number, bias = 0): Place => ({
  kind,
  name,
  dist: (x, y) => Math.hypot(x - px, y - py) + bias,
})

const rectDist = (z: { x: number; y: number; w: number; d: number }, x: number, y: number) => {
  const dx = Math.max(z.x - x, 0, x - (z.x + z.w))
  const dy = Math.max(z.y - y, 0, y - (z.y + z.d))
  return Math.hypot(dx, dy)
}

const rectPlace = (kind: PlaceKind, name: string, z: { x: number; y: number; w: number; d: number }, bias = 0.9, insideOnly = false): Place => ({
  kind,
  name,
  dist: (x, y) => {
    const d = rectDist(z, x, y)
    return insideOnly && d > 0 ? Infinity : d + bias
  },
})

function buildPlaces(layout: Layout, site: Site) {
  const places: Place[] = []
  const front = openingPoint(layout, 'front')
  const back = openingPoint(layout, 'back')
  if (front) places.push(pointPlace('front-door', 'the front door', front[0], front[1]))
  if (back) places.push(pointPlace('back-door', 'the back door', back[0], back[1]))

  const streetY = streetYOf(site)
  const paths = site.zones.filter((z) => z.kind === 'path')
  const frontPath = frontPathOf(layout, site)
  if (frontPath) places.push(rectPlace('front-path', 'the front path', frontPath))
  const reaching = gatesOf(site)
  const gates: SiteZone[] = []
  for (const z of paths) {
    if (z === frontPath) continue
    const toStreet = reaching.includes(z)
    if (z.id === ZONE_ID.driveway || z.w > 3.2) {
      places.push(rectPlace('driveway', 'the driveway', z))
      continue
    }
    if (toStreet) {
      gates.push(z)
      places.push(rectPlace('side-passage', 'the side passage', z))
    } else places.push(rectPlace('side-passage', 'the side path', z))
  }
  const cx = layout.width / 2
  for (const z of gates) {
    const gx = z.x + z.w / 2
    const name = gates.length > 1 ? `the ${gx < cx ? 'west' : 'east'} side gate` : 'the side gate'
    places.push(pointPlace('side-gate', name, gx, streetY, -0.2))
  }
  const patio = site.zones.find((z) => z.kind === 'patio')
  if (patio) places.push(rectPlace('patio', 'the patio', patio))
  // a court inside the footprint names only what stands in it, like a room (or it would claim the rooms round it)
  for (const z of courtsOf(site)) places.push(rectPlace('patio', `the ${zoneName(z).toLowerCase()}`, z, 1.2, true))
  places.push(pointPlace('bar', 'the bar', site.drinks.x, site.drinks.y, 0.1))
  for (const t of tablesOf(site)) if (t.kind === 'long') places.push(pointPlace('long-table', 'the long table', t.x, t.y, 0.3))
  for (const r of layout.rooms) places.push(rectPlace('room', `the ${roomPhrase(r.name)}`, r, 1.6, true))

  // a bar out in a court is outdoors, not in the house
  const inHouse = site.drinks.x >= 0 && site.drinks.x <= layout.width && site.drinks.y >= 0 && site.drinks.y <= layout.depth && !courtAt(layout, site.drinks.x, site.drinks.y)
  const barRoom = inHouse ? (layout.rooms.find((r) => rectDist(r, site.drinks.x, site.drinks.y) === 0)?.name ?? null) : null
  return { places, sideGate: gates.length > 0, front: !!front, barInside: inHouse, barRoom: barRoom === null ? null : roomPhrase(barRoom), gates, streetY }
}

/** narrow walkable cells: free run across (the shorter of the row and column runs) <= NARROW, plus fence gates */
function narrowMask(grid: SimGrid, blocked: Uint8Array, gates: SiteZone[], streetY: number): Uint8Array {
  const { cols, rows, cell, x0, y0 } = grid
  const n = cols * rows
  const h = new Uint16Array(n)
  const v = new Uint16Array(n)
  for (let r = 0; r < rows; r++) {
    let c = 0
    while (c < cols) {
      if (blocked[r * cols + c]) {
        c++
        continue
      }
      let e = c
      while (e < cols && !blocked[r * cols + e]) e++
      for (let k = c; k < e; k++) h[r * cols + k] = e - c
      c = e
    }
  }
  for (let c = 0; c < cols; c++) {
    let r = 0
    while (r < rows) {
      if (blocked[r * cols + c]) {
        r++
        continue
      }
      let e = r
      while (e < rows && !blocked[e * cols + c]) e++
      for (let k = r; k < e; k++) v[k * cols + c] = e - r
      r = e
    }
  }
  const out = new Uint8Array(n)
  const maxRun = Math.round(NARROW / cell)
  for (let k = 0; k < n; k++) if (!blocked[k] && Math.min(h[k], v[k]) <= maxRun) out[k] = 1
  // a gate in the street fence funnels everyone even when it is a little wider than a corridor
  const fenceRow = Math.floor((streetY - y0) / cell)
  for (const z of gates) {
    if (z.w > GATE_PINCH) continue
    for (let r = fenceRow - 3; r <= fenceRow + 1; r++) {
      if (r < 0 || r >= rows) continue
      for (let c = Math.floor((z.x - x0) / cell); c <= Math.floor((z.x + z.w - x0) / cell); c++) {
        if (c < 0 || c >= cols) continue
        const k = r * cols + c
        if (!blocked[k]) out[k] = 1
      }
    }
  }
  return out
}

let ctx: Context | null = null

function contextFor(world: World): Context {
  if (ctx && ctx.grid === world.grid && ctx.layout === world.layout) return ctx
  const layout = world.layout
  const site = siteOf(layout)
  const p = buildPlaces(layout, site)
  const n = world.grid.cols * world.grid.rows
  ctx = {
    grid: world.grid,
    layout,
    places: p.places,
    narrow: narrowMask(world.grid, heat.blocked, p.gates, p.streetY),
    score: new Float32Array(n),
    occ: new Float32Array(n),
    sideGate: p.sideGate,
    front: p.front,
    barInside: p.barInside,
    barRoom: p.barRoom,
    run: sidePathRun(layout, site),
    foodRooms: [],
    foodSpare: true,
    foodOut: false,
  }
  return ctx
}

/** the food tables as places (they move, so they are read off the world on every run, not cached with the rest) */
function foodPlaces(c: Context, world: World): Place[] {
  const out: Place[] = []
  c.foodRooms = []
  c.foodOut = false
  for (const t of world.foodTables) {
    out.push(pointPlace('food', 'the food table', t.x, t.y, 0.1))
    const r = c.layout.rooms.find((q) => rectDist(q, t.x, t.y) === 0)
    if (r) c.foodRooms.push(`the ${roomPhrase(r.name)}`)
    else c.foodOut = true
  }
  c.foodSpare = world.foodTables.length < MAX_FOODS
  return out
}

const foodIndoors = (c: Context) => c.foodRooms.length > 0 && !c.foodOut

/** the food fix: a table indoors goes out to the lawn; else a second table while there is room for one */
function foodFix(c: Context): { text: string; action: InsightAction } {
  if (foodIndoors(c)) return { text: 'move the food out to the lawn', action: { id: 'move-food' } }
  if (c.foodSpare) return { text: 'set out a second food table', action: { id: 'add-food' } }
  return { text: 'spread the food along the table so two can serve at once', action: { id: null } }
}

/** "10 pm", "10:30 pm": the party minute rounded to the quarter hour, on a night that starts at startMin; Jack's nudge says the same */
export const roughTime = (minute: number, startMin: number) => formatClock(startMin + Math.round(minute / 15) * 15, { minutes: 'nonzero' })

/**
 * Where path lights go to send guests round the house instead of through it. The side path when the yard has
 * one (from just inside its street gate, its whole length into the backyard); otherwise a run up the side lawn
 * on the front door's side (the other side when that one is planted shut or too narrow), from the front lawn
 * past the house corner to the back lawn.
 */
function sidePathRun(layout: Layout, site: Site = siteOf(layout)): PathRun | null {
  const W = layout.width
  const D = layout.depth
  const streetY = streetYOf(site)
  const front = openingPoint(layout, 'front')
  const frontPath = frontPathOf(layout, site)
  const beside = (z: SiteZone) => z.x >= W - 0.2 || z.x + z.w <= 0.2
  // a light run follows a long, narrow gate path beside the house; a wide one is a driveway
  const side = gatesOf(site).find((z) => z !== frontPath && z.id !== ZONE_ID.driveway && z.w <= 3.2 && z.d > z.w * 2 && beside(z))
  if (side) {
    const y0 = Math.min(streetY, side.y + side.d) - 0.5
    const y1 = side.y + 0.4
    if (y0 - y1 > 2) return { x: side.x + side.w / 2, y: y0, yaw: Math.PI, length: y0 - y1 }
  }
  // no side path: up a side lawn
  const closed = (east: boolean) =>
    site.zones.some((z) => z.kind === 'bed' && z.y < D * 0.8 && z.y + z.d > D * 0.2 && (east ? z.x >= W - 0.2 : z.x + z.w <= 0.2))
  const walk = (east: boolean) => (east ? site.x + site.w - W : -site.x) - PLINTH_MARGIN - 0.3
  const fx = front ? front[0] : W / 2
  const order = fx >= W / 2 ? [true, false] : [false, true]
  for (const east of order) {
    if (closed(east) || walk(east) < 1.4) continue
    const x = east ? W + PLINTH_MARGIN + walk(east) / 2 : -PLINTH_MARGIN - walk(east) / 2
    const y0 = D + PLINTH_MARGIN + 1.0
    const y1 = -PLINTH_MARGIN - 0.9
    return { x, y: y0, yaw: Math.PI, length: y0 - y1 }
  }
  return null
}

function actionFor(c: Context, p: Place, lit: boolean): { text: string; action: InsightAction } {
  const say = (text: string, id: InsightActionId | null = null): { text: string; action: InsightAction } => ({ text, action: { id } })
  /** light the way round, when there is one and it is not lit yet */
  const lightIt = (text: string) => (c.run && !lit ? { text, action: { id: 'pathlights' as const, spot: { ...c.run } } } : null)
  const roundTheSide = () =>
    lightIt(c.sideGate ? 'light the side path so guests go round' : 'light a path round the side of the house') ??
    say(lit ? 'greet guests out front so fewer cut through the house' : c.sideGate ? 'send guests round by the side passage' : 'greet guests on the lawn so the door stays clear')
  switch (p.kind) {
    case 'front-door':
    case 'front-path':
      return c.sideGate ? roundTheSide() : say('greet guests on the lawn so the door stays clear')
    case 'side-gate':
    case 'side-passage':
    case 'driveway':
      return c.front ? say('open the front door to split the crowd', 'open-front') : say('prop the gate wide open', 'prop-gate')
    case 'back-door':
      if (c.barInside) return say('move the bar to the patio', 'move-bar')
      // the food indoors: the whole party walks in through the back for a plate and out again
      if (foodIndoors(c)) return foodFix(c)
      return roundTheSide()
    case 'room':
      if (c.barInside && p.name === `the ${c.barRoom}`) return say('move the bar to the patio', 'move-bar')
      if (foodIndoors(c)) return foodFix(c)
      return roundTheSide()
    case 'food':
      return foodFix(c)
    case 'bar':
      return say('set up a second drinks table on the lawn')
    case 'long-table':
      return say('pull the long table off the walkway')
    case 'patio':
      return say('spread the seating onto the lawn')
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const EVEN: InsightResult = { kind: 'jam', sentence: 'Flow looks even; no jams so far.', place: null, minute: null, severity: 0, hot: [], action: { id: null }, stuck: 0 }

/** the top `count` peaks of `a`, at least `sep` metres apart, normalised by the hottest (or `ref` when > 0) */
function peaks(a: Float32Array, ref: number, count: number, sep: number): Hot[] {
  const { cols, rows, cell, x0, y0, n, blocked } = heat
  const out: Hot[] = []
  const r = Math.ceil(sep / cell)
  const taken: number[] = []
  for (let p = 0; p < count; p++) {
    let best = -1
    let bv = 0
    for (let k = 0; k < n; k++) {
      if (blocked[k] || a[k] <= bv) continue
      const c = k % cols
      const rr = (k - c) / cols
      let near = false
      for (const t of taken) {
        const tc = t % cols
        const tr = (t - tc) / cols
        if (Math.abs(tc - c) <= r && Math.abs(tr - rr) <= r) {
          near = true
          break
        }
      }
      if (near) continue
      bv = a[k]
      best = k
    }
    if (best < 0) break
    taken.push(best)
    if (ref <= 0) ref = bv
    const c = best % cols
    const rr = (best - c) / cols
    if (rr >= rows) break
    out.push({ x: x0 + (c + 0.5) * cell, y: y0 + (rr + 0.5) * cell, v: Math.min(1, ref > 0 ? bv / ref : 0) })
  }
  return out
}

export interface InsightDebug {
  cell: { x: number; y: number } | null
  rel: number
  peakDensity: number
  elapsed: number
  /** cost probes (ms): last per-frame accumulate, last texture paint, last analyze */
  accMs: number
  paintMs: number
  analyzeMs: number
  /** the narrow-cell mask in use (for debug overlays) */
  narrow: Uint8Array | null
}
export const lastDebug: InsightDebug = { cell: null, rel: 0, peakDensity: 0, elapsed: 0, accMs: 0, paintMs: 0, analyzeMs: 0, narrow: null }

/** `startMin` is the party's start (minutes of day), so "around 10 pm" follows the host's start time */
export function analyze(world: World | null, startMin: number): InsightResult {
  const t0 = performance.now()
  const r = analyzeInner(world, startMin)
  lastDebug.analyzeMs = performance.now() - t0
  return r
}

/** this many guests hungry at once, or a food line this long indoors, is worth a sentence of its own */
const HUNGRY_MANY = 3
const FOOD_LINE_FILLS = 5

/**
 * The food's own sentence, when no hard jam outranks it: nobody can reach a table, a long line fills the room the
 * table is in, or guests are going hungry. Said over the first food table; its count is the guests stuck by it.
 */
function foodInsight(world: World, c: Context, startMin: number, hot: Hot[]): InsightResult | null {
  const s = world.summary()
  const t = world.foodTables[0]
  if (!t) return null
  const hungry = s.gripes.hungry
  const room = c.foodRooms[0] ?? null
  const fills = room !== null && !c.foodOut && s.foodLine >= FOOD_LINE_FILLS
  if (!fills && hungry < HUNGRY_MANY) return null
  const when = roughTime(world.minute, startMin)
  const { text, action } = foodFix(c)
  const sentence = fills ? `The food line fills ${room} around ${when}; ${text}.` : `Guests go hungry around ${when} waiting for food; ${text}.`
  lastDebug.cell = { x: t.x, y: t.y }
  return { kind: 'jam', sentence, place: 'the food table', minute: world.minute, severity: 0.5, hot, action, stuck: stuckNear(t.x, t.y, STUCK_RADIUS) }
}

/** a drinks line this long right now, with this many thirsty guests, is worth a sentence of its own */
const BAR_LINE_LONG = 8
const THIRSTY_MANY = 6

/**
 * The drinks line's own sentence, when no hard jam outranks it: the line at the drinks table runs long and guests are
 * thirsty. The fix is a second drinks table (the sim sends each guest to the shorter line), so it is said only while there
 * is none out yet. Said over the line's tail, where a line this long reaches (the table itself often stands at the far
 * edge of the yard, under the HUD's top corner); its count is the guests stuck there.
 */
function barInsight(world: World, startMin: number, hot: Hot[]): InsightResult | null {
  if (world.yardProps.some((p) => p.kind === 'bar')) return null
  const s = world.summary()
  if (s.barLine < BAR_LINE_LONG || s.gripes.thirsty < THIRSTY_MANY) return null
  const d = world.drinks
  // the line runs from the table along its facing (sin yaw, cos yaw), QUEUE_SPACING apart from QUEUE_START
  const along = QUEUE_START + (BAR_LINE_LONG - 1) * QUEUE_SPACING
  const x = d.x + Math.sin(d.yaw) * along
  const y = d.y + Math.cos(d.yaw) * along
  const sentence = `The drinks line runs long around ${roughTime(world.minute, startMin)}; set out a second drinks table.`
  lastDebug.cell = { x, y }
  return { kind: 'jam', sentence, place: 'the drinks line', minute: world.minute, severity: 0.5, hot, action: { id: 'add-bar' }, stuck: stuckNear(x, y, STUCK_RADIUS) }
}

/** the speaker is the night's problem once this many guests are drowned out right now, or LOUD_SO_FAR have been tonight */
const LOUD_MIN = 2
const LOUD_SO_FAR = 6

/**
 * Where a speaker would let people talk: a free lawn spot at least SPEAKER_LOUD from the house, every hangout and every
 * guest talking now (the nearest such spot to the crowd, so the dancers still find it); failing that, the spot furthest
 * from them all. Null with no lawn.
 */
function quietSpot(world: World, site: Site): { x: number; y: number } | null {
  const { layout, grid } = world
  const g = world.guests
  const away = (x: number, y: number) => {
    let d = rectDist({ x: 0, y: 0, w: layout.width, d: layout.depth }, x, y)
    for (const h of site.hangouts) d = Math.min(d, Math.hypot(x - h.x, y - h.y))
    for (let i = 0; i < g.count; i++) if (g.talk[i]) d = Math.min(d, Math.hypot(x - g.x[i], y - g.y[i]))
    return d
  }
  let near: { x: number; y: number; d: number } | null = null
  let far: { x: number; y: number; d: number } | null = null
  for (const z of site.zones) {
    if (z.kind !== 'lawn') continue
    for (let y = z.y + 0.6; y <= z.y + z.d - 0.6; y += 0.5) {
      for (let x = z.x + 0.6; x <= z.x + z.w - 0.6; x += 0.5) {
        if (grid.isBlocked(x, y) || grid.circleHitsStatic(x, y, 0.6)) continue
        const d = away(x, y)
        if (d >= SPEAKER_LOUD && (!near || d < near.d)) near = { x, y, d }
        if (!far || d > far.d) far = { x, y, d }
      }
    }
  }
  const best = near ?? far
  return best ? { x: +best.x.toFixed(2), y: +best.y.toFixed(2) } : null
}

/** a speaker drowning out the talk: the place it drowns out (the drowned guests' middle), and where to move it */
function loudInner(world: World, c: Context): InsightResult | null {
  const speakers = world.yardProps.filter((p) => p.kind === 'speaker')
  // a neighbour complained (a trouble cue): the music is off, so it drowns nobody out from here on
  if (!speakers.length || world.trouble.hushed) return null
  const g = world.guests
  let n = 0
  let sx = 0
  let sy = 0
  for (let i = 0; i < g.count; i++) {
    if (g.gripe[i] !== GRIPE.loud) continue
    n++
    sx += g.x[i]
    sy += g.y[i]
  }
  const drowned = world.summary().drowned
  if (n < LOUD_MIN && drowned < LOUD_SO_FAR) return null
  // where the drowned-out guests stand; with none drowned out this minute, round the speaker nearest the crowd
  let spk = speakers[0]
  if (n) {
    sx /= n
    sy /= n
    for (const p of speakers) if (Math.hypot(p.x - sx, p.y - sy) < Math.hypot(spk.x - sx, spk.y - sy)) spk = p
  } else {
    sx = spk.x
    sy = spk.y
  }
  let place = c.places[0]
  let pd = Infinity
  for (const p of c.places) {
    const d = p.dist(sx, sy)
    if (d < pd) {
      pd = d
      place = p
    }
  }
  const site = siteOf(world.layout)
  const to = quietSpot(world, site)
  const lawn = !to ? 'the lawn' : to.y < 0 ? 'the back lawn' : to.y > world.layout.depth ? 'the front lawn' : 'the side lawn'
  const where = place ? place.name : 'the talk'
  lastDebug.cell = { x: sx, y: sy }
  return {
    kind: 'loud',
    sentence: `The speaker drowns out ${where}; move it to ${lawn}.`,
    place: where,
    minute: world.minute,
    severity: Math.min(1, n / 8),
    hot: [{ x: sx, y: sy, v: 1 }],
    action: to ? { id: 'move-speaker', move: { id: spk.id, x: to.x, y: to.y } } : { id: null },
    stuck: drowned,
  }
}

/** a dark room is the night's problem once the party is this many minutes in */
const DARK_AFTER = 30

/**
 * A room the guests would gather in (the living or family room, or one with a hangout or a table in it) left dark, with
 * nobody having talked there yet tonight: light it cozy. The biggest such room; null when there is none.
 */
function darkInner(world: World): InsightResult | null {
  if (world.minute < DARK_AFTER) return null
  const { layout } = world
  const site = siteOf(layout)
  const tables = tablesOf(site)
  let best: Layout['rooms'][number] | null = null
  for (const r of layout.rooms) {
    if (world.roomLights[r.id]?.light !== 'dark') continue
    const inside = (x: number, y: number) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.d
    const social = r.kind === 'living' || r.kind === 'family' || site.hangouts.some((h) => inside(h.x, h.y)) || tables.some((t) => inside(t.x, t.y))
    if (!social || world.talkedIn(r.id) > 0) continue
    if (!best || r.w * r.d > best.w * best.d) best = r
  }
  if (!best) return null
  const x = best.x + best.w / 2
  const y = best.y + best.d / 2
  const name = roomPhrase(best.name)
  lastDebug.cell = { x, y }
  return {
    kind: 'dark',
    sentence: `Nobody stops to talk in the dark ${name}; make it cozy.`,
    place: `the ${name}`,
    minute: world.minute,
    severity: 0.4,
    hot: [{ x, y, v: 1 }],
    action: { id: 'cozy-room', room: { id: best.id } },
    stuck: 0,
  }
}

function analyzeInner(world: World | null, startMin: number): InsightResult {
  if (!world || heat.world !== world || heat.n === 0) return EVEN
  const c = contextFor(world)
  const food = foodPlaces(c, world)
  const jam = jamInner(world, startMin, c, food)
  // a hard jam is the night's problem; short of one, a speaker drowning out the talk is, then a dark room nobody talks in,
  // then a long drinks line, then the food
  if (jam.severity >= 0.6) return jam
  if (heat.elapsed < 8) return loudInner(world, c) ?? darkInner(world) ?? jam
  return loudInner(world, c) ?? darkInner(world) ?? barInsight(world, startMin, jam.hot) ?? foodInsight(world, c, startMin, jam.hot) ?? jam
}

function jamInner(world: World, startMin: number, c: Context, food: Place[]): InsightResult {
  lastDebug.narrow = c.narrow
  const { cols, cell, x0, y0, n, blocked, flow, occ, peak, peakMin } = heat

  // the picture's hot spots (where people are), for markers
  for (let k = 0; k < n; k++) c.occ[k] = blocked[k] ? 0 : Math.log1p(occ[k] / LOG_K)
  blurMasked(c.occ, c.occ)
  const hot = peaks(c.occ, 0, 5, 1.5)

  lastDebug.elapsed = heat.elapsed
  if (heat.elapsed < 8) return world.minute < 30 ? { ...EVEN, sentence: 'Guests are still arriving; no jams yet.', hot } : { ...EVEN, hot }

  // the moving crowd, softened; the hottest narrow cell is the candidate bottleneck
  blurMasked(flow, c.score)
  let best = -1
  let bv = 0
  for (let k = 0; k < n; k++) {
    if (!c.narrow[k] || c.score[k] <= bv) continue
    bv = c.score[k]
    best = k
  }
  if (best < 0) return { ...EVEN, hot }
  const ref = quantile(c.score, 0.98)
  const bc = best % cols
  const br = (best - bc) / cols
  const bx = x0 + (bc + 0.5) * cell
  const by = y0 + (br + 0.5) * cell

  // how packed the worst stretch got: the busiest 20-minute window around the cell, in held-up-weighted guests
  let dens = 0
  let pk = 0
  let minute = 0
  const R = 3
  for (let dr = -R; dr <= R; dr++) {
    for (let dc = -R; dc <= R; dc++) {
      if (dr * dr + dc * dc > R * R) continue
      const cc = bc + dc
      const rr = br + dr
      if (cc < 0 || cc >= cols || rr < 0 || rr >= heat.rows) continue
      const k = rr * cols + cc
      if (blocked[k]) continue
      dens += peak[k]
      if (peak[k] > pk) {
        pk = peak[k]
        minute = peakMin[k]
      }
    }
  }
  dens /= RECENT_TAU
  const rel = ref > 0 ? bv / ref : 0
  // a narrow spot that is both busy for its size and among the site's busiest moving-crowd cells. Log-scaled so a
  // real jam (density ~50) and a busy doorway (~5) do not both read as the bottleneck: calm below ~2.3, hard at 48
  const severity = Math.max(0, Math.min(1, (Math.log(Math.max(dens, 1e-3) / 1.2) / Math.log(40)) * Math.min(1, rel * 1.4)))
  lastDebug.cell = { x: bx, y: by }
  lastDebug.rel = rel
  lastDebug.peakDensity = dens
  if (severity < CALM) return { ...EVEN, severity, hot }

  let place = c.places[0]
  let pd = Infinity
  for (const p of c.places.concat(food)) {
    const d = p.dist(bx, by)
    if (d < pd) {
      pd = d
      place = p
    }
  }
  if (!place) return { ...EVEN, severity, hot }
  const when = roughTime(minute, startMin)
  const verb = severity >= 0.6 ? `is the bottleneck around ${when}` : `backs up around ${when}`
  const lit = world.yardProps.some((p) => p.kind === 'pathlights')
  const { text, action } = actionFor(c, place, lit)
  const sentence = `${cap(place.name)} ${verb}; ${text}.`
  return { kind: 'jam', sentence, place: place.name, minute, severity, hot, action, stuck: stuckNear(bx, by, STUCK_RADIUS) }
}
