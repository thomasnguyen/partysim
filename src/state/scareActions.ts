// The scare box: which scare the host holds, and putting one down. A tap adds a scare cue at the world's minute, so it
// fires on the next step; the world (world.cueLog) plays it from then on, the same on every replay.
import { create } from 'zustand'
import { isInteriorDoor, doorKey } from '../layout/arrange'
import { alongWall, roomAt, roomPhrase } from '../layout/derive'
import type { Layout, Room } from '../layout/types'
import { clockLabel } from '../sim/clock'
import { simFrame } from '../sim/host'
import type { ScareKind } from '../sim/types'
import { useToy } from './store'

/** what the tray's hint says after a tap: the scare set (and when), or why it was refused */
interface ScareNote {
  ok: boolean
  text: string
  /** bumps on every note, so the same text twice still replays its entrance */
  n: number
}

interface ScareBoxState {
  held: ScareKind | null
  note: ScareNote | null
  hold: (kind: ScareKind | null) => void
}

export const useScareBox = create<ScareBoxState>((set) => ({
  held: null,
  note: null,
  hold: (kind) => set({ held: kind, note: null }),
}))

export const SCARE_NAME: Record<ScareKind, string> = { flicker: 'Flicker', slam: 'Door slam', fog: 'Fog roll' }

/** a door's centre counts as the room's when it lies on the room's edge, within this much (metres) */
const EDGE = 0.45

/** the inside door of the room under (x, y) nearest it: its Door_Key and centre (plan), or null in the yard or a room
 *  with none. A slam bangs this door; the held scare's ring (scene/ScareFx.tsx) shows it before the tap. */
export function slamDoorAt(layout: Layout, x: number, y: number) {
  const room = roomAt(layout, x, y)
  return room ? nearestInsideDoor(layout, room, x, y) : null
}

function nearestInsideDoor(layout: Layout, room: Room, x: number, y: number) {
  let best: { key: string; x: number; y: number } | null = null
  let bestD = Infinity
  for (const w of layout.walls) {
    for (const o of w.openings ?? []) {
      if (!isInteriorDoor(w, o)) continue
      const [cx, cy] = alongWall(w, o.at)
      const out = Math.hypot(Math.max(room.x - cx, 0, cx - room.x - room.w), Math.max(room.y - cy, 0, cy - room.y - room.d))
      const into = Math.min(cx - room.x, room.x + room.w - cx, cy - room.y, room.y + room.d - cy)
      if (out > EDGE || into > EDGE) continue
      const d = Math.hypot(cx - x, cy - y)
      if (d < bestD) {
        bestD = d
        best = { key: doorKey(w, o), x: cx, y: cy }
      }
    }
  }
  return best
}

/** the cue lands this far (minutes) past the world's minute: the world keeps cue minutes as 32-bit floats, and the tap's
 *  exact minute can round below the world's own and count as already past. Well under one step (1/30 minute). */
export const CUE_LEAD = 0.01

let notes = 0
const say = (ok: boolean, text: string) => useScareBox.setState({ note: { ok, text, n: ++notes } })

/** put the held scare down at plan point (x, y): a cue at the world's minute, or a refusal in the tray's hint */
export function placeScare(kind: ScareKind, x: number, y: number) {
  const s = useToy.getState()
  if (s.cinematic) return
  const layout = s.layout
  const room = roomAt(layout, x, y)
  if (kind === 'flicker' && !room) return say(false, 'Flicker needs a room with a lamp')
  const door = kind === 'slam' ? slamDoorAt(layout, x, y) : null
  if (kind === 'slam' && !door) return say(false, 'Door slam needs a room with an inside door')
  const at = (simFrame.world?.minute ?? s.party.minute) + CUE_LEAD
  const id = s.addCue({ kind: 'scare', scare: kind, at, x: door?.x ?? x, y: door?.y ?? y, roomId: room?.id ?? null, door: door?.key ?? null })
  if (!id) return say(false, "That's a lot of scares; remove one from the timeline")
  const where = room ? `the ${roomPhrase(room.name)}` : 'the yard'
  say(true, `${SCARE_NAME[kind]} in ${where} at ${clockLabel(at, s.party.startMin)}`)
}
