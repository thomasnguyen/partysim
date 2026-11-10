// Functional glyphs for the editor, one stroke weight on a 12-unit box.
import type { RoomKind } from '../layout/types'

const sofa = 'M2.2 6.2V4.6a1 1 0 0 1 1-1h5.6a1 1 0 0 1 1 1v1.6M1.5 6.2h9v2.6h-9zM2.6 8.8v1.2M9.4 8.8v1.2'
const KIND_PATH: Record<RoomKind, string> = {
  living: sofa,
  family: sofa,
  kitchen: 'M2.5 5h7v3.4a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2zM1 5h1.5M9.5 5H11M5 2.4v1.2M7 2.4v1.2',
  dining: 'M1.5 5.2h9M3 5.2v5M9 5.2v5M4.2 2.8h3.6',
  entry: 'M3.4 10.5V1.8h5.2v8.7M2 10.5h8M6.9 6.4h.01',
  hall: 'M1.5 6h9M3.6 3.9 1.5 6l2.1 2.1M8.4 3.9 10.5 6 8.4 8.1',
  bedroom: 'M1.5 10V2.8M1.5 7.2h9V10M10.5 7.2V5.6a1 1 0 0 0-1-1H5.4v2.6M2.9 5.6h1.4',
  study: 'M6 3.4C4.8 2.5 3.3 2.2 1.6 2.4v7.2c1.7-.2 3.2.1 4.4 1 1.2-.9 2.7-1.2 4.4-1V2.4C8.7 2.2 7.2 2.5 6 3.4zM6 3.4v7.2',
  bath: 'M1.5 6h9v1.4a2.6 2.6 0 0 1-2.6 2.6H4.1a2.6 2.6 0 0 1-2.6-2.6zM3 6V3.1a1.1 1.1 0 0 1 2.2 0M3.6 10v1M8.4 10v1',
  garage: 'M1.8 8.2V6.3L3.1 3.4h5.8l1.3 2.9v1.9zM1.8 8.2v1.6M10.2 8.2v1.6M3.6 6.4h.01M8.4 6.4h.01',
  laundry: 'M2 1.6h8v8.8H2zM2 4h8M8 7.2a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  stairs: 'M1.5 10.5h3v-3h3v-3h3v-3',
  other: 'M8 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
}

export const KIND_LABEL: Record<RoomKind, string> = {
  living: 'Living room',
  family: 'Family room',
  kitchen: 'Kitchen',
  dining: 'Dining',
  entry: 'Entry',
  hall: 'Hall',
  bedroom: 'Bedroom',
  study: 'Study',
  bath: 'Bath',
  garage: 'Garage',
  laundry: 'Laundry',
  stairs: 'Stairs',
  other: 'Other',
}

/** a kind glyph placed inside another SVG, `size` in that SVG's units */
export const KindGlyph = ({ kind, x, y, size }: { kind: RoomKind; x: number; y: number; size: number }) => (
  <svg x={x - size / 2} y={y - size / 2} width={size} height={size} viewBox="0 0 12 12" overflow="visible">
    <path d={KIND_PATH[kind] ?? KIND_PATH.other} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/** Nunito 800: the average glyph width in em, enough to decide whether a name fits a room */
const EM = 0.58

/** a room's name fitted into `widthPx` of room: full size first, then smaller, then two lines split at the space nearest
 * the middle. When even that needs less than `min`, `fits` is false: the lines come back at `min` for a caller that must
 * show the name anyway (the editor), and the stage 1 sheet draws the kind's mark instead. */
export function fitLabel(name: string, widthPx: number, max: number, min: number): { fs: number; lines: string[]; fits: boolean } {
  const room = widthPx * 0.9
  const at = (len: number) => Math.min(max, room / (len * EM))
  const one = at(name.length)
  if (one >= min) return { fs: one, lines: [name], fits: true }
  const words = name.split(' ')
  if (words.length < 2) return { fs: min, lines: [name], fits: false }
  let cut = 1
  let diff = Infinity
  for (let i = 1; i < words.length; i++) {
    const d = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length)
    if (d < diff) {
      diff = d
      cut = i
    }
  }
  const lines = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')]
  const two = at(Math.max(lines[0].length, lines[1].length))
  return two >= min ? { fs: two, lines, fits: true } : { fs: min, lines, fits: false }
}

export const TICK_PATH = 'M2 6.4 4.7 9 10 3.4'

export const Tick = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
    <path d={TICK_PATH} />
  </svg>
)

export const Undo = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 2.5 2 5l2.5 2.5M2 5h6.2a3.8 3.8 0 0 1 0 7.5H6" />
  </svg>
)

export const Redo = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.5 2.5 12 5 9.5 7.5M12 5H5.8a3.8 3.8 0 0 0 0 7.5H8" />
  </svg>
)

export const DoorAdd = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12.5h6.5M3 12.5V2.5h4.5v10M6 7.6h.01M11 3v4M9 5h4" />
  </svg>
)

export const SplitV = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <rect x="1.5" y="2.5" width="11" height="9" rx="1.5" />
    <path d="M7 2.5v9" strokeDasharray="1.6 1.4" />
  </svg>
)

export const SplitH = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <rect x="1.5" y="2.5" width="11" height="9" rx="1.5" />
    <path d="M1.5 7h11" strokeDasharray="1.6 1.4" />
  </svg>
)

export const Merge = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="1.5" y="2.5" width="11" height="9" rx="1.5" />
    <path d="M4.5 7h5M5.8 5.6 4.4 7l1.4 1.4M8.2 5.6 9.6 7 8.2 8.4" />
  </svg>
)

export const Trash = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 4h9M5.5 4V2.5h3V4M3.8 4l.6 7.5h5.2l.6-7.5" />
  </svg>
)

export const Download = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 2v7M4 6.2 7 9.2l3-3M2.5 11.8h9" />
  </svg>
)

export const UploadGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 9.5v-7M4 5.3 7 2.3l3 3M2.5 11.8h9" />
  </svg>
)

export const Chevron = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 4.5 6 7.5l3-3" />
  </svg>
)
