// Ground height in world units for a plan point, so walkers stand on floors, steps and lawn.
import type { Layout } from '../layout/types'
import { courtStepsOf, openingPoint, siteOf, streetYOf } from '../layout/derive'
import { EXTERIOR_GROW, FLOOR_Y, STREET_Y, YARD_Y } from '../layout/heights'

/** the plinth extends this far beyond the house footprint */
export const PLINTH_MARGIN = EXTERIOR_GROW + 0.42
/** the steps rectangle in front of a door, in plan metres: half width and depth outward */
export const STEPS_HALF_W = 1.0
export const STEPS_DEPTH = 1.4

export function groundY(layout: Layout, x: number, y: number): number {
  const W = layout.width
  const D = layout.depth
  const inFootprint = x >= 0 && x <= W && y >= 0 && y <= D
  if (inFootprint) return FLOOR_Y
  // front steps ramp down from the floor to the yard
  const f = openingPoint(layout, 'front')
  if (f && Math.abs(x - f[0]) <= STEPS_HALF_W && y > D && y <= D + STEPS_DEPTH) {
    const t = (y - D) / STEPS_DEPTH
    return FLOOR_Y + (YARD_Y - FLOOR_Y) * t
  }
  const b = openingPoint(layout, 'back')
  if (b && Math.abs(x - b[0]) <= STEPS_HALF_W && y < 0 && y >= -STEPS_DEPTH) {
    const t = -y / STEPS_DEPTH
    return FLOOR_Y + (YARD_Y - FLOOR_Y) * t
  }
  // a court open to the yard steps down to it across its open side
  for (const s of courtStepsOf(layout)) {
    if (x < s.x0 || x > s.x1) continue
    const out = s.side === 'back' ? -y : y - D
    if (out > 0 && out <= STEPS_DEPTH) return FLOOR_Y + (YARD_Y - FLOOR_Y) * (out / STEPS_DEPTH)
  }
  // the plinth ring itself is not walkable; anything that ends up on it stands on the plinth
  if (x >= -PLINTH_MARGIN && x <= W + PLINTH_MARGIN && y >= -PLINTH_MARGIN && y <= D + PLINTH_MARGIN) return FLOOR_Y
  return y >= streetYOf(siteOf(layout)) ? STREET_Y : YARD_Y
}
