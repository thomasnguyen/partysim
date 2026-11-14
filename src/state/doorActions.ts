// Shut the door: the host clicks an interior door to shut it for the whole night or open it again. A shut door is wall
// to the guests (sim/grid.ts), so the night replays on the same seed with it; a door that would leave a room with no
// way in is refused before anything is written. The short note over the door is ui/DoorTag.tsx; the leaf, scene/House.tsx.
import { create } from 'zustand'
import { arrange, doorKey, isInteriorDoor } from '../layout/arrange'
import { alongWall, roomAt, wallLength } from '../layout/derive'
import type { Layout, Room } from '../layout/types'
import { strandedRooms } from '../sim/reach'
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
const area = (r: Room) => r.w * r.d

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
function listRooms(rooms: Room[]) {
  const names = rooms.map((r) => `the ${lower(r)}`)
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** shut the door if it is open, open it if it is shut; refuse a shut that would strand a room */
export function toggleDoor(key: string): void {
  const s = useToy.getState()
  const door = findDoor(s.layout, key)
  if (!door) return
  const shut = s.arrangement.doorsShut ?? []
  const closing = !shut.includes(key)
  const next = { ...s.arrangement, doorsShut: closing ? [...shut, key] : shut.filter((k) => k !== key) }
  if (closing) {
    const before = new Set(strandedRooms(s.layout))
    const lost = strandedRooms(arrange(s.layout, next)).filter((id) => !before.has(id))
    if (lost.length) {
      const rooms = s.layout.rooms.filter((r) => lost.includes(r.id))
      const text = `Shutting this leaves ${listRooms(rooms)} with no way in`
      useDoorNote.setState({ note: { key, at: door.at, text, refused: true, t: performance.now() } })
      return
    }
  }
  // the room behind the door: the smaller of the two it joins
  const behind = door.rooms.slice().sort((a, b) => area(a) - area(b))[0] ?? null
  useDoorNote.setState({ note: { key, at: door.at, text: closing ? 'Shut all night · same seed replays' : 'Open · same seed replays', refused: false, t: performance.now() } })
  replaySameSeed(
    () => useToy.getState().setArrangement(next),
    behind ? (w) => w.talkedIn(behind.id) : null,
    { label: behind ? `talked in the ${lower(behind)} by` : 'talking by', at: door.at, lowerIsBetter: false },
  )
}
