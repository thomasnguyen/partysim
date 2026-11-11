// Whether the setup sheet is open over the host's HUD (the `?sheet=1` boot shows it with no HUD at all).
import { create } from 'zustand'

export const useSheet = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({ open: false, setOpen: (open) => set({ open }) }))

/** `?sheet=1` boots straight into the setup sheet */
export const isSheetBoot = () => typeof location !== 'undefined' && new URLSearchParams(location.search).get('sheet') === '1'
