// Named places -> plan points, so an event can say "on the patio", and the one rule for where an event gathers.
import type { Layout, PlacedYardProp, Site } from '../layout/types'
import { siteOf, tablesOf, roomCenter } from '../layout/derive'
import { PLINTH_MARGIN } from './elevation'
import { BAR_BOX_R, BOOTH_HALF_D, BOOTH_HALF_W, BOOTH_R, DJ_FLOOR_R0, FOG_BOX_R, SPEAKER_BOX_R } from './tuning'
import { LONG_HALF_ALONG, ROUND_R, type PartyEvent, type PlaceId } from './types'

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
