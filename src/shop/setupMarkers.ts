// What the host sets up on party day, as numbered markers on the plan: the drinks table, the food tables (the house's own
// until the host moves it), every placed yard prop, the reaper, and each event's gathering spot. Pure data for the setup sheet (ui/SetupSheet.tsx).
import type { Layout, PlacedYardProp, YardPropKind } from '../layout/types'
import { siteOf } from '../layout/derive'
import { eventSpotOf, foodTablesOf } from '../sim/places'
import { formatClock } from '../sim/clock'
import type { PartyEvent } from '../sim/types'

export type MarkerKind = YardPropKind | 'drinks' | 'reaper' | 'event'
/** `glyph` is an SVG path in a 12 x 12 box, stroked, no fill */
export interface MarkerLook {
  label: string
  glyph: string
}

/** one row per yard prop kind: a new YardPropKind will not compile until it has its legend row here */
const YARD_MARK: Record<YardPropKind, MarkerLook> = {
  pathlights: { label: 'Path lights', glyph: 'M3 11V5.5 M9 11V5.5 M3 3.2v.1 M9 3.2v.1' },
  fogmachine: { label: 'Fog machine', glyph: 'M1 4.5q2.5-2 5 0t5 0 M1 8.5q2.5-2 5 0t5 0' },
  speaker: { label: 'Speaker', glyph: 'M2.5 1.5h7v9h-7z M6 4.3v.1 M6 7.6v.1' },
  bar: { label: 'Second drinks table', glyph: 'M1 4h10v2H1z M2.5 6v4.5 M9.5 6v4.5' },
  food: { label: 'Food table', glyph: 'M1 7h10 M2.5 7v3.5 M9.5 7v3.5 M3 5h6 M4.5 3.5h3' },
}
export const MARKS: Record<MarkerKind, MarkerLook> = {
  ...YARD_MARK,
  drinks: { label: 'Drinks table', glyph: YARD_MARK.bar.glyph },
  reaper: { label: 'The reaper', glyph: 'M6 1.5l4 9H2z' },
  event: { label: 'Event spot', glyph: 'M6 2a4 4 0 1 0 .01 0' },
}

export interface Marker {
  n: number
  kind: MarkerKind
  /** the legend line */
  label: string
  /** the legend's second line: when an event is on, or how long a row of lights runs */
  note: string
  x: number
  y: number
  /** pathlights: where the row ends, drawn as a dotted run */
  to?: { x: number; y: number }
}

export function setupMarkers(args: {
  layout: Layout
  yardProps: readonly PlacedYardProp[]
  attraction: { x: number; y: number }
  events: readonly PartyEvent[]
  startMin: number
}): Marker[] {
  const { layout, yardProps, attraction, events, startMin } = args
  const out: Marker[] = []
  const add = (m: Omit<Marker, 'n'>) => out.push({ ...m, n: out.length + 1 })
  const site = siteOf(layout)
  add({ kind: 'drinks', label: MARKS.drinks.label, note: '', x: site.drinks.x, y: site.drinks.y })
  // the house's own food table is not a yard prop until the host moves it: the tables in effect, either way
  for (const t of foodTablesOf(layout, yardProps)) add({ kind: 'food', label: YARD_MARK.food.label, note: '', x: t.x, y: t.y })
  for (const kind of Object.keys(YARD_MARK) as YardPropKind[]) {
    if (kind === 'food') continue
    for (const p of yardProps.filter((q) => q.kind === kind)) {
      const len = p.length ?? 4
      add({
        kind,
        label: YARD_MARK[kind].label,
        note: kind === 'pathlights' ? `${len.toFixed(0)} m row` : '',
        x: p.x,
        y: p.y,
        to: kind === 'pathlights' ? { x: p.x + Math.sin(p.yaw) * len, y: p.y + Math.cos(p.yaw) * len } : undefined,
      })
    }
  }
  add({ kind: 'reaper', label: MARKS.reaper.label, note: '', x: attraction.x, y: attraction.y })
  for (const ev of [...events].sort((a, b) => a.at - b.at)) {
    if (ev.style === 'none' || !ev.label.trim()) continue
    const s = eventSpotOf(ev, layout, attraction, yardProps)
    add({ kind: 'event', label: ev.label, note: formatClock(startMin + ev.at, { minutes: 'nonzero' }), x: s.x, y: s.y })
  }
  return out
}
