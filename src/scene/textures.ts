// Small procedural canvas textures, built once on demand.
import * as THREE from 'three'

const canvasTex = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  draw(cv.getContext('2d')!)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

let glow: THREE.Texture | null = null
/** white radial falloff in alpha */
export const glowTexture = () =>
  (glow ??= canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    g.addColorStop(0.7, 'rgba(255,255,255,0.12)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  }))

let puff: THREE.Texture | null = null
/** soft lumpy cloud in alpha */
export const puffTexture = () =>
  (puff ??= canvasTex(256, 256, (c) => {
    const blobs = [
      [128, 140, 90, 0.5],
      [86, 150, 58, 0.45],
      [172, 150, 62, 0.45],
      [120, 104, 56, 0.4],
      [168, 112, 42, 0.32],
      [70, 122, 36, 0.28],
    ]
    for (const [x, y, r, a] of blobs) {
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,255,255,${a})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, 0, 256, 256)
    }
  }))

let wedge: THREE.Texture | null = null
/** light wedge: apex at the top edge (v = 1), widening and fading toward v = 0 */
export const wedgeTexture = () =>
  (wedge ??= canvasTex(256, 256, (c) => {
    // row by row: each row is a soft-edged horizontal band that widens and fades away from the door
    for (let y = 0; y < 256; y++) {
      const t = y / 255
      const half = 26 + t * 92
      const alpha = Math.pow(1 - t, 1.5)
      const g = c.createLinearGradient(128 - half, 0, 128 + half, 0)
      g.addColorStop(0, 'rgba(255,255,255,0)')
      g.addColorStop(0.3, `rgba(255,255,255,${alpha})`)
      g.addColorStop(0.7, `rgba(255,255,255,${alpha})`)
      g.addColorStop(1, 'rgba(255,255,255,0)')
      c.fillStyle = g
      c.fillRect(0, y, 256, 1)
    }
  }))

/** one big blurred rounded rect for the grounding shadow */
export const groundShadowTexture = (w: number, d: number) => {
  const pad = 0.34
  const px = 512
  const W = px
  const H = Math.max(64, Math.round((px * d) / w))
  return canvasTex(W, H, (c) => {
    const x = W * pad * 0.5
    const y = H * pad * 0.5
    const rw = W * (1 - pad)
    const rh = H * (1 - pad)
    c.shadowColor = 'rgba(255,255,255,1)'
    c.shadowBlur = W * 0.075
    c.fillStyle = 'rgba(255,255,255,1)'
    c.beginPath()
    c.roundRect(x, y, rw, rh, W * 0.06)
    c.fill()
  })
}

const loaded = new Map<string, THREE.Texture>()
const arriving = new Set<Promise<void>>()
/** resolves once every image texture requested so far has loaded (or failed) */
export const fileTexturesSettled = () => Promise.all([...arriving]).then(() => undefined)
/** an image texture from a bundled URL, cached; the arrival gate waits for it before the reveal */
export const fileTexture = (url: string, opts: { repeat?: boolean; color?: boolean; mirror?: boolean } = {}) => {
  const key = `${url}|${opts.repeat}|${opts.color}|${opts.mirror}`
  let t = loaded.get(key)
  if (!t) {
    let done!: () => void
    const p = new Promise<void>((r) => (done = r))
    arriving.add(p)
    void p.then(() => arriving.delete(p))
    t = new THREE.TextureLoader().load(url, done, undefined, done)
    t.colorSpace = opts.color === false ? THREE.NoColorSpace : THREE.SRGBColorSpace
    if (opts.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping
    // a generated tile whose edges do not quite match repeats mirrored, which is seamless by construction
    if (opts.mirror) t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping
    t.anisotropy = 4
    loaded.set(key, t)
  }
  return t
}
