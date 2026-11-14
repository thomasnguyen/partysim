// Each cue kind's glyph on the timeline: one row per kind in CUE (sim/types.ts), so a kind without one fails the build.
import type { ReactNode } from 'react'
import type { Cue, CueKind, ScareCue } from '../sim/types'
import { EventGlyph } from './EventChip'

export const CUE_GLYPH: Record<CueKind, (c: Cue) => ReactNode> = {
  scare: () => <EventGlyph icon="ghost" size={11} />,
}

/** what a cue is called, for its pin's label */
export const CUE_LABEL: Record<CueKind, (c: Cue) => string> = {
  scare: (c: ScareCue) => (c.scare === 'flicker' ? 'Flicker' : c.scare === 'slam' ? 'Door slam' : 'Fog roll'),
}
