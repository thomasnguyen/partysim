// compilePlan: any edited plan compiles to something, and a compile with no fatal problem is a layout that validates.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { compilePlan, planFromLayout } from '../../src/editor/compile'
import { levelOf } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import { validateLayout } from '../../src/layout/validate'
import { applyEdits, planEdits } from '../shared/arbitraries'
import { property } from '../shared/fcConfig'

const sampleId = fc.constantFrom(...layouts.map((l) => l.id))
const editedPlan = (id: string, edits: Parameters<typeof applyEdits>[1]) => applyEdits(planFromLayout(layouts.find((l) => l.id === id)!), edits)

describe('compilePlan', () => {
  property(
    'property: compilePlan — an edited plan always compiles, whatever its problems',
    fc.property(sampleId, planEdits, (id, edits) => {
      const compiled = compilePlan(editedPlan(id, edits))
      expect(compiled.layout, `${id} compiled to a layout`).toBeDefined()
      expect(Array.isArray(compiled.problems)).toBe(true)
    }),
  )

  // the case the requirements name: the sample house itself, no edits (found by Property 12, fixed in task 5.1)
  it('compilePlan on lanterncourt as drawn reports no fatal problem and validateLayout agrees', () => {
    const { layout, problems } = compilePlan(planFromLayout(layouts.find((l) => l.id === 'lanterncourt')!))
    expect(problems.filter((p) => p.fatal)).toEqual([])
    expect(validateLayout(levelOf(layout, 0)).map((p) => `${p.code} ${p.roomId}`)).toEqual([])
  })

  // What this can and cannot see. compilePlan reports whatever validateLayout reports, except what it exempts on
  // purpose (the garage's missing opening; `REPORTED_ABOVE` in compile.ts), so this fails only when compile exempts
  // something new, or validate reports a code compile does not pass on. It cannot see validate over-reporting: compile
  // then turns that into a fatal problem and `fc.pre` skips the plan. The lanterncourt example above and the
  // split-side unit tests in tests/layout/validate.test.ts are what pin the validate fix of task 5.1.
  property(
    'property: compilePlan — a compile with no fatal problem validates clean',
    fc.property(sampleId, planEdits, (id, edits) => {
      const { layout, problems } = compilePlan(editedPlan(id, edits))
      fc.pre(!problems.some((p) => p.fatal))
      // the ground storey is what the sim and the scene read, and what compilePlan itself validates
      const ground = levelOf(layout, 0)
      // a garage is entered by its roll-up door, a feature and not an opening in a wall, so compilePlan lets it
      // have none (it skips the garage in its reach check too); validateLayout's rule is for rooms guests walk through
      const garages = new Set(ground.rooms.filter((r) => r.kind === 'garage').map((r) => r.id))
      const found = validateLayout(ground)
        .filter((p) => !(p.code === 'room-no-opening' && p.roomId && garages.has(p.roomId)))
        .map((p) => `${p.code}${p.roomId ? ` ${p.roomId}` : ''}`)
      expect(found, `${id} compiled with no fatal problem`).toEqual([])
    }),
  )
})
