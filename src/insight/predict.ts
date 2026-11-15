// What the rehearsal says about this house at 10 pm: the busiest place, the drinks line, the first guest heading home.
// Runs a second, private world from the live world's own inputs, so the live night and its heatmap are untouched.
import type { Layout } from '../layout/types'
import { createWorld } from '../sim/world'
import { resolveEvents } from '../sim/places'
import type { HostInputs } from '../sim/host'
import { MINUTES_PER_SECOND, PARTY_LENGTH_MIN, STEP_DT } from '../sim/types'
import { analyze } from './analyze'
import { accumulate, scratchHeat } from './field'

export interface NightCheck {
  /** the clock time the first two lines are read at (minutes of day) */
  atClock: number
  busiest: { place: string | null; minute: number | null }
  drinks: { line: number; waitMin: number | null }
  firstHome: { minute: number | null }
}

export interface PredictInputs extends HostInputs {
  layout: Layout
  seed: number
  /** minutes of day the doors open */
  startMin: number
}

/** the hour the card reads the night at: 10 pm */
const CHECK_AT = 22 * 60
const STEPS_PER_MIN = Math.round(1 / (STEP_DT * MINUTES_PER_SECOND))

/**
 * A rehearsal stepped in slices so the caller can yield between them. `advance(ms)` steps whole party minutes until
 * the budget is spent and returns true once the night is read; the answer is the same whatever the slice size.
 */
export function startPrediction(s: PredictInputs) {
  const checkMin = Math.min(PARTY_LENGTH_MIN, Math.max(30, CHECK_AT - s.startMin))
  const w = createWorld(s.layout, s.seed, s.target, resolveEvents(s.events, s.layout, s.attraction, s.yardProps), s.guestNames, s.yardProps, s.roomLights, s.firePit)
  w.setAttraction(s.attraction.x, s.attraction.y, s.attraction.yaw)
  w.setCues(s.cues)
  w.setContestLeader(s.leader)
  const scratch = scratchHeat()
  let m = 0
  let k = 0
  let firstHome: number | null = null
  let busiest: NightCheck['busiest'] = { place: null, minute: null }
  let drinks: NightCheck['drinks'] = { line: 0, waitMin: null }
  // one sim step; at the end of each party minute the reads happen
  const stepOnce = () => {
    const feed = m < checkMin
    w.step()
    if (feed) accumulate(w)
    if (++k < STEPS_PER_MIN) return
    k = 0
    m++
    if (firstHome === null) {
      const sum = w.summary()
      if (sum.left + sum.leaving > 0) firstHome = m
    }
    if (m === checkMin) {
      const a = analyze(w, s.startMin)
      busiest = { place: a.place, minute: a.minute }
      const sum = w.summary()
      drinks = { line: sum.barLine, waitMin: sum.served > 0 ? sum.waited / sum.served : null }
    }
  }
  const finished = () => m >= PARTY_LENGTH_MIN || (m >= checkMin && firstHome !== null)
  return {
    advance(ms: number): boolean {
      const t0 = performance.now()
      scratch.run(() => {
        // past 10 pm only the first departure matters, so the heat field is no longer fed
        while (!finished() && performance.now() - t0 < ms) stepOnce()
      })
      return finished()
    },
    result(): NightCheck {
      return { atClock: s.startMin + checkMin, busiest, drinks, firstHome: { minute: firstHome } }
    },
  }
}
