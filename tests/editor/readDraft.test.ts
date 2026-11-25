// draftFromRead: whatever a vision model says about a picture, the reader answers and the compiler can read the plan.
import * as fc from 'fast-check'
import { describe, expect } from 'vitest'
import { compilePlan } from '../../src/editor/compile'
import { draftFromRead } from '../../src/editor/readDraft'
import { knownBug, property } from '../shared/fcConfig'

// the reader's two inputs, typed from the function itself: tests cannot import from convex/
type Read = Parameters<typeof draftFromRead>[0]
type Pixels = Parameters<typeof draftFromRead>[1]
type RawRoom = Read['rooms'][number]
type RawOpening = Read['openings'][number]

const KINDS = ['living', 'kitchen', 'dining', 'entry', 'hall', 'bedroom', 'study', 'bath', 'family', 'garage', 'laundry', 'stairs', 'other'] as const
// invented names, and ones that mean nothing to the reader
const NAMES = ['Boot room', 'Reading nook', 'Pantry', 'Sun porch', 'Lantern hall', 'Sewing room', '', 'Room 7?', 'ZZZ']
// unique ids, a repeat of one, and none at all
const IDS = ['r1', 'r2', 'r3', 'r4', 'r5', 'r1', '', 'r 6!']

const SIDES = ['n', 's', 'e', 'w'] as const

/** a picture as a short description, so a failing case prints a line and not 16 000 bytes */
interface Look {
  width: number
  height: number
  look: 'blank' | 'dark' | 'noise'
  seed: number
}

/** 1x1 to 64x64: blank paper, solid dark, or noise */
const looks: fc.Arbitrary<Look> = fc.record({
  width: fc.integer({ min: 1, max: 64 }),
  height: fc.integer({ min: 1, max: 64 }),
  look: fc.constantFrom('blank', 'dark', 'noise'),
  seed: fc.integer({ min: 1, max: 2 ** 31 - 1 }),
})

/** the RGBA bytes of a Look; noise is a seeded xorshift, so the same description is the same picture */
function pixelsOf({ width, height, look, seed }: Look): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  let x = seed
  for (let i = 0; i < data.length; i++) {
    if (look === 'noise') {
      x ^= x << 13
      x ^= x >>> 17
      x ^= x << 5
      data[i] = x & 255
    } else data[i] = look === 'blank' || i % 4 === 3 ? 255 : 0
  }
  return { width, height, data }
}

/** a coordinate along a picture side of `size` pixels: inside it, on its edge, or well outside */
const along = (size: number): fc.Arbitrary<number> => fc.integer({ min: -Math.ceil(size * 0.3), max: Math.ceil(size * 1.3) })

const room = (px: Look): fc.Arbitrary<RawRoom> =>
  fc.record({
    id: fc.constantFrom(...IDS),
    name: fc.constantFrom(...NAMES),
    kind: fc.constantFrom(...KINDS),
    // 0 is the ground floor; the others are floors the reader does not keep
    level: fc.constantFrom(0, 0, 0, 1, 1, -1, 2, 5),
    // x0 may exceed x1 (reversed), equal it (zero area), or lie outside the picture
    x0: along(px.width),
    y0: along(px.height),
    x1: along(px.width),
    y1: along(px.height),
    label: fc.constantFrom('', '12 x 14', 'garbled'),
    label_w_m: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
    label_d_m: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
  })

const opening = (px: Look): fc.Arbitrary<RawOpening> =>
  fc.record({
    // a room that may not exist, and a `to` that may not either
    room: fc.constantFrom(...IDS, 'nowhere'),
    side: fc.constantFrom(...SIDES),
    to: fc.constantFrom(...IDS, 'outside', 'nowhere'),
    kind: fc.constantFrom('door' as const, 'arch' as const, 'window' as const),
    at: along(Math.max(px.width, px.height)),
    width: fc.integer({ min: 0, max: 40 }),
    front: fc.boolean(),
    back: fc.boolean(),
  })

const read = (px: Look): fc.Arbitrary<Read> =>
  fc.record({
    is_floor_plan: fc.boolean(),
    not_a_plan_reason: fc.constantFrom('', 'a photo of a cat'),
    levels: fc.constant([]),
    rooms: fc.array(room(px), { maxLength: 8 }),
    openings: fc.array(opening(px), { maxLength: 10 }),
    scale: fc.record({
      px_per_meter: fc.option(fc.integer({ min: 0, max: 80 }), { nil: null }),
      source: fc.constantFrom('label' as const, 'area' as const, 'estimated' as const),
      basis: fc.constantFrom('', '1,450 sq ft', 'about 130 m2'),
    }),
    area_text: fc.constantFrom('', '1,450 sq ft', '0 sq ft'),
    doubts: fc.array(fc.constantFrom('', 'the scale is a guess', 'the west wall is faint'), { maxLength: 3 }),
  })

const readAndLook = looks.chain((px) => read(px).map((r): [Read, Look] => [r, px]))

const describeRead = ([raw, look]: [Read, Look]) => `${look.width}x${look.height} ${look.look}, ${raw.rooms.length} rooms, ${raw.openings.length} openings`

describe('draftFromRead', () => {
  property(
    'property: draftFromRead — a read plan never breaks the reader or the compiler',
    fc.property(readAndLook, (input) => {
      const [raw, look] = input
      const draft = draftFromRead(raw, pixelsOf(look))
      const at = describeRead(input)
      expect([0, 1, 2, 3], `${at}: turns ${draft.turns}`).toContain(draft.turns)
      expect(Array.isArray(draft.doubts) && draft.doubts.every((d) => typeof d === 'string'), `${at}: doubts`).toBe(true)
      expect(() => compilePlan(draft.plan), `${at}: compilePlan`).not.toThrow()
    }),
  )

  // Fails when a printed area is the only scale and the ink swallows the room (the area branch of scaleOf in
  // readDraft.ts divides by zero): see tasks.md, task 4.4. It needs a fix task that tasks.md does not have yet.
  knownBug(
    'a fix to the area scale in readDraft.ts (no task yet)',
    'property: draftFromRead — a read plan has a finite, positive scale',
    fc.property(readAndLook, (input) => {
      const draft = draftFromRead(input[0], pixelsOf(input[1]))
      expect(Number.isFinite(draft.pxPerMeter) && draft.pxPerMeter > 0, `${describeRead(input)}: pxPerMeter ${draft.pxPerMeter}`).toBe(true)
    }),
  )
})
