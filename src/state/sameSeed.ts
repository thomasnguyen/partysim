// The same-seed replay any change to the house runs: apply the change, rebuild the night on the same seed with it, and
// seek back to the minute the host was at. Past the opening minutes it reads one number from the simulation before and
// after, for the Replay_Note (ui/ReplayNote.tsx). The general form of compare() in musicBeat.ts, which stays as it is.
import { create } from 'zustand'
import { simFrame } from '../sim/host'
import type { World } from '../sim/types'
import { useToy } from './store'

export interface ReplayBeat {
  /** what changed, for the caption: "talked in the study by", "minutes per drink by", "talking at" */
  label: string
  /** plan point the Replay_Note floats over */
  at: [number, number]
  minute: number
  before: number
  after: number
  /** true when fewer is better (minutes per drink) */
  lowerIsBetter: boolean
  /** said instead of the numbers when the replay lands on 0 -> 0, where a number would say nothing */
  plain?: string
  done: boolean
  generation: number
}

export const useReplay = create<{ beat: ReplayBeat | null }>(() => ({ beat: null }))

/** below this party minute there is no night yet to compare: the change replays, with no note (as musicBeat.ts) */
const COMPARE_AFTER = 20
let raf = 0

/**
 * Apply `change` (a store write), rebuild on the same seed, seek back to the minute; show a beat past minute 20.
 * @public: every arrangement feature (doors, push-back, moved tables) runs its change through this
 */
export function replaySameSeed(
  change: () => void,
  read: ((w: World) => number) | null,
  caption: Omit<ReplayBeat, 'minute' | 'before' | 'after' | 'done' | 'generation'>,
): void {
  const toy = useToy.getState()
  const stale = simFrame.world
  // a seek in flight is where the host is headed
  const minute = toy.party.seekTo ?? (stale ? stale.minute : toy.party.minute)
  const compare = !!read && !!stale && !toy.party.seeking && minute >= COMPARE_AFTER
  const before = compare ? read(stale) : 0
  const resume = toy.party.playing
  change()
  // same seed, new generation: the world rebuilds with the change in it, even before there is a night to compare
  toy.restartParty()
  cancelAnimationFrame(raf)
  if (minute <= 0) {
    useReplay.setState({ beat: null })
    if (!resume) toy.pauseParty()
    return
  }
  toy.pauseParty()
  const generation = useToy.getState().party.generation
  useReplay.setState({ beat: compare ? { ...caption, minute, before, after: 0, done: false, generation } : null })
  useToy.getState().seekParty(minute)
  const tick = () => {
    const t = useToy.getState()
    if (t.party.generation !== generation) return
    // the old night stays on simFrame until the driver builds the new one
    const w = simFrame.world !== stale ? simFrame.world : null
    const arrived = !t.party.seeking && !!w && w.minute >= minute - 1e-6
    const b = useReplay.getState().beat
    if (b && !b.done && b.generation === generation && w && read) {
      const after = read(w)
      if (after !== b.after || arrived) useReplay.setState({ beat: { ...b, after, done: arrived } })
    }
    if (arrived) {
      if (resume) t.playParty()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}
