// The costume contest winner's moment: CrownDriver times it (wait for a hop peak, hang, arc) and writes crownFx.
// Crowd holds the winner and the confetti, raises the cups, and the camera rig swings a few degrees. Render state
// only: nothing here writes to the simulation, so the same seed still replays the same night.
import { useFrame } from '@react-three/fiber'
import { simFrame } from '../sim/host'
import { useToy } from '../state/store'
import { CROWN_ARC_S, CROWN_HANG_S, clamp01, crownFx, env } from './env'

/** the winner's hop rate, radians per second of env.time: Crowd.tsx uses the same number */
const HOP_RATE = 6.2

/** env.time's hop-peak index: |sin(HOP_RATE * t)| peaks where this value is a whole number plus 0.5 */
const hopIndex = () => (env.time * HOP_RATE) / Math.PI

/** the last hop index seen, so a peak is the frame the index crosses a peak */
let lastHop = 0

const cancel = () => {
  crownFx.phase = 'idle'
  crownFx.t = 0
  crownFx.arc = 0
}

/** Mount after EnvDriver (Scene.tsx) so env.time is this frame's. Runs at -2, like TwistDriver. */
export function CrownDriver() {
  useFrame((_, dt) => {
    const s = useToy.getState()
    const { party } = s
    const world = simFrame.world
    const win = world ? world.winner() : null
    const still = s.reducedMotion
    const live = party.playing && !party.seeking && !s.cinematic

    // reduced motion turned on or off during a moment ends it at once (the cups go down with it)
    if (still !== crownFx.still) {
      crownFx.still = still
      cancel()
    }
    // a seek, a pause or the trailer ends a moment in progress
    if (!live && crownFx.phase !== 'idle') cancel()

    if (!win) {
      crownFx.winnerId = -1
      cancel()
      return
    }
    if (win.id !== crownFx.winnerId) {
      // a crown edge: a new winner, so any older moment ends and this one starts only if the party is live
      crownFx.winnerId = win.id
      cancel()
      if (live) {
        if (still) {
          // no hop to wait for and no camera move: the cups go up at once and hold for the winner window
          crownFx.phase = 'arc'
        } else {
          crownFx.phase = 'wait'
          lastHop = hopIndex()
        }
      }
    }

    switch (crownFx.phase) {
      case 'wait': {
        crownFx.t += dt
        const now = hopIndex()
        // the next hop peak: the index crosses a whole number plus half
        if (Math.floor(lastHop + 0.5) < Math.floor(now + 0.5)) {
          crownFx.phase = 'hang'
          crownFx.t = 0
        }
        lastHop = now
        break
      }
      case 'hang': {
        crownFx.t += dt
        if (crownFx.t >= CROWN_HANG_S) {
          crownFx.phase = 'arc'
          crownFx.t = 0
          crownFx.arc = 0
        }
        break
      }
      case 'arc': {
        crownFx.t += dt
        // under reduced motion the arc holds the cups until the winner goes (the sim ends the window), no camera move
        if (still) break
        crownFx.arc = clamp01(crownFx.t / CROWN_ARC_S)
        if (crownFx.t >= CROWN_ARC_S) cancel()
        break
      }
      case 'idle':
      default:
        break
    }
  }, -2)
  return null
}
