// The trailer's two stingers, fired off the trailer clock the cards use: a low hit as the date card lands and a riser
// that peaks as the reaper fires. Cinematic ticks it every frame, so the screen and the recorded take hear the same.
import { SCARE_FIRE_AT, type Card } from '../trailer/timeline'
import { audio, liveEngine } from './party'
import { lowHit, riser } from './cues'

/** book a cue this far ahead on the audio clock, so it lands on its time and not a frame late */
const LOOKAHEAD = 0.12
/** a cue missed by more than this (a hidden tab, sound switched on mid-take) is dropped, never played late */
const LATE = 0.25
/** the riser's build, seconds; it starts after the name card has landed */
const RISE = 2.4

const take = { hit: false, rise: false, stopRise: null as (() => void) | null }

/** call each frame with seconds into the take; fires each cue once as the clock reaches it */
export const tickTrailerCues = (now: number, cards: readonly Card[]) => {
  if (!audio.enabled || audio.muted) return
  const e = liveEngine()
  if (!e || e.ctx.state !== 'running') return
  // true once the cue's time has come: booked at its exact offset, or dropped when too late
  const due = (at: number, go: (when: number) => void) => {
    if (now < at - LOOKAHEAD) return false
    if (now - at <= LATE) go(e.ctx.currentTime + Math.max(0, at - now))
    return true
  }
  const dateAt = cards.find((c) => c.id === 'date')?.at
  if (!take.hit && dateAt !== undefined) take.hit = due(dateAt, (when) => lowHit(e, when))
  if (!take.rise) {
    take.rise = due(SCARE_FIRE_AT - RISE, (when) => {
      take.stopRise = riser(e, when + RISE, RISE)
    })
  }
}

/** the take ended or restarted: cut a riser still building and re-arm both cues */
export const endTrailerCues = () => {
  take.stopRise?.()
  take.stopRise = null
  take.hit = false
  take.rise = false
}
