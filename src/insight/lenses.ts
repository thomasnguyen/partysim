// The Flow heatmap's lenses: one row per question the ground overlay can answer about the night.
// field.ts fills one array per guest-fed lens in the same pass; scene/Heatmap.tsx draws the chosen one with its ramp;
// the lens pill (ui/LensPill.tsx) shows the label, the glyph and the caption. A new lens (food, say) is one more row.
import { S, type GuestBuffers, type PartySummary } from '../sim/types'

/** a per-guest byte buffer a lens can read (state, dance, talk, ...) */
type ByteField = { [K in keyof GuestBuffers]: GuestBuffers[K] extends Uint8Array ? K : never }[keyof GuestBuffers]

/**
 * How a lens's field fills: `everyone` is the original Flow picture (every guest, `heat.occ`); `guest` adds the
 * guest-seconds of guests whose `field[i] === is` (or whose `or.field[i] === or.is`); `speakers` is drawn from the yard's speakers, not accumulated.
 */
type LensSource = { by: 'everyone' } | { by: 'guest'; field: ByteField; is: number; or?: { field: ByteField; is: number } } | { by: 'speakers' }

export interface Lens {
  id: string
  label: string
  /** the glyph's id in ui/icons.tsx (LensGlyph) */
  glyph: 'flow' | 'talk' | 'dance' | 'lines' | 'loud' | 'food'
  /** low, mid, top of the ramp (sRGB); for `speakers`: the dance floor, the loud band, the ring crests */
  ramp: readonly [string, string, string]
  source: LensSource
  /** blur passes before the picture is normalised: a sparse field (a few circles, a line at the bar) gets more, and a
   *  lower normalising quantile, so its spots read as pools around the guests rather than specks under their feet */
  soften: number
  /** what the picture shows, one short line */
  shows: string
  /** the honest count beside it, from the live summary, and its words */
  count: (s: PartySummary) => number
  counted: string
}

export const LENSES = [
  {
    id: 'flow',
    label: 'Flow',
    glyph: 'flow',
    ramp: ['#ffb45a', '#ff8a3d', '#ffd6e6'],
    source: { by: 'everyone' },
    soften: 1,
    shows: 'Where guests bunch up',
    count: (s) => s.total,
    counted: 'here now',
  },
  {
    id: 'talk',
    label: 'Talk',
    glyph: 'talk',
    ramp: ['#a596ff', '#d2c6ff', '#ffffff'],
    source: { by: 'guest', field: 'talk', is: 1 },
    soften: 4,
    shows: 'Where guests talk',
    count: (s) => s.talking,
    counted: 'talking now',
  },
  {
    id: 'dance',
    label: 'Dance',
    glyph: 'dance',
    ramp: ['#b8329a', '#ff4fc8', '#ffd2f2'],
    source: { by: 'guest', field: 'dance', is: 1 },
    soften: 3,
    shows: 'Where guests dance',
    count: (s) => s.dancing,
    counted: 'dancing now',
  },
  {
    id: 'lines',
    label: 'Lines',
    glyph: 'lines',
    ramp: ['#d99a16', '#ffd23f', '#fff4c4'],
    source: { by: 'guest', field: 'state', is: S.queuing },
    soften: 6,
    shows: 'Where guests wait in line',
    count: (s) => s.byState.queuing,
    counted: 'in a line now',
  },
  {
    id: 'loud',
    label: 'Loud',
    glyph: 'loud',
    ramp: ['#ff4fc8', '#7fd8ff', '#e6f8ff'],
    source: { by: 'speakers' },
    soften: 1,
    shows: 'Dance floor, then no talk',
    count: (s) => s.gripes.loud,
    counted: "can't hear now",
  },
  {
    // a plate in hand, or at the head of a food line filling one; the food line itself is a queuing guest the buffers
    // cannot tell from a drinks line, so Lines keeps showing every line
    id: 'food',
    label: 'Food',
    glyph: 'food',
    ramp: ['#b07a3c', '#e0a458', '#fff0cf'],
    source: { by: 'guest', field: 'plate', is: 1, or: { field: 'state', is: S.eating } },
    soften: 5,
    shows: 'Where guests eat',
    count: (s) => s.eating,
    counted: 'eating now',
  },
] as const satisfies readonly Lens[]

export type LensId = (typeof LENSES)[number]['id']

export const lensIndex = (id: LensId) => LENSES.findIndex((l) => l.id === id)
