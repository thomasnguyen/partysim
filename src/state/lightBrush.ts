// The light brush: which light the host holds (bright, cozy or dark) and one stroke over the rooms. The stroke writes each
// room's light as the brush crosses it, with the night held still under it, and its release commits every changed room
// as one same-seed replay (commitPaint in state/roomLightBeat.ts).
import { create } from 'zustand'
import { roomPhrase } from '../layout/derive'
import type { RoomLight } from '../layout/types'
import { commitPaint } from './roomLightBeat'
import { roomLight, useToy } from './store'

/** what the tray's hint says after a stroke: the rooms it painted */
interface BrushNote {
  text: string
  /** bumps on every note, so the same text twice still replays its entrance */
  n: number
}

interface LightBrushState {
  held: RoomLight | null
  note: BrushNote | null
  hold: (light: RoomLight | null) => void
}

export const useLightBrush = create<LightBrushState>((set) => ({
  held: null,
  note: null,
  hold: (light) => set({ held: light, note: null }),
}))

export const LIGHT_NAME: Record<RoomLight, string> = { bright: 'Bright', cozy: 'Cozy', dark: 'Dark' }

/** the stroke under way: the brush's light, the rooms it changed (in the order it crossed them), whether to play on after */
const stroke = { on: false, light: 'bright' as RoomLight, changed: [] as string[], resume: false }

/** per room id: performance.now() when the brush last took it, for the wash's bloom (scene/PaintFx.tsx) */
export const paintedAt = new Map<string, number>()

export const stroking = () => stroke.on

/** the pointer went down with the brush: the night holds still while the stroke is down, so the before is tonight's */
export function beginStroke() {
  const light = useLightBrush.getState().held
  const s = useToy.getState()
  if (!light || s.cinematic) return false
  stroke.on = true
  stroke.light = light
  stroke.changed.length = 0
  stroke.resume = s.party.playing
  if (s.party.playing) s.pauseParty()
  return true
}

/** the brush crossed room `roomId`: it takes the brush's light now (lamps, windows and the room's pill follow) */
export function paintRoom(roomId: string) {
  if (!stroke.on) return
  const s = useToy.getState()
  if (roomLight(s, roomId) === stroke.light) return
  s.setRoomLight(roomId, stroke.light)
  if (!stroke.changed.includes(roomId)) stroke.changed.push(roomId)
  paintedAt.set(roomId, performance.now())
}

let notes = 0

/** the pointer came up: one replay for every room the stroke changed, and the hint names them */
export function endStroke() {
  if (!stroke.on) return
  stroke.on = false
  const s = useToy.getState()
  const ids = stroke.changed.slice()
  // playing again before the replay, which reads it to resume once it has caught up to this minute
  if (stroke.resume) s.playParty()
  if (!ids.length) return
  // the replay's restart and seek hand the sky back to the clock; a host painting by a flipped night keeps the night
  const sky = s.skyHold
  commitPaint(ids, stroke.light)
  if (sky !== null) useToy.setState({ skyHold: sky })
  const names = ids.map((id) => s.layout.rooms.find((r) => r.id === id)?.name ?? '').filter(Boolean).map(roomPhrase)
  const list = names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
  useLightBrush.setState({ note: { text: `${LIGHT_NAME[stroke.light]}: the ${list}`, n: ++notes } })
}
