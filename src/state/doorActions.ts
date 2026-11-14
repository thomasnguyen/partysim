// Shut the door: the host clicks an interior door to shut it for the whole night or open it again. A shut door is wall
// to the guests (sim/grid.ts), so the night replays on the same seed with it. Shutting may close a room off (it takes
// no guests all night: "off limits"), but a door that would cut the street off from something the night needs (a drinks
// or food table, the reaper, an event's spot, a yard, the speaker) is refused before anything is written. The short
// note under the door is ui/DoorTag.tsx; the leaf, scene/House.tsx.
import { create } from 'zustand'
import { arrange, doorKey, isInteriorDoor } from '../layout/arrange'
import { alongWall, pointInRoom, roomAt, siteOf, wallLength } from '../layout/derive'
import type { Arrangement, Layout, Room } from '../layout/types'
import { eventSpotOf, foodTablesOf } from '../sim/places'
import { cutOff, strandedRooms, type Need } from '../sim/reach'
import { simFrame } from '../sim/host'
import type { World } from '../sim/types'
import { replaySameSeed } from './sameSeed'
import { useToy } from './store'

export interface DoorNote {
  key: string
  /** plan point of the door */
  at: [number, number]
  text: string
  refused: boolean
  /** performance.now() when it was written: the leaf's shake and the note's life run from it */
  t: number
}

/** the last door click's note: what the tag says, and which leaf shakes */
export const useDoorNote = create<{ note: DoorNote | null }>(() => ({ note: null }))

/** how long a note stands, ms; a refusal stays longer so it can be read */
export const NOTE_MS = 2200
export const REFUSED_MS = 3600

const lower = (r: Room) => (r.name || r.kind).toLowerCase()

/** an interior door by key: its plan point and the rooms either side of it */
function findDoor(layout: Layout, key: string) {
  for (const w of layout.walls) {
    for (const o of w.openings ?? []) {
      if (!isInteriorDoor(w, o) || o.back || doorKey(w, o) !== key) continue
      const [x, y] = alongWall(w, o.at)
      const len = wallLength(w) || 1
      const nx = -(w.to[1] - w.from[1]) / len
      const ny = (w.to[0] - w.from[0]) / len
      const a = roomAt(layout, x + nx * 0.4, y + ny * 0.4)
      const b = roomAt(layout, x - nx * 0.4, y - ny * 0.4)
      return { at: [x, y] as [number, number], rooms: [a, b].filter((r): r is Room => !!r) }
    }
  }
  return null
}

/** "the study", "the laundry and the garage", "the den, the bath and the garage" */
function listOf(names: string[]) {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}
const roomList = (rooms: Room[]) => listOf(rooms.map((r) => `the ${lower(r)}`))

/** what the night needs a guest to reach from the street, in `layout` with the host's yard props, reaper and events */
function needsOf(layout: Layout): Need[] {
  const s = useToy.getState()
  const site = siteOf(layout)
  const props = s.yardProps
  const needs: Need[] = [{ label: 'the drinks table', x: site.drinks.x, y: site.drinks.y }]
  for (const p of props) if (p.kind === 'bar') needs.push({ label: 'the second drinks table', x: p.x, y: p.y })
  for (const t of foodTablesOf(layout, props)) needs.push({ label: 'the food table', x: t.x, y: t.y })
  needs.push({ label: 'the reaper', x: s.party.attraction.x, y: s.party.attraction.y })
  for (const p of props) if (p.kind === 'speaker') needs.push({ label: 'the speaker', x: p.x, y: p.y })
  for (const ev of s.party.events) {
    const at = eventSpotOf(ev, layout, s.party.attraction, props)
    // "the costume contest", "the DJ set": a capital that only starts the name drops, an acronym keeps
    const name = /^[A-Z][a-z]/.test(ev.label) ? ev.label.charAt(0).toLowerCase() + ev.label.slice(1) : ev.label
    // an event held at something already listed (the reaper wakes at the reaper) adds nothing to say
    if (needs.some((n) => n.w === undefined && Math.hypot(n.x - at.x, n.y - at.y) < 0.5)) continue
    needs.push({ label: `the ${name}`, x: at.x, y: at.y })
  }
  for (const z of site.zones) {
    if (z.kind !== 'lawn') continue
    needs.push({ label: z.y < 0 ? 'the back yard' : 'the front yard', x: z.x, y: z.y, w: z.w, d: z.d })
  }
  return needs
}

/** guests standing in any of `rooms` (a readout taken outside step(); allocates nothing) */
const guestsIn = (rooms: Room[]) => (w: World) => {
  const g = w.guests
  let n = 0
  for (let i = 0; i < g.count; i++) {
    for (const r of rooms) {
      if (pointInRoom(r, g.x[i], g.y[i])) {
        n++
        break
      }
    }
  }
  return n
}

/** shut the door if it is open, open it if it is shut; refuse a shut that would cut off what the night needs */
export function toggleDoor(key: string): void {
  const s = useToy.getState()
  const door = findDoor(s.layout, key)
  if (!door) return
  const shut = s.arrangement.doorsShut ?? []
  const closing = !shut.includes(key)
  const next: Arrangement = { ...s.arrangement, doorsShut: closing ? [...shut, key] : shut.filter((k) => k !== key) }
  const after = arrange(s.layout, next)
  // rooms nobody can reach once this door is shut (or, opening it, that it frees)
  const before = new Set(strandedRooms(s.layout))
  const now = new Set(strandedRooms(after))
  const changed = s.layout.rooms.filter((r) => before.has(r.id) !== now.has(r.id))
  if (closing) {
    const lost = cutOff(s.layout, after, needsOf(after))
    if (lost.length) {
      const text = `Shutting this cuts the party off from ${listOf(lost)}`
      useDoorNote.setState({ note: { key, at: door.at, text, refused: true, t: performance.now() } })
      return
    }
  }
  // what the note counts: guests standing at the minute in the rooms the door closes off (after: none, Property 4), else
  // in the rooms either side of it and any it opens up. A room closed off that nobody stood in gets the tag alone: a
  // 0 -> 0 would say nothing.
  const offLimits = closing && changed.length > 0
  const counted = offLimits ? changed : [...door.rooms, ...changed.filter((r) => !door.rooms.includes(r))]
  const count = guestsIn(counted)
  const noted = counted.length > 0 && !(offLimits && simFrame.world && count(simFrame.world) === 0)
  const said = roomList(counted)
  const off = roomList(changed)
  const text = offLimits
    ? `${off.charAt(0).toUpperCase()}${off.slice(1)} ${changed.length > 1 ? 'are' : 'is'} off limits tonight`
    : closing
      ? 'Shut all night · same seed replays'
      : changed.length
        ? `${off.charAt(0).toUpperCase()}${off.slice(1)} ${changed.length > 1 ? 'are' : 'is'} open again`
        : 'Open · same seed replays'
  useDoorNote.setState({ note: { key, at: door.at, text, refused: false, t: performance.now() } })
  replaySameSeed(
    () => useToy.getState().setArrangement(next),
    noted ? count : null,
    { label: `guests in ${said} at`, at: door.at, lowerIsBetter: false },
  )
}
