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

/** a wall outline in pixels: a drawn room's rectangle */
type Box = [x0: number, y0: number, x1: number, y1: number]

/**
 * A picture as a short description, so a failing case prints a line and not 16 000 bytes. A 'plan' also lists the
 * rectangles whose outlines it draws as wall bands `thick` pixels wide.
 */
interface Look {
  width: number
  height: number
  look: 'blank' | 'dark' | 'noise' | 'plan'
  seed: number
  thick?: number
  boxes?: Box[]
}

/** 1x1 to 64x64: blank paper, solid dark, or noise */
const flatLooks: fc.Arbitrary<Look> = fc.record({
  width: fc.integer({ min: 1, max: 64 }),
  height: fc.integer({ min: 1, max: 64 }),
  look: fc.constantFrom('blank', 'dark', 'noise'),
  seed: fc.integer({ min: 1, max: 2 ** 31 - 1 }),
})

/** one drawn room: a corner inside the picture and a size, clipped to the picture */
const boxIn = (width: number, height: number): fc.Arbitrary<Box> =>
  fc
    .record({
      x0: fc.integer({ min: 0, max: width - 20 }),
      y0: fc.integer({ min: 0, max: height - 20 }),
      w: fc.integer({ min: 20, max: width }),
      h: fc.integer({ min: 20, max: height }),
    })
    .map(({ x0, y0, w, h }): Box => [x0, y0, Math.min(width, x0 + w), Math.min(height, y0 + h)])

/** a house the way a listing draws it: an outer box cut by 0 to 2 vertical and 0 to 2 horizontal walls into 1 to 9 rooms that share their walls */
const tiled = (width: number, height: number): fc.Arbitrary<Box[]> =>
  fc
    .record({
      cutsX: fc.array(fc.integer({ min: 25, max: 75 }), { maxLength: 2 }),
      cutsY: fc.array(fc.integer({ min: 25, max: 75 }), { maxLength: 2 }),
      margin: fc.integer({ min: 0, max: 8 }),
    })
    .map(({ cutsX, cutsY, margin }) => {
      const xs = [margin, ...cutsX.map((c) => Math.round((c * width) / 100)).sort((a, b) => a - b), width - margin]
      const ys = [margin, ...cutsY.map((c) => Math.round((c * height) / 100)).sort((a, b) => a - b), height - margin]
      const out: Box[] = []
      for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < xs.length; i++) if (xs[i + 1] - xs[i] >= 8 && ys[j + 1] - ys[j] >= 8) out.push([xs[i], ys[j], xs[i + 1], ys[j + 1]])
      return out
    })
    .filter((boxes) => boxes.length > 0)

/** 40x40 to 160x160 on white paper, 1 to 6 loose room outlines or a tiled house, drawn as wall bands of 1 to 4 pixels (outlines may overlap, so walls cross and double up) */
const planLooks: fc.Arbitrary<Look> = fc
  .record({ width: fc.integer({ min: 40, max: 160 }), height: fc.integer({ min: 40, max: 160 }) })
  .chain(({ width, height }) =>
    fc.record({
      width: fc.constant(width),
      height: fc.constant(height),
      look: fc.constant('plan' as const),
      seed: fc.constant(1),
      thick: fc.integer({ min: 1, max: 4 }),
      boxes: fc.oneof(fc.array(boxIn(width, height), { minLength: 1, maxLength: 6 }), tiled(width, height)),
    }),
  )

/** the RGBA bytes of a Look; noise is a seeded xorshift, so the same description is the same picture */
function pixelsOf({ width, height, look, seed, thick = 0, boxes = [] }: Look): Pixels {
  const data = new Uint8ClampedArray(width * height * 4)
  let x = seed
  for (let i = 0; i < data.length; i++) {
    if (look === 'noise') {
      x ^= x << 13
      x ^= x >>> 17
      x ^= x << 5
      data[i] = x & 255
    } else data[i] = look === 'dark' && i % 4 !== 3 ? 0 : 255
  }
  // an outline: inside the rectangle and within `thick` pixels of one of its four sides
  for (const [x0, y0, x1, y1] of boxes)
    for (let py = y0; py < y1; py++)
      for (let px = x0; px < x1; px++)
        if (px < x0 + thick || px >= x1 - thick || py < y0 + thick || py >= y1 - thick) {
          const at = (py * width + px) * 4
          data[at] = data[at + 1] = data[at + 2] = 0
        }
  return { width, height, data }
}

/** a coordinate along a picture side of `size` pixels: inside it, on its edge, or well outside */
const along = (size: number): fc.Arbitrary<number> => fc.integer({ min: -Math.ceil(size * 0.3), max: Math.ceil(size * 1.3) })

/** where the reader says a room is: anywhere, or (on a drawn plan) boxed round one of the drawn rooms, a few pixels off */
const corners = (px: Look): fc.Arbitrary<Pick<RawRoom, 'x0' | 'y0' | 'x1' | 'y1'>> => {
  const anywhere = fc.record({ x0: along(px.width), y0: along(px.height), x1: along(px.width), y1: along(px.height) })
  const boxes = px.boxes ?? []
  if (!boxes.length) return anywhere
  const off = fc.integer({ min: -4, max: 4 })
  const onABox = fc.record({ box: fc.constantFrom(...boxes), a: off, b: off, c: off, d: off }).map(({ box: [x0, y0, x1, y1], a, b, c, d }) => ({ x0: x0 + a, y0: y0 + b, x1: x1 + c, y1: y1 + d }))
  return fc.oneof({ arbitrary: onABox, weight: 3 }, { arbitrary: anywhere, weight: 1 })
}

const room = (px: Look): fc.Arbitrary<RawRoom> =>
  fc.record({
    id: fc.constantFrom(...IDS),
    name: fc.constantFrom(...NAMES),
    kind: fc.constantFrom(...KINDS),
    // 0 is the ground floor; the others are floors the reader does not keep
    level: fc.constantFrom(0, 0, 0, 1, 1, -1, 2, 5),
    // x0 may exceed x1 (reversed), equal it (zero area), or lie outside the picture
    corners: corners(px),
    label: fc.constantFrom('', '12 x 14', 'garbled'),
    label_w_m: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
    label_d_m: fc.option(fc.integer({ min: 0, max: 20 }), { nil: null }),
  }).map(({ corners: c, ...rest }): RawRoom => ({ ...rest, ...c }))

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

/** a picture and a reading of it, over the pictures `looks` draws */
const readAndLook = (looks: fc.Arbitrary<Look>): fc.Arbitrary<[Read, Look]> => looks.chain((px) => read(px).map((r): [Read, Look] => [r, px]))

const describeRead = ([raw, look]: [Read, Look]) => `${look.width}x${look.height} ${look.look}${look.boxes ? ` ${look.boxes.length} outlines of ${look.thick} px` : ''}, ${raw.rooms.length} rooms, ${raw.openings.length} openings`

const NEVER_BREAKS = 'a read plan never breaks the reader or the compiler'
const SCALE = 'a read plan has a finite, positive scale'

/** Property 17 on one family of pictures */
const neverBreaks = (input: [Read, Look]) => {
  const [raw, look] = input
  const draft = draftFromRead(raw, pixelsOf(look))
  const at = describeRead(input)
  expect([0, 1, 2, 3], `${at}: turns ${draft.turns}`).toContain(draft.turns)
  expect(Array.isArray(draft.doubts) && draft.doubts.every((d) => typeof d === 'string'), `${at}: doubts`).toBe(true)
  expect(() => compilePlan(draft.plan), `${at}: compilePlan`).not.toThrow()
}

const finiteScale = (input: [Read, Look]) => {
  const draft = draftFromRead(input[0], pixelsOf(input[1]))
  expect(Number.isFinite(draft.pxPerMeter) && draft.pxPerMeter > 0, `${describeRead(input)}: pxPerMeter ${draft.pxPerMeter}`).toBe(true)
}

describe('draftFromRead', () => {
  // blank, solid dark and noise pictures, 1x1 to 64x64
  property(`property: draftFromRead — ${NEVER_BREAKS}`, fc.property(readAndLook(flatLooks), neverBreaks))
  property(`property: draftFromRead — ${SCALE}`, fc.property(readAndLook(flatLooks), finiteScale))

  // drawn plans (wall bands round the rooms), so the drawing's rooms and walls, the product path, run on most draws.
  // Bug: when the drawing has two or more rooms the reader did not name, `roomsFromDrawing` reads `read[...]` at
  // an extra room's index (src/editor/drawnRooms.ts:425); fixed by task 5.4, which turns both back into `property`
  knownBug('task 5.4', "reading 'level'", `property: draftFromRead — ${NEVER_BREAKS} (drawn plans)`, fc.property(readAndLook(planLooks), neverBreaks))
  knownBug('task 5.4', "reading 'level'", `property: draftFromRead — ${SCALE} (drawn plans)`, fc.property(readAndLook(planLooks), finiteScale))
})
