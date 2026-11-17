// The night's calm rule that needs a memory: the pitch steps aside once the visitor has started planning.
import { useEffect } from 'react'
import { create } from 'zustand'
import { useToy } from '../state/store'
import { guiding, useGuide } from './guideStep'

/** `started`: the visitor has done something in the planner this page load; the hero's pitch does not come back */
export const useCalm = create<{ started: boolean }>(() => ({ started: false }))

/** a press that travelled this far (px) was a look around the house, not a choice */
const DRAG = 6

/**
 * Marks the visit started on the first real action: a click or tap that was not a drag of the camera, or a key.
 * `ready` is false while the first-seconds hold is up (its own first press only lets the planner in).
 */
export function useStarted(ready: boolean) {
  const started = useCalm((s) => s.started)
  // the guide handing the planner over counts: the pitch it narrated has been read
  const handed = useGuide((s) => s.step === 'try')
  useEffect(() => {
    if (handed) useCalm.setState({ started: true })
  }, [handed])
  useEffect(() => {
    if (started || !ready) return
    let sx = 0
    let sy = 0
    const counts = () => {
      const s = useToy.getState()
      return s.stage === 'plan' && !s.cinematic && !guiding(useGuide.getState().step)
    }
    const down = (e: PointerEvent) => {
      sx = e.clientX
      sy = e.clientY
    }
    const click = (e: MouseEvent) => {
      if (counts() && Math.hypot(e.clientX - sx, e.clientY - sy) < DRAG) useCalm.setState({ started: true })
    }
    const key = (e: KeyboardEvent) => {
      if (counts() && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.length === 1) useCalm.setState({ started: true })
    }
    const opts = { capture: true } as const
    window.addEventListener('pointerdown', down, opts)
    window.addEventListener('click', click, opts)
    window.addEventListener('keydown', key, opts)
    return () => {
      window.removeEventListener('pointerdown', down, opts)
      window.removeEventListener('click', click, opts)
      window.removeEventListener('keydown', key, opts)
    }
  }, [started, ready])
}
