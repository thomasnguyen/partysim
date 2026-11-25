// Plan_Ops: an edit hands back a new plan and leaves the one it was given alone.
import * as fc from 'fast-check'
import { describe, expect } from 'vitest'
import { planFromLayout } from '../../src/editor/compile'
import { edgeGroup, deleteBlocker, mergeCandidates } from '../../src/editor/ops'
import { levelRooms, planSegments } from '../../src/editor/geom'
import { layouts } from '../../src/layout/samples'
import { applyEdit, planEdits } from '../shared/arbitraries'
import { property } from '../shared/fcConfig'

const sampleId = fc.constantFrom(...layouts.map((l) => l.id))

/** freezes every object and array under `v`, so a write to the input throws in strict mode instead of passing quietly */
function deepFreeze<T>(v: T): T {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) {
    Object.freeze(v)
    for (const k of Object.keys(v)) deepFreeze((v as Record<string, unknown>)[k])
  }
  return v
}

describe('Plan_Ops', () => {
  property(
    'property: Plan_Ops — an edit never mutates the plan it was given',
    fc.property(sampleId, planEdits, (id, edits) => {
      let plan = planFromLayout(layouts.find((l) => l.id === id)!)
      for (const [i, e] of edits.entries()) {
        const given = deepFreeze(structuredClone(plan))
        const before = structuredClone(plan)
        // the read-only ops see the same plan; one wall and one room stand in for the rest
        const seg = planSegments(levelRooms(given, 0), 0)[0]
        edgeGroup(given, seg)
        mergeCandidates(given, given.rooms[0].id)
        deleteBlocker(given, given.rooms[0].id)
        const next = applyEdit(given, e)
        expect(given, `${id} edit ${i} (${e.op}) changed its input`).toStrictEqual(before)
        plan = structuredClone(next)
      }
    }),
  )
})
