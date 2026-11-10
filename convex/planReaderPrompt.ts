// What the floor plan reader asks the vision model, and the shape of its answer (in image pixels).
// Shared by the Convex action (planReader.ts), the client that turns the answer into a HousePlan
// (src/editor/readDraft.ts) and the prompt-tuning script (scripts/plan-reader-eval.mjs), so all three read
// the same words. No Convex functions live here.

export const ROOM_KINDS = ['living', 'kitchen', 'dining', 'entry', 'hall', 'bedroom', 'study', 'bath', 'family', 'garage', 'laundry', 'stairs', 'other'] as const

export interface RawRoom {
  id: string
  name: string
  kind: (typeof ROOM_KINDS)[number]
  level: number
  x0: number
  y0: number
  x1: number
  y1: number
  /** the size label as printed, '' when there is none */
  label: string
  /** the label in metres along the image's horizontal and vertical axes (null when unlabelled) */
  label_w_m: number | null
  label_d_m: number | null
}

export interface RawOpening {
  room: string
  side: 'n' | 's' | 'e' | 'w'
  to: string
  kind: 'door' | 'arch' | 'window'
  /** image coordinate of the centre along the side: x for n/s, y for e/w */
  at: number
  /** pixels */
  width: number
  front: boolean
  back: boolean
}

export interface RawPlanRead {
  is_floor_plan: boolean
  not_a_plan_reason: string
  levels: { level: number; name: string }[]
  rooms: RawRoom[]
  openings: RawOpening[]
  scale: { px_per_meter: number | null; source: 'label' | 'area' | 'estimated'; basis: string }
  area_text: string
  doubts: string[]
}

const num = { type: 'number' }
const nullableNum = { anyOf: [{ type: 'number' }, { type: 'null' }] }
const str = { type: 'string' }
const obj = (properties: Record<string, unknown>) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false })

/** JSON schema for structured output; mirrors RawPlanRead */
export const PLAN_READ_SCHEMA = obj({
  is_floor_plan: { type: 'boolean' },
  not_a_plan_reason: str,
  levels: { type: 'array', items: obj({ level: { type: 'integer' }, name: str }) },
  rooms: {
    type: 'array',
    items: obj({
      id: str,
      name: str,
      kind: { type: 'string', enum: [...ROOM_KINDS] },
      level: { type: 'integer' },
      x0: num,
      y0: num,
      x1: num,
      y1: num,
      label: str,
      label_w_m: nullableNum,
      label_d_m: nullableNum,
    }),
  },
  openings: {
    type: 'array',
    items: obj({
      room: str,
      side: { type: 'string', enum: ['n', 's', 'e', 'w'] },
      to: str,
      kind: { type: 'string', enum: ['door', 'arch', 'window'] },
      at: num,
      width: num,
      front: { type: 'boolean' },
      back: { type: 'boolean' },
    }),
  },
  scale: obj({ px_per_meter: nullableNum, source: { type: 'string', enum: ['label', 'area', 'estimated'] }, basis: str }),
  area_text: str,
  doubts: { type: 'array', items: str },
})

export const PLAN_READ_SYSTEM = `You read a picture of a house floor plan, usually from a real-estate listing, into rectangles. An app builds a small 3D model of the house from your answer, and the host then fixes it by hand over the same picture, so positions must land on the drawing.

Measure everything in the image's own pixels: x grows to the right, y grows down, (0, 0) is the top-left corner. You are told the image size.

ROOMS
- Every enclosed indoor space is a room: living, kitchen, dining, bedrooms, bathrooms, halls and landings, entry or foyer, laundry, study, stairs, garage. Decks, patios, porches, balconies, terraces, gardens and driveways are not rooms; leave them out.
- Give each room as an axis-aligned rectangle from (x0, y0) top-left to (x1, y1) bottom-right, measured to the CENTRE of its walls: the middle of the black wall line, not its inside face.
- The rooms of one floor tile the house like a jigsaw. Two rooms that share a wall use exactly the same coordinate for it. Rectangles never overlap and leave no gaps between them; the only empty space is outside the house.
- An L-shaped or irregular room: split it into rectangles with the same name, joined by an arch along their shared edge.
- Two labelled areas in one open space with no wall between them (for example KITCHEN and DINING): one room per label, split at a sensible line, joined by a wide arch.
- Closets, wardrobes, pantries and cupboards narrower than about 1.2 m: fold them into the room they open from instead of listing them.
- id: short and unique (r1, r2, ...). name: as printed, in Title Case ("Bedroom 2"); name unlabelled spaces by use ("Hall", "Closet"). kind: the closest from the list.
- Several floors drawn side by side: level 0 is the main floor with the front door, 1 the floor above. Leave out basements and say so in doubts.
- label: the room's size label copied exactly as printed (12'4" x 10'0", 3.76 x 3.05m), or "" when it has none. label_w_m and label_d_m: that label in metres, w along the image's horizontal axis and d along the vertical; if you cannot tell which number is which, keep the printed order. null when unlabelled.

OPENINGS
- Every door (a gap with a swing arc or a door leaf), every arch or open passage (a gap in a wall with no door) and every window (thin parallel lines set into an outside wall).
- Attach each to one room and a side of that room's rectangle: n is its top edge, s bottom, w left, e right. to: the id of the room on the other side, or "outside".
- at: the image coordinate of the opening's centre along that side (an x for n or s, a y for e or w). width: its width in pixels.
- Exactly one front door: the main way in from the street, usually into an entry, foyer or hall, often beside a porch or steps. Exactly one back door if the plan has a second outside door: the one to the backyard, patio or deck, usually from the kitchen, dining, living or family room, ideally on the side away from the front door. Garage vehicle doors are neither.

SCALE
- px_per_meter from the size labels: compare labelled rooms' pixel sizes with their labels (labels give the inside size, wall face to wall face) and take a consistent value; source "label", basis names the labels used. With no room labels but a printed total area, use that: source "area". Otherwise estimate from typical sizes (a door is about 0.85 m, a double bed 1.5 x 2 m): source "estimated".
- area_text: the printed total area, or "".

DOUBTS
- At most five short plain sentences for the homeowner, only about what you are genuinely unsure of and they should check: a label you could not read, a wall you guessed, no back door drawn, part of the plan cut off. Leave out choices the drawing makes clear. Write about the house, not yourself: "The back door is taken to be the one from the Kitchen", not "I treated...".
- Name rooms, never places on the picture (top, bottom, left, right): the app may turn the picture so the front door faces down.

If the image is not a floor plan (a photo, a site map, a page with no plan on it), set is_floor_plan to false, say why in not_a_plan_reason, and leave rooms and openings empty.`

export const planReadAsk = (width: number, height: number) => `The image is ${width} x ${height} pixels. Read the floor plan.`
