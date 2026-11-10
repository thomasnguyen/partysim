// The trailer's clock and its title cards. Pure data: the camera (CameraRig), the HTML layer (Cinematic) and the
// recorder all read the same schedule, type and motion curves, so the export matches the screen.
import { MINUTES_PER_SECOND, PARTY_START_MIN, type PartyEvent, type EventKind } from '../sim/types'
import { formatClock, parseDate } from '../sim/clock'

/** seconds */
export const TRAILER_TOTAL = 22
export const BEATS = {
  arrive: [0, 4],
  inside: [4, 9],
  backyard: [9, 15],
  scare: [15, 18],
  night: [18, 22],
} as const
/** the DJ set the trailer shows: the earliest one on the night; null when there is none */
export const headlineSet = (events: readonly PartyEvent[]): PartyEvent | null => {
  let best: PartyEvent | null = null
  for (const e of events) if (e.style === 'dj' && (!best || e.at < best.at)) best = e
  return best
}
/** party minutes the floor has to fill before the camera reaches it */
const DJ_FILL_MIN = 6
/** the party minute a take starts from so the backyard beat opens DJ_FILL_MIN into the set and closes before it ends */
export const djTakeMinute = (set: PartyEvent): number => {
  const beatSpan = (BEATS.backyard[1] - BEATS.backyard[0]) * MINUTES_PER_SECOND
  const fill = Math.min(DJ_FILL_MIN, Math.max(0, set.duration - beatSpan - 1))
  return Math.max(0, set.at + fill - BEATS.backyard[0] * MINUTES_PER_SECOND)
}
/**
 * The opener: the take starts top-down on the plan inked on its sheet (scene/PlanInk.tsx), holds a breath, the paper
 * goes as the walls rise out of the lines, and the camera eases into the arrive beat. The paper is gone before the
 * title has closed up, so the title never sits on cream. Seconds.
 */
export const OPENER_INK = { hold: 0.3, paper: 0.45, fly: BEATS.arrive[1] } as const
/** the reaper fires a beat after the snap, so the viewer sees it still first */
export const SCARE_FIRE_AT = 15.45

/** the jack-o'-lanterns turn to the lens a breath before the reaper fires, hold one beat, then look away */
const STARE = { at: SCARE_FIRE_AT - 0.1, snap: 0.12, hold: 0.6, relax: 0.45 }
/** 0 (each pumpkin faces where it was placed) to 1 (every carved face on the camera) at trailer time t */
export const pumpkinStare = (t: number): number => {
  const u = t - STARE.at
  if (u <= 0) return 0
  // the snap: fast out of the gate, settling onto the lens (ease-out cubic)
  if (u < STARE.snap) return 1 - (1 - u / STARE.snap) ** 3
  const r = u - STARE.snap - STARE.hold
  if (r <= 0) return 1
  if (r >= STARE.relax) return 0
  // the relax: an unhurried turn back (ease-in-out sine)
  return 0.5 + 0.5 * Math.cos((Math.PI * r) / STARE.relax)
}

export type CardKind = 'big' | 'hot' | 'info' | 'last'
/** a line's job inside its card: the tracked small-caps eyebrow, the main line, the quieter sub line */
export type LineRole = 'eyebrow' | 'main' | 'sub'
export interface Card {
  id: string
  kind: CardKind
  text: string
  /** seconds on the trailer clock */
  at: number
  dur: number
  /** stays up to the end instead of fading out */
  hold?: boolean
  /** vertical centre, fraction of the viewport */
  y: number
  /** explicit lines (else the layer fits the text, breaking at " · ") */
  lines?: string[]
  /** one role per explicit line; every line is 'main' when absent */
  roles?: LineRole[]
  /** how the lines arrive: a blur-in settle, a slow tracking close (the opener), or rising from under a mask (the end title) */
  enter?: 'settle' | 'close' | 'rise'
  /** type size multiplier on the kind's size (the end title sits smaller so the house gets the frame) */
  size?: number
}

/** "Saturday, November 14 · 8 pm" from the party's date and start; "This Halloween" when there is no date */
export const dateLine = (iso: string | undefined, startMin: number | undefined): string => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return 'This Halloween'
  const d = parseDate(iso)
  const day = d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  if (startMin === undefined) return day
  return `${day} · ${formatClock(startMin, { minutes: 'nonzero' })}`
}

/** the date card's three lines: weekday eyebrow, "November 14", "from 8 pm"; a dateless party gets "This Halloween" */
const dateCardLines = (iso: string | undefined, startMin: number | undefined): { lines: string[]; roles: LineRole[] } => {
  const time = startMin === undefined ? null : `from ${formatClock(startMin, { minutes: 'nonzero' })}`
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return time ? { lines: ['This Halloween', time], roles: ['main', 'sub'] } : { lines: ['This Halloween'], roles: ['main'] }
  }
  const d = parseDate(iso)
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' })
  const day = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
  return time ? { lines: [weekday, day, time], roles: ['eyebrow', 'main', 'sub'] } : { lines: [weekday, day], roles: ['eyebrow', 'main'] }
}

/** which events make the poster: the social headliners first, the scare never (the trailer shows it) */
const HEADLINE: Record<EventKind, number> = { costume: 0, toast: 1, game: 2, 'last-call': 3, scare: 99 }

/** the two headline events, in the order they happen: "Costume contest at 10:30 · Midnight toast" */
export const eventsLine = (events: readonly PartyEvent[], startMin: number): string | null => {
  const pick = [...events]
    .filter((e) => e.kind !== 'scare' && e.label.trim())
    .sort((a, b) => HEADLINE[a.kind] - HEADLINE[b.kind] || a.at - b.at)
    .slice(0, 2)
    .sort((a, b) => a.at - b.at)
  if (!pick.length) return null
  // a label that already names its time ("Midnight toast", "Toast at 12") keeps its own words
  const timed = (e: PartyEvent) => (/midnight|\d|noon/i.test(e.label) ? e.label.trim() : `${e.label.trim()} at ${formatClock(startMin + e.at, { minutes: 'nonzero', suffix: false })}`)
  return pick.map(timed).join(' · ')
}

export interface CardSource {
  date?: string
  startMin?: number
  events?: readonly PartyEvent[]
  /** the guest the invite is addressed to; falsy = no name card and the schedule is unchanged */
  to?: string
}

/** the first word of a trimmed name ("Priya Patel" -> "Priya"); empty when there is none */
const first = (name: string): string => name.trim().split(/\s+/)[0] ?? ''

/** the weekday and date without the time: "Saturday, November 14" (or "This Halloween"); the date card's day */
export const dayLine = (iso: string | undefined): string => dateLine(iso, undefined)

/** the cards, timed to the beats; a name card (kind hot) sits between the events card and the closing tag when `to` is known */
export const buildCards = (p: CardSource): Card[] => {
  const startMin = p.startMin ?? PARTY_START_MIN
  const date = dateCardLines(p.date, p.startMin)
  const to = p.to
  const cards: Card[] = [
    { id: 'title', kind: 'big', text: 'Coming to your house.', enter: 'close', at: 0.7, dur: 3.2, y: 0.5 },
    { id: 'date', kind: 'hot', text: dateLine(p.date, p.startMin), lines: date.lines, roles: date.roles, at: 4.6, dur: 4.2, y: 0.5 },
  ]
  const ev = eventsLine(p.events ?? [], startMin)
  // the events read as a bill: an eyebrow, then one line per headliner, low in the frame so the crowd stays clear.
  // with a name the events card shortens and frees the beat for the name card, still on screen when the reaper fires
  if (ev) cards.push({ id: 'events', kind: 'info', text: ev, lines: ['On the night', ...ev.split(' · ')], roles: ['eyebrow', ...ev.split(' · ').map(() => 'main' as const)], at: to ? 9.9 : 10.2, dur: to ? 2.7 : 4.6, y: 0.71 })
  if (to) cards.push({ id: 'name', kind: 'hot', text: `${first(to)}. · ${dayLine(p.date)}.`.toLocaleUpperCase(), at: 12.9, dur: 2.7, y: 0.5 })
  cards.push(
    { id: 'tag', kind: 'big', text: 'Your place. After dark.', lines: ['Your place.', 'After dark.'], enter: 'rise', size: 0.82, at: 18.5, dur: TRAILER_TOTAL + 1 - 18.5, hold: true, y: 0.235 },
    { id: 'rsvp', kind: 'last', text: 'RSVP at the door', at: 19.9, dur: TRAILER_TOTAL + 1 - 19.9, hold: true, y: 0.365 },
  )
  return cards
}

export const activeCards = (cards: readonly Card[], t: number) => cards.filter((c) => t >= c.at && t < c.at + c.dur)

/* ---------- type: one table for the HTML layer (cinematic.css mirrors it) and the recorder ---------- */

/** CSS font size of a card kind's main line at a viewport width (mirrors cinematic.css) */
export const cardFontPx = (kind: CardKind, vw: number) => {
  const clamp = (lo: number, v: number, hi: number) => Math.min(hi, Math.max(lo, v))
  if (kind === 'info') return clamp(26, vw * 0.042, 60)
  if (kind === 'last') return clamp(17, vw * 0.022, 26)
  if (kind === 'hot') return clamp(36, vw * 0.066, 96)
  return clamp(34, vw * 0.07, 92)
}
export const cardWeight = (kind: CardKind) => (kind === 'last' ? 750 : kind === 'info' ? 850 : kind === 'hot' ? 1000 : 900)
export const CARD_FONT = '"Nunito Variable", ui-rounded, "SF Pro Rounded", system-ui, sans-serif'

export interface LineStyle {
  px: number
  weight: number
  /** em */
  tracking: number
  /** multiple of px */
  lineHeight: number
  upper: boolean
  color: string
  /** the warm halo behind the fill; transparent for none */
  glow: string
}

/** --peach in src/index.css; the canvas cannot read a variable, so the value is mirrored here */
const PEACH = '#ffe3cf'
const PEACH_TYPE = '#ffd9b4'
const EYEBROW = 'rgba(255, 227, 207, 0.8)'
/** the small roles never drop under these on a phone (the guest page plays the same trailer at 390 wide) */
const EYEBROW_MIN_PX = 12
const SUB_MIN_PX = 15
const GLOW_WARM = 'rgba(255, 138, 61, 0.22)'
const GLOW_HOT = 'rgba(255, 122, 51, 0.45)'
const NONE = 'rgba(0, 0, 0, 0)'

/** how a line of a card is set: size, weight, tracking, line height, case and colour (cinematic.css mirrors it) */
export const lineStyle = (kind: CardKind, role: LineRole, vw: number): LineStyle => {
  const main = cardFontPx(kind, vw)
  if (role === 'eyebrow') return { px: Math.max(EYEBROW_MIN_PX, main * (kind === 'info' ? 0.3 : 0.24)), weight: 800, tracking: 0.26, lineHeight: 1.7, upper: true, color: EYEBROW, glow: NONE }
  if (role === 'sub') return { px: Math.max(SUB_MIN_PX, main * 0.4), weight: 800, tracking: 0.01, lineHeight: 1.55, upper: false, color: PEACH_TYPE, glow: GLOW_WARM }
  if (kind === 'hot') return { px: main, weight: 1000, tracking: -0.025, lineHeight: 1, upper: false, color: '#ff9a4d', glow: GLOW_HOT }
  if (kind === 'last') return { px: main, weight: 750, tracking: 0.22, lineHeight: 1.2, upper: true, color: 'rgba(255, 217, 180, 0.86)', glow: NONE }
  if (kind === 'info') return { px: main, weight: 850, tracking: -0.015, lineHeight: 1.08, upper: false, color: PEACH, glow: GLOW_WARM }
  return { px: main, weight: 900, tracking: -0.02, lineHeight: 1, upper: false, color: PEACH_TYPE, glow: GLOW_WARM }
}

/** the role of line i of a card */
export const lineRole = (card: Card, i: number): LineRole => card.roles?.[i] ?? 'main'

let measureCtx: CanvasRenderingContext2D | null = null
const measurer = () => {
  if (typeof document === 'undefined') return null
  measureCtx ??= document.createElement('canvas').getContext('2d')
  return measureCtx
}
/** a role's font size from a main size (mirrors lineStyle's ratios with the phone floors) */
const rolePx = (kind: CardKind, role: LineRole, mainPx: number): number => {
  if (role === 'eyebrow') return Math.max(EYEBROW_MIN_PX, mainPx * (kind === 'info' ? 0.3 : 0.24))
  if (role === 'sub') return Math.max(SUB_MIN_PX, mainPx * 0.4)
  return mainPx
}

/** trim and collapse inner whitespace to single spaces */
const normalise = (s: string): string => s.trim().replace(/\s+/g, ' ')

/** wrap text at a main px: whole, split at " · ", then balanced word wrap (the existing cardLines passes) */
const wrapInitial = (text: string, card: Card, mainPx: number, ctx: CanvasRenderingContext2D, maxW: number, size: number, vw: number): string[] => {
  const st = lineStyle(card.kind, 'main', vw)
  const rpx = mainPx * size
  ctx.font = `${st.weight} ${rpx}px ${CARD_FONT}`
  ctx.letterSpacing = `${st.tracking * rpx}px`
  const fitsMain = (s: string) => ctx.measureText(s).width * 0.98 <= maxW
  if (fitsMain(text)) return [text]
  const parts = text.split(' · ')
  if (parts.length > 1 && parts.every(fitsMain)) return parts
  const words = text.split(' ')
  for (let n = 2; n <= 4; n++) {
    const target = ctx.measureText(text).width / n
    const out: string[] = []
    let cur = ''
    for (const w of words) {
      const next = cur ? `${cur} ${w}` : w
      if (cur && ctx.measureText(next).width > target * 1.08 && out.length < n - 1) { out.push(cur); cur = w }
      else cur = next
    }
    out.push(cur)
    if (out.every(fitsMain)) return out
  }
  return [text]
}

/** greedily re-wrap a line's words at a given role/px so each sub-line fits, before any hyphenation */
const reWrap = (words: string[], card: Card, mainPx: number, role: LineRole, ctx: CanvasRenderingContext2D, maxW: number, size: number, vw: number): string[] => {
  const st = lineStyle(card.kind, role, vw)
  const rpx = rolePx(card.kind, role, mainPx) * size
  ctx.font = `${st.weight} ${rpx}px ${CARD_FONT}`
  ctx.letterSpacing = `${st.tracking * rpx}px`
  const fits = (s: string) => ctx.measureText(st.upper ? s.toUpperCase() : s).width * 0.98 <= maxW
  const out: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (cur && !fits(next)) { out.push(cur); cur = w }
    else cur = next
  }
  out.push(cur)
  return out
}

/** break a word that still does not fit at the floor: longest prefix + '-' per line, never overflowing maxW */
const hyphenate = (word: string, measure: (s: string) => number, maxW: number): string[] => {
  const out: string[] = []
  let rest = word
  while (rest && measure(rest) * 0.98 > maxW) {
    let best = 0
    for (let i = rest.length - 1; i >= 1; i--) {
      if (rest[i - 1] === '-') continue // never break right after an existing hyphen
      if (measure(rest.slice(0, i) + '-') * 0.98 <= maxW) { best = i; break }
    }
    if (best === 0) best = 1 // even one char + '-' does not fit; force one so progress is made
    out.push(rest.slice(0, best) + '-')
    rest = rest.slice(best)
  }
  if (rest) out.push(rest)
  return out.length ? out : [word]
}

export interface FitResult { lines: string[]; px: number }

/** fit a card to a viewport: wrap, shrink the font in 4% steps to a 60% floor, then hyphenate; returns the lines and px */
export const fitCard = (card: Card, vw: number): FitResult => {
  const ctx = measurer()
  const normalPx = cardFontPx(card.kind, vw)
  const maxW = vw * 0.86
  const size = card.size ?? 1

  if (!ctx) {
    if (card.lines) return { lines: card.lines.map(normalise), px: normalPx }
    const text = card.kind === 'last' ? card.text.toUpperCase() : card.text
    return { lines: [text], px: normalPx }
  }

  // measure a line at a main px for its role, with the role's weight, tracking and case
  const widthOf = (line: string, role: LineRole, mainPx: number): number => {
    const st = lineStyle(card.kind, role, vw)
    const rpx = rolePx(card.kind, role, mainPx) * size
    ctx.font = `${st.weight} ${rpx}px ${CARD_FONT}`
    ctx.letterSpacing = `${st.tracking * rpx}px`
    return ctx.measureText(st.upper ? line.toUpperCase() : line).width
  }
  const fits = (line: string, role: LineRole, mainPx: number) => widthOf(line, role, mainPx) * 0.98 <= maxW

  // step 1: initial lines — explicit, or whole / split at " · " / balanced word wrap at the normal px
  let lines: string[]
  if (card.lines) {
    lines = card.lines.map(normalise)
  } else {
    const text = normalise(card.text)
    const display = card.kind === 'last' ? text.toUpperCase() : text
    lines = wrapInitial(display, card, normalPx, ctx, maxW, size, vw)
  }

  // step 2: shrink the main px in 4% steps until every line fits, down to 60% of normal
  const floor = normalPx * 0.6
  let px = normalPx
  const allFit = (mp: number) => lines.every((l, i) => fits(l, lineRole(card, i), mp))
  while (!allFit(px) && px > floor + 0.01) px = Math.max(floor, px * 0.96)
  if (px < floor) px = floor

  // step 3: hyphenate any line that still does not fit at the floor (re-wrap its words first if it has spaces)
  if (!allFit(px)) {
    const result: string[] = []
    for (let i = 0; i < lines.length; i++) {
      const role = lineRole(card, i)
      if (fits(lines[i], role, px)) {
        result.push(lines[i])
      } else {
        const words = lines[i].split(' ')
        const sub = words.length > 1 ? reWrap(words, card, px, role, ctx, maxW, size, vw) : [lines[i]]
        for (const s of sub) {
          if (fits(s, role, px)) result.push(s)
          else result.push(...hyphenate(s, (t) => widthOf(t, role, px), maxW))
        }
      }
    }
    lines = result
  }

  // a word wrap can leave the " · " separator at a line's edge ("· SATURDAY,"); the break already separates them
  return { lines: lines.map((l) => l.replace(/^· /, '').replace(/ ·$/, '')), px }
}

/** the lines of a card, fitted to the viewport (delegates to fitCard) */
export const cardLines = (card: Card, vw: number): string[] => fitCard(card, vw).lines

/** a factor (≤ 1) that shrinks a card with explicit lines until its widest line fits 86% of the viewport */
export const cardFit = (card: Card, vw: number): number => {
  if (!card.lines) return 1
  const ctx = measurer()
  if (!ctx) return 1
  let k = 1
  const size = card.size ?? 1
  card.lines.forEach((line, i) => {
    const st = lineStyle(card.kind, lineRole(card, i), vw)
    ctx.font = `${st.weight} ${st.px * size}px ${CARD_FONT}`
    ctx.letterSpacing = `${st.tracking * st.px * size}px`
    const w = ctx.measureText(st.upper ? line.toUpperCase() : line).width
    if (w > vw * 0.86) k = Math.min(k, (vw * 0.86) / w)
  })
  return k
}

/* ---------- the film grade: grain and the vignette's breath, drawn by both layers ---------- */

/** the vignette scales up and back by this much over one breath */
const VIGNETTE_BREATH = 0.045
/** seconds per breath */
const VIGNETTE_PERIOD = 7
/** the vignette closes in by this much for the scare, from just before the snap until the night beat lets it go */
const VIGNETTE_SCARE = 0.07
/** the vignette's scale at trailer time t: the breath, and the tighten into the scare */
export const vignetteScale = (t: number, reduced = false) => {
  if (reduced) return 1
  const breath = VIGNETTE_BREATH * (0.5 - 0.5 * Math.cos((t / VIGNETTE_PERIOD) * Math.PI * 2))
  const tighten = glide((t - (BEATS.scare[0] - 0.2)) / (SCARE_FIRE_AT - BEATS.scare[0] + 0.4)) * (1 - glide((t - BEATS.night[0]) / 1.4))
  return 1 + breath - VIGNETTE_SCARE * tighten
}

/* ---------- the iris: the film opens from black and closes to black on the house ---------- */

/** seconds the opening fade-up takes */
const IRIS_OPEN = 0.7
/** how dark the first frame is: not black, so a shared file's poster frame is still the house */
const IRIS_OPEN_FROM = 0.84
/** the iris starts closing here and is shut at TRAILER_TOTAL */
const IRIS_CLOSE_AT = 21.1
/** where the iris closes on: the house in the hero frame (fractions of the viewport) */
export const IRIS_CENTER = { x: 0.5, y: 0.64 } as const
/** the dark of the letterbox bars (cinematic.css --cine-bar) */
export const CINE_BAR = '#050204'
export interface Iris {
  /** the dark layer's opacity */
  alpha: number
  /** radius of the clear pocket, as a fraction of the viewport's half-diagonal; 0 is all dark */
  clear: number
  /** the soft edge beyond `clear`, same unit */
  soft: number
}
/** the iris at trailer time t: fully dark on the first frame, open by IRIS_OPEN, closing from IRIS_CLOSE_AT */
export const iris = (t: number, reduced = false): Iris => {
  if (t < IRIS_OPEN) return { alpha: IRIS_OPEN_FROM * (1 - glide(t / IRIS_OPEN)), clear: 0, soft: 0 }
  if (t >= IRIS_CLOSE_AT) {
    const k = Math.min(1, (t - IRIS_CLOSE_AT) / (TRAILER_TOTAL - IRIS_CLOSE_AT))
    // under reduced motion the close is a plain fade; otherwise the pocket eases in and accelerates shut on the house
    if (reduced) return { alpha: k, clear: 0, soft: 0 }
    const g = smooth(k)
    return { alpha: Math.min(1, k / 0.15), clear: Math.max(0, 1.25 * (1 - g) - 0.03), soft: 0.22 + 0.3 * (1 - g) }
  }
  return { alpha: 0, clear: 1, soft: 0 }
}
/** how strong the grain layer is, 0..1 (the CSS layer's opacity; the recorder's tile alpha) */
export const GRAIN_OPACITY = 0.34
/** grain frames per second: a new offset this often, so it flickers like stock and not like static */
export const GRAIN_FPS = 12

/* ---------- the card poses, sampled in JS for both layers (one curve, one look) ---------- */

/** cubic-bezier(0.16, 1, 0.3, 1): the glide */
const bez = (x1: number, y1: number, x2: number, y2: number) => (x: number) => {
  if (x <= 0) return 0
  if (x >= 1) return 1
  let t = x
  for (let i = 0; i < 8; i++) {
    const cx = 3 * x1 * t * (1 - t) ** 2 + 3 * x2 * t * t * (1 - t) + t ** 3 - x
    const dx = 3 * x1 * (1 - t) ** 2 + 6 * (x2 - x1) * t * (1 - t) + 3 * (1 - x2) * t * t
    if (Math.abs(cx) < 1e-5 || !dx) break
    t = Math.min(1, Math.max(0, t - cx / dx))
  }
  return 3 * y1 * t * (1 - t) ** 2 + 3 * y2 * t * t * (1 - t) + t ** 3
}
export const glide = bez(0.16, 1, 0.3, 1)
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}

/** in seconds: how long a card takes to arrive and to leave */
export const CARD_IN = 0.55
export const CARD_OUT = 0.5
/** seconds between one line's arrival and the next, by how the card enters */
const STAGGER = { settle: 0.14, close: 0.14, rise: 0.6 } as const
/** a rising line takes this long to climb into view */
const RISE_IN = 0.85
/** the end line spreads its tracking for this long */
const SPREAD_IN = 1.4
/** the opener closes its tracking for this long */
const CLOSE_IN = 1.6
const TITLE_TRACK_FROM = 0.1
const RSVP_TRACK_FROM = 0.02

export interface CardPose {
  opacity: number
  scale: number
  blur: number
  /** extra vertical shift, fraction of the line block height (CSS: translate -50% -> -52%) */
  lift: number
}

/** the card's look `s` seconds after it appeared: the plate's fade, the whole block's scale breath and its exit */
export const cardPose = (card: Card, s: number, reduced = false): CardPose => {
  const out = card.hold ? Infinity : card.dur - CARD_OUT
  if (reduced) {
    const a = Math.min(1, s / 0.4, card.hold ? 1 : (card.dur - s) / 0.4)
    return { opacity: Math.max(0, a), scale: 1, blur: 0, lift: 0 }
  }
  const rise = card.enter === 'rise'
  const kin = glide(Math.min(1, s / CARD_IN))
  let opacity = rise ? Math.min(1, s / 0.2) : kin
  // the settle lands from 1.06; then the whole block breathes a slow push for as long as it is up
  const held = Math.max(0, s - CARD_IN)
  const span = card.hold ? TRAILER_TOTAL + 1 - card.at : card.dur
  const breath = (card.kind === 'hot' ? 0.045 : card.kind === 'last' ? 0 : 0.025) * smooth(held / Math.max(0.1, span))
  let scale = (rise ? 1 : 1.06 + (1 - 1.06) * kin) * (1 + breath)
  // the rising and closing cards blur per line, not as a block
  const blur = rise || card.enter === 'close' ? 0 : 10 * (1 - kin)
  let lift = 0
  if (s > out) {
    const k = glide(Math.min(1, (s - out) / CARD_OUT))
    opacity = 1 - k
    scale *= 1 + (0.98 - 1) * k
    lift = 0.02 * k
  }
  return { opacity, scale, blur, lift }
}

export interface LinePose {
  opacity: number
  blur: number
  /** vertical offset, in em of the line's own size (positive = lower) */
  dy: number
  /** extra letter spacing on top of the style's, in em */
  tracking: number
}

/** how line i of the card looks `s` seconds after the card appeared; lines arrive one after another */
export const linePose = (card: Card, s: number, i: number, reduced = false): LinePose => {
  const still: LinePose = { opacity: 1, blur: 0, dy: 0, tracking: 0 }
  if (reduced) return still
  const si = s - i * STAGGER[card.enter ?? 'settle']
  if (card.enter === 'rise') {
    // the line climbs up from under its own box; the mask is the box, so it is cut off until it arrives
    const k = glide(Math.min(1, Math.max(0, si / RISE_IN)))
    return { opacity: si <= 0 ? 0 : 1, blur: 0, dy: 1.05 * (1 - k), tracking: 0 }
  }
  if (card.enter === 'close') {
    // the opener arrives wide and soft and slowly closes up, the mirror of the sign-off's spread
    const k = glide(Math.min(1, Math.max(0, si / CLOSE_IN)))
    return { opacity: Math.min(1, Math.max(0, si / 0.5)), blur: 8 * (1 - k), dy: 0.08 * (1 - k), tracking: TITLE_TRACK_FROM * (1 - k) }
  }
  if (card.kind === 'last') {
    // the sign-off spreads: tight and soft, then wide and sharp
    const k = glide(Math.min(1, Math.max(0, si / SPREAD_IN)))
    const base = lineStyle('last', 'main', 1440).tracking
    return { opacity: Math.min(1, Math.max(0, si / 0.5)), blur: 6 * (1 - k), dy: 0, tracking: (RSVP_TRACK_FROM - base) * (1 - k) }
  }
  const k = glide(Math.min(1, Math.max(0, si / (CARD_IN + 0.2))))
  const role = lineRole(card, i)
  // the hot main line arrives loose and tightens into place
  const tracking = card.kind === 'hot' && role === 'main' ? 0.09 * (1 - k) : role === 'eyebrow' ? 0.1 * (1 - k) : 0
  return { opacity: k, blur: (role === 'eyebrow' ? 4 : 10) * (1 - k), dy: 0.28 * (1 - k), tracking }
}

/* ---------- three beats drawn in the scene, so the screen and the MP4 show the same frame ---------- */

/**
 * How bright the lightning is at trailer time t, 0..1: one hard white-blue frame on the reaper's fire (SCARE_FIRE_AT),
 * a fast fall and one fainter after-flicker. None under reduced motion: a flash is motion.
 */
export const lightning = (t: number, reduced = false): number => {
  if (reduced) return 0
  const s = t - SCARE_FIRE_AT
  if (s < -0.05 || s > 0.75) return 0
  // a faint pre-strike, then the strike held long enough to land on a 30 fps frame, then the fall
  if (s < 0) return 0.28
  if (s < 0.08) return 1
  const fall = Math.exp(-(s - 0.08) / 0.09)
  // the after-flicker: one weaker return stroke, a quarter second after the strike
  const back = s > 0.26 && s < 0.33 ? 0.45 : 0
  return Math.max(fall, back * (1 - (s - 0.26) / 0.1))
}

/** the bats cross the frame while the date card is up: the first enters here, the flock is gone this long after */
export const BATS_AT = 4.8
export const BATS_DUR = 2.3

/** lights-out: last call lands as the night beat starts and the party fast-forwards, so the house empties on screen */
export const LIGHTS_OUT_AT = BEATS.night[0]
/** how many times real speed the party runs once the guests are going home */
const NIGHT_RATE = 18
/** simulated seconds per real second at trailer time t: 1, then a short ramp into the fast-forward */
export const trailerSimRate = (t: number, reduced = false): number => {
  if (t < LIGHTS_OUT_AT) return 1
  // reduced motion keeps the fast-forward (the windows must still go dark) but without guests streaking: a slower run
  const top = reduced ? NIGHT_RATE * 0.6 : NIGHT_RATE
  return 1 + (top - 1) * smooth((t - LIGHTS_OUT_AT) / 0.7)
}
