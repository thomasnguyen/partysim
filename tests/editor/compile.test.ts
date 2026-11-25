// compilePlan: any edited plan compiles to something, and a compile with no fatal problem is a layout that validates.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { compilePlan, planFromLayout } from '../../src/editor/compile'
import { levelOf } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import { validateLayout } from '../../src/layout/validate'
import { applyEdits, planEdits } from '../shared/arbitraries'
import { knownBug, property } from '../shared/fcConfig'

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

  // the case the requirements name: the sample house itself, no edits. Fails until task 5.1; then this becomes a plain `it`.
  it.fails('compilePlan on lanterncourt as drawn reports no fatal problem and validateLayout agrees [fails until task 5.1]', () => {
    const { layout, problems } = compilePlan(planFromLayout(layouts.find((l) => l.id === 'lanterncourt')!))
    expect(problems.filter((p) => p.fatal)).toEqual([])
    expect(validateLayout(levelOf(layout, 0)).map((p) => `${p.code} ${p.roomId}`)).toEqual([])
  })

  // Fails with the three samples and any edits: see tasks.md, task 4.5. Task 5.1 fixes it; then this becomes `property`.
  knownBug(
    'task 5.1',
    'property: compilePlan — a compile with no fatal problem validates clean',
    fc.property(sampleId, planEdits, (id, edits) => {
      const { layout, problems } = compilePlan(editedPlan(id, edits))
      fc.pre(!problems.some((p) => p.fatal))
      // the ground storey is what the sim and the scene read, and what compilePlan itself validates
      const found = validateLayout(levelOf(layout, 0)).map((p) => `${p.code}${p.roomId ? ` ${p.roomId}` : ''}`)
      expect(found, `${id} compiled with no fatal problem`).toEqual([])
    }),
  )
})
