// Dev-only sanity checks for Layout data (no CSG, pure geometry).
import type { Layout, Room, SiteZone, Wall } from './types'
import { courtAt, siteOf, wallLength, wallThickness } from './derive'

const pointInZone = (z: SiteZone, x: number, y: number) =>
  x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d

const pointOutsideFootprint = (l: Layout, x: number, y: number) => x < 0 || x > l.width || y < 0 || y > l.depth

const rectsOverlap = (a: Room, b: Room) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.d && a.y + a.d > b.y

const roomInsideFootprint = (l: Layout, r: Room) =>
  r.x >= 0 && r.y >= 0 && r.x + r.w <= l.width && r.y + r.d <= l.depth

/** does the room rectangle touch this wall's line (sharing an edge, within the room's span)?
 * the wall centre line sits half a thickness away from the room edge, so compare with that gap. */
const roomBorderedByWall = (r: Room, w: Wall): boolean => {
  const gap = wallThickness(w) / 2 + 0.02
  const vertical = Math.abs(w.from[0] - w.to[0]) < 1e-6
  const horizontal = Math.abs(w.from[1] - w.to[1]) < 1e-6
  if (vertical) {
    const wx = w.from[0]
    const y0 = Math.min(w.from[1], w.to[1])
    const y1 = Math.max(w.from[1], w.to[1])
    const touchesX = Math.abs(wx - r.x) < gap || Math.abs(wx - (r.x + r.w)) < gap
    return touchesX && y0 <= r.y + 1e-3 && y1 >= r.y + r.d - 1e-3
  }
  if (horizontal) {
    const wy = w.from[1]
    const x0 = Math.min(w.from[0], w.to[0])
    const x1 = Math.max(w.from[0], w.to[0])
    const touchesY = Math.abs(wy - r.y) < gap || Math.abs(wy - (r.y + r.d)) < gap
    return touchesY && x0 <= r.x + 1e-3 && x1 >= r.x + r.w - 1e-3
  }
  return false
}

/** does any opening on this wall fall within the room's span along the wall? */
const wallOpensIntoRoom = (r: Room, w: Wall): boolean => {
  if (!w.openings?.length) return false
  const vertical = Math.abs(w.from[0] - w.to[0]) < 1e-6
  for (const o of w.openings) {
    const t0 = o.at - o.width / 2
    const t1 = o.at + o.width / 2
    if (vertical) {
      const yA = Math.min(w.from[1], w.to[1]) + Math.min(t0, t1)
      const yB = Math.min(w.from[1], w.to[1]) + Math.max(t0, t1)
      if (yB > r.y + 1e-3 && yA < r.y + r.d - 1e-3) return true
    } else {
      const xA = Math.min(w.from[0], w.to[0]) + Math.min(t0, t1)
      const xB = Math.min(w.from[0], w.to[0]) + Math.max(t0, t1)
      if (xB > r.x + 1e-3 && xA < r.x + r.w - 1e-3) return true
    }
  }
  return false
}

/** what a problem is about; callers filter on this, never on the message */
export type LayoutProblemCode =
  | 'rooms-overlap'
  | 'room-outside-footprint'
  | 'opening-near-wall-end'
  | 'no-front-door'
  | 'many-front-doors'
  | 'no-back-door'
  | 'many-back-doors'
  | 'tree-inside-footprint'
  | 'zone-outside-site'
  | 'arrival-off-street'
  | 'drinks-misplaced'
  | 'attraction-misplaced'
  | 'room-missing-wall'
  | 'room-no-opening'
  | 'wall-thickness'

export interface LayoutProblem {
  code: LayoutProblemCode
  /** the room it is about, for the room-* codes */
  roomId?: string
  /** one plain line for a person */
  message: string
}

export const validateLayout = (l: Layout): LayoutProblem[] => {
  const problems: LayoutProblem[] = []
  const add = (code: LayoutProblemCode, message: string, roomId?: string) => {
    problems.push(roomId ? { code, roomId, message } : { code, message })
  }

  for (let i = 0; i < l.rooms.length; i++) {
    for (let j = i + 1; j < l.rooms.length; j++) {
      if (rectsOverlap(l.rooms[i], l.rooms[j])) {
        add('rooms-overlap', `rooms "${l.rooms[i].id}" and "${l.rooms[j].id}" overlap`)
      }
    }
  }

  for (const r of l.rooms) {
    if (!roomInsideFootprint(l, r)) {
      add('room-outside-footprint', `room "${r.id}" extends outside the ${l.width}x${l.depth} footprint`, r.id)
    }
  }

  for (const w of l.walls) {
    const len = wallLength(w)
    for (const o of w.openings ?? []) {
      const a = o.at - o.width / 2
      const b = o.at + o.width / 2
      if (a < 0.3 || b > len - 0.3) {
        add('opening-near-wall-end', `wall "${w.id}" opening at ${o.at} is too close to a wall end (len ${len.toFixed(2)})`)
      }
    }
  }

  const frontDoors = l.walls.flatMap((w) => (w.openings ?? []).filter((o) => o.front))
  if (frontDoors.length === 0) add('no-front-door', 'no wall has a front door')
  if (frontDoors.length > 1) add('many-front-doors', `${frontDoors.length} openings are marked front; expected exactly one`)

  const backDoors = l.walls.flatMap((w) => (w.openings ?? []).filter((o) => o.back))
  if (backDoors.length === 0) add('no-back-door', 'no wall has a back door')
  if (backDoors.length > 1) add('many-back-doors', `${backDoors.length} openings are marked back; expected exactly one`)

  for (const f of l.features) {
    if (f.kind === 'tree' && !pointOutsideFootprint(l, f.x, f.y) && !courtAt(l, f.x, f.y)) {
      add('tree-inside-footprint', `tree feature at (${f.x}, ${f.y}) is inside the footprint, not in a court`)
    }
  }

  const site = siteOf(l)
  for (const z of site.zones) {
    // sums of non-round metres differ in the last float bit; a micron is not outside
    const e = 1e-6
    if (z.x < site.x - e || z.y < site.y - e || z.x + z.w > site.x + site.w + e || z.y + z.d > site.y + site.d + e) {
      add('zone-outside-site', `site zone "${z.id}" extends outside the site bounds`)
    }
  }
  if (!site.zones.some((z) => z.kind === 'street' && pointInZone(z, site.arrival.x, site.arrival.y))) {
    add('arrival-off-street', 'site.arrival is not inside a street zone')
  }
  if (
    !site.zones.some((z) => pointInZone(z, site.drinks.x, site.drinks.y)) ||
    (!pointOutsideFootprint(l, site.drinks.x, site.drinks.y) && !courtAt(l, site.drinks.x, site.drinks.y))
  ) {
    add('drinks-misplaced', 'site.drinks is not inside a site zone and outside the footprint (or out in a court)')
  }
  if (
    !site.zones.some((z) => pointInZone(z, site.attraction.x, site.attraction.y)) ||
    !pointOutsideFootprint(l, site.attraction.x, site.attraction.y)
  ) {
    add('attraction-misplaced', 'site.attraction is not inside a site zone and outside the footprint')
  }

  for (const r of l.rooms) {
    const borderingWalls = l.walls.filter((w) => roomBorderedByWall(r, w))
    const sides = new Set<'n' | 's' | 'e' | 'w'>()
    for (const w of borderingWalls) {
      const gap = wallThickness(w) / 2 + 0.02
      const vertical = Math.abs(w.from[0] - w.to[0]) < 1e-6
      if (vertical) sides.add(Math.abs(w.from[0] - r.x) < gap ? 'w' : 'e')
      else sides.add(Math.abs(w.from[1] - r.y) < gap ? 'n' : 's')
    }
    if (sides.size < 4) {
      add('room-missing-wall', `room "${r.id}" is missing a wall on one or more sides (has ${[...sides].join(',') || 'none'})`, r.id)
    }
    const hasOpening = borderingWalls.some((w) => wallOpensIntoRoom(r, w))
    if (!hasOpening) add('room-no-opening', `room "${r.id}" has no opening connecting it to anything`, r.id)
  }

  for (const w of l.walls) {
    if (wallThickness(w) <= 0) add('wall-thickness', `wall "${w.id}" has non-positive thickness`)
  }

  return problems
}
