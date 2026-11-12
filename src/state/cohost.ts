// Jack the co-host's store: the panel's messages, the nudge, and the only place his actions run.
// STUB (spec cohost-jack task 1): canned replies so the panel can be built; task 2.4 replaces the insides and keeps the interface.
import { create } from 'zustand'
import type { CohostMessage, CohostState } from '../cohost/types'

let nextId = 1
const GREETING = 'Evening! I ran your night twice while you were picking candles. What shall we carve up?'
const STARTERS = ["What's wrong with my night?", 'What can I buy with what is left?', 'Plan the night for me'] as const

const patch = (list: CohostMessage[], id: number, p: Partial<CohostMessage>) => list.map((m) => (m.id === id ? { ...m, ...p } : m))

export const useCohost = create<CohostState>((set, get) => ({
  open: false,
  setOpen: (open) =>
    set((s) => ({
      open,
      nudge: open ? null : s.nudge,
      messages: open && !s.messages.length ? [{ id: nextId++, from: 'jack', text: GREETING }] : s.messages,
    })),
  messages: [],
  busy: false,
  nudge: { text: 'Psst. Your drinks line backs up at 9 pm.', ask: 'Want the fix?', question: 'What is the fix for the drinks line?' },
  dismissNudge: () => set({ nudge: null }),
  starters: STARTERS,
  ask: async (question) => {
    if (get().busy || !question.trim()) return
    const pending = nextId++
    set((s) => ({ busy: true, messages: [...s.messages, { id: nextId++, from: 'host' as const, text: question.trim() }, { id: pending, from: 'jack' as const, text: '', pending: true }].slice(-30) }))
    await new Promise((r) => setTimeout(r, 700))
    set((s) => ({
      busy: false,
      messages: patch(s.messages, pending, {
        pending: false,
        text: 'The drinks line. By 9:10 pm nine guests are waiting. A second table by the back fence splits it.',
        card: { rows: [{ art: 'drinks', name: 'Second drinks table', sub: 'by the back fence', amount: '$0' }], button: 'Add the drinks table', undoable: true },
        state: 'offered',
      }),
    }))
  },
  act: (id) => set((s) => ({ messages: [...patch(s.messages, id, { state: 'done' }), { id: nextId++, from: 'jack' as const, text: 'Done. Gourd riddance.' }].slice(-30) })),
  undo: (id) => set((s) => ({ messages: patch(s.messages, id, { state: 'offered' }) })),
}))
