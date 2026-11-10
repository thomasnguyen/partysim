// Which haunted photo the lightbox (ui/PhotoPreview.tsx) has open, and on which look.
import { create } from 'zustand'
import { exposeDev } from '../dev'
import type { LookId } from '../shop/looks'
import type { PhotoRoom } from './manifest'

/** Which photo preview is open. Tiny on purpose: anything on the site can call openPreview('front'). */
interface PreviewState {
  room: PhotoRoom | null
  look: LookId | null
  open: (room: PhotoRoom, look?: LookId | null) => void
  setLook: (look: LookId) => void
  close: () => void
}

export const usePreview = create<PreviewState>((set) => ({
  room: null,
  look: null,
  open: (room, look = null) => set({ room, look }),
  setLook: (look) => set({ look }),
  close: () => set({ room: null, look: null }),
}))

export const openPreview = (roomKind: PhotoRoom, lookId?: LookId | null) => usePreview.getState().open(roomKind, lookId)

exposeDev('__preview', usePreview)
