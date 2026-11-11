// A room's light: bright, cozy or dark. Past the opening minutes a change replays the same seed to the same minute and
// reads how many guests had talked in a circle in that room by then, before and after (both from the simulation, which is
// a toy: the caption says illustrative). Follows the before -> after pattern of state/musicBeat.ts.
import { create } from 'zustand'
import type { RoomLight } from '../layout/types'
import { simFrame } from '../sim/host'
import { exposeDev } from '../dev'
import { roomLight, useToy } from './store'

/** one light change's comparison: guests who had talked in the room by `minute`, before it and on the same seed after it */
export interface LightBeat {
  roomId: string
  light: RoomLight
  minute: number
  before: number
  after: number
  done: boolean
  /** the party generation the replay runs in: a later restart ends the beat */
  generation: number
}

export const useRoomLight = create<{ beat: LightBeat | null }>(() => ({ beat: null }))

/** below this party minute there is no night yet to compare: a change just happens */
const COMPARE_AFTER = 20
let raf = 0

/** set a room's light; past the opening minutes, replay the same seed to this minute and count the room's talkers again */
export function setRoomLight(roomId: string, light: RoomLight) {
  const toy = useToy.getState()
  if (roomLight(toy, roomId) === light) return
  const world = simFrame.world
  const minute = world ? world.minute : 0
  if (!world || minute < COMPARE_AFTER || toy.party.seeking) {
    toy.setRoomLight(roomId, light)
    return
  }
  const before = world.talkedIn(roomId)
  const stale = world
  const resume = toy.party.playing
  toy.setRoomLight(roomId, light)
  // same seed, new generation: the world rebuilds with the light in it
  toy.restartParty()
  toy.pauseParty()
  const generation = useToy.getState().party.generation
  useRoomLight.setState({ beat: { roomId, light, minute, before, after: 0, done: false, generation } })
  useToy.getState().seekParty(minute)
  cancelAnimationFrame(raf)
  const tick = () => {
    const b = useRoomLight.getState().beat
    const t = useToy.getState()
    if (!b || b.done || t.party.generation !== b.generation) return
    // the old night stays on simFrame until the driver builds the new one
    const w = simFrame.world !== stale ? simFrame.world : null
    const after = w ? w.talkedIn(roomId) : 0
    const arrived = !t.party.seeking && !!w && w.minute >= minute - 1e-6
    if (after !== b.after || arrived) useRoomLight.setState({ beat: { ...b, after, done: arrived } })
    if (arrived) {
      if (resume) t.playParty()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}

exposeDev('__roomLight', { useRoomLight, setRoomLight })
