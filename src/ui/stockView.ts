// Whether the host's stock check dashboard is open over the plan stage (opened from the shop sheet's "Check stock" chip).
import { create } from 'zustand'

export const useStockView = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}))
