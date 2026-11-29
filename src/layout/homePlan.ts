// Juniper House: the invented house every first load boots, a wide single-storey ranch with the garage on the east.
// It is a HousePlan (not a Layout like the samples) so stage 1 draws it, the editor opens it and Reset returns to it,
// exactly as with a plan a host brings. Its photos are generated pictures of the same invented house
// (public/samples/juniper/previews/). Units and axes as in plan.ts: metres, +x east, +y south toward the street.
import { HOUSE_PLAN_VERSION, type HousePlan } from './plan'

export const HOME_PLAN_ID = 'juniper'
/** the house is the bundled default (or the host's edit of it): never "estimated from your photos", it is a plan to start from */
export const isHomePlan = (id: string) => id === HOME_PLAN_ID

export const HOME_PLAN: HousePlan = {
  version: HOUSE_PLAN_VERSION,
  id: HOME_PLAN_ID,
  name: 'Juniper House',
  provenance: 'invented sample house',
  levels: [{ level: 0, name: 'Ground floor' }],
  rooms: [
    // back row: kitchen, the family room on the patio, the den
    { id: 'kitchen', name: 'Kitchen', kind: 'kitchen', level: 0, x: 0, y: 0, w: 3.6, d: 4.6, confidence: 'confirmed' },
    { id: 'family', name: 'Family room', kind: 'family', level: 0, x: 3.6, y: 0, w: 6.0, d: 4.6, confidence: 'confirmed' },
    { id: 'den', name: 'Den', kind: 'study', level: 0, x: 9.6, y: 0, w: 5.4, d: 3.0, confidence: 'confirmed' },
    // street row: dining, the entry, the living room, the garage
    { id: 'dining', name: 'Dining room', kind: 'dining', level: 0, x: 0, y: 4.6, w: 3.6, d: 5.0, confidence: 'confirmed' },
    { id: 'entry', name: 'Entry', kind: 'entry', level: 0, x: 3.6, y: 4.6, w: 1.8, d: 5.0, confidence: 'confirmed' },
    { id: 'living', name: 'Living room', kind: 'living', level: 0, x: 5.4, y: 4.6, w: 4.2, d: 5.0, confidence: 'confirmed' },
    { id: 'garage', name: 'Garage', kind: 'garage', level: 0, x: 9.6, y: 3.0, w: 5.4, d: 6.6, confidence: 'confirmed' },
  ],
  openings: [
    { id: 'front-door', kind: 'door', room: 'entry', side: 's', to: 'outside', t: 0.5, width: 1.1, front: true },
    { id: 'back-slider', kind: 'door', room: 'family', side: 'n', to: 'outside', t: 0.5, width: 3.6, back: true },
    { id: 'arch-entry-living', kind: 'arch', room: 'entry', side: 'e', to: 'living', t: 0.55, width: 1.6 },
    // a second way from the front door to the patio, so the family room is not one throat
    { id: 'arch-entry-family', kind: 'arch', room: 'entry', side: 'n', to: 'family', t: 0.5, width: 1.2 },
    { id: 'door-entry-dining', kind: 'door', room: 'entry', side: 'w', to: 'dining', t: 0.6, width: 0.9 },
    { id: 'arch-living-family', kind: 'arch', room: 'living', side: 'n', to: 'family', t: 0.5, width: 3.4 },
    { id: 'arch-kitchen-family', kind: 'arch', room: 'kitchen', side: 'e', to: 'family', t: 0.45, width: 2.0 },
    { id: 'arch-dining-kitchen', kind: 'arch', room: 'dining', side: 'n', to: 'kitchen', t: 0.5, width: 1.8 },
    { id: 'door-den-family', kind: 'door', room: 'den', side: 'w', to: 'family', t: 0.5, width: 0.9 },
    { id: 'door-den-garage', kind: 'door', room: 'den', side: 's', to: 'garage', t: 0.2, width: 0.9 },
    { id: 'win-kitchen-n', kind: 'window', room: 'kitchen', side: 'n', to: 'outside', t: 0.5, width: 1.6 },
    { id: 'win-kitchen-w', kind: 'window', room: 'kitchen', side: 'w', to: 'outside', t: 0.5, width: 1.2 },
    { id: 'win-den-n', kind: 'window', room: 'den', side: 'n', to: 'outside', t: 0.5, width: 1.4 },
    { id: 'win-den-e', kind: 'window', room: 'den', side: 'e', to: 'outside', t: 0.5, width: 1.0 },
    { id: 'win-dining-s', kind: 'window', room: 'dining', side: 's', to: 'outside', t: 0.5, width: 1.8 },
    { id: 'win-dining-w', kind: 'window', room: 'dining', side: 'w', to: 'outside', t: 0.5, width: 1.2 },
    { id: 'win-living-s', kind: 'window', room: 'living', side: 's', to: 'outside', t: 0.5, width: 2.6 },
  ],
  features: [
    { kind: 'steps', x: 4.5, y: 9.95 },
    { kind: 'steps', x: 6.9, y: -0.35 },
    { kind: 'porchLight', x: 5.1, y: 9.6 },
    { kind: 'shrub', x: 2.2, y: 10.2 },
    { kind: 'shrub', x: 7.6, y: 10.2 },
    { kind: 'chimney', x: 8.8, y: 2.6 },
    { kind: 'tree', x: -2.6, y: 13.2 },
    { kind: 'tree', x: -2.8, y: -9.8 },
    { kind: 'tree', x: 3.6, y: -10.4 },
    { kind: 'tree', x: 10.4, y: -10.2 },
    { kind: 'tree', x: 15.8, y: -7.6 },
  ],
  site: {
    west: 3.4,
    east: 1.6,
    back: 11,
    front: 6.4,
    patio: { x: 3.2, y: -4.2, w: 7.6, d: 4.2 },
    driveway: { x: 10.0, w: 4.6 },
    sidePath: { side: 'w', w: 2.2 },
    closedSide: 'e',
    firePit: { x: 3.0, y: -8.2 },
    // guests park on the street west of the drive and come up the side path
    arrival: { x: -1.6, y: 17.1 },
    // the drinks stand at the back fence behind the kitchen, past the fire pit: by 9 pm its line is the night's worst spot
    // (the app on seed 1031 at 9 pm: "The drinks line runs long", 9 -> 6 minutes per drink once a second table is out)
    drinks: { x: 5.0, y: -10.4, yaw: 0 },
    attraction: { x: -1.6, y: -2.6, yaw: 0.7 },
    hangouts: [
      { x: 7.0, y: -2.2, r: 1.6 },
      { x: 8.6, y: -7.2, r: 1.8 },
      { x: 0.4, y: -6.4, r: 1.6 },
      { x: 13.2, y: -4.4, r: 1.4 },
    ],
    confidence: 'confirmed',
  },
  scale: { basis: 'Invented: a 15 m by 9.6 m ranch, about 144 m²', confidence: 'confirmed' },
  assumptions: [],
  corrections: [],
}
