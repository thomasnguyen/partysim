// How fast the host's night plays: 1x, 4x or 8x real time. scene/SimDriver.tsx reads it every frame.
import { create } from 'zustand'

type PlaySpeed = 1 | 4 | 8

interface PlaySpeedState {
  speed: PlaySpeed
  /** 1x -> 4x -> 8x -> 1x */
  cycle: () => void
}

const NEXT: Record<PlaySpeed, PlaySpeed> = { 1: 4, 4: 8, 8: 1 }

/** past the 6 steps 1x allows, a frame stops stepping once it has spent this many ms, so 4x and 8x never hitch */
export const FAST_STEP_BUDGET_MS = 8

export const usePlaySpeed = create<PlaySpeedState>((set) => ({
  speed: 1,
  cycle: () => set((s) => ({ speed: NEXT[s.speed] })),
}))
