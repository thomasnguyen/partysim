// Each cue kind's glyph on the timeline: one row per kind in CUE (sim/types.ts), so a kind without one fails the build.
import type { ReactNode } from 'react'
import type { Cue, CueKind, ScareKind } from '../sim/types'
import flickerArt from '../assets/icons/scare-flicker.webp'
import slamArt from '../assets/icons/scare-slam.webp'
import fogArt from '../assets/icons/scare-fog.webp'
import { SCARE_NAME } from '../state/scareActions'
import pickUpArt from '../assets/icons/pick-up.webp'
import { simFrame } from '../sim/host'

/** each scare's tile art (src/assets/icons), shared by the Scares tray (ui/BuildRail.tsx) and the pins */
export const SCARE_ART: Record<ScareKind, string> = { flicker: flickerArt, slam: slamArt, fog: fogArt }

export const CUE_GLYPH: Record<CueKind, (c: Cue) => ReactNode> = {
  // the tile's own art, a touch bigger than the bead so it reads as the toy sitting on it
  scare: (c) => c.kind === 'scare' && <img src={SCARE_ART[c.scare]} alt="" width={18} height={18} draggable={false} />,
  drop: () => <img src={pickUpArt} alt="" width={18} height={18} draggable={false} />,
}

/** what a cue is called, for its pin's label */
export const CUE_LABEL: Record<CueKind, (c: Cue) => string> = {
  scare: (c) => (c.kind === 'scare' ? SCARE_NAME[c.scare] : ''),
  drop: (c) => (c.kind === 'drop' ? `Moved ${simFrame.world?.nameOfId(c.guestId) ?? 'a guest'}` : ''),
}
