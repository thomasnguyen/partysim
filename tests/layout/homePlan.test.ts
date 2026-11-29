// The default house: Juniper House compiles with no fatal problem, keeps both yards, and holds a full party of
// guests through the night on ground they can reach.
import { describe, expect, it } from 'vitest'
import { compilePlan } from '../../src/editor/compile'
import { levelOf, siteOf } from '../../src/layout/derive'
import { HOME_PLAN, isHomePlan } from '../../src/layout/homePlan'
import { resolveEvents } from '../../src/sim/places'
import { defaultEvents, MAX_GUESTS } from '../../src/sim/types'
import { createWorld } from '../../src/sim/world'

describe('HOME_PLAN', () => {
  const { layout, problems } = compilePlan(HOME_PLAN)
  const ground = levelOf(layout, 0)

  it('compiles with no fatal problem', () => {
    expect(problems.filter((p) => p.fatal).map((p) => p.message)).toEqual([])
  })

  it('has a front yard, a backyard, a patio and a driveway to the garage door', () => {
    const site = siteOf(ground)
    const kinds = site.zones.map((z) => z.kind)
    expect(kinds).toContain('patio')
    expect(site.zones.some((z) => z.kind === 'lawn' && z.y < 0)).toBe(true)
    expect(site.zones.some((z) => z.kind === 'lawn' && z.y >= ground.depth)).toBe(true)
    expect(ground.features.some((f) => f.kind === 'garageDoor')).toBe(true)
  })

  it('keeps its drinks table on the back lawn, behind the house and clear of the fire pit', () => {
    const site = siteOf(ground)
    const lawn = site.zones.find((z) => z.id === 'back-lawn')
    expect(lawn).toBeDefined()
    const { x, y } = site.drinks
    expect(lawn && x > lawn.x && x < lawn.x + lawn.w && y > lawn.y && y < lawn.y + lawn.d).toBe(true)
    const pit = site.firePit
    expect(pit && Math.hypot(pit.x - x, pit.y - y)).toBeGreaterThan(2)
  })

  it('is the one plan the labels call a starter plan', () => {
    expect(isHomePlan(HOME_PLAN.id)).toBe(true)
    expect(isHomePlan('my-house')).toBe(false)
  })

  it('fits a full party: every guest arrives and the night runs', () => {
    const site = siteOf(ground)
    const world = createWorld(ground, 7, MAX_GUESTS, resolveEvents(defaultEvents(), ground, site.attraction), [], [])
    world.setAttraction(site.attraction.x, site.attraction.y, site.attraction.yaw)
    let most = 0
    for (let i = 0; i < 30 * 120; i++) {
      world.step()
      most = Math.max(most, world.guests.count)
    }
    expect(most).toBe(MAX_GUESTS)
  })
})
