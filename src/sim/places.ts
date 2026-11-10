// Named places -> plan points, so an event can say "on the patio", and the one rule for where an event gathers.
import type { Layout, Site } from '../layout/types'
import { siteOf, tablesOf, roomCenter } from '../layout/derive'
import type { PartyEvent, PlaceId } from './types'

type Spot = { x: number; y: number }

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
 * it, so they always agree. `attraction` is the reaper's live position (the site's default when omitted).
 */
export function eventSpotOf(ev: PartyEvent, layout: Layout, attraction?: Spot): Spot {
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
    case 'bar':
    case 'none':
      return { x: site.drinks.x, y: site.drinks.y }
    default: {
      const unhandled: never = ev.style
      return unhandled
    }
  }
}

/** events as the world wants them: a named place becomes a spot; 'auto' and 'pin' pass through */
export function resolveEvents(events: readonly PartyEvent[], layout: Layout, attraction?: Spot): PartyEvent[] {
  return events.map((ev) => {
    if (ev.place === 'auto' || ev.place === 'pin') return ev
    const spot = placeSpot(layout, ev.place, attraction)
    return spot ? { ...ev, spot } : ev
  })
}
