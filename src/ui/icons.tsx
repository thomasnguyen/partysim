/* Authored SVG: one stroke weight (1.6 on a 14 box), toy proportions. Every UI glyph lives here; a size or weight
   prop keeps an existing glyph exactly as it renders where it differs. */
import type { RoomLight } from '../layout/types'
import type { Lens } from '../insight/lenses'
import type { TwistFx } from '../sim/games'

export const Arrow = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 9h11M9.5 4l5 5-5 5" />
  </svg>
)

/** back out of a close-up: an arrow home, the same stroke as Arrow */
export const Back = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.5 7h-9M6 3.2 2.2 7 6 10.8" />
  </svg>
)

export const Plus = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M6 1.5v9M1.5 6h9" />
  </svg>
)

/** one fewer: the Plus without its upright */
export const Minus = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M1.5 6h9" />
  </svg>
)

export const X = () => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <path d="M2 2l8 8M10 2l-8 8" />
  </svg>
)

/** a room's light: bright, a bulb with its rays; cozy, a candle's flame; dark, the moon (all it has left) */
export const LightGlyph = ({ light }: { light: RoomLight }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {light === 'bright' ? (
      <path d="M7 4.2a2.8 2.8 0 1 1 0 5.6 2.8 2.8 0 0 1 0-5.6zM7 1v.8M7 12.2v.8M1 7h.8M12.2 7h.8M2.8 2.8l.6.6M10.6 10.6l.6.6M2.8 11.2l.6-.6M10.6 3.4l.6-.6" />
    ) : light === 'cozy' ? (
      <path d="M7 1.6c1.6 1.7 2.4 3 2.4 4.2a2.4 2.4 0 0 1-4.8 0c0-.8.4-1.5 1-2.1.3.6.7.9 1.1.9C6.4 3.6 6.5 2.6 7 1.6zM4.5 10.4h5M5.6 12.6h2.8" />
    ) : (
      <path d="M10.8 9.2A4.8 4.8 0 0 1 4.8 3.2a4.8 4.8 0 1 0 6 6z" />
    )}
  </svg>
)

export const Broom = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9.5 1.5L5 6m0 0L2 12.5h6L9 8.5 5 6z" />
  </svg>
)

export const Swap = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 5h8.5M8 2.5 10.5 5 8 7.5M12 9H3.5M6 6.5 3.5 9 6 11.5" />
  </svg>
)

export const Play = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2l9 5-9 5z" fill="currentColor" /></svg>
)
export const Pause = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><path d="M3 2h3v10H3zM8 2h3v10H8z" fill="currentColor" /></svg>
)
export const Restart = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.5 7A4.5 4.5 0 1 1 7 2.5h2.5M8 1l2 1.5L8 4" />
  </svg>
)
export const Dice = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
    <rect x="2" y="2" width="10" height="10" rx="2.2" />
    <circle cx="5" cy="5" r=".9" fill="currentColor" stroke="none" /><circle cx="9" cy="9" r=".9" fill="currentColor" stroke="none" /><circle cx="9" cy="5" r=".9" fill="currentColor" stroke="none" /><circle cx="5" cy="9" r=".9" fill="currentColor" stroke="none" />
  </svg>
)
export const RotateLeft = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2.5 7A4.5 4.5 0 1 0 7 2.5H4.5M6 1 4 2.5 6 4" />
  </svg>
)
export const RotateRight = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11.5 7A4.5 4.5 0 1 1 7 2.5h2.5M8 1l2 1.5L8 4" />
  </svg>
)
/** a tick; one drawing on a 14 box, sized and weighted per use */
export const Check = ({ size = 12, strokeWidth = 2, className }: { size?: number; strokeWidth?: number; className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d="m2.8 7.4 2.7 2.7 5.7-6.2" />
  </svg>
)
/** a chevron pointing down: a select's caret, an accordion's head */
export const ChevronDown = ({ size = 14, strokeWidth = 1.6, className }: { size?: number; strokeWidth?: number; className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d="m3.5 5.5 3.5 3.5 3.5-3.5" />
  </svg>
)
/** an arrow out of the page, for links to a retailer */
export const OutArrow = ({ size = 10, strokeWidth = 1.6 }: { size?: number; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.2 1.8h5v5M8 2 2 8" />
  </svg>
)
/** a viewfinder closing in on a dot: jump to an event */
export const Jump = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 5V3.4C2 2.6 2.6 2 3.4 2H5M9 2h1.6c.8 0 1.4.6 1.4 1.4V5M12 9v1.6c0 .8-.6 1.4-1.4 1.4H9M5 12H3.4C2.6 12 2 11.4 2 10.6V9" />
    <path d="M7 7h.01" strokeWidth="2.6" />
  </svg>
)
export const Calendar = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="3" width="10" height="9" rx="2" />
    <path d="M2 6.2h10M5 1.6v2.6M9 1.6v2.6" />
  </svg>
)
/** two heads, one in front */
export const Guests = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="5.2" cy="4.6" r="2.3" />
    <path d="M1.4 12.2c.3-2.6 1.9-4 3.8-4s3.5 1.4 3.8 4z" />
    <path d="M9.4 3.1a2.1 2.1 0 0 1 0 3.6M10.4 8.6c1.3.5 2 1.7 2.2 3.6h-2" />
  </svg>
)
/** a sheet of paper with three ruled lines: the run of show */
export const Sheet = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3.2 1.8h5.2l2.8 2.8v7.6H3.2z" />
    <path d="M8.2 1.9v2.9h2.8M5.2 7h3.6M5.2 9.4h3.6" />
  </svg>
)
/** a chain link, on the CTA that copies the invite */
export const Link = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6.6 9.4a2.8 2.8 0 0 0 4 0l2.2-2.2a2.8 2.8 0 0 0-4-4l-.9.9M9.4 6.6a2.8 2.8 0 0 0-4 0L3.2 8.8a2.8 2.8 0 0 0 4 4l.9-.9" />
  </svg>
)
/** save to disk: the trailer export */
export const Save = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M8 2.5v7.2M4.9 6.8 8 9.9l3.1-3.1M3 12.8h10" />
  </svg>
)
export const Pencil = () => (
  <svg width="13" height="13" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12l.9-3.4L9.6 1.9a1.3 1.3 0 0 1 1.8 0l.7.7a1.3 1.3 0 0 1 0 1.8L5.4 11.1 2 12zM8.6 2.9l2.5 2.5" />
  </svg>
)
export const Upload = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 11.5V3M5.5 6.5 9 3l3.5 3.5M3 12.5v2a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-2" />
  </svg>
)
export const Speaker = ({ on }: { on: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 7h2.6L9.5 3.6v10.8L5.6 11H3z" fill="currentColor" fillOpacity={on ? 0.9 : 0.35} />
    {on ? <path d="M12 6.3a3.6 3.6 0 0 1 0 5.4M14 4.4a6.4 6.4 0 0 1 0 9.2" /> : <path d="M12 6.5l4 5M16 6.5l-4 5" />}
  </svg>
)

/** A toy camera for the photo pins: rounded body, a bump on top, one lens. */
export const Camera = ({ size = 14, strokeWidth = 1.6 }: { size?: number; strokeWidth?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.8 5c0-.7.5-1.2 1.2-1.2h1.5l.9-1.5h3.2l.9 1.5H11c.7 0 1.2.5 1.2 1.2v5.5c0 .7-.5 1.2-1.2 1.2H3c-.7 0-1.2-.5-1.2-1.2z" />
    <circle cx="7" cy="7.6" r="2.1" />
  </svg>
)

/**
 * A toy house giving off light, three rays off its roof: the mark of a twist that changes the 3D house while its game is
 * live (`Twist.fx`). Rays, not a plus: a plus reads as "add". The two parts are named so the event tag can play the
 * twist in miniature (the house dims, the rays blink). The glyph and what it says travel together, since four surfaces
 * (library, editor, tag, guest card) show both. The test id rides on the svg so a script finds the mark wherever it is drawn.
 */
export const TwistFxGlyph = ({ size = 12, className }: { size?: number; className?: string }) => (
  <svg className={className} width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" data-testid="twist-fx-glyph">
    <path className="tfx-house" d="M2.6 9.7 7 6l4.4 3.7V13H2.6z" />
    <path className="tfx-rays" d="M7 3.8V1.4M3.7 4.9 2.2 3.4M10.3 4.9l1.5-1.5" />
  </svg>
)
/**
 * What the house does while each kind of twist is on, in the games' voice; the clause follows the twist's rule.
 * Each line says only what scene/TwistFx.tsx draws (its DIALS and glows), never more.
 */
export const TWIST_FX_SAYS: Record<TwistFx, string> = {
  blackout: 'the lights fall to embers, glow balls over the table',
  'glow-only': 'the yard goes dark, glow sticks on every dancer',
  'lights-out': 'the house dims, glow sticks on every hunter',
  spotlight: 'a spotlight finds the game',
  flash: 'the camera flashes',
  sync: 'the lamps pulse and the players hop to one beat',
  brew: 'a green glow over the game',
  flicker: 'the lamps start to fail',
}

/** the Flow heatmap's lenses (insight/lenses.ts `glyph`): trails, a speech bubble, a note, a line of heads, sound rings */
const LENS_PATHS: Record<Lens['glyph'], React.ReactNode> = {
  flow: <path d="M1.8 4.6c2.2-1.8 4 1.8 6.2 0s2.8-1 4.2-.6M1.8 9.4c2.2-1.8 4 1.8 6.2 0s2.8-1 4.2-.6" />,
  talk: <path d="M3 2.6h8a1.4 1.4 0 0 1 1.4 1.4v4.4A1.4 1.4 0 0 1 11 9.8H7.4L4.6 12V9.8H3a1.4 1.4 0 0 1-1.4-1.4V4A1.4 1.4 0 0 1 3 2.6z" />,
  dance: (
    <>
      <path d="M5.4 10.6V3.2l6-1.4v7.4" />
      <circle cx="3.9" cy="10.6" r="1.6" />
      <circle cx="9.9" cy="9.2" r="1.6" />
    </>
  ),
  lines: (
    <>
      <circle cx="2.8" cy="5" r="1.3" />
      <circle cx="7" cy="5" r="1.3" />
      <circle cx="11.2" cy="5" r="1.3" />
      <path d="M1 11.4c.2-1.7.9-2.6 1.8-2.6s1.6.9 1.8 2.6M5.2 11.4c.2-1.7.9-2.6 1.8-2.6s1.6.9 1.8 2.6M9.4 11.4c.2-1.7.9-2.6 1.8-2.6s1.6.9 1.8 2.6" />
    </>
  ),
  loud: (
    <>
      <circle cx="3" cy="7" r="1.1" fill="currentColor" stroke="none" />
      <path d="M5.6 4.8a3.1 3.1 0 0 1 0 4.4M8.2 2.9a5.8 5.8 0 0 1 0 8.2M10.8 1.4a8.2 8.2 0 0 1 0 11.2" />
    </>
  ),
  food: (
    <>
      <circle cx="7" cy="7.4" r="4.6" />
      <circle cx="7" cy="7.4" r="1.7" />
      <path d="M1.4 1.8v3M12.6 1.8v3" />
    </>
  ),
}
export const LensGlyph = ({ id }: { id: Lens['glyph'] }) => (
  <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {LENS_PATHS[id]}
  </svg>
)
