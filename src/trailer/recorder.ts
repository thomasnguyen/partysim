// Records the trailer to a file: every animation frame paints the WebGL canvas (object-fit: cover) onto a 1280×720
// 2D canvas, then draws the same letterbox, breathing vignette, film grain and title cards the HTML layer shows, in
// screen coordinates, so the export matches the screen. MediaRecorder encodes canvas.captureStream(30).
import { audio, liveEngine } from '../audio/party'
import { CARD_FONT, CINE_BAR, GRAIN_FPS, GRAIN_OPACITY, IRIS_CENTER, activeCards, cardFontPx, cardPose, fitCard, glide, iris, linePose, lineRole, lineStyle, vignetteScale, type Card } from './timeline'

export const EXPORT_W = 1280
export const EXPORT_H = 720
// mp4 with AAC first (the file people actually share), then opus-in-mp4, then what the encoder has always used
const MIMES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,opus',
  'video/mp4;codecs=avc1',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp9',
  'video/webm',
] as const

export const pickMime = (): string | null => {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of MIMES) if (MediaRecorder.isTypeSupported(m)) return m
  return null
}

// the legibility plate behind every card, mirrored from .cine__card::before: a soft dark ellipse, not a box
const PLATE = { x: 0.26, y: 0.5, a0: 0.64, a1: 0.5 }
const PLATE_INFO = { x: 0.22, y: 0.4, a0: 0.74, a1: 0.58 }

/** one tile of warm speckle, the recorder's copy of the CSS grain (an SVG feTurbulence tile at the same density) */
const grainTile = (): HTMLCanvasElement | null => {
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
    const n = (Math.random() + Math.random() + Math.random() + Math.random()) / 4
    d[i] = 255
    d[i + 1] = 235
    d[i + 2] = 214
    d[i + 3] = Math.max(0, Math.min(255, Math.round((0.9 * n - 0.42) * 255)))
  }
  g.putImageData(img, 0, 0)
  return c
}

export interface Recorder {
  mime: string
  /** stop; `save` downloads the file, otherwise the take is discarded. Resolves with the file name (or null). */
  stop(save: boolean): Promise<string | null>
}

export interface RecorderInput {
  cards: Card[]
  reduced: boolean
  /** seconds on the trailer clock */
  time: () => number
}

export function startRecorder({ cards, reduced, time }: RecorderInput): Recorder | null {
  const mime = pickMime()
  const src = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!mime || !src) return null
  const out = document.createElement('canvas')
  out.width = EXPORT_W
  out.height = EXPORT_H
  const ctx = out.getContext('2d', { alpha: false })
  if (!ctx) return null

  // card lines and font px are fitted once, at the screen's width, exactly as the HTML layer fits them
  const vw = window.innerWidth
  const fitted = new Map(cards.map((c) => [c.id, fitCard(c, vw)]))
  const grain = grainTile()
  let grainFrame = -1
  let gx = 0
  let gy = 0

  const draw = () => {
    const t = time()
    const W = window.innerWidth
    const H = window.innerHeight
    const s = Math.max(EXPORT_W / W, EXPORT_H / H)
    const ox = (EXPORT_W - W * s) / 2
    const oy = (EXPORT_H - H * s) / 2
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = '#120a1a'
    ctx.fillRect(0, 0, EXPORT_W, EXPORT_H)
    ctx.drawImage(src, ox, oy, W * s, H * s)
    // everything else in screen pixels, mapped like the canvas
    ctx.setTransform(s, 0, 0, s, ox, oy)
    const enter = glide(Math.min(1, t / 0.9))

    // vignette (.cine__vignette), breathing (vignetteScale)
    const vs = vignetteScale(t, reduced)
    ctx.save()
    ctx.globalAlpha = enter
    ctx.translate(W * 0.5, H * 0.5)
    ctx.scale(vs, vs)
    ctx.translate(0, H * 0.05)
    ctx.scale(W * 0.7, H * 0.7)
    const rg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    rg.addColorStop(0.34, 'rgba(0,0,0,0)')
    rg.addColorStop(1, 'rgba(10,3,6,0.72)')
    ctx.fillStyle = rg
    ctx.fillRect(-2, -2, 4, 4)
    ctx.restore()
    ctx.save()
    ctx.globalAlpha = enter
    const lg = ctx.createLinearGradient(0, 0, 0, H)
    lg.addColorStop(0, 'rgba(40,10,20,0.18)')
    lg.addColorStop(1, 'rgba(60,20,10,0.12)')
    ctx.fillStyle = lg
    ctx.fillRect(0, 0, W, H)
    ctx.restore()

    // grain (.cine__grain): the tile at a fresh offset GRAIN_FPS times a second (still under reduced motion)
    if (grain) {
      const frame = reduced ? 0 : Math.floor(t * GRAIN_FPS)
      if (frame !== grainFrame) {
        grainFrame = frame
        gx = reduced ? 0 : Math.floor(Math.random() * 160)
        gy = reduced ? 0 : Math.floor(Math.random() * 160)
      }
      ctx.save()
      ctx.globalAlpha = enter * GRAIN_OPACITY
      // the tile is drawn at export pixels so the speckle stays one pixel fine, as the CSS tile does on screen
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      for (let y = -gy; y < EXPORT_H; y += 160) for (let x = -gx; x < EXPORT_W; x += 160) ctx.drawImage(grain, x, y)
      ctx.restore()
      ctx.setTransform(s, 0, 0, s, ox, oy)
    }

    // letterbox bars (.cine__bar, 12vh): in place from the first frame, so the file's poster frame is letterboxed
    const bar = H * 0.12
    ctx.fillStyle = CINE_BAR
    ctx.fillRect(0, 0, W, bar)
    ctx.fillRect(0, H - bar, W, bar)

    // the iris (.cine__iris): black on the first frame, open by 0.7 s, closing on the house over the last 0.9 s
    const ir = iris(t, reduced)
    if (ir.alpha > 0.002) {
      ctx.save()
      ctx.globalAlpha = ir.alpha
      if (ir.clear > 0) {
        const half = Math.hypot(W, H) / 2
        const ig = ctx.createRadialGradient(W * IRIS_CENTER.x, H * IRIS_CENTER.y, ir.clear * half, W * IRIS_CENTER.x, H * IRIS_CENTER.y, (ir.clear + ir.soft) * half)
        ig.addColorStop(0, 'rgba(5, 2, 4, 0)')
        ig.addColorStop(1, CINE_BAR)
        ctx.fillStyle = ig
      } else ctx.fillStyle = CINE_BAR
      ctx.fillRect(0, 0, W, H)
      ctx.restore()
    }

    // cards
    for (const c of activeCards(cards, t)) {
      const sc = t - c.at
      const pose = cardPose(c, sc, reduced)
      if (pose.opacity <= 0.002) continue
      const fc = fitted.get(c.id) ?? { lines: [c.text], px: cardFontPx(c.kind, vw) }
      const ls = fc.lines
      const fit = (fc.px / cardFontPx(c.kind, vw)) * (c.size ?? 1)
      const styles = ls.map((_, i) => lineStyle(c.kind, lineRole(c, i), vw))
      const heights = styles.map((st) => st.px * fit * st.lineHeight)
      const block = heights.reduce((a, b) => a + b, 0)
      ctx.save()
      ctx.globalAlpha = pose.opacity
      if (pose.blur > 0.3) ctx.filter = `blur(${(pose.blur * s).toFixed(2)}px)`
      ctx.translate(W / 2, H * c.y - pose.lift * block)
      ctx.scale(pose.scale, pose.scale)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      // the plate: a radial darkening sized to the text block, under the text and inside the card's own fade
      let tw = 0
      ls.forEach((line, i) => {
        const st = styles[i]
        ctx.font = `${st.weight} ${st.px * fit}px ${CARD_FONT}`
        ctx.letterSpacing = `${st.tracking * st.px * fit}px`
        tw = Math.max(tw, ctx.measureText(st.upper ? line.toUpperCase() : line).width)
      })
      const plate = c.kind === 'info' ? PLATE_INFO : PLATE
      const hx = tw * (0.5 + plate.x)
      const hy = block * (0.5 + plate.y)
      ctx.save()
      ctx.scale(hx * 0.99, hy * 0.99) // CSS 'ellipse' is sized to the farthest corner; 70% of that is the clear edge
      const pg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      pg.addColorStop(0, `rgba(10, 4, 9, ${plate.a0})`)
      pg.addColorStop(0.5, `rgba(10, 4, 9, ${plate.a1})`) // CSS: 35% of the 70% fade
      pg.addColorStop(1, 'rgba(10, 4, 9, 0)')
      ctx.fillStyle = pg
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
      const k = s * pose.scale
      let top = -block / 2
      ls.forEach((line, i) => {
        const st = styles[i]
        const lh = heights[i]
        const lp = linePose(c, sc, i, reduced)
        const y0 = top + lh / 2
        top += lh
        if (lp.opacity <= 0.002) return
        const px = st.px * fit
        const text = st.upper ? line.toUpperCase() : line
        ctx.save()
        ctx.globalAlpha = pose.opacity * lp.opacity
        if (lp.blur > 0.3) ctx.filter = `blur(${(lp.blur * s).toFixed(2)}px)`
        // a rising line climbs through its own line box (.cine__card.rise > span.rising clip-path)
        if (c.enter === 'rise' && lp.dy > 0.001) {
          ctx.beginPath()
          ctx.rect(-W, y0 - lh / 2 - 0.45 * px, 2 * W, lh + 0.45 * px + 0.14 * px)
          ctx.clip()
        }
        const y = y0 + lp.dy * px
        // half the tracking shifts a tracked line back onto the axis (the inner span's translate in Cinematic.tsx)
        const x = ((st.tracking + lp.tracking) * px) / 2
        ctx.font = `${st.weight} ${px}px ${CARD_FONT}`
        ctx.letterSpacing = `${(st.tracking + lp.tracking) * px}px`
        ctx.fillStyle = st.color
        // the CSS stack, one shadow per pass: deep drop, warm glow, then the tight contact shadow with the fill
        ctx.shadowColor = 'rgba(0, 0, 0, 0.7)'
        ctx.shadowBlur = 48 * k
        ctx.shadowOffsetY = 6 * k
        ctx.fillText(text, x, y)
        ctx.shadowColor = 'rgba(0, 0, 0, 0.6)'
        ctx.shadowBlur = 24 * k
        ctx.shadowOffsetY = 2 * k
        ctx.fillText(text, x, y)
        if (st.glow !== 'rgba(0, 0, 0, 0)') {
          ctx.shadowColor = st.glow
          ctx.shadowBlur = (c.kind === 'hot' ? 90 : 80) * k
          ctx.shadowOffsetY = 0
          ctx.fillText(text, x, y)
        }
        ctx.shadowColor = 'rgba(20, 6, 10, 0.5)'
        ctx.shadowBlur = 6 * k
        ctx.shadowOffsetY = 2 * k
        ctx.fillText(text, x, y)
        ctx.restore()
      })
      ctx.restore()
    }
  }

  const stream = out.captureStream(30)
  // sound on and unmuted: the engine's recording tap rides along as the stream's audio track (the tap sits after the
  // mute gain, so a muted party records silent video, as it plays)
  const tap = audio.enabled && !audio.muted ? liveEngine()?.record : null
  tap?.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr))
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 128_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  let raf = 0
  const loop = () => {
    draw()
    raf = requestAnimationFrame(loop)
  }
  draw()
  rec.start(500)
  raf = requestAnimationFrame(loop)

  return {
    mime,
    stop(save) {
      cancelAnimationFrame(raf)
      return new Promise((resolve) => {
        rec.onstop = () => {
          // only the canvas's own tracks stop; the audio tap belongs to the engine and keeps living
          stream.getVideoTracks().forEach((tr) => tr.stop())
          if (!save || !chunks.length) return resolve(null)
          const type = mime.split(';')[0]
          const name = `coming-to-your-house-trailer.${type === 'video/mp4' ? 'mp4' : 'webm'}`
          const url = URL.createObjectURL(new Blob(chunks, { type }))
          const a = document.createElement('a')
          a.href = url
          a.download = name
          document.body.appendChild(a)
          a.click()
          a.remove()
          setTimeout(() => URL.revokeObjectURL(url), 30_000)
          resolve(name)
        }
        if (rec.state !== 'inactive') {
          // flush the last frame before the encoder closes
          draw()
          rec.stop()
        } else rec.onstop?.(new Event('stop'))
      })
    },
  }
}
