// Each cue kind's glyph on the timeline: one row per kind in CUE (sim/types.ts), so a kind without one fails the build.
import type { ReactNode } from 'react'
import type { Cue, CueKind, CueOf, ScareCue, ScareKind, TroubleCue, TroubleKind } from '../sim/types'
import flickerArt from '../assets/icons/scare-flicker.webp'
import slamArt from '../assets/icons/scare-slam.webp'
import fogArt from '../assets/icons/scare-fog.webp'
import { SCARE_NAME } from '../state/scareActions'
import pickUpArt from '../assets/icons/pick-up.webp'
import { simFrame } from '../sim/host'
import iceArt from '../assets/icons/trouble-ice.webp'
import powerArt from '../assets/icons/trouble-power.webp'
import neighbourArt from '../assets/icons/trouble-neighbour.webp'
import rainArt from '../assets/icons/trouble-rain.webp'
import crashArt from '../assets/icons/trouble-crash.webp'
import { TROUBLE_NAME } from '../state/troubleActions'

/** one row per cue kind, each taking its own kind of cue */
type PerCue<R> = { [K in CueKind]: (c: CueOf<K>) => R }
/** a cue's row of a per-kind table */
export const cueRow = <R,>(table: PerCue<R>, c: Cue): R => (table[c.kind] as (c: Cue) => R)(c)

/** each scare's tile art (src/assets/icons), shared by the Scares tray (ui/BuildRail.tsx) and the pins */
export const SCARE_ART: Record<ScareKind, string> = { flicker: flickerArt, slam: slamArt, fog: fogArt }
/** each trouble's tile art, shared by the Trouble group (ui/EventLibrary.tsx) and the pins */
export const TROUBLE_ART: Record<TroubleKind, string> = { ice: iceArt, power: powerArt, neighbour: neighbourArt, rain: rainArt, gatecrash: crashArt }

export const CUE_GLYPH: PerCue<ReactNode> = {
  // the tile's own art, a touch bigger than the bead so it reads as the toy sitting on it
  scare: (c: ScareCue) => <img src={SCARE_ART[c.scare]} alt="" width={18} height={18} draggable={false} />,
  drop: () => <img src={pickUpArt} alt="" width={18} height={18} draggable={false} />,
  trouble: (c: TroubleCue) => <img src={TROUBLE_ART[c.trouble]} alt="" width={18} height={18} draggable={false} />,
}

/** what a cue is called, for its pin's label */
export const CUE_LABEL: PerCue<string> = {
  scare: (c: ScareCue) => SCARE_NAME[c.scare],
  drop: (c: CueOf<'drop'>) => `Moved ${simFrame.world?.nameOfId(c.guestId) ?? 'a guest'}`,
  trouble: (c: TroubleCue) => TROUBLE_NAME[c.trouble],
}

/** how many party minutes a cue's pin spans (0: a moment, no bar) */
export const CUE_SPAN: PerCue<number> = {
  scare: () => 0,
  drop: () => 0,
  trouble: (c: TroubleCue) => c.dur,
}
