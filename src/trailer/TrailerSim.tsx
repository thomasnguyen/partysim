// The party keeps running during the trailer. The host holds the world still while the cinematic plays, so this
// steps it on the same fixed clock (inside the Canvas, right after the host). If the host ever starts stepping
// during the cinematic itself, this notices the clock moving without it and stands down for the take.
// At the night beat it calls last call and runs the party fast, so the house empties before the iris closes.
import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { simFrame } from '../sim/host'
import { STEP_DT } from '../sim/types'
import { useToy } from '../state/store'
import { fireTrailerLastCall, trailerTime, useTrailer } from './store'
import { LIGHTS_OUT_AT, trailerSimRate } from './timeline'

/** most steps one frame may take: enough for the night's fast-forward at 30 fps */
const MAX_STEPS = 16

export function TrailerSim() {
  const acc = useRef(0)
  const last = useRef(-1)
  const hostRuns = useRef(false)
  const sentFor = useRef(-1)
  useFrame((_, dt) => {
    const s = useToy.getState()
    const w = simFrame.world
    if (!s.cinematic || !w) {
      acc.current = 0
      last.current = -1
      hostRuns.current = false
      sentFor.current = -1
      return
    }
    if (s.party.seekTo !== null || s.party.dragging || s.editing || s.phase !== 'live') {
      last.current = -1
      return
    }
    if (last.current >= 0 && w.time !== last.current) hostRuns.current = true
    if (hostRuns.current) return
    const t = trailerTime()
    const take = useTrailer.getState().take
    if (t >= LIGHTS_OUT_AT && sentFor.current !== take) {
      sentFor.current = take
      fireTrailerLastCall(w.minute)
    }
    acc.current += Math.min(dt, 0.2) * trailerSimRate(t, s.reducedMotion)
    let steps = 0
    const t0 = performance.now()
    while (acc.current >= STEP_DT && steps < MAX_STEPS) {
      w.step()
      acc.current -= STEP_DT
      steps++
    }
    if (steps === MAX_STEPS) acc.current = 0
    simFrame.simMs = performance.now() - t0
    simFrame.clock += dt
    simFrame.alpha = Math.min(1, acc.current / STEP_DT)
    last.current = w.time
  }, -0.5)
  return null
}
