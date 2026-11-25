// Every Accepted_Door of a Sample_Layout: an interior door that `arrange` shuts and `cutOff` says costs the default
// night nothing. The same needs list `scripts/sim-props.mjs` builds (the script itself is not touched).
import { arrange, doorKey, isInteriorDoor } from '../../src/layout/arrange'
import { alongWall, siteOf } from '../../src/layout/derive'
import type { Layout, Opening, Wall } from '../../src/layout/types'
import { eventSpotOf, foodTablesOf } from '../../src/sim/places'
import { cutOff, type Need } from '../../src/sim/reach'
import { defaultEvents } from '../../src/sim/types'

export interface AcceptedDoor {
  layout: Layout
  wall: Wall
  opening: Opening
  key: string
  /** the layout with this one door shut */
  shut: Layout
  /** the door's opening in plan space: the cell that must read as blocked */
  at: [number, number]
}

/** what the default night needs a guest to reach, as the host's door check lists it */
function defaultNeeds(layout: Layout): Need[] {
  const site = siteOf(layout)
  const food = foodTablesOf(layout, [])[0]
  const needs: Need[] = [
    { label: 'the drinks table', x: site.drinks.x, y: site.drinks.y },
    { label: 'the food table', x: food.x, y: food.y },
    { label: 'the reaper', x: site.attraction.x, y: site.attraction.y },
  ]
  for (const event of defaultEvents()) {
    const at = eventSpotOf(event, layout, site.attraction, [])
    if (!needs.some((need) => Math.hypot(need.x - at.x, need.y - at.y) < 0.5)) {
      needs.push({ label: `the ${event.label.toLowerCase()}`, x: at.x, y: at.y })
    }
  }
  for (const zone of site.zones) {
    if (zone.kind === 'lawn') needs.push({ label: zone.y < 0 ? 'the back yard' : 'the front yard', x: zone.x, y: zone.y, w: zone.w, d: zone.d })
  }
  return needs
}

export function acceptedDoorsOf(layouts: readonly Layout[]): AcceptedDoor[] {
  const out: AcceptedDoor[] = []
  for (const layout of layouts) {
    for (const wall of layout.walls) {
      for (const opening of wall.openings ?? []) {
        if (!isInteriorDoor(wall, opening)) continue
        const key = doorKey(wall, opening)
        const shut = arrange(layout, { doorsShut: [key] })
        if (cutOff(layout, shut, defaultNeeds(shut)).length) continue
        out.push({ layout, wall, opening, key, shut, at: alongWall(wall, opening.at) })
      }
    }
  }
  return out
}
