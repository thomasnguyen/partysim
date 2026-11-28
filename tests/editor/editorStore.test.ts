// useEditor's history: commit, undo and redo, driven in Node against a model of what each should leave behind.
import * as fc from 'fast-check'
import { afterEach, describe, expect } from 'vitest'
import { planFromLayout } from '../../src/editor/compile'
import { useEditor } from '../../src/editor/editorStore'
import type { HousePlan } from '../../src/layout/plan'
import { layouts } from '../../src/layout/samples'
import { applyEdit, planEdit, type Edit } from '../shared/arbitraries'
import { property } from '../shared/fcConfig'

const sampleId = fc.constantFrom(...layouts.map((l) => l.id))

type Step = { do: 'commit'; edit: Edit } | { do: 'undo' } | { do: 'redo' }

/** a run of commits, undos and redos; each commit is one edit, so a commit is usually a real change */
const steps: fc.Arbitrary<Step[]> = fc.array(
  fc.oneof(
    { weight: 4, arbitrary: planEdit.map((edit): Step => ({ do: 'commit', edit })) },
    { weight: 3, arbitrary: fc.constant<Step>({ do: 'undo' }) },
    { weight: 3, arbitrary: fc.constant<Step>({ do: 'redo' }) },
  ),
  { minLength: 0, maxLength: 20, size: 'max' },
)

const store = () => useEditor.getState()

describe('useEditor history', () => {
  // the store is a module singleton: close it so no run leaves a plan open for the next
  afterEach(() => store().close())

  property(
    'property: useEditor — undo and redo round-trip commits and do nothing at the ends',
    fc.property(sampleId, steps, (id, run) => {
      const start = planFromLayout(layouts.find((l) => l.id === id)!)
      store().open(start)
      // the model: what the past and the future should hold, kept as plain arrays of whole plans
      const past: HousePlan[] = []
      let future: HousePlan[] = []
      let working = start
      for (const [i, s] of run.entries()) {
        const at = `${id} step ${i} (${s.do})`
        if (s.do === 'commit') {
          const next = applyEdit(working, s.edit)
          store().commit(next)
          if (next !== working) {
            past.push(working)
            future = []
            working = next
          }
        } else if (s.do === 'undo') {
          const had = past.length > 0
          store().undo()
          if (had) {
            future.unshift(working)
            working = past.pop()!
          }
        } else {
          const had = future.length > 0
          store().redo()
          if (had) {
            past.push(working)
            working = future.shift()!
          }
        }
        const now = store()
        expect(now.working, `${at}: the working plan`).toStrictEqual(working)
        expect(now.past, `${at}: the past`).toStrictEqual(past)
        expect(now.future, `${at}: the future`).toStrictEqual(future)
      }
    }),
  )
})
