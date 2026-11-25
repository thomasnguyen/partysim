// arrange: a door the host shuts for the night is a wall to the walk grid.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { layouts } from '../../src/layout/samples'
import { siteNav } from '../../src/sim/siteNav'
import { acceptedDoorsOf } from './acceptedDoors'
import { assertProperty } from '../shared/fcConfig'

const ACCEPTED = acceptedDoorsOf(layouts)

describe('arrange', () => {
  it('has at least one Accepted_Door across the sample layouts, so the door checks never pass over nothing', () => {
    expect(ACCEPTED.length).toBeGreaterThan(0)
  })

  it('property: arrange — an accepted shut door is a wall', () => {
    expect(ACCEPTED.length).toBeGreaterThan(0)
    assertProperty(
      'property: arrange — an accepted shut door is a wall',
      // the index is what a failure prints; the door itself is a whole layout
      fc.property(fc.integer({ min: 0, max: ACCEPTED.length - 1 }), (i) => {
        const door = ACCEPTED[i]
        const [x, y] = door.at
        expect(siteNav(door.shut).grid.isBlocked(x, y), `${door.layout.id} ${door.key} at ${x.toFixed(2)},${y.toFixed(2)}`).toBe(true)
      }),
    )
  })
})
