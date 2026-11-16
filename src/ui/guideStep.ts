// The first-visit guide's step, so the first-seconds hold (firstSeconds.ts) waits for it instead of its own timer.
import { create } from 'zustand'
import { exposeDev } from '../dev'

/**
 * off: not started (or not wanted). arrive: the guests walk up. jump: the night fast-forwards to its snag.
 * fix: paused on the snag, its one-tap fix offered (and replaying once tapped). fixed: the replay landed, the invite is next.
 * over: done, or the visitor went their own way.
 */
export type GuideStep = 'off' | 'arrive' | 'jump' | 'fix' | 'fixed' | 'over'

export const useGuide = create<{ step: GuideStep }>(() => ({ step: 'off' }))

export const guiding = (step: GuideStep) => step !== 'off' && step !== 'over'

exposeDev('__guide', useGuide)
