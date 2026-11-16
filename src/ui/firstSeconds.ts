// A stranger's first seconds on the night: only the house, the pitch and "Preview my invite" until a timer, the first input,
// or, while the first-visit guide runs (Guide.tsx), until the guide lets go.
import { useCallback, useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { DUR_HERO } from './motion'
import { guiding, useGuide } from './guideStep'

/** how long the house, the pitch and the one button hold the screen alone, from the moment the house is up */
const HOLD_MS = 6500
/** ?intro=off skips the hold; ?intro=choice waits for the visitor (a tap anywhere or "Plan the party"), no timer */
const mode = new URLSearchParams(window.location.search).get('intro')

type FirstSeconds = 'hold' | 'reveal' | 'done'

/** once per page load: coming back to the night later never holds the chrome again */
let seen = false

/**
 * `ready` is true once the house has risen (the HUD's settle has started). Returns the phase and `reveal`.
 * 'reveal' lasts while the chrome settles in; the Hud replays its settle choreography for it.
 */
export function useFirstSeconds(ready: boolean): { phase: FirstSeconds; reveal: () => void; choice: boolean } {
  const [phase, setPhase] = useState<FirstSeconds>(() => {
    const deep = new URLSearchParams(window.location.search).has('stage')
    return seen || mode === 'off' || deep || useToy.getState().stage !== 'plan' ? 'done' : 'hold'
  })
  // before the house is up there is no settle left to replay, so an early tap simply lets the usual one play
  const reveal = useCallback(() => {
    seen = true
    setPhase((p) => (p !== 'hold' ? p : ready ? 'reveal' : 'done'))
  }, [ready])

  // any press, scroll or key shows the planner at once; the pointer just moving over the house does not. A press on
  // the guide's fix (the insight tag) is the guide's own step, so the hold stays for its replay.
  const guided = useGuide((s) => guiding(s.step))
  useEffect(() => {
    if (phase !== 'hold') return
    const go = (e: Event) => {
      if (e.target instanceof Element && e.target.closest('.insight-tag')) return
      reveal()
    }
    const opts = { capture: true } as const
    window.addEventListener('pointerdown', go, opts)
    window.addEventListener('wheel', go, opts)
    window.addEventListener('keydown', go, opts)
    const t = ready && mode !== 'choice' && !guided ? window.setTimeout(reveal, HOLD_MS) : 0
    return () => {
      window.removeEventListener('pointerdown', go, opts)
      window.removeEventListener('wheel', go, opts)
      window.removeEventListener('keydown', go, opts)
      window.clearTimeout(t)
    }
  }, [phase, ready, reveal, guided])

  // the chrome's settle choreography (index.css, Hud.tsx SETTLE_MS) has landed by then
  useEffect(() => {
    if (phase !== 'reveal') return
    const t = window.setTimeout(() => setPhase('done'), DUR_HERO * 2)
    return () => window.clearTimeout(t)
  }, [phase])

  // leaving the night (the trailer lands on stage 3) ends the hold for good
  const stage = useToy((s) => s.stage)
  useEffect(() => {
    if (stage !== 'plan' && phase === 'hold') reveal()
  }, [stage, phase, reveal])

  return { phase, reveal, choice: mode === 'choice' }
}
