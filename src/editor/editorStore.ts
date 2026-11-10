// Editor-only state: the working plan, its history, selection and tool.
import { create } from 'zustand'
import type { HousePlan, PlanProblem } from '../layout/plan'
import type { Layout } from '../layout/types'
import type { Underlay } from '../state/readPlan'
import { compilePlan } from './compile'

export type Selection = { kind: 'room' | 'opening'; id: string } | null
/** trace: dragging on the sheet moves the tracing paper, not a wall */
export type Tool = 'select' | 'addDoor' | 'trace'

/** the picture under the plan and how the owner has nudged it: a shift in plan metres and a scale about its centre */
export interface Trace {
  underlay: Underlay
  opacity: number
  shift: { x: number; y: number }
  scale: number
  shown: boolean
  /** one honest line about where the picture came from and why it is paper and not a plan */
  note: string | null
}

const HISTORY = 100
const TRACE_OPACITY = 0.55

/** an underlay made from a dropped file is a blob URL; data URLs and bundled files have nothing to release */
export const releaseUnderlay = (src: string) => {
  if (src.startsWith('blob:')) URL.revokeObjectURL(src)
}

interface EditorState {
  /** the plan being edited; null while the editor is closed */
  working: HousePlan | null
  /** what the editor opened with; previews only start once the plan differs from it */
  seed: HousePlan | null
  past: HousePlan[]
  future: HousePlan[]
  selection: Selection
  tool: Tool
  level: number
  problems: PlanProblem[]
  /** the working plan compiled, problems or not (the plan view draws its yard from it); null while closed */
  layout: Layout | null
  /** the compiled layout of the latest plan with no fatal problems */
  lastGoodLayout: Layout | null
  /** the problem the owner clicked, outlined in the plan */
  flagged: { roomId?: string; openingId?: string } | null
  /** the owner's own ticks on the "What we guessed" list; editor-only, never saved */
  struck: Record<number, boolean>
  /** a one-line message from the last action that could not be done */
  notice: string | null
  /** the uploaded floor-plan picture laid under the sheet; outlives open/close, so it is there when the owner comes back */
  trace: Trace | null

  open: (plan: HousePlan) => void
  /** lay a picture under the plan (or take it away); the note is the one line the panel says about it */
  setTrace: (underlay: Underlay | null, note?: string | null) => void
  nudgeTrace: (patch: Partial<Pick<Trace, 'opacity' | 'shift' | 'scale' | 'shown'>>) => void
  /** forget the session, so the next open never renders (or previews) a stale plan */
  close: () => void
  /** a finished edit: one history step */
  commit: (next: HousePlan) => void
  /** an edit in progress (drag, typing): no history step until `settle` */
  preview: (next: HousePlan) => void
  /** close an in-progress edit that started from `start` */
  settle: (start: HousePlan) => void
  undo: () => void
  redo: () => void
  select: (s: Selection) => void
  setTool: (t: Tool) => void
  setLevel: (l: number) => void
  flag: (f: EditorState['flagged']) => void
  toggleStruck: (i: number) => void
  say: (m: string | null) => void
}

const compiled = (plan: HousePlan, prev: Layout | null) => {
  const c = compilePlan(plan)
  return { problems: c.problems, layout: c.layout, lastGoodLayout: c.problems.some((p) => p.fatal) ? prev : c.layout }
}

/** drop a selection whose target the edit removed */
const keepSelection = (s: Selection, plan: HousePlan): Selection =>
  !s ? null : (s.kind === 'room' ? plan.rooms : plan.openings).some((x) => x.id === s.id) ? s : null

export const useEditor = create<EditorState>((set, get) => {
  const show = (working: HousePlan, extra: Partial<EditorState> = {}) =>
    set((s) => ({ working, ...compiled(working, s.lastGoodLayout), selection: keepSelection(s.selection, working), ...extra }))
  return {
    working: null,
    seed: null,
    past: [],
    future: [],
    selection: null,
    tool: 'select',
    level: 0,
    problems: [],
    layout: null,
    lastGoodLayout: null,
    flagged: null,
    struck: {},
    notice: null,
    trace: null,

    setTrace: (underlay, note = null) =>
      set((s) => {
        // the picture being replaced held a blob URL: let the browser have the memory back
        const old = s.trace?.underlay.src
        if (old && old !== underlay?.src) releaseUnderlay(old)
        return {
          trace: underlay ? { underlay, opacity: s.trace?.opacity ?? TRACE_OPACITY, shift: { x: 0, y: 0 }, scale: 1, shown: true, note } : null,
          tool: s.tool === 'trace' ? 'select' : s.tool,
        }
      }),
    nudgeTrace: (patch) => set((s) => (s.trace ? { trace: { ...s.trace, ...patch } } : {})),

    open: (plan) => {
      set({
        working: plan,
        seed: plan,
        past: [],
        future: [],
        selection: null,
        tool: get().trace ? 'trace' : 'select',
        level: 0,
        ...compiled(plan, null),
        flagged: null,
        struck: {},
        notice: null,
      })
    },
    close: () => set({ working: null, seed: null, layout: null }),
    commit: (next) => {
      const { working, past } = get()
      if (!working || next === working) return
      show(next, { past: [...past, working].slice(-HISTORY), future: [], notice: null })
    },
    preview: (next) => {
      if (next !== get().working) show(next)
    },
    settle: (start) => {
      const { working, past } = get()
      if (working && start !== working) set({ past: [...past, start].slice(-HISTORY), future: [] })
    },
    undo: () => {
      const { past, future, working } = get()
      if (!working || !past.length) return
      show(past[past.length - 1], { past: past.slice(0, -1), future: [working, ...future], notice: null })
    },
    redo: () => {
      const { past, future, working } = get()
      if (!working || !future.length) return
      show(future[0], { past: [...past, working], future: future.slice(1), notice: null })
    },
    select: (selection) => set({ selection, flagged: null }),
    setTool: (tool) => set({ tool, notice: null }),
    setLevel: (level) => set({ level, selection: null, flagged: null }),
    flag: (flagged) => set({ flagged }),
    toggleStruck: (i) => set((s) => ({ struck: { ...s.struck, [i]: !s.struck[i] } })),
    say: (notice) => set({ notice }),
  }
})

/** the open plan, for the panel's children: they only mount while one is open (Editor renders nothing until then) */
export function useWorking(): HousePlan {
  const plan = useEditor((s) => s.working)
  if (!plan) throw new Error('editor panel rendered with no plan open')
  return plan
}

/** the open plan compiled; set with the plan, so present whenever useWorking is */
export function useWorkingLayout(): Layout {
  const layout = useEditor((s) => s.layout)
  if (!layout) throw new Error('editor panel rendered with no plan open')
  return layout
}

/** the open plan outside render (event handlers); throws if the editor has closed under them */
export function workingPlan(): HousePlan {
  const plan = useEditor.getState().working
  if (!plan) throw new Error('no plan open in the editor')
  return plan
}
