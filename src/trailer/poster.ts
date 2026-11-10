// The invite poster: a 1080x1920 one-sheet of the host's night still, the guest's first name, the title, the date and
// the night's events, drawn with the trailer's type and grain. Pure drawing: the caller passes the still and the text.
import { CARD_FONT, GRAIN_OPACITY } from './timeline'
import { drawCardLine, drawVignette, fitLine, grainTile } from './paint'

const W = 1080
const H = 1920
const MAX_LINE_W = W * 0.86

/** the moon: disc centre and radius, and the outer radius of its halo */
const MOON = { x: 540, y: 560, r: 300, halo: 520 }
/** fixed craters, [x, y, radius], all inside the disc */
const CRATERS: Array<[number, number, number]> = [
  [470, 520, 46],
  [610, 470, 22],
  [590, 625, 60],
  [438, 640, 30],
  [652, 580, 18],
  [520, 716, 38],
  [688, 690, 26],
]

/** the house band: y, height, and the px at its top that fade into the sky */
const BAND = { y: 980, h: 820, fade: 160 }
/** the name block sits in y 110..320 */
const NAME_Y = 215
const NAME_PX = { max: 200, min: 120 }
const TITLE_Y = 930
/** the dark plate under the house, and the date line on it */
const PLATE_Y = 1560
const DATE_Y = 1700
/** credits: from CREDIT_Y0, one row every CREDIT_STEP px */
const CREDIT_Y0 = 1760
const CREDIT_STEP = 42
const CREDIT_PX = 34
/** the time's right edge and the label's start and widest width, per column */
const COL_LEFT = { edge: 300, labelX: 322, labelMax: 238 }
const COL_RIGHT = { edge: 760, labelX: 782, labelMax: 218 }
/** the grain tile is seeded, so the same night makes the same poster */
const GRAIN_SEED = 1031

export interface PosterCredit {
  /** the clock text, e.g. "10:30 pm" */
  time: string
  label: string
}

export interface PosterInput {
  /** the night still, any size; cover-cropped into the house band */
  still: HTMLCanvasElement
  /** the addressee's first name; '' draws no name line */
  name: string
  /** the party date and start, e.g. "Saturday, November 14 · 8 pm" */
  dateText: string
  /** every public event, in time order */
  credits: PosterCredit[]
}

/** the fonts the poster draws with; the caller awaits this before composing (a failed load draws in the fallback) */
export const posterFonts = (): Promise<void> =>
  Promise.all([750, 800, 850, 900, 1000].map((w) => document.fonts.load(`${w} 40px ${CARD_FONT}`))).then(
    () => undefined,
    () => undefined,
  )

/** the file name for a poster: only the first name's letters, lowercased; no name, the plain name */
export const posterFileName = (name: string): string => {
  const letters = name.toLowerCase().replace(/[^a-z]/g, '')
  return letters ? `coming-to-your-house-poster-${letters}.png` : 'coming-to-your-house-poster.png'
}

/** mulberry32: a small seeded generator, so the grain never depends on Math.random */
const seeded = (seed: number): (() => number) => {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const sky = (ctx: CanvasRenderingContext2D) => {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#1f1b4a')
  g.addColorStop(1, '#1c0f1a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

const moon = (ctx: CanvasRenderingContext2D) => {
  const { x, y, r, halo } = MOON
  const hg = ctx.createRadialGradient(x, y, r, x, y, halo)
  hg.addColorStop(0, 'rgba(207, 186, 255, 0.35)')
  hg.addColorStop(1, 'rgba(207, 186, 255, 0)')
  ctx.fillStyle = hg
  ctx.fillRect(0, 0, W, H)
  const dg = ctx.createRadialGradient(x, y, 0, x, y, r)
  dg.addColorStop(0, '#f1e8ff')
  dg.addColorStop(0.85, '#cfbaff')
  dg.addColorStop(1, '#b7a2ef')
  ctx.fillStyle = dg
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = 'rgba(150, 128, 210, 0.18)'
  for (const [cx, cy, cr] of CRATERS) {
    ctx.beginPath()
    ctx.arc(cx, cy, cr, 0, Math.PI * 2)
    ctx.fill()
  }
}

const house = (ctx: CanvasRenderingContext2D, still: HTMLCanvasElement) => {
  const band = document.createElement('canvas')
  band.width = W
  band.height = BAND.h
  const g = band.getContext('2d')
  if (!g) return
  // the largest window of the band's shape that fits the still, centred on the middle of the house
  const aspect = W / BAND.h
  const cw = Math.min(still.width, still.height * aspect)
  const ch = cw / aspect
  const sx = Math.min(Math.max(still.width * 0.5 - cw / 2, 0), still.width - cw)
  const sy = Math.min(Math.max(still.height * 0.52 - ch / 2, 0), still.height - ch)
  g.drawImage(still, sx, sy, cw, ch, 0, 0, W, BAND.h)
  // the top px fade to nothing, so the sky shows through and the house comes up out of it with no hard edge
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createLinearGradient(0, 0, 0, BAND.h)
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  fade.addColorStop(BAND.fade / BAND.h, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)')
  g.fillStyle = fade
  g.fillRect(0, 0, W, BAND.h)
  ctx.drawImage(band, 0, BAND.y)
}

/** the dark plate under the house: clear at PLATE_Y, nearly opaque by PLATE_Y + 100 and below */
const plate = (ctx: CanvasRenderingContext2D) => {
  const g = ctx.createLinearGradient(0, PLATE_Y, 0, H)
  g.addColorStop(0, 'rgba(12, 6, 14, 0)')
  g.addColorStop(100 / (H - PLATE_Y), 'rgba(12, 6, 14, 0.92)')
  g.addColorStop(1, 'rgba(12, 6, 14, 0.92)')
  ctx.fillStyle = g
  ctx.fillRect(0, PLATE_Y, W, H - PLATE_Y)
}

/** the label's font at `px`, the same family and tracking drawCardLine uses */
const setLabelFont = (ctx: CanvasRenderingContext2D, px: number) => {
  ctx.font = `750 ${px}px ${CARD_FONT}`
  ctx.letterSpacing = `${0.01 * px}px`
}

/** the largest size, down to 70% in 5% steps, where the label fits; past that, cut to fit with "..." */
const fitLabel = (ctx: CanvasRenderingContext2D, text: string, maxW: number): { px: number; text: string } => {
  let px = CREDIT_PX
  for (let i = 0; i <= 6; i++) {
    px = CREDIT_PX * (1 - 0.05 * i)
    setLabelFont(ctx, px)
    if (ctx.measureText(text).width <= maxW) return { px, text }
  }
  let t = text
  while (t.length > 0 && ctx.measureText(`${t}...`).width > maxW) t = t.slice(0, -1)
  return { px, text: `${t}...` }
}

/** up to four events in one column; five or six in two columns of at most three; past six, five and "and N more" */
const creditCells = (rows: PosterCredit[]): PosterCredit[] => {
  if (rows.length === 0) return [{ time: '', label: 'Nothing yet' }]
  if (rows.length <= 6) return rows
  return [...rows.slice(0, 5), { time: '', label: `and ${rows.length - 5} more` }]
}

const credits = (ctx: CanvasRenderingContext2D, rows: PosterCredit[]) => {
  const cells = creditCells(rows)
  const single = cells.length <= 4
  cells.forEach((cell, i) => {
    const col = single || i < 3 ? COL_LEFT : COL_RIGHT
    const y = CREDIT_Y0 + (single ? i : i % 3) * CREDIT_STEP
    if (cell.time) {
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      drawCardLine(ctx, cell.time, { x: col.edge, y, weight: 850, px: CREDIT_PX, tracking: 0.01, color: '#ffd9b4', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })
    }
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    const label = fitLabel(ctx, cell.label, col.labelMax)
    drawCardLine(ctx, label.text, { x: col.labelX, y, weight: 750, px: label.px, tracking: 0.01, color: 'rgba(255, 227, 207, 0.82)', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })
  })
}

/** compose the one-sheet; fonts must be loaded (posterFonts) before this runs */
export const composePoster = (input: PosterInput): HTMLCanvasElement => {
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  if (!ctx) throw new Error('no 2d context for the poster')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  // the picture first, then the vignette and grain over it; all the text is drawn last, so nothing dims it
  sky(ctx)
  moon(ctx)
  house(ctx, input.still)
  plate(ctx)
  drawVignette(ctx, W, H, 1, 1)
  const tile = grainTile(seeded(GRAIN_SEED))
  if (tile) {
    ctx.save()
    ctx.globalAlpha = GRAIN_OPACITY
    ctx.fillStyle = ctx.createPattern(tile, 'repeat') ?? '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (input.name) {
    const upper = input.name.toLocaleUpperCase()
    const px = fitLine(ctx, upper, 1000, NAME_PX.max, NAME_PX.min, -0.025, MAX_LINE_W)
    drawCardLine(ctx, upper, { x: W / 2, y: NAME_Y, weight: 1000, px, tracking: -0.025, color: '#ff9a4d', glow: 'rgba(255, 122, 51, 0.45)', glowBlur: 90, k: 1 })
  }

  const title = 'Coming to your house.'
  const tpx = fitLine(ctx, title, 900, 118, 56, -0.02, MAX_LINE_W)
  drawCardLine(ctx, title, { x: W / 2, y: TITLE_Y, weight: 900, px: tpx, tracking: -0.02, color: '#ffd9b4', glow: 'rgba(255, 138, 61, 0.22)', glowBlur: 80, k: 1 })

  const date = input.dateText.toLocaleUpperCase()
  const dpx = fitLine(ctx, date, 750, 52, 26, 0.22, MAX_LINE_W)
  drawCardLine(ctx, date, { x: W / 2, y: DATE_Y, weight: 750, px: dpx, tracking: 0.22, color: 'rgba(255, 217, 180, 0.86)', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })

  credits(ctx, input.credits)
  return c
}
