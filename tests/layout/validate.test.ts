// validateLayout: the three sample houses are clean, and each single defect is named by its own code.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { wallLength } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import type { Layout } from '../../src/layout/types'
import { validateLayout, type LayoutProblemCode } from '../../src/layout/validate'
import { assertProperty } from '../shared/fcConfig'

// ids, not layouts: a failure prints the counterexample, and a whole layout is pages of JSON
const sampleId = fc.constantFrom(...layouts.map((l) => l.id))
const sampleOf = (id: string): Layout => layouts.find((l) => l.id === id)!

/** a deep copy a test may edit without touching the shared sample */
const copyOf = (l: Layout): Layout => structuredClone(l)

const codesOf = (l: Layout): LayoutProblemCode[] => validateLayout(l).map((p) => p.code)

/** every opening of a layout as [wall index, opening index] */
const openingsOf = (l: Layout): [number, number][] =>
  l.walls.flatMap((w, wi) => (w.openings ?? []).map((_, oi): [number, number] => [wi, oi]))

/** the numbers a defect may use: which room or opening (0..1), how far (0..1), which end */
interface Draw {
  pick: number
  gap: number
  atStart: boolean
}

interface Defect {
  code: LayoutProblemCode
  /** applies one defect to a copy of the layout, using the generated numbers */
  apply: (l: Layout, draw: Draw) => void
}

/** an index into a list, from a 0..1 draw */
const at = <T>(xs: readonly T[], frac: number): T => xs[Math.min(xs.length - 1, Math.floor(frac * xs.length))]

const unit = fc.double({ min: 0, max: 0.999, noNaN: true })
const draw = fc.record({ pick: unit, gap: unit, atStart: fc.boolean() })

const DEFECTS: Defect[] = [
  {
    code: 'many-front-doors',
    apply: (l, { pick }) => {
      const [wi, oi] = at(openingsOf(l).filter(([a, b]) => !l.walls[a].openings![b].front), pick)
      l.walls[wi].openings![oi].front = true
    },
  },
  {
    code: 'no-front-door',
    apply: (l) => {
      for (const w of l.walls) for (const o of w.openings ?? []) delete o.front
    },
  },
  {
    code: 'no-back-door',
    apply: (l) => {
      for (const w of l.walls) for (const o of w.openings ?? []) delete o.back
    },
  },
  {
    code: 'rooms-overlap',
    apply: (l, { pick }) => {
      // a second room on top of an existing one
      const r = at(l.rooms, pick)
      l.rooms.push({ ...r, id: 'ghost-copy' })
    },
  },
  {
    code: 'room-outside-footprint',
    apply: (l, { pick }) => {
      const r = at(l.rooms, pick)
      r.w = l.width - r.x + 0.5
    },
  },
  {
    code: 'opening-near-wall-end',
    apply: (l, { pick, gap, atStart }) => {
      const [wi, oi] = at(openingsOf(l), pick)
      const w = l.walls[wi]
      const o = w.openings![oi]
      // the opening's edge lands 0 to 0.29 m from one end (0.3 m or more is allowed)
      const margin = gap * 0.29
      o.at = atStart ? o.width / 2 + margin : wallLength(w) - o.width / 2 - margin
    },
  },
]

describe('validateLayout', () => {
  for (const l of layouts) {
    it(`finds nothing wrong with the sample ${l.id}`, () => {
      expect(validateLayout(l)).toEqual([])
    })
  }

  it('property: validateLayout — every sample layout validates clean', () => {
    assertProperty(
      'property: validateLayout — every sample layout validates clean',
      fc.property(sampleId, (id) => {
        expect(validateLayout(sampleOf(id))).toEqual([])
      }),
    )
  })

  // one property per defect, so each gets its own full run of cases
  for (const defect of DEFECTS) {
    const title = `property: validateLayout — a single defect gets its matching code (${defect.code})`
    it(title, () => {
      assertProperty(
        title,
        fc.property(sampleId, draw, (id, d) => {
          const l = sampleOf(id)
          const broken = copyOf(l)
          defect.apply(broken, d)
          expect(codesOf(broken), `${l.id} with ${defect.code}`).toContain(defect.code)
          // the source sample is untouched, so every later run starts clean
          expect(codesOf(l)).toEqual([])
        }),
      )
    })
  }
})
