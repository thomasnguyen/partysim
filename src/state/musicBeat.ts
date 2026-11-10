// The speaker's actions and its replay beat: put one in the yard, take it out, and move it, after which the same seed
// replays to the same minute and the dance floor's count is read again (before -> after, both from the simulation).
import { create } from 'zustand'
import { siteOf } from '../layout/derive'
import { simFrame } from '../sim/host'
import { MAX_SPEAKERS } from '../sim/tuning'
import { exposeDev } from '../dev'
import { useToy } from './store'

/** a move's comparison: guests who had danced by `minute`, before the move and on the same seed after it */
export interface DanceBeat {
  minute: number
  before: number
  after: number
  done: boolean
  /** the party generation the replay runs in: a later restart ends the beat */
  generation: number
}

interface MusicState {
  beat: DanceBeat | null
}

export const useMusic = create<MusicState>(() => ({ beat: null }))

/** below this party minute there is no night yet to compare: a move just moves */
const COMPARE_AFTER = 20
let raf = 0

/** the night's speakers */
const speakersOf = () => useToy.getState().yardProps.filter((p) => p.kind === 'speaker')

/** a speaker on the back lawn near the crowd (the first open spot from its middle), or null at the limit */
export function addSpeaker(): string | null {
  const s = useToy.getState()
  if (speakersOf().length >= MAX_SPEAKERS) return null
  const site = siteOf(s.layout)
  const lawn = site.zones.find((z) => z.id === 'back-lawn') ?? site.zones.find((z) => z.kind === 'lawn' && z.y < 0) ?? site.zones.find((z) => z.kind === 'lawn')
  let x = lawn ? lawn.x + lawn.w * 0.5 : site.drinks.x + 3
  let y = lawn ? lawn.y + lawn.d * 0.55 : site.drinks.y
  const grid = simFrame.world?.grid
  if (grid) [x, y] = grid.nearestFree(x, y)
  return s.addYardProp('speaker', +x.toFixed(2), +y.toFixed(2), 0)
}

export const removeSpeakers = () => {
  const s = useToy.getState()
  for (const p of speakersOf()) s.removeYardProp(p.id)
}

/** move a speaker; past the opening minutes, replay the same seed to this minute and count the dance floor again */
export function moveSpeaker(id: string, x: number, y: number) {
  const toy = useToy.getState()
  const world = simFrame.world
  const minute = world ? world.minute : 0
  if (!world || minute < COMPARE_AFTER || toy.party.seeking) {
    toy.moveYardProp(id, x, y)
    return
  }
  const before = world.summary().danced
  const stale = world
  const resume = toy.party.playing
  toy.moveYardProp(id, x, y)
  // same seed, new generation: the world rebuilds with the speaker where it now stands
  toy.restartParty()
  toy.pauseParty()
  const generation = useToy.getState().party.generation
  useMusic.setState({ beat: { minute, before, after: 0, done: false, generation } })
  useToy.getState().seekParty(minute)
  cancelAnimationFrame(raf)
  const tick = () => {
    const b = useMusic.getState().beat
    const t = useToy.getState()
    if (!b || b.done || t.party.generation !== b.generation) return
    // the old night stays on simFrame until the driver builds the new one
    const w = simFrame.world !== stale ? simFrame.world : null
    const after = w ? w.summary().danced : 0
    const arrived = !t.party.seeking && !!w && w.minute >= minute - 1e-6
    if (after !== b.after || arrived) useMusic.setState({ beat: { ...b, after, done: arrived } })
    if (arrived) {
      if (resume) t.playParty()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}

exposeDev('__music', { useMusic, addSpeaker, moveSpeaker, removeSpeakers })
