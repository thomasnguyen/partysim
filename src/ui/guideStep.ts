// The first-visit guide's step, so the first-seconds hold (firstSeconds.ts) waits for it instead of its own timer.
import { create } from 'zustand'
import { exposeDev } from '../dev'

/**
 * off: not started (or not wanted). arrive: the guests walk up. jump: a title card ("Later that night") covers a cut to the snag.
 * fix: paused on the snag, its one-tap fix offered (and replaying once tapped). fixed: the replay landed.
 * try: the planner is up; once the visitor pauses, a small card offers three things to try, and doing any one closes it.
 * over: done.
 */
export type GuideStep = 'off' | 'arrive' | 'jump' | 'fix' | 'fixed' | 'try' | 'over'

/** `cutTo`: the party minute the cut is heading for, which its title card names */
export const useGuide = create<{ step: GuideStep; cutTo: number | null }>(() => ({ step: 'off', cutTo: null }))

/** the steps the first-seconds hold waits on */
export const guiding = (step: GuideStep) => step === 'arrive' || step === 'jump' || step === 'fix' || step === 'fixed'

exposeDev('__guide', useGuide)
