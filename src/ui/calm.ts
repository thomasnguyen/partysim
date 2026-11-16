// The night's calm rules that need a clock or a memory: the pitch steps aside once the visitor has started planning,
// and the chrome dims when the pointer rests so the party is the picture.
import { useEffect, type RefObject } from 'react'
import { create } from 'zustand'
import { useToy } from '../state/store'
import { usePlaces } from '../state/placeDecor'
import { useInspect } from '../state/inspect'
import { useCohost } from '../state/cohost'
import { guiding, useGuide } from './guideStep'
import { useStockView } from './stockView'
import { HOVERS } from './near'
import { REDUCED, matches } from './media'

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

/** the pointer rests this long (ms) before the chrome dims */
const IDLE_MS = 6000
/** anything open in the HUD that the host may be reading: the chrome never dims under it */
const OPEN = [
  '[aria-expanded="true"]',
  '[role="dialog"]',
  '[role="listbox"]',
  '.tl__tally.open',
  '.tl-pop',
  '.tl__add.open',
  '[data-testid="try-one"]',
  '[data-testid="guide-line"]',
  '[data-testid="insight-toggle"][aria-pressed="true"]',
  ':is(.wordmark, .stepper, .rail, .topright, .vibe, .feed, .tl, .plan):hover',
  ':focus-visible',
].join(', ')

function busy(hud: HTMLElement): boolean {
  const s = useToy.getState()
  if (s.stage !== 'plan' || s.phase !== 'live' || s.cinematic || s.editing) return true
  // a paused night is being studied, and a held toy is on its way somewhere
  if (!s.party.playing || s.party.seeking || s.activeProp || s.selectedRoomId || s.closeUpRoomId || s.shopOpen) return true
  if (s.party.selectedEventId || s.party.attractionSelected) return true
  if (usePlaces.getState().open || useInspect.getState().id !== null || useCohost.getState().open || useStockView.getState().open) return true
  if (guiding(useGuide.getState().step) || hud.matches('.first-hold, .first-reveal, .settle-pre, .settle-on')) return true
  return hud.querySelector(OPEN) !== null
}

/**
 * After IDLE_MS with no pointer move, press, scroll or key, the HUD gets `data-idle` and index.css dims the chrome;
 * the next move takes it off at once. Jack's nudge and the tags over the house are not chrome and stay lit. Never under an open tray, card or popover, during the first seconds or the guide,
 * while the night is paused, on a touch screen, or with reduced motion.
 */
export function useIdleChrome(hud: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!matches(HOVERS) || matches(REDUCED)) return
    let last = performance.now()
    const wake = () => {
      last = performance.now()
      const el = hud.current
      if (el?.dataset.idle) delete el.dataset.idle
    }
    const id = window.setInterval(() => {
      const el = hud.current
      if (!el || el.dataset.idle) return
      if (performance.now() - last < IDLE_MS) return
      if (busy(el)) last = performance.now() - IDLE_MS + 1500
      else el.dataset.idle = '1'
    }, 500)
    const opts = { capture: true, passive: true } as const
    const events = ['pointermove', 'pointerdown', 'wheel', 'keydown'] as const
    for (const e of events) window.addEventListener(e, wake, opts)
    return () => {
      window.clearInterval(id)
      for (const e of events) window.removeEventListener(e, wake, opts)
      wake()
    }
  }, [hud])
}
