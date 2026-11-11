// Two fictional sample layouts.
// Units: metres. +x right (east), +y down the page (south); the front door always
// faces south, toward the camera. Walls are centre-line segments; exterior walls sit
// half a thickness inside the footprint boundary, so room rectangles (interior areas)
// never overlap a wall. South/west exterior walls are `low` (the cutaway the camera
// looks over); north/east stay full height. Every room is boxed by walls on all four
// sides and has at least one opening into a neighbour or the entry.
import type { Layout } from './types'
import { validateLayout } from './validate'
import { garageDoorOf } from './derive'

const cottage: Layout = {
  id: 'cottage',
  name: 'Corner Cottage',
  blurb: 'Fictional sample',
  width: 10,
  depth: 8,
  rooms: [
    { id: 'living', name: 'Living room', kind: 'living', x: 0.28, y: 4.28, w: 5.44, d: 3.44 },
    { id: 'kitchen', name: 'Kitchen', kind: 'kitchen', x: 0.28, y: 0.28, w: 5.44, d: 3.72 },
    { id: 'entry', name: 'Entry', kind: 'entry', x: 6, y: 4.28, w: 3.72, d: 3.44 },
    { id: 'study', name: 'Study', kind: 'study', x: 6, y: 0.28, w: 3.72, d: 3.72 },
  ],
  walls: [
    {
      id: 'n',
      from: [0, 0.14],
      to: [10, 0.14],
      exterior: true,
      openings: [
        { kind: 'window', at: 2.5, width: 1.2 },
        { kind: 'door', at: 4.5, width: 1, back: true },
      ],
    },
    {
      id: 's',
      from: [0, 7.86],
      to: [10, 7.86],
      exterior: true,
      low: true,
      openings: [{ kind: 'door', at: 7.8, width: 1, front: true }],
    },
    {
      id: 'w',
      from: [0.14, 0],
      to: [0.14, 8],
      exterior: true,
      low: true,
      openings: [{ kind: 'window', at: 5.8, width: 1.2 }],
    },
    { id: 'e', from: [9.86, 0], to: [9.86, 8], exterior: true, openings: [{ kind: 'window', at: 2, width: 1.2 }] },
    {
      id: 'mid-x',
      from: [0, 4.14],
      to: [10, 4.14],
      openings: [
        { kind: 'arch', at: 3, width: 1.4 },
        { kind: 'door', at: 8, width: 0.9 },
      ],
    },
    {
      id: 'mid-y',
      from: [5.86, 0],
      to: [5.86, 8],
      openings: [
        { kind: 'door', at: 2, width: 0.9 },
        { kind: 'arch', at: 6, width: 1.2 },
      ],
    },
  ],
  features: [
    { kind: 'steps', x: 7.8, y: 8.35 },
    { kind: 'shrub', x: 6.6, y: 8.5 },
    { kind: 'shrub', x: 9, y: 8.5 },
    { kind: 'chimney', x: 1.2, y: 0.5 },
    { kind: 'porchLight', x: 8.4, y: 7.86 },
    { kind: 'tree', x: -1.5, y: -4.5 },
    { kind: 'tree', x: 11.5, y: -3.5 },
  ],
  site: {
    x: -3.5,
    y: -6.5,
    w: 17,
    d: 22.2,
    zones: [
      { id: 'back-lawn', kind: 'lawn', x: -3.5, y: -6.5, w: 17, d: 6.5, placeable: true },
      { id: 'patio', kind: 'patio', x: 2, y: -5, w: 5, d: 3.4 },
      { id: 'west-lawn', kind: 'lawn', x: -3.5, y: 0, w: 3.5, d: 8 },
      { id: 'east-lawn', kind: 'lawn', x: 10, y: 0, w: 3.5, d: 8 },
      { id: 'front-lawn', kind: 'lawn', x: -3.5, y: 8, w: 17, d: 5.5, placeable: true },
      { id: 'front-path', kind: 'path', x: 7.05, y: 8, w: 1.5, d: 5.5 },
      { id: 'street', kind: 'street', x: -3.5, y: 13.5, w: 17, d: 2.2 },
    ],
    arrival: { x: 7.8, y: 14.6 },
    drinks: { x: 6.6, y: -4.2, yaw: 0 },
    attraction: { x: 4.1, y: 11.3, yaw: Math.PI / 2 },
    hangouts: [
      { x: 8.6, y: -3.4, r: 1.1 },
      { x: 1.5, y: -4.6, r: 1.3 },
      { x: 8.5, y: -4.6, r: 1.3 },
      { x: 10.8, y: 10.4, r: 1.1 },
    ],
    // a long trestle on the east lawn for games, a round cocktail table west of the patio
    tables: [
      { x: 10.2, y: -5.0, yaw: 0, kind: 'long' },
      { x: -0.6, y: -2.6, yaw: 0.4, kind: 'round' },
    ],
  },
}

const longhouse: Layout = {
  id: 'longhouse',
  name: 'Long Bungalow',
  blurb: 'Fictional sample',
  width: 14,
  depth: 6.5,
  rooms: [
    { id: 'living', name: 'Living room', kind: 'living', x: 0.28, y: 3.06, w: 4.3, d: 3.16 },
    { id: 'entry', name: 'Entry', kind: 'entry', x: 4.86, y: 3.06, w: 4.28, d: 3.16 },
    { id: 'dining', name: 'Dining', kind: 'dining', x: 9.42, y: 3.06, w: 4.3, d: 3.16 },
    { id: 'bedroom', name: 'Bedroom', kind: 'bedroom', x: 0.28, y: 0.28, w: 4.3, d: 2.5 },
    { id: 'hall', name: 'Hall', kind: 'hall', x: 4.86, y: 0.28, w: 4.28, d: 2.5 },
    { id: 'bath', name: 'Bath', kind: 'bath', x: 9.42, y: 0.28, w: 4.3, d: 2.5 },
  ],
  walls: [
    {
      id: 'n',
      from: [0, 0.14],
      to: [14, 0.14],
      exterior: true,
      openings: [
        { kind: 'window', at: 2.4, width: 1.2 },
        { kind: 'door', at: 7, width: 1, back: true },
        { kind: 'window', at: 11.6, width: 1.2 },
      ],
    },
    {
      id: 's',
      from: [0, 6.36],
      to: [14, 6.36],
      exterior: true,
      low: true,
      openings: [
        { kind: 'window', at: 2, width: 1.2 },
        { kind: 'door', at: 7, width: 1, front: true },
        { kind: 'window', at: 12, width: 1.2 },
      ],
    },
    {
      id: 'w',
      from: [0.14, 0],
      to: [0.14, 6.5],
      exterior: true,
      low: true,
      openings: [
        { kind: 'window', at: 1.5, width: 1.2 },
        { kind: 'window', at: 4.75, width: 1.2 },
      ],
    },
    {
      id: 'e',
      from: [13.86, 0],
      to: [13.86, 6.5],
      exterior: true,
      openings: [
        { kind: 'window', at: 1.5, width: 1.2 },
        { kind: 'window', at: 4.75, width: 1.2 },
      ],
    },
    {
      id: 'mid-h',
      from: [0, 2.92],
      to: [14, 2.92],
      openings: [
        { kind: 'door', at: 2.43, width: 0.9 },
        { kind: 'door', at: 7, width: 1 },
        { kind: 'door', at: 11.57, width: 0.9 },
      ],
    },
    {
      id: 'mid-v1',
      from: [4.72, 0],
      to: [4.72, 6.5],
      openings: [
        { kind: 'door', at: 1.53, width: 0.9 },
        { kind: 'arch', at: 4.64, width: 1.4 },
      ],
    },
    {
      id: 'mid-v2',
      from: [9.28, 0],
      to: [9.28, 6.5],
      openings: [
        { kind: 'door', at: 1.53, width: 0.9 },
        { kind: 'arch', at: 4.64, width: 1.4 },
      ],
    },
  ],
  features: [
    { kind: 'steps', x: 7, y: 6.85 },
    { kind: 'shrub', x: 5.8, y: 7 },
    { kind: 'shrub', x: 8.2, y: 7 },
    { kind: 'chimney', x: 13, y: 0.6 },
    { kind: 'porchLight', x: 7.6, y: 6.36 },
    { kind: 'tree', x: -1.5, y: -4.5 },
    { kind: 'tree', x: 15.5, y: -3.5 },
  ],
}

/**
 * A 1950s ranch wrapped round a courtyard: a U whose two wings and front range hug a paved court open to the back lawn,
 * where an old oak stands and a fire pit burns. The great room's wall of glass, the entry, the dining room, the hall and
 * the den all open onto the court; the galley kitchen runs the east wing from the dining room to the back door, so a
 * guest can walk the whole ring: great room, court, lawn, galley, dining room. Plan coordinates are wall centre lines
 * on a grid (x 0.14 | 3 | 6.5 | 9.5 | 15.5 | 17.5 | 20.86, y 0.14 | 4.8 | 8 | 10.5 | 12.3 | 12.9 | 15.36); rooms sit half a wall
 * inside them. The court's own walls are not `exterior` (no outward chamfer), and the court is a site zone of kind
 * `court`, so it is open ground at floor height with broad steps down to the lawn across its open north side.
 */
const lanterncourt: Layout = {
  id: 'lanterncourt',
  name: 'Lantern Court',
  blurb: 'Fictional sample',
  width: 21,
  depth: 15.5,
  rooms: [
    { id: 'great', name: 'Great room', kind: 'living', x: 9.64, y: 8.14, w: 5.72, d: 7.08 },
    { id: 'kitchen', name: 'Galley kitchen', kind: 'kitchen', x: 17.64, y: 0.28, w: 3.08, d: 7.58 },
    { id: 'dining', name: 'Dining room', kind: 'dining', x: 15.64, y: 8.14, w: 5.08, d: 4.02 },
    { id: 'library', name: 'Library', kind: 'study', x: 15.64, y: 12.44, w: 5.08, d: 2.78 },
    { id: 'entry', name: 'Entry', kind: 'entry', x: 6.64, y: 13.04, w: 2.72, d: 2.18 },
    { id: 'gallery', name: 'Gallery', kind: 'other', x: 6.64, y: 8.14, w: 2.72, d: 4.62 },
    { id: 'hall', name: 'Hall', kind: 'hall', x: 3.14, y: 4.94, w: 3.22, d: 5.42 },
    { id: 'den', name: 'Den', kind: 'family', x: 0.28, y: 0.28, w: 6.08, d: 4.38 },
    { id: 'bath', name: 'Bath', kind: 'bath', x: 0.28, y: 4.94, w: 2.58, d: 2.92 },
    { id: 'laundry', name: 'Laundry', kind: 'laundry', x: 0.28, y: 8.14, w: 2.58, d: 2.22 },
    { id: 'garage', name: 'Garage', kind: 'garage', x: 0.28, y: 10.64, w: 6.08, d: 4.58 },
  ],
  walls: [
    // the den's north wall and the galley's, either side of the court's open mouth
    {
      id: 'n-west',
      from: [0, 0.14],
      to: [6.64, 0.14],
      exterior: true,
      openings: [
        { kind: 'window', at: 2.0, width: 1.4 },
        { kind: 'window', at: 4.6, width: 1.2 },
      ],
    },
    { id: 'n-east', from: [17.36, 0.14], to: [21, 0.14], exterior: true, openings: [{ kind: 'door', at: 1.84, width: 0.9, back: true }] },
    {
      id: 'w',
      from: [0.14, 0],
      to: [0.14, 15.5],
      exterior: true,
      low: true,
      openings: [
        { kind: 'window', at: 2.4, width: 1.4 },
        { kind: 'window', at: 6.4, width: 0.7 },
        { kind: 'window', at: 12.9, width: 1.2 },
      ],
    },
    {
      id: 'e',
      from: [20.86, 0],
      to: [20.86, 15.5],
      exterior: true,
      openings: [
        { kind: 'window', at: 2.0, width: 1.0 },
        { kind: 'window', at: 5.6, width: 1.0 },
        { kind: 'window', at: 10.15, width: 1.4 },
        { kind: 'window', at: 13.8, width: 1.2 },
      ],
    },
    {
      id: 's',
      from: [0, 15.36],
      to: [21, 15.36],
      exterior: true,
      low: true,
      openings: [
        { kind: 'door', at: 8, width: 1, front: true },
        { kind: 'window', at: 11.3, width: 1.6 },
        { kind: 'window', at: 13.8, width: 1.4 },
        { kind: 'window', at: 18.2, width: 1.4 },
      ],
    },
    // the court's west side: the den's slider and the hall's glass door, then the hall-entry arch and the garage
    {
      id: 'court-w',
      from: [6.5, 0],
      to: [6.5, 15.5],
      openings: [
        { kind: 'window', at: 0.95, width: 0.9 },
        { kind: 'arch', at: 2.4, width: 1.8 },
        { kind: 'door', at: 6.4, width: 1 },
        { kind: 'arch', at: 9.25, width: 1.2 },
      ],
    },
    // the court's east side: the galley's long wall, windows only (its doors are at its two ends)
    {
      id: 'court-e',
      from: [17.5, 0],
      to: [17.5, 8],
      openings: [
        { kind: 'window', at: 2.2, width: 1.2 },
        { kind: 'window', at: 5.4, width: 1.2 },
      ],
    },
    // the court's south side: the entry's glass door, the great room's wall of sliders, the dining room's door; then the
    // galley's south end into the dining room
    {
      id: 'court-s',
      from: [6.5, 8],
      to: [21, 8],
      openings: [
        { kind: 'door', at: 1.5, width: 1 },
        { kind: 'arch', at: 4.5, width: 1.8 },
        { kind: 'window', at: 6.0, width: 0.9, sill: 0.25, height: 1.85 },
        { kind: 'arch', at: 7.5, width: 1.8 },
        { kind: 'door', at: 10, width: 1 },
        { kind: 'door', at: 12.7, width: 0.9 },
      ],
    },
    {
      id: 'x3',
      from: [3, 4.8],
      to: [3, 10.5],
      openings: [
        { kind: 'door', at: 1.6, width: 0.8 },
        { kind: 'door', at: 4.45, width: 0.8 },
      ],
    },
    { id: 'x9', from: [9.5, 8], to: [9.5, 15.5], openings: [{ kind: 'arch', at: 2.3, width: 1.6 }] },
    {
      id: 'x15',
      from: [15.5, 8],
      to: [15.5, 15.5],
      openings: [
        { kind: 'arch', at: 2.15, width: 2.2 },
        { kind: 'door', at: 5.85, width: 0.9 },
      ],
    },
    { id: 'y4', from: [0, 4.8], to: [6.5, 4.8], openings: [{ kind: 'door', at: 4.75, width: 1 }] },
    { id: 'y8', from: [0, 8], to: [3.14, 8] },
    { id: 'y10', from: [0, 10.5], to: [6.5, 10.5], openings: [{ kind: 'door', at: 4.75, width: 0.9 }] },
    { id: 'y12', from: [15.5, 12.3], to: [21, 12.3] },
    // the entry is a shallow vestibule; a wide opening leads on into the gallery behind it
    { id: 'y13', from: [6.5, 12.9], to: [9.5, 12.9], openings: [{ kind: 'arch', at: 1.5, width: 2 }] },
  ],
  features: [
    { kind: 'steps', x: 8, y: 15.85 },
    { kind: 'shrub', x: 6.8, y: 16.0 },
    { kind: 'shrub', x: 9.3, y: 16.0 },
    { kind: 'shrub', x: 15.2, y: 16.0 },
    // the fieldstone hearth, between the entry and the great room
    { kind: 'chimney', x: 9.5, y: 14.1, rot: Math.PI / 2 },
    { kind: 'porchLight', x: 8.65, y: 15.36 },
    // the old oak in the court, and two out on the lawns
    { kind: 'tree', x: 9.7, y: 2.9 },
    { kind: 'tree', x: -1.6, y: -5.4 },
    { kind: 'tree', x: 22.9, y: 18.6 },
  ],
  site: {
    x: -3.5,
    y: -7.5,
    w: 28,
    d: 30.7,
    zones: [
      { id: 'back-lawn', name: 'Back lawn', kind: 'lawn', x: -3.5, y: -7.5, w: 28, d: 7.5, placeable: true },
      { id: 'courtyard', name: 'Courtyard', kind: 'court', x: 6.64, y: 0, w: 10.72, d: 7.86 },
      { id: 'west-lawn', kind: 'lawn', x: -3.5, y: 0, w: 3.5, d: 15.5 },
      { id: 'east-lawn', kind: 'lawn', x: 21, y: 0, w: 3.5, d: 15.5 },
      { id: 'front-lawn', name: 'Front lawn', kind: 'lawn', x: -3.5, y: 15.5, w: 28, d: 5.5, placeable: true },
      { id: 'front-path', kind: 'path', x: 7.25, y: 15.5, w: 1.5, d: 5.5 },
      { id: 'driveway', kind: 'path', x: 0.7, y: 15.5, w: 5, d: 5.5 },
      { id: 'street', kind: 'street', x: -3.5, y: 21, w: 28, d: 2.2 },
    ],
    arrival: { x: 8, y: 22.1 },
    // the bar stands back from the court's steps and serves toward the back fence, so its line never reaches them
    drinks: { x: 9, y: -3.4, yaw: Math.PI },
    attraction: { x: 13.6, y: 18.4, yaw: -Math.PI / 2 },
    // two in the court (by the oak, and between the fire pit and the galley), two on the back lawn, one in the dining room
    hangouts: [
      { x: 9.3, y: 5.9, r: 1.1 },
      { x: 15.4, y: 5.8, r: 1.1 },
      { x: 7.6, y: -5.3, r: 1.3 },
      { x: 18.6, y: -4.6, r: 1.2 },
      { x: 18.2, y: 10.2, r: 1 },
    ],
    // beer pong on a long trestle out beyond the court's steps, a round cocktail table by the bar
    tables: [
      { x: 12.4, y: -5.7, yaw: 0, kind: 'long' },
      { x: 0.6, y: -5.8, yaw: 0.4, kind: 'round' },
    ],
    firePit: { x: 14.1, y: 3.5 },
  },
}

// the roll-up door where the garage meets the driveway is derived from the two, as an imported plan's is
const garageDoor = garageDoorOf(lanterncourt)
if (garageDoor) lanterncourt.features.push(garageDoor)

export const layouts: Layout[] = [cottage, longhouse, lanterncourt]
export const defaultLayoutId = 'cottage'

if (import.meta.env?.DEV) {
  for (const l of layouts) {
    const problems = validateLayout(l)
    if (problems.length) console.warn(`[layout:${l.id}]`, problems.map((p) => p.message))
  }
}
