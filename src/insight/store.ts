// The crowd-flow insight's tiny store: the heatmap toggle and the latest sentence.
// Heatmap.tsx (inside the Canvas) re-runs analyze() every 2 s while `show` is on; anything may call it on demand.
import { create } from 'zustand'
import { exposeDev } from '../dev'
import { simFrame } from '../sim/host'
import { useToy } from '../state/store'
import { analyze as analyzeField, EVEN, lastDebug, type Hot, type InsightAction, type InsightResult } from './analyze'
import { heat } from './field'

export interface InsightState {
  /** heatmap visible (fades over --dur-base) */
  show: boolean
  setShow: (on: boolean) => void
  toggle: () => void
  sentence: string
  /** named place of the worst jam, or null when the flow is even */
  place: string | null
  /** party minute of the worst stretch (minutes after the start), or null */
  minute: number | null
  /** 0 = free-flowing, 1 = a hard jam */
  severity: number
  /** the five hottest spots on the picture, plan space */
  hot: Hot[]
  /** the advice as a tap: an action id and, for path lights, the run to place (addYardProp('pathlights', x, y, yaw, length)) */
  action: InsightAction
  /** recompute now from the live field; also stores and returns the result */
  analyze: () => InsightResult
  /** vibe score (0–100) at the moment the fix was tapped, or null */
  beforeScore: number | null
  /** vibe score at the same minute after replay, or null */
  afterScore: number | null
  /** party minute where the fix was applied, or null */
  fixMinute: number | null
  /** capture the before state when the fix is tapped */
  captureBefore: (score: number, minute: number) => void
  /** clear the decision beat state */
  clearDecision: () => void
}

export const useInsight = create<InsightState>((set) => ({
  show: false,
  setShow: (on) => set({ show: on }),
  toggle: () => set((s) => ({ show: !s.show })),
  ...EVEN,
  analyze: () => {
    const r = analyzeField(simFrame.world, useToy.getState().party.startMin)
    set({ sentence: r.sentence, place: r.place, minute: r.minute, severity: r.severity, hot: r.hot, action: r.action })
    return r
  },
  beforeScore: null,
  afterScore: null,
  fixMinute: null,
  captureBefore: (score, minute) => set({ beforeScore: score, afterScore: null, fixMinute: minute }),
  clearDecision: () => set({ beforeScore: null, afterScore: null, fixMinute: null }),
}))

exposeDev('__insight', useInsight)
exposeDev('__insightDebug', lastDebug)
exposeDev('__heat', heat)
