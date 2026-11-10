// The painted faces: one atlas drawn once (a row per face style, a column per expression) and the instanced
// material that paints a cell onto a patch of the head. The atlas is a mask, not a picture: red is the iris (each
// costume's own eye colour), green the glint and fangs, blue the blush, black the ink, so one cell serves every
// costume. Dark eyes, never red; dread, not gore.
import * as THREE from 'three'
import { FACE_STYLE } from './pawns'

/** the expression columns */
export const FACE = { okay: 0, happy: 1, grumpy: 2, startled: 3, sip: 4, blink: 5 } as const
const COLS = 6
/** how much the authored features are enlarged inside a cell */
const FEATURE = 1.35
const ROWS = 5
const CELL = 128

const EYE = '#ff0000'
const GLINT = '#00ff00'
const INK = '#000000'
const BLUSH = 'rgba(0, 0, 255, 0.5)'
const NOSE = '#0000ff'

type Ctx = CanvasRenderingContext2D
const L = 64 - 25
const R = 64 + 25
const EY = 60

const oval = (x: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string) => {
  x.fillStyle = fill
  x.beginPath()
  x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  x.fill()
}
/** strokes read at the home zoom only if they are heavy */
const STROKE = 1.6
const line = (x: Ctx, w: number, pts: number[]) => {
  x.strokeStyle = INK
  x.lineWidth = w * STROKE
  x.beginPath()
  x.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) x.lineTo(pts[i], pts[i + 1])
  x.stroke()
}
const arc = (x: Ctx, w: number, cx: number, cy: number, r: number, a0: number, a1: number) => {
  x.strokeStyle = INK
  x.lineWidth = w * STROKE
  x.beginPath()
  x.arc(cx, cy, r, a0, a1)
  x.stroke()
}

/** one eye of a style, open; `big` widens it for a startle, `white` paints the white around the iris (only the
 *  grumpy and startled faces have whites, so those two states pop against the plain bead eyes) */
function eye(x: Ctx, style: number, cx: number, big: boolean, side: number, white = false) {
  const k = big ? 1.18 : 1
  if (style === FACE_STYLE.jack) {
    const tri = (s: number, fill: string, dy = 0) => {
      x.fillStyle = fill
      x.beginPath()
      x.moveTo(cx - 15 * k * s, EY + 11 * k * s + dy)
      x.lineTo(cx + 15 * k * s, EY + 11 * k * s + dy)
      x.lineTo(cx + side * 3 * s, EY - 14 * k * s + dy)
      x.closePath()
      x.fill()
    }
    if (white) {
      tri(1, GLINT)
      tri(0.5, EYE, 4)
    } else tri(1, EYE)
    return
  }
  if (style === FACE_STYLE.cat) {
    if (white) oval(x, cx, EY, 16 * k, 15 * k, GLINT)
    oval(x, cx, EY, (white ? 11 : 14) * k, (white ? 11 : 12) * k, EYE)
    oval(x, cx, EY, big ? 6 : 3.4, big ? 7 : 10, INK)
    oval(x, cx - 4, EY - 5, 3.2, 3.2, GLINT)
    return
  }
  const skull = style === FACE_STYLE.skull
  const rx = (skull ? 15 : 12.5) * k
  const ry = (skull ? 16 : 15.5) * k
  if (white) {
    oval(x, cx, EY, rx + 2, ry + 1, GLINT)
    oval(x, cx + side * 1.5, EY + 3, rx * 0.55, ry * 0.58, EYE)
    oval(x, cx + side * 1.5 - 3, EY - 1, 2.6, 2.6, GLINT)
    return
  }
  oval(x, cx, EY, rx, ry, EYE)
  oval(x, cx - 4 * k, EY - 6 * k, skull ? 3 : 4.6, skull ? 3 : 4.6, GLINT)
}

function eyes(x: Ctx, style: number, expr: number) {
  if (expr === FACE.sip) {
    // closed, content: two little arches
    arc(x, 7, L, EY + 6, 11, Math.PI * 1.1, Math.PI * 1.9)
    arc(x, 7, R, EY + 6, 11, Math.PI * 1.1, Math.PI * 1.9)
    return
  }
  if (expr === FACE.blink) {
    line(x, 6, [L - 12, EY + 2, L + 12, EY + 2])
    line(x, 6, [R - 12, EY + 2, R + 12, EY + 2])
    return
  }
  if (expr === FACE.grumpy) {
    // heavy lids and brows pulled down at the middle: the sulk reads even when the head hangs
    for (const [cx, s] of [[L, -1], [R, 1]] as const) {
      x.save()
      x.beginPath()
      x.rect(cx - 30, EY - 2, 60, 60)
      x.clip()
      eye(x, style, cx, false, s, true)
      x.restore()
      line(x, 7, [cx + s * 17, EY - 9, cx - s * 15, EY - 1])
    }
    return
  }
  const big = expr === FACE.startled
  eye(x, style, L, big, -1, big)
  eye(x, style, R, big, 1, big)
  if (big) {
    arc(x, 5, L, EY - 6, 24, Math.PI * 1.25, Math.PI * 1.75)
    arc(x, 5, R, EY - 6, 24, Math.PI * 1.25, Math.PI * 1.75)
  }
}

function mouth(x: Ctx, style: number, expr: number) {
  const MY = 92
  if (style === FACE_STYLE.cat) {
    x.fillStyle = NOSE
    x.beginPath()
    x.moveTo(57, 78)
    x.lineTo(71, 78)
    x.lineTo(64, 86)
    x.closePath()
    x.fill()
  }
  if (style === FACE_STYLE.skull) {
    x.fillStyle = INK
    x.beginPath()
    x.moveTo(64, 76)
    x.lineTo(58, 87)
    x.lineTo(70, 87)
    x.closePath()
    x.fill()
  }
  if (expr === FACE.startled) {
    oval(x, 64, MY + 4, 8, 10, INK)
    return
  }
  if (expr === FACE.grumpy) {
    if (style === FACE_STYLE.jack) line(x, 6, [48, MY + 6, 56, MY + 1, 64, MY + 6, 72, MY + 1, 80, MY + 6])
    else arc(x, 6, 64, MY + 16, 13, Math.PI * 1.2, Math.PI * 1.8)
    return
  }
  const happy = expr === FACE.happy
  if (style === FACE_STYLE.jack) {
    // the carved grin, wider when happy
    const w = happy ? 30 : 22
    x.fillStyle = INK
    x.beginPath()
    x.moveTo(64 - w, MY - 6)
    x.quadraticCurveTo(64, MY + (happy ? 22 : 14), 64 + w, MY - 6)
    x.lineTo(64 + w * 0.5, MY - 1)
    x.lineTo(64 + w * 0.25, MY - 7)
    x.lineTo(64, MY - 1)
    x.lineTo(64 - w * 0.25, MY - 7)
    x.lineTo(64 - w * 0.5, MY - 1)
    x.closePath()
    x.fill()
    return
  }
  if (style === FACE_STYLE.skull) {
    const w = happy ? 22 : 17
    line(x, 4, [64 - w, MY + 2, 64 + w, MY + 2])
    for (let t = -w + 7; t < w; t += 7) line(x, 3.2, [64 + t, MY - 4, 64 + t, MY + 8])
    return
  }
  if (style === FACE_STYLE.cat) {
    arc(x, 4.5, 58, 88, 6, 0.1, Math.PI - 0.1)
    arc(x, 4.5, 70, 88, 6, 0.1, Math.PI - 0.1)
    return
  }
  if (happy) {
    x.fillStyle = INK
    x.beginPath()
    x.moveTo(50, MY - 6)
    x.quadraticCurveTo(64, MY + 22, 78, MY - 6)
    x.closePath()
    x.fill()
  } else arc(x, 6, 64, MY - 14, 13, Math.PI * 0.2, Math.PI * 0.8)
  if (style === FACE_STYLE.vamp) {
    x.fillStyle = GLINT
    for (const fx of [57, 71]) {
      x.beginPath()
      x.moveTo(fx - 4, MY - 5)
      x.lineTo(fx + 4, MY - 5)
      x.lineTo(fx, MY + 5)
      x.closePath()
      x.fill()
    }
  }
}

function cheeks(x: Ctx, style: number, expr: number) {
  if (style === FACE_STYLE.skull || style === FACE_STYLE.cat) return
  if (expr !== FACE.happy && expr !== FACE.sip) return
  oval(x, L - 10, 84, 11, 7, BLUSH)
  oval(x, R + 10, 84, 11, 7, BLUSH)
}

function faceAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = COLS * CELL
  c.height = ROWS * CELL
  const x = c.getContext('2d')!
  x.lineCap = 'round'
  x.lineJoin = 'round'
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      x.save()
      x.translate(col * CELL, row * CELL)
      x.beginPath()
      x.rect(0, 0, CELL, CELL)
      x.clip()
      // the features are authored small; scale them up about the eye line so they fill the face
      x.translate(64, 64)
      x.scale(FEATURE, FEATURE)
      x.translate(-64, -72)
      cheeks(x, row, col)
      eyes(x, row, col)
      mouth(x, row, col)
      x.restore()
    }
  }
  const t = new THREE.CanvasTexture(c)
  // the channels are masks, so they are read raw
  t.colorSpace = THREE.NoColorSpace
  t.anisotropy = 4
  return t
}

/** a patch of a unit sphere in front of the head, a hair proud of it, its uv spanning one atlas cell */
export function facePatch(): THREE.BufferGeometry {
  const w = 2.2
  const centre = Math.PI / 2 - 0.2
  const g = new THREE.SphereGeometry(1.012, 14, 12, Math.PI / 2 - w / 2, w, centre - w / 2, w)
  g.deleteAttribute('normal')
  return g
}

/** colours of the paint the mask stands for (the iris rides per instance) */
const PAINT = { ink: new THREE.Color('#4a2640'), glint: new THREE.Color('#fff6ea'), blush: new THREE.Color('#f0a48c') }
const glsl = (c: THREE.Color) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`

export function faceMaterial() {
  const light = { value: 1 }
  const m = new THREE.MeshBasicMaterial({
    map: faceAtlas(),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uFaceLight = light
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFace;\nattribute vec3 aEye;\nvarying vec3 vEye;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = (vMapUv + aFace) / vec2(${COLS}.0, ${ROWS}.0);\n  vEye = aEye;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vEye;\nuniform float uFaceLight;')
      .replace(
        '#include <map_fragment>',
        `vec4 faceMask = texture2D(map, vMapUv);
  vec3 ink = ${glsl(PAINT.ink)};
  vec3 paint = ink + (vEye - ink) * faceMask.r + (${glsl(PAINT.glint)} - ink) * faceMask.g + (${glsl(PAINT.blush)} - ink) * faceMask.b;
  diffuseColor = vec4(paint * uFaceLight, diffuseColor.a * faceMask.a);`,
      )
  }
  m.customProgramCacheKey = () => 'guest-face'
  return { material: m, light }
}

/** the atlas cell for a style and an expression, as the aFace attribute wants it (uv offset in cells) */
export const faceCell = (style: number, expr: number, out: Float32Array, at: number) => {
  out[at] = expr
  out[at + 1] = ROWS - 1 - style
}
