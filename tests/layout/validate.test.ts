// validateLayout: the three sample houses are clean, and each single defect is named by its own code.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { wallLength } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import type { Layout } from '../../src/layout/types'
import { validateLayout, type LayoutProblemCode } from '../../src/layout/validate'
import { property } from '../shared/fcConfig'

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

/** an opening whose wall has room for it 0.3 m to 0.4 m from either end, so a clean draw can sit at both ends */
const roomyOpenings = (l: Layout): [number, number][] =>
  openingsOf(l).filter(([wi, oi]) => wallLength(l.walls[wi]) >= l.walls[wi].openings![oi].width + 0.9)

describe('validateLayout', () => {
  for (const l of layouts) {
    it(`finds nothing wrong with the sample ${l.id}`, () => {
      expect(validateLayout(l)).toEqual([])
    })
  }

  property(
    'property: validateLayout — every sample layout validates clean',
    fc.property(sampleId, (id) => {
      expect(validateLayout(sampleOf(id))).toEqual([])
    }),
  )

  // one property per defect, so each gets its own full run of cases
  for (const defect of DEFECTS) {
    property(
      `property: validateLayout — a single defect gets its matching code (${defect.code})`,
      fc.property(sampleId, draw, (id, d) => {
        const l = sampleOf(id)
        const broken = copyOf(l)
        defect.apply(broken, d)
        expect(codesOf(broken), `${l.id} with ${defect.code}`).toContain(defect.code)
        // the source sample is untouched, so every later run starts clean
        expect(codesOf(l)).toEqual([])
      }),
    )
  }
  // the other side of the 0.3 m rule: a limit raised to 0.4 m must fail here, not slip through
  property(
    'property: validateLayout — an opening 0.3 m or more from a wall end is not flagged (opening-near-wall-end)',
    fc.property(sampleId, draw, (id, { pick, gap, atStart }) => {
      const l = sampleOf(id)
      const candidates = roomyOpenings(l)
      expect(candidates.length, `${l.id} has an opening with room to move`).toBeGreaterThan(0)
      const [wi, oi] = at(candidates, pick)
      const edited = copyOf(l)
      const w = edited.walls[wi]
      const o = w.openings![oi]
      // 0.3 m to 0.4 m clear; the 1e-9 keeps float error in `at - width / 2` from landing under 0.3
      const margin = 0.3 + 1e-9 + gap * 0.1
      o.at = atStart ? o.width / 2 + margin : wallLength(w) - o.width / 2 - margin
      expect(codesOf(edited), `${l.id} wall ${w.id} opening ${oi} ${margin.toFixed(3)} m from ${atStart ? 'start' : 'end'}`).not.toContain(
        'opening-near-wall-end',
      )
    }),
  )

  // task 5.1: a side walled by two collinear walls counts, a side with a gap between them does not
  describe('a room side made of two collinear walls', () => {
    /** cottage with the first whole north wall of a room cut in two, the second starting `gap` after the first ends */
    const cutNorth = (gap: number): { layout: Layout; roomId: string } => {
      const layout = copyOf(sampleOf('cottage'))
      for (const r of layout.rooms) {
        const wi = layout.walls.findIndex(
          (w) => w.from[1] === w.to[1] && Math.abs(w.from[1] - r.y) < 0.3 && Math.min(w.from[0], w.to[0]) <= r.x && Math.max(w.from[0], w.to[0]) >= r.x + r.w,
        )
        if (wi < 0) continue
        const w = layout.walls[wi]
        const mid = r.x + r.w / 2
        const first = { ...w, id: `${w.id}-a`, from: [Math.min(w.from[0], w.to[0]), w.from[1]] as [number, number], to: [mid - gap / 2, w.to[1]] as [number, number], openings: [] }
        const second = { ...w, id: `${w.id}-b`, from: [mid + gap / 2, w.from[1]] as [number, number], to: [Math.max(w.from[0], w.to[0]), w.to[1]] as [number, number], openings: [] }
        layout.walls.splice(wi, 1, first, second)
        return { layout, roomId: r.id }
      }
      throw new Error('no room with a whole north wall')
    }
    const missing = (l: Layout, roomId: string) => validateLayout(l).some((p) => p.code === 'room-missing-wall' && p.roomId === roomId)

    it('is walled when the two walls overlap', () => {
      const { layout, roomId } = cutNorth(-0.2)
      expect(missing(layout, roomId)).toBe(false)
    })

    it('is missing a wall when the two leave a gap between them', () => {
      const { layout, roomId } = cutNorth(0.5)
      expect(missing(layout, roomId)).toBe(true)
    })

    // the review's finding 1: a door on one half of a split side opens the room, though no wall of that side spans it
    it('has an opening when its only door sits on one half of the split side', () => {
      const { layout, roomId } = cutNorth(-0.2)
      const r = layout.rooms.find((room) => room.id === roomId)!
      for (const w of layout.walls) w.openings = []
      const noOpening = (l: Layout) => validateLayout(l).some((p) => p.code === 'room-no-opening' && p.roomId === roomId)
      expect(noOpening(layout), 'with no door the room has no opening').toBe(true)

      const half = layout.walls.find((w) => w.id.endsWith('-a') && Math.abs(w.from[1] - r.y) < 0.3 && w.from[0] <= r.x)!
      const doorAt = r.x + r.w / 4 - half.from[0] // the middle of the half from r.x to the cut
      half.openings = [{ kind: 'door', at: doorAt, width: 0.9 }]
      expect(Math.max(half.from[0], half.to[0]), 'the half does not span the whole side').toBeLessThan(r.x + r.w)
      expect(noOpening(layout), 'the door on the first half opens the room').toBe(false)
    })

    it('is missing a wall when a side has none at all', () => {
      const { layout, roomId } = cutNorth(0)
      const r = layout.rooms.find((room) => room.id === roomId)!
      layout.walls = layout.walls.filter((w) => !(w.from[1] === w.to[1] && Math.abs(w.from[1] - r.y) < 0.3 && Math.max(w.from[0], w.to[0]) > r.x && Math.min(w.from[0], w.to[0]) < r.x + r.w))
      expect(missing(layout, roomId)).toBe(true)
    })
  })
})
