// Heights in world units (y up) shared by the scene that draws a surface and the sim that stands guests on it.
// No imports, so src/sim can read it without pulling in React or three.

/** the top of every room floor slab */
export const FLOOR_Y = 0.03
/** the matte stage the yard sits on, below the chunky plinth */
export const STAGE_Y = -0.42
/** the shadow-catching ground under the yard base plate */
export const GROUND_Y = STAGE_Y - 0.34
/** yard surfaces sit a hair above the matte stage */
export const YARD_Y = STAGE_Y + 0.02
/** the street's asphalt sits a hair under the lawn; guests on it stand here */
export const STREET_Y = YARD_Y - 0.008
/** exterior walls grow outward only, so rooms keep their data-driven size */
export const EXTERIOR_GROW = 0.1

/** treads on the steps a layout lists (the front ones in both samples) */
export const FRONT_TIERS = 3
/** treads on the back steps every back door gets when the layout lists none */
export const BACK_TIERS = 2
/** top of tread `tier` (0 = nearest the house) when the steps' depth is cut into `tiers` treads */
export const stepTopY = (tier: number, tiers: number) => FLOOR_Y + (YARD_Y - FLOOR_Y) * ((tier + 0.72) / tiers)
