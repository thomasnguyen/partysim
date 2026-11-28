// createWorld: a night replays from its seed, never holds more guests than its cap, and keeps every guest on ground
// a guest can reach. Each property steps whole nights, so each passes a run count of its own.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { siteOf } from '../../src/layout/derive'
import { layouts } from '../../src/layout/samples'
import type { Layout } from '../../src/layout/types'
import { resolveEvents } from '../../src/sim/places'
import { siteNav } from '../../src/sim/siteNav'
import { defaultEvents, MAX_GUESTS, type World } from '../../src/sim/types'
import { createWorld } from '../../src/sim/world'
import { property } from '../shared/fcConfig'
import { acceptedDoorsOf } from '../layout/acceptedDoors'

/** a party minute is 30 fixed steps (STEP_DT is 1/30 s and the party clock runs one minute per second) */
const STEPS_PER_MINUTE = 30
const FINGERPRINT_MINUTES = [60, 120, 200]
const NIGHT_MINUTES = 200

/** the same set-up the host's night gets: the default events, the reaper where the site puts it */
function newNight(layout: Layout, seed: number, target: number): World {
  const site = siteOf(layout)
  const world = createWorld(layout, seed, target, resolveEvents(defaultEvents(), layout, site.attraction), [], [])
  world.setAttraction(site.attraction.x, site.attraction.y, site.attraction.yaw)
  return world
}

/** FNV-1a over every live guest's position (to 1e-4), state and mood, as scripts/sim-props.mjs reads a night; the count joins in */
function fingerprintOf(world: World, hash: number): number {
  const g = world.guests
  let h = Math.imul(hash ^ g.count, 16777619) >>> 0
  for (let i = 0; i < g.count; i++) {
    h = Math.imul(h ^ Math.round(g.x[i] * 1e4), 16777619) >>> 0
    h = Math.imul(h ^ Math.round(g.y[i] * 1e4), 16777619) >>> 0
    h = Math.imul(h ^ g.state[i], 16777619) >>> 0
    h = Math.imul(h ^ g.mood[i], 16777619) >>> 0
  }
  return h
}

/** the three fingerprints of a night, at minutes 60, 120 and 200 */
function fingerprintsOf(layout: Layout, seed: number, target: number): string[] {
  const world = newNight(layout, seed, target)
  const out: string[] = []
  let hash = 2166136261
  for (let minute = 1; minute <= NIGHT_MINUTES; minute++) {
    for (let s = 0; s < STEPS_PER_MINUTE; s++) world.step()
    if (FINGERPRINT_MINUTES.includes(minute)) {
      hash = fingerprintOf(world, hash)
      out.push(`${minute}:${hash.toString(16)}`)
    }
  }
  return out
}

/** a replay of 200 party minutes costs about 0.1 s, so 40 runs of each keeps the whole suite well under its minute */
const RUNS = 40

const layoutIndex = fc.integer({ min: 0, max: layouts.length - 1 })
const seed = fc.integer({ min: 1, max: 1_000_000 })

describe('createWorld', () => {
  it('gives a different night to a different seed, so the replay check compares something', () => {
    expect(fingerprintsOf(layouts[0], 7, 50)).not.toEqual(fingerprintsOf(layouts[0], 1031, 50))
  })

  property(
    'property: createWorld — the same seed replays the same night',
    fc.property(layoutIndex, seed, fc.integer({ min: 1, max: MAX_GUESTS }), (li, sd, target) => {
      const layout = layouts[li]
      expect(fingerprintsOf(layout, sd, target), `${layout.id} seed ${sd} target ${target}`).toEqual(fingerprintsOf(layout, sd, target))
    }),
    RUNS,
  )

  property(
    'property: createWorld — the guest count never passes its cap',
    // a target from nothing to well past the most the world holds
    fc.property(layoutIndex, seed, fc.integer({ min: 0, max: MAX_GUESTS + 40 }), (li, sd, target) => {
      const layout = layouts[li]
      const world = newNight(layout, sd, target)
      const cap = Math.min(target, MAX_GUESTS)
      let peak = 0
      for (let s = 0; s < NIGHT_MINUTES * STEPS_PER_MINUTE; s++) {
        world.step()
        peak = Math.max(peak, world.guests.count)
        if (world.guests.count > cap) expect.fail(`${layout.id} seed ${sd} target ${target}: ${world.guests.count} guests at step ${s}, cap ${cap}`)
      }
      // the cap is not met by an empty house: the party fills up to it
      expect(peak, `${layout.id} seed ${sd} target ${target}: the most guests at once`).toBe(cap)
    }),
    RUNS,
  )

  // every sample as it is, and every sample with one Accepted_Door shut
  const variants = [
    ...layouts.map((layout) => ({ label: `${layout.id}, no door shut`, layout })),
    ...acceptedDoorsOf(layouts).map((d) => ({ label: `${d.layout.id}, ${d.key} shut`, layout: d.shut })),
  ]
  const navs = variants.map((v) => siteNav(v.layout))

  /** steps one night and fails on the first guest that is out of bounds, on a blocked cell, or on ground the street cannot reach */
  const stepReachable = (vi: number, sd: number, target: number): void => {
    const { label, layout } = variants[vi]
    const nav = navs[vi]
    const world = newNight(layout, sd, target)
    const grid = world.grid
    for (let s = 0; s < NIGHT_MINUTES * STEPS_PER_MINUTE; s++) {
      world.step()
      const g = world.guests
      for (let i = 0; i < g.count; i++) {
        const col = grid.colOf(g.x[i])
        const row = grid.rowOf(g.y[i])
        const where = `${label}, seed ${sd}, target ${target}: guest ${i} at step ${s} (${g.x[i].toFixed(2)}, ${g.y[i].toFixed(2)})`
        if (!grid.inBounds(col, row)) expect.fail(`${where} is out of bounds`)
        if (grid.isBlocked(g.x[i], g.y[i])) expect.fail(`${where} is on a blocked cell`)
        if (!nav.reachable[grid.cellIndex(col, row)]) expect.fail(`${where} is on ground the street cannot reach`)
      }
    }
  }

  // 40 random draws miss about three of the 16 worlds, so every world is also stepped once with a fixed seed
  it('keeps guests on reachable ground in every one of the shut-door worlds, with one fixed night each', () => {
    expect(variants.length, 'a shut-door world exists beyond the unshut samples').toBeGreaterThan(layouts.length)
    for (let vi = 0; vi < variants.length; vi++) stepReachable(vi, 1031, 50)
  })

  property(
    'property: createWorld — guests never leave reachable ground',
    fc.property(fc.integer({ min: 0, max: variants.length - 1 }), seed, fc.integer({ min: 1, max: MAX_GUESTS }), stepReachable),
    RUNS,
  )
})
