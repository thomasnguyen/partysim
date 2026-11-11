/**
 * Shared floor-plan data model. ONE source of truth for both the 3D house
 * (src/scene) and the 2D plan (src/plan).
 *
 * Units: metres. Plan space is 2D: +x to the right (east), +y DOWN the page
 * (south). The FRONT of every house faces south (+y), toward the camera.
 * Scene mapping (src/layout/derive.ts `toWorld`): X = x - width/2, Z = y - depth/2, Y up.
 */

export type RoomKind =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'entry'
  | 'hall'
  | 'bedroom'
  | 'study'
  | 'bath'
  | 'family'
  | 'garage'
  | 'laundry'
  | 'stairs'
  | 'other'

/**
 * How sure we are about a piece of the plan. `observed` = seen in media, `estimated` = inferred,
 * `confirmed` = the user said so in the editor, `unknown` = schematic placeholder.
 */
export type Confidence = 'observed' | 'estimated' | 'confirmed' | 'unknown'

export interface Room {
  id: string
  name: string
  kind: RoomKind
  /** top-left corner of the room's interior rectangle, in plan space */
  x: number
  y: number
  /** width along x, depth along y */
  w: number
  d: number
  /** storey: 0 = ground (rendered in 3D and walked by guests), 1+ = upper floors (plan only). Default 0. */
  level?: number
  confidence?: Confidence
  /** one line of evidence or doubt, shown in the editor */
  note?: string
}

export interface Opening {
  kind: 'door' | 'window' | 'arch'
  /** distance from wall `from` to the opening's CENTRE, along the wall */
  at: number
  width: number
  /** opening height from floor; defaults: door 2.05, arch 2.2, window 1.2 */
  height?: number
  /** sill height for windows; default 0.95. Doors/arches sit on the floor. */
  sill?: number
  /** the home's front door: the one that is slightly ajar and leaks warm light */
  front?: boolean
  /** the back door: the route from the house to the patio and backyard */
  back?: boolean
}

export interface Wall {
  id: string
  from: [number, number]
  to: [number, number]
  /** default 0.28 */
  thickness?: number
  /** exterior walls get the chunky chamfer and read as the house silhouette */
  exterior?: boolean
  /** front-facing walls are cut low so the camera sees inside (toy cutaway) */
  low?: boolean
  openings?: Opening[]
  /** storey, see Room.level. Default 0. */
  level?: number
}

/** `garageDoor` is derived (never authored): a roll-up door where a garage meets the street face over a driveway */
export type FeatureKind = 'chimney' | 'steps' | 'shrub' | 'porchLight' | 'tree' | 'garageDoor'

export interface Feature {
  kind: FeatureKind
  /** plan-space anchor; for steps/shrubs this is outside the footprint */
  x: number
  y: number
  /** rotation in radians around Y; 0 = facing south */
  rot?: number
  /** width along the wall, for features that span one (the garage door) */
  w?: number
}

/* ---------- site (yards) ---------- */

export type ZoneKind = 'lawn' | 'path' | 'patio' | 'street' | 'bed'

export interface SiteZone {
  id: string
  kind: ZoneKind
  /** plan-space rectangle; the house occupies 0..width, 0..depth, the site extends around it */
  x: number
  y: number
  w: number
  d: number
  /** the animatronic may be placed here */
  placeable?: boolean
}

export interface Hangout {
  x: number
  y: number
  /** radius guests cluster within */
  r: number
}

/** a party table in the yard: guests gather round it, the sim blocks its top */
export interface Table {
  x: number
  y: number
  /** rotation in radians, 0 = long side facing south */
  yaw: number
  /** round cocktail table or a long trestle (beer pong / snacks) */
  kind: 'round' | 'long'
}

export interface Site {
  /** site bounds in plan space (negative y is the backyard, y > depth is the front yard/street) */
  x: number
  y: number
  w: number
  d: number
  zones: SiteZone[]
  /** where guests appear, on the street at the foot of the front path */
  arrival: { x: number; y: number }
  /** drinks station: position + facing (yaw 0 faces +y / south, facing vector = (sin yaw, cos yaw)) */
  drinks: { x: number; y: number; yaw: number }
  /** default animatronic placement */
  attraction: { x: number; y: number; yaw: number }
  /** social cluster anchors */
  hangouts: Hangout[]
  /** party tables in the yard; defaultSite() puts two on the back lawn. Scene renders, sim blocks + gathers. */
  tables?: Table[]
}

export interface Layout {
  id: string
  name: string
  /** one short line shown under the plan thumbnail; fictional */
  blurb: string
  width: number
  depth: number
  rooms: Room[]
  walls: Wall[]
  features: Feature[]
  /** yards; when omitted, derive.siteOf() generates a sensible default around the house */
  site?: Site
  /** 'sample' (fictional, bundled) or 'imported' (the user's own house, local only). Default 'sample'. */
  source?: 'sample' | 'imported'
  /** what the metre scale rests on, e.g. a listed floor area; estimates stay editable */
  scale?: { basis: string; confidence: Confidence }
  /** plain-language assumptions behind an imported plan, shown in the editor */
  assumptions?: string[]
}

/** Decor toys. The props shelf and the scene both key off this. */
export type PropKind = 'pumpkin' | 'candle' | 'ghost' | 'fog'

export interface PlacedProp {
  id: string
  kind: PropKind
  roomId: string
  /** plan-space position */
  x: number
  y: number
  /** stable per-prop random in [0,1) for variation (size, tilt, face) */
  seed: number
}

/** Yard placeables the party simulation reacts to (bought things): stake lights along a route, a fog machine, a party
 *  speaker, a second drinks table, a food table (which may also stand indoors: sim/places.ts foodPlaceable) */
export type YardPropKind = 'pathlights' | 'fogmachine' | 'speaker' | 'bar' | 'food'
export interface PlacedYardProp {
  id: string
  kind: YardPropKind
  /** plan-space position; pathlights run from (x, y) along `yaw` for `length` metres */
  x: number
  y: number
  yaw: number
  length?: number
  seed: number
  /** fogmachine only: the party minute its fog rolls up the front path to the door; none, no roll */
  cue?: number
}

/** a room's light: bright (the lamps up), cozy (low and warm, a candle-glow), dark (off: moonlight only) */
export type RoomLight = 'bright' | 'cozy' | 'dark'

export interface RoomSettings {
  light: RoomLight
}

export const WALL_DEFAULTS = {
  thickness: 0.28,
  height: 2.5,
  lowHeight: 0.8,
  doorHeight: 2.05,
  archHeight: 2.2,
  windowHeight: 1.2,
  windowSill: 0.95,
} as const
