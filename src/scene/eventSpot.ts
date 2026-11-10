// Which event is shown, the pin rules, and the tag-drag handshake between the HUD and the scene. Where an event
// happens is eventSpotOf in src/sim/places.ts.
import type { Layout } from '../layout/types'
import { siteOf } from '../layout/derive'
import { PLINTH_MARGIN } from '../sim/elevation'
import type { EventStyle, PartyEvent, PartySummary } from '../sim/types'

/** ring radius by style, metres */
export const RING_R: Record<EventStyle, number> = { table: 1.6, stage: 1.4, circle: 1.4, bar: 1.5, reaper: 1.2, dj: 1.3, none: 1.3 }

/** a pinned spot must be in the yard: off the house (and its plinth) and inside the site */
export function pinOk(layout: Layout, x: number, y: number): boolean {
  const m = PLINTH_MARGIN + 0.2
  if (x > -m && x < layout.width + m && y > -m && y < layout.depth + m) return false
  const s = siteOf(layout)
  const e = 0.5
  return x > s.x + e && x < s.x + s.w - e && y > s.y + e && y < s.y + s.d - e
}

export const findEvent = (events: readonly PartyEvent[], id: string | null) => {
  if (!id) return null
  for (const e of events) if (e.id === id) return e
  return null
}
const shownOut = { ev: null as unknown as PartyEvent, live: false }

/**
 * The event whose marker and tag are shown: a drag, then the host's selection, then the camera's focus, then
 * the clock, then the costume winner's moment. Returns one shared object (no allocation, safe in useFrame), or null.
 */
export function shownEvent(
  events: readonly PartyEvent[],
  drag: string | null,
  selected: string | null,
  focus: string | null,
  summary: PartySummary | null,
): { ev: PartyEvent; live: boolean } | null {
  const active = summary?.activeEvent ?? null
  const pick = findEvent(events, drag) ?? findEvent(events, selected) ?? findEvent(events, focus)
  if (pick) {
    shownOut.ev = pick
    shownOut.live = pick.id === active || (!active && winnerOf(events, summary) === pick)
    return shownOut
  }
  const a = findEvent(events, active)
  if (a && a.style !== 'none') {
    shownOut.ev = a
    shownOut.live = true
    return shownOut
  }
  const c = winnerOf(events, summary)
  if (c) {
    shownOut.ev = c
    shownOut.live = true
    return shownOut
  }
  return null
}

/** the costume contest whose winner's moment is running: the contest is over but its stage still holds the crown */
export function winnerOf(events: readonly PartyEvent[], summary: PartySummary | null): PartyEvent | null {
  if (!summary?.costumeWinner) return null
  for (const e of events) if (e.kind === 'costume' && summary.minute >= e.at + e.duration - 0.5 && summary.minute < e.at + e.duration + 4) return e
  return null
}

/**
 * The tag drag. EventTag (HUD) writes the pointer here; EventStage (Canvas) owns the camera, so it provides
 * `planAt` and reads the drag to move the ring. No React state crosses per frame.
 */
export const eventDrag = {
  /** the event being dragged, or null */
  id: null as string | null,
  /** the would-be spot, plan space */
  x: 0,
  y: 0,
  ok: true,
  /** screen → ground plane (plan space), set by EventStage */
  planAt: null as null | ((clientX: number, clientY: number) => [number, number] | null),
}
