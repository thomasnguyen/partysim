// Which guest the host is looking at (the guest card) and whether the crowd wears its moods (the mood lens).
// Guests are named by their stable id (spawn order), never by their slot, which shuffles as people go home.
import { create } from 'zustand'

/** what the lens paints: every guest in their mood's colour, or only the guests in one mood band or with one gripe */
export type Lens = 'all' | 'happy' | 'okay' | 'grumpy' | 'thirsty' | 'crowded' | 'bored' | 'loud' | 'hungry'

interface InspectState {
  /** the guest whose card is open, or null */
  id: number | null
  /** the guest under the pointer, or null */
  hover: number | null
  /** the rings on the ground under the guests (on while the Vibe readout is open; its rows narrow it), or null */
  lens: Lens | null
  open: (id: number | null) => void
  setHover: (id: number | null) => void
  setLens: (lens: Lens | null) => void
}

export const useInspect = create<InspectState>((set) => ({
  id: null,
  hover: null,
  lens: null,
  open: (id) => set({ id }),
  setHover: (hover) => set({ hover }),
  setLens: (lens) => set({ lens }),
}))
