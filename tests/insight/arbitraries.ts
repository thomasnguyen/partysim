// A stepped World for `analyze`: a Sample_Layout's night with generated yard props and room lights, stepped the way
// the host's SimDriver steps it (one `accumulate` per `step`), because `analyze` reads nothing but the heat field.
import * as fc from 'fast-check'
import { siteOf } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import type { Layout, PlacedYardProp, RoomLight } from '../../src/layout/types'
import { accumulate } from '../../src/insight/field'
import { resolveEvents } from '../../src/sim/places'
import { defaultEvents, MAX_GUESTS, type World } from '../../src/sim/types'
import { createWorld } from '../../src/sim/world'

/** a party minute is 30 fixed steps (STEP_DT is 1/30 s and the party clock runs one minute per second) */
const STEPS_PER_MINUTE = 30

/** the night the host's SimDriver sets up: the default events, the reaper where the site puts it */
export function newNight(layout: Layout, seed: number, target: number, yardProps: readonly PlacedYardProp[] = [], roomLights: Record<string, { light: RoomLight }> = {}): World {
  const site = siteOf(layout)
  const world = createWorld(layout, seed, target, resolveEvents(defaultEvents(), layout, site.attraction, yardProps), [], yardProps, roomLights)
  world.setAttraction(site.attraction.x, site.attraction.y, site.attraction.yaw)
  return world
}

/** steps `world` to party minute `minute`, feeding the flow field every step as the live app does */
export function stepTo(world: World, minute: number): void {
  while (world.minute < minute) {
    for (let s = 0; s < STEPS_PER_MINUTE; s++) {
      world.step()
      accumulate(world)
    }
  }
}

/** a room's light, drawn so a dark room (what `analyze` reads for its third kind of advice) is common */
const light = fc.constantFrom<RoomLight>('dark', 'dark', 'cozy', 'bright')

/** where a yard prop could go: a fraction across one lawn zone of the site, so the spot is always on the grass */
const lawnSpot = fc.record({ zone: fc.integer({ min: 0, max: 9 }), fx: fc.double({ min: 0.1, max: 0.9, noNaN: true }), fy: fc.double({ min: 0.1, max: 0.9, noNaN: true }) })

/** a night to read: which house, seed and crowd, how many speakers (the `loud` advice needs one), room lights and minutes in */
export interface NightSpec {
  layout: number
  seed: number
  target: number
  speakers: { zone: number; fx: number; fy: number }[]
  /** one light per room, wrapped if the house has fewer rooms */
  lights: RoomLight[]
  minute: number
}

export const nightSpec: fc.Arbitrary<NightSpec> = fc.noShrink(fc.record({
  layout: fc.integer({ min: 0, max: layouts.length - 1 }),
  seed: fc.integer({ min: 1, max: 1_000_000 }),
  target: fc.integer({ min: 10, max: MAX_GUESTS }),
  speakers: fc.array(lawnSpot, { minLength: 0, maxLength: 2 }),
  lights: fc.array(light, { minLength: 1, maxLength: 12 }),
  // past the party's own length the guests have gone home, so the range stops where the crowd does
  minute: fc.integer({ min: 1, max: 240 }),
  // every shrink candidate replays a whole night (up to 7,200 steps), so a failure would not finish shrinking inside the
  // test timeout; the spec is a handful of numbers, so the unshrunk counterexample is already short to read and replay
}))

/** the world a spec describes, stepped to its minute */
export function steppedNight(spec: NightSpec): World {
  const layout = layouts[spec.layout]
  const lawns = siteOf(layout).zones.filter((z) => z.kind === 'lawn')
  const yardProps: PlacedYardProp[] = []
  if (lawns.length > 0) {
    spec.speakers.forEach((s, i) => {
      const z = lawns[s.zone % lawns.length]
      yardProps.push({ id: `speaker-${i}`, kind: 'speaker', x: z.x + z.w * s.fx, y: z.y + z.d * s.fy, yaw: 0, seed: i + 1 })
    })
  }
  const roomLights: Record<string, { light: RoomLight }> = {}
  layout.rooms.forEach((r, i) => {
    roomLights[r.id] = { light: spec.lights[i % spec.lights.length] }
  })
  const world = newNight(layout, spec.seed, spec.target, yardProps, roomLights)
  stepTo(world, spec.minute)
  return world
}
