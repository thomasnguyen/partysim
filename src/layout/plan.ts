// The editable house model behind the correction editor.
//
// A HousePlan is what the user edits, imports and exports. It is deliberately simpler than
// Layout: rooms are rectangles that TILE each storey edge to edge (their edges are wall
// CENTRE lines), and doors are attached to a room's side rather than to a wall segment.
// `src/editor/compile.ts` turns a HousePlan into the Layout the scene and the party sim read
// (walls derived from room edges, interiors shrunk by half a wall, openings placed on the
// shared span), and reports problems instead of producing a house guests can walk through.
//
// Units: metres, plan space (+x east, +y south/toward the camera). Private house data lives
// ONLY in gitignored docs/local and in the browser's localStorage, never in src/ or public/.
import type { Confidence, Feature, RoomKind, Site } from './types'

export const HOUSE_PLAN_VERSION = 1

export type Side = 'n' | 's' | 'e' | 'w'

export interface PlanRoom {
  id: string
  name: string
  kind: RoomKind
  /** 0 = ground floor (rendered, walkable), 1 = upstairs (plan only, schematic) */
  level: number
  /** rectangle whose edges are wall centre lines; rooms on one level must not overlap */
  x: number
  y: number
  w: number
  d: number
  confidence: Confidence
  /** evidence or doubt in one line, e.g. "Seen in listing photo 12; depth is a guess" */
  note?: string
}

export interface PlanOpening {
  id: string
  kind: 'door' | 'arch' | 'window'
  /** the room this opening belongs to */
  room: string
  /** which side of that room's rectangle it sits on */
  side: Side
  /** the room on the other side, or 'outside' for exterior doors and windows */
  to: string
  /** position along that side as a fraction 0..1 from the side's min corner (west or north end) */
  t: number
  width: number
  /** the home's front door: exactly one per plan, must face outside */
  front?: boolean
  /** the back door to the patio/backyard: exactly one per plan, must face outside */
  back?: boolean
  confidence?: Confidence
}

/** yard margins around the footprint; compile builds zones from these (see derive.defaultSite) */
export interface PlanSite {
  /** lawn width west and east of the house */
  west: number
  east: number
  /** backyard depth north of the house */
  back: number
  /** front yard depth south of the house, before the street */
  front: number
  /** optional overrides, plan space; omitted parts fall back to the defaultSite rules */
  patio?: { x: number; y: number; w: number; d: number }
  /** a paved driveway from the street to the house, by x-span */
  driveway?: { x: number; w: number }
  /**
   * a side passage (deck/pavers) from a gate in the street fence along one side of the house into the
   * backyard; guests use it as a second way in. `w` is its width inside that side margin.
   */
  sidePath?: { side: 'e' | 'w'; w: number }
  /** the other side is closed off (a planting bed fills it) so guests cannot squeeze past */
  closedSide?: 'e' | 'w'
  /** open-air courts inside the footprint (a courtyard house; types.ts ZoneKind 'court'), plan space */
  courts?: { id: string; name?: string; x: number; y: number; w: number; d: number }[]
  /** the house's own fire pit (a court's), plan space */
  firePit?: { x: number; y: number }
  arrival?: { x: number; y: number }
  drinks?: { x: number; y: number; yaw: number }
  attraction?: { x: number; y: number; yaw: number }
  hangouts?: { x: number; y: number; r: number }[]
  confidence: Confidence
}

export interface PlanLevel {
  level: number
  /** "Ground floor", "Upstairs" */
  name: string
}

export interface HousePlan {
  version: typeof HOUSE_PLAN_VERSION
  /** stable id; the compiled Layout reuses it */
  id: string
  /** neutral display name, e.g. "My house" (never an address) */
  name: string
  levels: PlanLevel[]
  rooms: PlanRoom[]
  openings: PlanOpening[]
  /** chimney, steps, shrubs, trees, porch light; plan space, outside rooms */
  features: Feature[]
  site: PlanSite
  scale: { basis: string; confidence: Confidence }
  /** plain-language assumptions the draft rests on; shown in the editor */
  assumptions: string[]
  /** the short list of high-value things for the user to confirm, in priority order */
  corrections: string[]
  /** free text provenance for the private copy (never shipped): "listing photos + walkthrough" */
  provenance?: string
}

/** A problem found while compiling/validating. `fatal` problems block applying to the 3D house. */
export interface PlanProblem {
  fatal: boolean
  message: string
  /** what to highlight in the editor */
  roomId?: string
  openingId?: string
}

export interface CompiledPlan {
  /** the full compiled layout: all levels' rooms and walls, each tagged with `level` */
  layout: import('./types').Layout
  problems: PlanProblem[]
}

/** the yard margins defaultSite() uses, so a sample house and a plan without overrides match */
export const SITE_DEFAULTS = { west: 3.5, east: 3.5, back: 6.5, front: 5.5, street: 2.2 } as const

export const isHousePlan = (v: unknown): v is HousePlan => {
  if (!v || typeof v !== 'object') return false
  const p = v as Partial<HousePlan>
  return p.version === HOUSE_PLAN_VERSION && typeof p.id === 'string' && Array.isArray(p.rooms) && Array.isArray(p.openings) && !!p.site
}

/** plan rectangle helpers */
export const roomSideSpan = (r: PlanRoom, side: Side): { from: [number, number]; to: [number, number] } => {
  switch (side) {
    case 'n':
      return { from: [r.x, r.y], to: [r.x + r.w, r.y] }
    case 's':
      return { from: [r.x, r.y + r.d], to: [r.x + r.w, r.y + r.d] }
    case 'w':
      return { from: [r.x, r.y], to: [r.x, r.y + r.d] }
    case 'e':
      return { from: [r.x + r.w, r.y], to: [r.x + r.w, r.y + r.d] }
  }
}

export const opposite = (s: Side): Side => (s === 'n' ? 's' : s === 's' ? 'n' : s === 'e' ? 'w' : 'e')

export type { Site }
