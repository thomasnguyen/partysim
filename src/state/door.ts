// The guest's front door: closed until the tap, swinging for SWING_MS, then open. Lives in state/ so the scene can read it.
import { create } from 'zustand'
import { exposeDev } from '../dev'

export type DoorPhase = 'closed' | 'opening' | 'open'

/** how long the leaf takes to swing, in ms; the trailer starts a little before it ends */
export const SWING_MS = 900

interface DoorState {
  phase: DoorPhase
  /** performance.now() at the tap; 0 while closed */
  openedAt: number
  /** the first tap starts the swing (or cuts straight to open when reduced); later taps do nothing */
  open: (reduced: boolean) => void
  /** the swing has finished */
  settle: () => void
}

export const useDoor = create<DoorState>((set, get) => ({
  phase: 'closed',
  openedAt: 0,
  open: (reduced) => {
    if (get().phase !== 'closed') return
    set({ phase: reduced ? 'open' : 'opening', openedAt: performance.now() })
  },
  settle: () => {
    if (get().phase === 'opening') set({ phase: 'open' })
  },
}))

exposeDev('__door', useDoor)
