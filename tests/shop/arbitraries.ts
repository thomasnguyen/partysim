// Generators for the shop area: a ShopState over a sample layout, and the decor cases (layout, level, food tables).
// Invented houses only (layout/samples.ts); nothing here names a person or a place.
import * as fc from 'fast-check'
import { layouts } from '../../src/layout/samples'
import { siteOf } from '../../src/layout/derive'
import type { Layout, PlacedProp, PlacedYardProp, PropKind, YardPropKind } from '../../src/layout/types'
import { foodPlaceable } from '../../src/sim/places'
import { GAME_RULES } from '../../src/sim/games'
import { fromPreset, PRESET_IDS, type Cue, type PartyEvent, type PresetId, type ScareKind } from '../../src/sim/types'
import type { ShopState } from '../../src/shop/catalog'
import type { DecorLevel } from '../../src/shop/decorPlan'
import { LOOKS, type LookId, type YardSide } from '../../src/shop/looks'

const layoutArb = fc.constantFrom(...layouts)

/** a failure prints the layout's id, not its walls: a counterexample stays a few lines long */
const printed = <T extends object>(v: T): T => Object.defineProperty(v, fc.toStringMethod, { value: () => JSON.stringify(v, (k, x: unknown) => (k === 'layout' ? (x as Layout).id : x)) })
const lookIdArb = fc.constantFrom<LookId>(...LOOKS.map((l) => l.id))

const PROP_KINDS: PropKind[] = ['pumpkin', 'candle', 'ghost', 'fog']
const YARD_KINDS: YardPropKind[] = ['pathlights', 'fogmachine', 'speaker', 'bar', 'food']
const SCARES: ScareKind[] = ['flicker', 'slam', 'fog']

/** a point on the site, to the centimetre: the yard and the house, so props land indoors and out */
const sitePoint = (layout: Layout) => {
  const s = siteOf(layout)
  return fc.tuple(fc.integer({ min: Math.round(s.x * 100), max: Math.round((s.x + s.w) * 100) }), fc.integer({ min: Math.round(s.y * 100), max: Math.round((s.y + s.d) * 100) })).map(([x, y]) => [x / 100, y / 100] as const)
}

const propsOf = (layout: Layout): fc.Arbitrary<PlacedProp[]> =>
  fc
    .array(fc.record({ kind: fc.constantFrom(...PROP_KINDS), room: fc.nat(layout.rooms.length - 1), at: sitePoint(layout) }), { maxLength: 8 })
    .map((a) => a.map((p, i) => ({ id: `prop-${i}`, kind: p.kind, roomId: layout.rooms[p.room].id, x: p.at[0], y: p.at[1], seed: 0.5 })))

const yardPropsOf = (layout: Layout): fc.Arbitrary<PlacedYardProp[]> =>
  fc
    .array(
      fc.record({
        kind: fc.constantFrom(...YARD_KINDS),
        at: sitePoint(layout),
        yaw: fc.constantFrom(0, Math.PI / 2, Math.PI, -Math.PI / 2),
        // metres of run: a path-light line is as short as one stake or as long as the whole yard
        length: fc.option(fc.integer({ min: 1, max: 40 }), { nil: undefined }),
      }),
      { maxLength: 6 },
    )
    .map((a) => a.map((p, i): PlacedYardProp => ({ id: `yard-${i}`, kind: p.kind, x: p.at[0], y: p.at[1], yaw: p.yaw, length: p.kind === 'pathlights' ? p.length : undefined, seed: 0.5 })))

/** a game with one of its own twists, or no twist: the supplies on the list follow both */
const eventArb = fc.record({ preset: fc.constantFrom<PresetId>(...PRESET_IDS), at: fc.integer({ min: 0, max: 300 }), twist: fc.nat(3) })

const eventsArb = fc.array(eventArb, { maxLength: 6 }).map((a): PartyEvent[] =>
  a.map((e, i) => {
    const ev = fromPreset(e.preset, `ev-${i}`, e.at)
    const twists = GAME_RULES[e.preset]?.twists ?? []
    // twist index past the list means no twist, so the plain game is drawn as often as any one twist
    return e.twist < twists.length ? { ...ev, twist: twists[e.twist].id } : ev
  }),
)

const cuesOf = (layout: Layout): fc.Arbitrary<Cue[]> =>
  fc
    .array(fc.record({ scare: fc.constantFrom(...SCARES), room: fc.option(fc.nat(layout.rooms.length - 1), { nil: null }), at: sitePoint(layout), minute: fc.integer({ min: 0, max: 300 }) }), { maxLength: 4 })
    .map((a) => a.map((c, i): Cue => ({ id: `cue-${i}`, kind: 'scare', at: c.minute, scare: c.scare, x: c.at[0], y: c.at[1], roomId: c.room === null ? null : layout.rooms[c.room].id, door: null })))

/** props, yard props, a look (or none), events and cues over one sample layout */
export const shopState: fc.Arbitrary<ShopState> = layoutArb.chain((layout) =>
  fc.record({ props: propsOf(layout), yardProps: yardPropsOf(layout), lookId: fc.option(lookIdArb, { nil: null }), events: eventsArb, cues: cuesOf(layout) }).map((s) => printed({ ...s, layout })),
)

/** every sample layout under every look: the whole (small) space, so a look is not missed by chance */
export const layoutAndLook = fc.record({ layout: layoutArb, look: lookIdArb }).map(printed)

/** a speaker, a drinks table and a food table, the yard props no product prices */
export const unpricedYardProps: fc.Arbitrary<PlacedYardProp[]> = fc.array(
  fc.record({ kind: fc.constantFrom<YardPropKind>('speaker', 'bar', 'food'), x: fc.integer({ min: -5, max: 15 }), y: fc.integer({ min: -5, max: 15 }) }),
  { minLength: 1, maxLength: 4 },
).map((a) => a.map((p, i): PlacedYardProp => ({ id: `unpriced-${i}`, kind: p.kind, x: p.x, y: p.y, yaw: 0, seed: 0.5 })))

/** the points a food table may stand on in a layout (the sim's own rule), one per metre of the site */
const foodSpots = new Map<Layout, [number, number][]>()
const foodSpotsOf = (layout: Layout): [number, number][] => {
  let spots = foodSpots.get(layout)
  if (!spots) {
    const s = siteOf(layout)
    spots = []
    for (let y = Math.ceil(s.y); y <= s.y + s.d; y++) for (let x = Math.ceil(s.x); x <= s.x + s.w; x++) if (foodPlaceable(layout, x, y)) spots.push([x, y])
    foodSpots.set(layout, spots)
  }
  return spots
}

export interface DecorCase {
  layout: Layout
  level: DecorLevel
  /** none (the house's own food table), or up to three the host put out, where a food table can stand */
  food: PlacedYardProp[]
  look: LookId
  side: YardSide
  toy: PropKind
}

/** a decor case over `layoutPool`, with each table on one of `spotsOf(layout)` */
const decorCaseOf = (layoutPool: readonly Layout[], spotsOf: (layout: Layout) => [number, number][], levels: readonly DecorLevel[]): fc.Arbitrary<DecorCase> =>
  fc.constantFrom(...layoutPool).chain((layout) => {
    const spot = fc.constantFrom(...spotsOf(layout))
    const food = fc
      .array(fc.record({ spot, yaw: fc.constantFrom(0, Math.PI / 2, Math.PI, -Math.PI / 2) }), { maxLength: 3 })
      .map((a) => a.map((f, i): PlacedYardProp => ({ id: `food-${i}`, kind: 'food', x: f.spot[0], y: f.spot[1], yaw: f.yaw, seed: 0.5 })))
    return fc
      .record({ layout: fc.constant(layout), level: fc.constantFrom(...levels), food, look: lookIdArb, side: fc.constantFrom<YardSide>('front', 'back'), toy: fc.constantFrom(...PROP_KINDS) })
      .map(printed)
  })

/** the spots a table may stand on, the front yard counted twice: the decor stands there */
const anywhere = (layout: Layout): [number, number][] => {
  const all = foodSpotsOf(layout)
  return [...all, ...all.filter(([, y]) => y > layout.depth)]
}
const inFront = (layout: Layout): [number, number][] => foodSpotsOf(layout).filter(([, y]) => y > layout.depth)
const inCourt = (layout: Layout): [number, number][] => {
  const courts = siteOf(layout).zones.filter((z) => z.kind === 'court')
  return foodSpotsOf(layout).filter(([x, y]) => courts.some((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d))
}

/** a layout, a decor level and the food tables the host put out (none: the house's own) */
export const decorCase: fc.Arbitrary<DecorCase> = decorCaseOf(layouts, anywhere, [0, 1, 2, 3])

/** the same, aimed at the harvest corner: level 1 and up, every table on the front yard */
export const frontDecorCase: fc.Arbitrary<DecorCase> = decorCaseOf(layouts, inFront, [1, 2, 3])

/** a house with a court (Lantern Court), with every table standing in the courtyard */
export const courtDecorCase: fc.Arbitrary<DecorCase> = decorCaseOf(layouts.filter((l) => inCourt(l).length > 0), inCourt, [0, 1, 2, 3])
