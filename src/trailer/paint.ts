// Shared 2D paint for the trailer's vignette, grain, card plate and card text: the MP4 recorder and the invite poster draw with these.
import { CARD_FONT } from './timeline'

/** one tile of warm speckle, the recorder's copy of the CSS grain (an SVG feTurbulence tile at the same density) */
export const grainTile = (rand: () => number = Math.random): HTMLCanvasElement | null => {
  const size = 160
  const c = document.createElement('canvas')
  c.width = size
  c.height = size
  const g = c.getContext('2d')
  if (!g) return null
  const img = g.createImageData(size, size)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    // the CSS matrix maps fractal noise (bell-shaped about .5) to a warm cream with alpha .9·n − .42: only the
    // brighter tail of the speckle shows. Four uniforms summed give the same bell.
    const n = (rand() + rand() + rand() + rand()) / 4
    d[i] = 255
    d[i + 1] = 235
    d[i + 2] = 214
    d[i + 3] = Math.max(0, Math.min(255, Math.round((0.9 * n - 0.42) * 255)))
  }
  g.putImageData(img, 0, 0)
  return c
}

/** the vignette (a radial darkening that breathes with `scale`) and the warm wash over the whole frame, at `alpha` */
export const drawVignette = (ctx: CanvasRenderingContext2D, W: number, H: number, scale: number, alpha: number) => {
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.translate(W * 0.5, H * 0.5)
  ctx.scale(scale, scale)
  ctx.translate(0, H * 0.05)
  ctx.scale(W * 0.7, H * 0.7)
  const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  rg.addColorStop(0.34, 'rgba(0,0,0,0)')
  rg.addColorStop(1, 'rgba(10,3,6,0.72)')
  ctx.fillStyle = rg
  ctx.fillRect(-2, -2, 4, 4)
  ctx.restore()
  ctx.save()
  ctx.globalAlpha = alpha
  const lg = ctx.createLinearGradient(0, 0, 0, H)
  lg.addColorStop(0, 'rgba(40,10,20,0.18)')
  lg.addColorStop(1, 'rgba(60,20,10,0.12)')
  ctx.fillStyle = lg
  ctx.fillRect(0, 0, W, H)
  ctx.restore()
}

/** the legibility plate behind a card: a soft dark ellipse, mirrored from .cine__card::before */
interface Plate {
  x: number
  y: number
  a0: number
  a1: number
}
export const PLATE: Plate = { x: 0.26, y: 0.5, a0: 0.64, a1: 0.5 }
export const PLATE_INFO: Plate = { x: 0.22, y: 0.4, a0: 0.74, a1: 0.58 }

/** the plate's ellipse, `hx` and `hy` being its half-width and half-height in px */
export const drawPlate = (ctx: CanvasRenderingContext2D, plate: Plate, hx: number, hy: number) => {
  ctx.save()
  ctx.scale(hx * 0.99, hy * 0.99) // CSS 'ellipse' is sized to the farthest corner; 70% of that is the clear edge
  const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  pg.addColorStop(0, `rgba(10, 4, 9, ${plate.a0})`)
  pg.addColorStop(0.5, `rgba(10, 4, 9, ${plate.a1})`) // CSS: 35% of the 70% fade
  pg.addColorStop(1, 'rgba(10, 4, 9, 0)')
  ctx.fillStyle = pg
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

interface CardLine {
  x: number
  y: number
  weight: number
  /** font px */
  px: number
  /** em, already including any animated tracking */
  tracking: number
  color: string
  /** the warm halo behind the fill; transparent for none */
  glow: string
  /** blur of the halo in screen px before `k` */
  glowBlur: number
  /** export px per CSS px, so the shadows match the screen */
  k: number
}

/** one card line: the CSS shadow stack, one pass per shadow, then the fill. Caller owns save/restore and any clip. */
export const drawCardLine = (ctx: CanvasRenderingContext2D, text: string, o: CardLine) => {
  ctx.font = `${o.weight} ${o.px}px ${CARD_FONT}`
  ctx.letterSpacing = `${o.tracking * o.px}px`
  ctx.fillStyle = o.color
  // the CSS stack, one shadow per pass: deep drop, warm glow, then the tight contact shadow with the fill
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'
  ctx.shadowBlur = 48 * o.k
  ctx.shadowOffsetY = 6 * o.k
  ctx.fillText(text, o.x, o.y)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
  ctx.shadowBlur = 24 * o.k
  ctx.shadowOffsetY = 2 * o.k
  ctx.fillText(text, o.x, o.y)
  if (o.glow !== 'rgba(0, 0, 0, 0)') {
    ctx.shadowColor = o.glow
    ctx.shadowBlur = o.glowBlur * o.k
    ctx.shadowOffsetY = 0
    ctx.fillText(text, o.x, o.y)
  }
  ctx.shadowColor = 'rgba(20, 6, 10, 0.5)'
  ctx.shadowBlur = 6 * o.k
  ctx.shadowOffsetY = 2 * o.k
  ctx.fillText(text, o.x, o.y)
}

/** the largest px at or below `maxPx` (never under `minPx`) where `text` fits `maxWidth`; leaves ctx set to that font */
export const fitLine = (ctx: CanvasRenderingContext2D, text: string, weight: number, maxPx: number, minPx: number, tracking: number, maxWidth: number): number => {
  let px = maxPx
  for (;;) {
    ctx.font = `${weight} ${px}px ${CARD_FONT}`
    ctx.letterSpacing = `${tracking * px}px`
    if (px <= minPx || ctx.measureText(text).width <= maxWidth) return px
    px -= 2
  }
}
