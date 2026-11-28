// arrange: a door the host shuts for the night is a wall to the walk grid.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { isInteriorDoor } from '../../src/layout/arrange'
import { layouts } from '../../src/layout/samples'
import type { Layout, Opening, Wall } from '../../src/layout/types'
import { siteNav } from '../../src/sim/siteNav'
import { acceptedDoorsOf } from './acceptedDoors'
import { property } from '../shared/fcConfig'

const ACCEPTED = acceptedDoorsOf(layouts)

describe('arrange', () => {
  it('has at least one Accepted_Door across the sample layouts, so the door checks never pass over nothing', () => {
    expect(ACCEPTED.length).toBeGreaterThan(0)
  })

  it('isInteriorDoor is true only for a door in an inside wall that is not the front door', () => {
    const find = (layoutId: string, wallId: string, kind: Opening['kind'], front = false): [Wall, Opening] => {
      const l: Layout = layouts.find((x) => x.id === layoutId)!
      const wall = l.walls.find((w) => w.id === wallId)!
      const opening = wall.openings!.find((o) => o.kind === kind && !!o.front === front)!
      return [wall, opening]
    }
    expect(isInteriorDoor(...find('cottage', 'mid-x', 'door'))).toBe(true)
    // the back door is a door and not the front one, but its wall is an outside wall
    expect(isInteriorDoor(...find('cottage', 'n', 'door'))).toBe(false)
    expect(isInteriorDoor(...find('cottage', 's', 'door', true))).toBe(false)
    expect(isInteriorDoor(...find('cottage', 'mid-x', 'arch'))).toBe(false)
    expect(isInteriorDoor(...find('cottage', 'n', 'window'))).toBe(false)
  })

  property(
    'property: arrange — an accepted shut door is a wall',
    // the index is what a failure prints; the door itself is a whole layout
    fc.property(fc.integer({ min: 0, max: ACCEPTED.length - 1 }), (i) => {
      const door = ACCEPTED[i]
      const [x, y] = door.at
      const where = `${door.layout.id} ${door.key} at ${x.toFixed(2)},${y.toFixed(2)}`
      expect(siteNav(door.shut).grid.isBlocked(x, y), `${where} shut`).toBe(true)
      // the same door with nothing shut is open ground, so blocking comes from the arrangement and not from the grid
      expect(siteNav(door.layout).grid.isBlocked(x, y), `${where} not shut`).toBe(false)
    }),
  )
})
