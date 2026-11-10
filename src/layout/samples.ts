// Two fictional sample layouts.
// Units: metres. +x right (east), +y down the page (south); the front door always
// faces south, toward the camera. Walls are centre-line segments; exterior walls sit
// half a thickness inside the footprint boundary, so room rectangles (interior areas)
// never overlap a wall. South/west exterior walls are `low` (the cutaway the camera
// looks over); north/east stay full height. Every room is boxed by walls on all four
// sides and has at least one opening into a neighbour or the entry.
import type { Layout } from './types'
import { validateLayout } from './validate'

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

export const layouts: Layout[] = [cottage, longhouse]
export const defaultLayoutId = 'cottage'

if (import.meta.env?.DEV) {
  for (const l of layouts) {
    const problems = validateLayout(l)
    if (problems.length) console.warn(`[layout:${l.id}]`, problems.map((p) => p.message))
  }
}
