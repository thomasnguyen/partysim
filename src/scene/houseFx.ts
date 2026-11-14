// The house's scare dials: plain mutable values the scene reads in useFrame. scene/ScareFx.tsx (the scare lane)
// writes them from world.cueLog; scene/House.tsx reads them (a room's lamp, a door's leaf). Both zero: no change.

/** room indices the dials cover (index into layout.rooms) */
const MAX_ROOMS = 64

/** per room index, 0 to 1: how far a flicker has the room's lamp down this frame */
export const roomFlicker = new Float32Array(MAX_ROOMS)

/** Door_Key (`wall.id:at`, scene/buildHouse.ts DoorSpec.id) -> the simFrame.clock it slammed */
export const doorSlam = new Map<string, number>()
