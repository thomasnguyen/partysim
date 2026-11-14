// Decor place by place: the rooms, any open-air court and the two yards as places, which place each placed thing stands
// in, and the shopping list split by place so every place's subtotal adds up, to the dollar, to the list's own total.
import type { Layout, PropKind, Room, SiteZone } from '../layout/types'
import { courtAt, courtsOf, openingPoint, roomAt, roomCenter, siteOf, streetYOf, zoneName } from '../layout/derive'
import { CATALOG, LOOK_DECOR, decorFor, fogRollNeeds, linesFor, stakes, type Line, type MapsTo, type Product, type ShopState } from './catalog'
import type { YardSide } from './looks'

type P2 = [number, number]

export interface Place {
  /** `room:<roomId>`, `court:<zoneId>`, `yard:front` or `yard:back` */
  id: string
  name: string
  /** a room, a court (open-air ground inside the footprint), or a yard */
  room: Room | null
  court: SiteZone | null
  side: YardSide | null
  /** where its tag stands, plan metres */
  point: P2
}

export const roomPlaceId = (roomId: string) => `room:${roomId}`
const courtPlaceId = (zoneId: string) => `court:${zoneId}`
/** "Courtyard": a zone's name with a capital, as a place reads */
const placeName = (z: SiteZone) => {
  const n = zoneName(z)
  return n.charAt(0).toUpperCase() + n.slice(1)
}
const yardPlaceId = (side: YardSide) => `yard:${side}`
const YARD_NAME: Record<YardSide, string> = { front: 'Front yard', back: 'Back yard' }

/** the yard's tag point: the middle of the lawn on that side, nudged off the door's walk line and the reaper's spot */
function yardPoint(layout: Layout, side: YardSide, avoid: P2 | null): P2 {
  const site = siteOf(layout)
  const D = layout.depth
  const y = side === 'front' ? (D + streetYOf(site)) / 2 : (site.y + 0) / 2
  const door = openingPoint(layout, side)
  const xs = [0.22, 0.5, 0.78].map((f) => site.x + site.w * f)
  const score = (x: number) => (door ? Math.min(3, Math.abs(x - door[0])) : 3) + (avoid ? Math.min(4, Math.hypot(x - avoid[0], y - avoid[1])) : 4)
  const x = xs.reduce((a, b) => (score(b) > score(a) ? b : a))
  return [x, y]
}

/** every place on the storey on screen: its rooms in plan order, its courts, then the front yard and the back yard */
export function placesOf(layout: Layout, reaper: P2 | null = null): Place[] {
  const rooms: Place[] = layout.rooms.map((r) => ({ id: roomPlaceId(r.id), name: r.name, room: r, court: null, side: null, point: roomCenter(r) }))
  const courts: Place[] = courtsOf(siteOf(layout)).map((z) => ({ id: courtPlaceId(z.id), name: placeName(z), room: null, court: z, side: null, point: [z.x + z.w / 2, z.y + z.d / 2] }))
  const yards = (['front', 'back'] as const).map((side) => ({ id: yardPlaceId(side), name: YARD_NAME[side], room: null, court: null, side, point: yardPoint(layout, side, reaper) }))
  return [...rooms, ...courts, ...yards]
}

/** the place a plan point is in: the room under it, else the court; the rest of the house's own footprint goes to its
 *  nearest room; outside, the yard on that side */
export function placeAt(layout: Layout, x: number, y: number): string {
  const W = layout.width
  const D = layout.depth
  if (x >= 0 && x <= W && y >= 0 && y <= D) {
    const court = roomAt(layout, x, y) ? null : courtAt(layout, x, y)
    if (court) return courtPlaceId(court.id)
    const r = roomAt(layout, x, y)
    if (r) return roomPlaceId(r.id)
    const dist = (q: Room) => Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.d))
    const near = [...layout.rooms].sort((a, b) => dist(a) - dist(b))[0]
    if (near) return roomPlaceId(near.id)
  }
  // the side lawns go with whichever end of the house they are nearer
  return yardPlaceId(y > D / 2 ? 'front' : 'back')
}

/* ---------------- what stands in each place ---------------- */

/** one product's placed count in one place, and the things a "remove one" may take away */
interface Share {
  qty: number
  /** placed toys, newest last */
  props: { id: string; kind: PropKind; roomId: string }[]
  /** bought yard things (path light runs, fog machines) */
  yard: string[]
  /** part of the look's yard set dressing or the reaper: shown, not removable here */
  fixed: boolean
}

type Shares = Map<string, Map<MapsTo, Share>>

function sharesOf(s: ShopState, reaper: P2): Shares {
  const { layout } = s
  const out: Shares = new Map()
  const add = (place: string, k: MapsTo, n: number, fixed = false) => {
    let m = out.get(place)
    if (!m) out.set(place, (m = new Map()))
    let sh = m.get(k)
    if (!sh) m.set(k, (sh = { qty: 0, props: [], yard: [], fixed }))
    sh.qty += n
    return sh
  }
  // a foggy room is one machine however many puffs it has; it is counted where its first puff stands
  const fogRooms = new Set<string>()
  for (const p of s.props) {
    const place = placeAt(layout, p.x, p.y)
    if (p.kind === 'fog') {
      const first = !fogRooms.has(p.roomId)
      fogRooms.add(p.roomId)
      add(place, 'prop:fog', first ? 1 : 0).props.push({ id: p.id, kind: p.kind, roomId: p.roomId })
      add(place, 'supply:fogfluid', first ? 1 : 0, true)
    } else add(place, `prop:${p.kind}` as MapsTo, 1).props.push({ id: p.id, kind: p.kind, roomId: p.roomId })
  }
  for (const y of s.yardProps) {
    if (y.kind === 'pathlights') {
      const len = (y.length ?? 6) / 2
      add(placeAt(layout, y.x + Math.sin(y.yaw) * len, y.y + Math.cos(y.yaw) * len), 'yard:pathlights', stakes(y)).yard.push(y.id)
    } else if (y.kind === 'fogmachine') {
      const place = placeAt(layout, y.x, y.y)
      add(place, 'yard:fogmachine', 1).yard.push(y.id)
      add(place, 'supply:fogfluid', 4, true)
    }
  }
  // the host's fog rolls: the machine each needs stands where the roll was set off; it goes when the roll does
  const rolls = fogRollNeeds(s)
  for (const r of rolls.rooms) {
    const place = placeAt(layout, r.x, r.y)
    add(place, 'prop:fog', 1, true)
    add(place, 'supply:fogfluid', 1, true)
  }
  for (const r of rolls.yards) {
    const place = placeAt(layout, r.x, r.y)
    add(place, 'yard:fogmachine', 1, true)
    add(place, 'supply:fogfluid', 4, true)
  }
  add(placeAt(layout, reaper[0], reaper[1]), 'reaper', 1, true)
  const shown = s.lookId ? LOOK_DECOR[s.lookId] : []
  if (shown.length) {
    const d = decorFor(layout)
    const at = (k: MapsTo, pts: readonly { x: number; y: number }[]) => {
      for (const p of pts) add(placeAt(layout, p.x, p.y), k, 1, true)
    }
    if (shown.includes('tombstones')) at('decor:tombstones', d.tombstones)
    if (shown.includes('cobwebs')) at('decor:cobwebs', d.cobwebs)
    if (shown.includes('hay')) at('decor:hay', d.hay)
    if (shown.includes('lanterns')) at('decor:lanterns', [...d.lanterns, ...d.tableLanterns.map(([x, y]) => ({ x, y }))])
    if (shown.includes('firepit') && d.firePit) at('decor:firepit', [{ x: d.firePit[0], y: d.firePit[1] }])
    if (shown.includes('gatepumpkins')) at('prop:pumpkin', d.gatePumpkins)
    // string lights by the length of each swag, filed where its middle hangs; the list's whole feet are shared out below
    if (shown.includes('stringlights'))
      for (const w of d.swags) add(placeAt(layout, (w.a[0] + w.b[0]) / 2, (w.a[1] + w.b[1]) / 2), 'decor:stringlights', Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1], w.b[2] - w.a[2]) + w.sag, true)
  }
  return out
}

/**
 * Whole numbers in proportion to `weights` that add up to exactly `total` (largest remainder; ties to the first).
 * Splits a pack's price across the places it serves, and rounds every subtotal so the column sums to the total.
 */
function apportion(weights: readonly number[], total: number): number[] {
  const sum = weights.reduce((a, w) => a + Math.max(0, w), 0)
  if (!weights.length) return []
  if (sum <= 0) return weights.map((_, i) => (i === 0 ? total : 0))
  const raw = weights.map((w) => (Math.max(0, w) / sum) * total)
  const out = raw.map(Math.floor)
  let left = total - out.reduce((a, b) => a + b, 0)
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (const [, i] of order) {
    if (left <= 0) break
    out[i]++
    left--
  }
  return out
}

/* ---------------- the list by place ---------------- */

export interface PlaceRow {
  /** the product id */
  key: string
  item: Product
  /** placed here, in the product's noun */
  qty: number
  /** this place's share of the line, whole dollars; the rows of a place add up to its subtotal */
  dollars: number
  /** removable toys standing here for this product, newest last */
  props: Share['props']
  /** removable bought yard things here for this product */
  yard: string[]
  fixed: boolean
}

export interface PlaceGroup {
  /** a place id, or `night` for what serves the whole night (the games' supplies) */
  id: string
  name: string
  place: Place | null
  rows: PlaceRow[]
  /** whole dollars; the groups add up to the list's total, rounded the way the sheet rounds it */
  dollars: number
}

export interface ByPlace {
  /** every place in order (rooms, then yards), empty ones too, then the night's supplies when there are any */
  groups: PlaceGroup[]
  /** the list's total in whole dollars: Math.round of the flat list's sum, which the sheet shows */
  total: number
}

const NIGHT = 'night'

/**
 * The same shopping list as linesFor, split by place. A product that serves several places (one 6-pack of
 * pumpkins over three rooms) is shared out by how many stand in each, to the cent, then every place's subtotal is
 * rounded so they add up to the total exactly, and every place's rows add up to its subtotal exactly.
 */
export function shopByPlace(s: ShopState, reaper: P2, lines: Line[] = linesFor(s)): ByPlace {
  const places = placesOf(s.layout, reaper)
  const shares = sharesOf(s, reaper)
  const ids = [...places.map((p) => p.id), NIGHT]
  // cents per place per product
  const cents = new Map<string, Map<string, { line: Line; cents: number; qty: number; share: Share | null }>>(ids.map((id) => [id, new Map()]))
  for (const line of lines) {
    const where = ids.filter((id) => (shares.get(id)?.get(line.item.mapsTo)?.qty ?? 0) > 0)
    const lineCents = Math.round(line.cost * 100)
    if (!where.length) {
      cents.get(NIGHT)?.set(line.key, { line, cents: lineCents, qty: line.qty, share: null })
      continue
    }
    const w = where.map((id) => shares.get(id)?.get(line.item.mapsTo)?.qty ?? 0)
    const c = apportion(w, lineCents)
    const q = apportion(w, line.qty)
    where.forEach((id, i) => cents.get(id)?.set(line.key, { line, cents: c[i], qty: q[i], share: shares.get(id)?.get(line.item.mapsTo) ?? null }))
  }
  const total = Math.round(lines.reduce((a, l) => a + l.cost, 0))
  const placeCents = ids.map((id) => [...(cents.get(id)?.values() ?? [])].reduce((a, r) => a + r.cents, 0))
  const placeDollars = apportion(placeCents, total)
  const groups: PlaceGroup[] = []
  ids.forEach((id, gi) => {
    const entries = [...(cents.get(id)?.values() ?? [])].sort((a, b) => CATALOG.findIndex((p) => p.id === a.line.item.id) - CATALOG.findIndex((p) => p.id === b.line.item.id))
    if (id === NIGHT && !entries.length) return
    const rowDollars = apportion(
      entries.map((e) => e.cents),
      placeDollars[gi],
    )
    const place = places.find((p) => p.id === id) ?? null
    groups.push({
      id,
      name: place?.name ?? 'For the games',
      place,
      dollars: placeDollars[gi],
      rows: entries.map((e, i) => ({
        key: e.line.key,
        item: e.line.item,
        qty: e.qty,
        dollars: rowDollars[i],
        props: e.share?.props ?? [],
        yard: e.share?.yard ?? [],
        fixed: e.share ? e.share.fixed : true,
      })),
    })
  })
  return { groups, total }
}

/** "3 pumpkins", "1 foggy room", "24 ft of lights": a place's count in the product's own noun */
export function rowCount(r: Pick<PlaceRow, 'item' | 'qty'>): string {
  if (r.item.mapsTo === 'decor:stringlights') return `${r.qty} ft of lights`
  if (r.item.mapsTo === 'supply:fogfluid') return 'fog fluid'
  return `${r.qty} ${r.qty === 1 ? r.item.noun[0] : r.item.noun[1]}`
}
