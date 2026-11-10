// The invite poster: a 1080x1920 one-sheet of the host's night still, the guest's first name, the title, the date and
// the night's events, drawn with the trailer's type and grain. Pure drawing: the caller passes the still and the text.
import { CARD_FONT, GRAIN_OPACITY } from './timeline'
import { drawCardLine, drawVignette, fitLine, grainTile } from './paint'

const POSTER_W = 1080
const POSTER_H = 1920
const W = POSTER_W
const H = POSTER_H

/** the house band (cover-cropped from the night still), its faded top edge, and the bottom scrim behind the credits */
const BAND = { y: 1060, h: 760, fade: 180 }
const NAME_Y = 215
const TITLE_Y = 990
const DATE_Y = 1580
/** the credits: three rows in each of two columns, column-major, so six events fit */
const CREDIT_ROWS = [1642, 1698, 1754]
const CREDIT_COLS = [90, 570]
const CREDIT_LABEL_DX = 170
const CREDIT_LABEL_W = 300
const MAX_LINE_W = W * 0.86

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
  Promise.all([750, 800, 900, 1000].map((w) => document.fonts.load(`${w} 40px ${CARD_FONT}`))).then(
    () => undefined,
    () => undefined,
  )

/** the file name for a poster: only the first name's letters, lowercased; no name, the plain name */
export const posterFileName = (name: string): string => {
  const letters = name.toLowerCase().replace(/[^a-z]/g, '')
  return letters ? `coming-to-your-house-poster-${letters}.png` : 'coming-to-your-house-poster.png'
}

const sky = (ctx: CanvasRenderingContext2D) => {
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#1f1b4a')
  g.addColorStop(1, '#1c0f1a')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

const moon = (ctx: CanvasRenderingContext2D) => {
  const cx = W / 2
  const cy = 600
  const r = 310
  const glow = ctx.createRadialGradient(cx, cy, r * 0.9, cx, cy, r * 2.1)
  glow.addColorStop(0, 'rgba(207, 186, 255, 0.32)')
  glow.addColorStop(1, 'rgba(207, 186, 255, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = '#cfbaff'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
}

const house = (ctx: CanvasRenderingContext2D, still: HTMLCanvasElement) => {
  const band = document.createElement('canvas')
  band.width = W
  band.height = BAND.h
  const g = band.getContext('2d')
  if (!g) return
  // cover fit: scale to fill the band and crop the overflow evenly
  const s = Math.max(W / still.width, BAND.h / still.height)
  g.drawImage(still, (W - still.width * s) / 2, (BAND.h - still.height * s) / 2, still.width * s, still.height * s)
  // the top BAND.fade px fade out, so the house comes up out of the sky with no hard edge
  g.globalCompositeOperation = 'destination-in'
  const fade = g.createLinearGradient(0, 0, 0, BAND.h)
  fade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  fade.addColorStop(BAND.fade / BAND.h, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 1)')
  g.fillStyle = fade
  g.fillRect(0, 0, W, BAND.h)
  ctx.drawImage(band, 0, BAND.y)
}

const scrim = (ctx: CanvasRenderingContext2D) => {
  const g = ctx.createLinearGradient(0, 1420, 0, H - 80)
  g.addColorStop(0, 'rgba(28, 15, 26, 0)')
  g.addColorStop(1, 'rgba(28, 15, 26, 0.88)')
  ctx.fillStyle = g
  ctx.fillRect(0, 1420, W, H - 1420)
}

/** shorten to fit with an ellipsis; the caller has set the font */
const clip = (ctx: CanvasRenderingContext2D, text: string, maxW: number): string => {
  if (ctx.measureText(text).width <= maxW) return text
  let t = text
  while (t.length > 1 && ctx.measureText(`${t}…`).width > maxW) t = t.slice(0, -1)
  return `${t}…`
}

const credits = (ctx: CanvasRenderingContext2D, rows: PosterCredit[]) => {
  // six cells at most; past six, the first five and "and N more"
  const cells: PosterCredit[] =
    rows.length === 0
      ? [{ time: '', label: 'Nothing on the timeline yet' }]
      : rows.length <= 6
        ? rows
        : [...rows.slice(0, 5), { time: '', label: `and ${rows.length - 5} more` }]
  cells.forEach((cell, i) => {
    const x0 = CREDIT_COLS[Math.floor(i / 3)] ?? 0
    const y = CREDIT_ROWS[i % 3] ?? 0
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    if (cell.time) {
      drawCardLine(ctx, cell.time, { x: x0, y, weight: 800, px: 40, tracking: 0.01, color: '#ffd9b4', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })
    }
    ctx.font = `800 40px ${CARD_FONT}`
    ctx.letterSpacing = '0px'
    const label = clip(ctx, cell.label, CREDIT_LABEL_W)
    drawCardLine(ctx, label, { x: x0 + CREDIT_LABEL_DX, y, weight: 800, px: 40, tracking: 0.01, color: '#ffe3cf', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })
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

  sky(ctx)
  moon(ctx)
  house(ctx, input.still)
  scrim(ctx)

  if (input.name) {
    const upper = input.name.toLocaleUpperCase()
    const px = fitLine(ctx, upper, 1000, 300, 150, -0.025, MAX_LINE_W)
    drawCardLine(ctx, upper, { x: W / 2, y: NAME_Y, weight: 1000, px, tracking: -0.025, color: '#ff9a4d', glow: 'rgba(255, 122, 51, 0.45)', glowBlur: 90, k: 1 })
  }

  const title = 'Coming to your house.'
  const tpx = fitLine(ctx, title, 900, 118, 56, -0.02, MAX_LINE_W)
  drawCardLine(ctx, title, { x: W / 2, y: TITLE_Y, weight: 900, px: tpx, tracking: -0.02, color: '#ffd9b4', glow: 'rgba(255, 138, 61, 0.22)', glowBlur: 80, k: 1 })

  const date = input.dateText.toLocaleUpperCase()
  const dpx = fitLine(ctx, date, 750, 52, 26, 0.22, MAX_LINE_W)
  drawCardLine(ctx, date, { x: W / 2, y: DATE_Y, weight: 750, px: dpx, tracking: 0.22, color: 'rgba(255, 217, 180, 0.86)', glow: 'rgba(0, 0, 0, 0)', glowBlur: 0, k: 1 })

  credits(ctx, input.credits)

  // the same vignette and grain as the trailer, as the last layers; the grain is a fixed tile, so the sheet stays still
  drawVignette(ctx, W, H, 1, 1)
  const tile = grainTile()
  if (tile) {
    ctx.save()
    ctx.globalAlpha = GRAIN_OPACITY
    ctx.fillStyle = ctx.createPattern(tile, 'repeat') ?? '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.restore()
  }
  return c
}
