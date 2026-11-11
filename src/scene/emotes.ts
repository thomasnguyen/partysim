// The emote atlas: one row of speech bubbles drawn once onto a canvas, one cell
// per EMOTE byte (cell = emote - 1), plus the instanced billboard material that picks a cell and an opacity per
// instance. Authored shapes in a 24-unit glyph grid with rounded strokes, gold for delight, lavender for gripes.
import * as THREE from 'three'
import { EMOTE } from '../sim/types'

/** cells in the strip (eight used, room to grow; a power-of-two width keeps the mip chain clean) */
export const EMOTE_CELLS = 16
const CELL = 128

const GOLD = '#ffc93f'
const LAVENDER = '#cfbaff'
const PEACH = '#ffe3cf'
const BUBBLE = 'rgba(28, 15, 26, 0.82)'

type Ctx = CanvasRenderingContext2D

/** the dark bubble with a little tail, centred in the cell; the icon sits in its upper part */
function bubble(x: Ctx) {
  x.fillStyle = BUBBLE
  x.beginPath()
  x.roundRect(14, 10, 100, 84, 34)
  x.fill()
  x.beginPath()
  x.moveTo(52, 90)
  x.quadraticCurveTo(60, 104, 56, 116)
  x.quadraticCurveTo(70, 106, 78, 90)
  x.closePath()
  x.fill()
}

/** glyphs on a 24 grid, drawn into the bubble's face */
const glyphs: Record<number, (x: Ctx) => void> = {
  [EMOTE.love]: (x) => {
    x.fillStyle = GOLD
    x.beginPath()
    x.moveTo(12, 20.2)
    x.bezierCurveTo(5.2, 15.6, 2.6, 12.2, 2.6, 8.6)
    x.bezierCurveTo(2.6, 5.6, 4.9, 3.6, 7.6, 3.6)
    x.bezierCurveTo(9.5, 3.6, 11.1, 4.7, 12, 6.3)
    x.bezierCurveTo(12.9, 4.7, 14.5, 3.6, 16.4, 3.6)
    x.bezierCurveTo(19.1, 3.6, 21.4, 5.6, 21.4, 8.6)
    x.bezierCurveTo(21.4, 12.2, 18.8, 15.6, 12, 20.2)
    x.closePath()
    x.fill()
  },
  [EMOTE.thirsty]: (x) => {
    // an empty cup and a drop it is wishing for
    x.strokeStyle = LAVENDER
    x.beginPath()
    x.moveTo(3.5, 8.5)
    x.lineTo(5.4, 19.6)
    x.quadraticCurveTo(5.6, 20.8, 6.8, 20.8)
    x.lineTo(12.2, 20.8)
    x.quadraticCurveTo(13.4, 20.8, 13.6, 19.6)
    x.lineTo(15.5, 8.5)
    x.closePath()
    x.stroke()
    x.fillStyle = LAVENDER
    x.beginPath()
    x.moveTo(19.4, 2.6)
    x.bezierCurveTo(21.4, 5.4, 22.3, 6.9, 22.3, 8.2)
    x.arc(19.4, 8.2, 2.9, 0, Math.PI, false)
    x.bezierCurveTo(16.5, 6.9, 17.4, 5.4, 19.4, 2.6)
    x.closePath()
    x.fill()
  },
  [EMOTE.squeezed]: (x) => {
    // ) | (  : pressed in from both sides
    x.strokeStyle = LAVENDER
    x.beginPath()
    x.moveTo(4.2, 4.5)
    x.quadraticCurveTo(9, 12, 4.2, 19.5)
    x.moveTo(12, 5.5)
    x.lineTo(12, 18.5)
    x.moveTo(19.8, 4.5)
    x.quadraticCurveTo(15, 12, 19.8, 19.5)
    x.stroke()
  },
  [EMOTE.bored]: (x) => {
    // z z, the second one smaller and higher
    x.strokeStyle = LAVENDER
    x.beginPath()
    x.moveTo(3, 11.5)
    x.lineTo(11, 11.5)
    x.lineTo(3, 19.5)
    x.lineTo(11, 19.5)
    x.moveTo(14.5, 4)
    x.lineTo(20, 4)
    x.lineTo(14.5, 9.5)
    x.lineTo(20, 9.5)
    x.stroke()
  },
  [EMOTE.thrilled]: (x) => {
    // a five-point star bursting
    x.fillStyle = GOLD
    x.strokeStyle = GOLD
    x.beginPath()
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5
      const r = k % 2 ? 3.4 : 7.6
      const px = 12 + Math.cos(a) * r
      const py = 12.8 + Math.sin(a) * r
      if (k) x.lineTo(px, py)
      else x.moveTo(px, py)
    }
    x.closePath()
    x.fill()
    x.stroke()
    x.beginPath()
    for (const a of [-2.55, -0.6, 0.95, 2.2]) {
      x.moveTo(12 + Math.cos(a) * 9.6, 12.8 + Math.sin(a) * 9.6)
      x.lineTo(12 + Math.cos(a) * 11.6, 12.8 + Math.sin(a) * 11.6)
    }
    x.stroke()
  },
  [EMOTE.cheer]: (x) => {
    // a party popper going off
    x.fillStyle = GOLD
    x.strokeStyle = GOLD
    x.beginPath()
    x.moveTo(3.2, 20.8)
    x.lineTo(7.6, 9.4)
    x.lineTo(14.6, 16.4)
    x.closePath()
    x.fill()
    x.stroke()
    x.beginPath()
    x.moveTo(11.2, 8.2)
    x.quadraticCurveTo(11.4, 4.4, 15, 3.6)
    x.moveTo(15.8, 12.8)
    x.quadraticCurveTo(19.6, 12.6, 20.4, 16)
    x.moveTo(14, 10)
    x.lineTo(18.8, 5.2)
    x.stroke()
    for (const [cx, cy] of [[20.2, 3.6], [8.6, 3.4], [21, 9.6]]) {
      x.beginPath()
      x.arc(cx, cy, 1.25, 0, Math.PI * 2)
      x.fill()
    }
  },
  [EMOTE.talk]: (x) => {
    // a chat: three dots, the middle one a beat higher, like a voice going up
    x.fillStyle = PEACH
    for (const [cx, cy] of [[5, 13.5], [12, 11.5], [19, 13.5]]) {
      x.beginPath()
      x.arc(cx, cy, 2.5, 0, Math.PI * 2)
      x.fill()
    }
  },
  [EMOTE.loud]: (x) => {
    // too loud to talk: a speaker cone blasting three waves
    x.strokeStyle = LAVENDER
    x.fillStyle = LAVENDER
    x.beginPath()
    x.moveTo(2.6, 9.4)
    x.lineTo(6, 9.4)
    x.lineTo(10.4, 5.2)
    x.lineTo(10.4, 18.8)
    x.lineTo(6, 14.6)
    x.lineTo(2.6, 14.6)
    x.closePath()
    x.fill()
    x.stroke()
    x.beginPath()
    for (const r of [3.6, 7, 10.4]) {
      x.moveTo(10.4 + Math.cos(-0.75) * r + 0.6, 12 + Math.sin(-0.75) * r)
      x.arc(11, 12, r, -0.75, 0.75)
    }
    x.stroke()
  },
  [EMOTE.hungry]: (x) => {
    // an empty plate, and the fork waiting beside it
    x.strokeStyle = LAVENDER
    x.beginPath()
    x.arc(14, 12.5, 7.6, 0, Math.PI * 2)
    x.moveTo(18.4, 12.5)
    x.arc(14, 12.5, 4.4, 0, Math.PI * 2)
    x.moveTo(3.6, 3.5)
    x.lineTo(3.6, 8.2)
    x.quadraticCurveTo(3.6, 10.4, 5.1, 10.4)
    x.quadraticCurveTo(6.6, 10.4, 6.6, 8.2)
    x.lineTo(6.6, 3.5)
    x.moveTo(5.1, 3.5)
    x.lineTo(5.1, 21)
    x.stroke()
  },
}

/** the strip, drawn once */
export function emoteAtlas(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = CELL * EMOTE_CELLS
  c.height = CELL
  const x = c.getContext('2d')!
  for (let e = 1; e < EMOTE_CELLS; e++) {
    if (!glyphs[e]) continue
    x.save()
    x.translate((e - 1) * CELL, 0)
    bubble(x)
    // a 24 grid scaled into the bubble's face, centred a little above the bubble's middle
    const s = 2.35
    x.translate(64 - 12 * s, 52 - 12 * s)
    x.scale(s, s)
    x.lineWidth = 1.9
    x.lineCap = 'round'
    x.lineJoin = 'round'
    glyphs[e](x)
    x.restore()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/**
 * Billboard material for an InstancedMesh of planes: per instance, `aEmote` = (cell, opacity).
 * A MeshBasicMaterial patched rather than a ShaderMaterial, so colour space and fog behave like the bang sprite.
 */
export function emoteMaterial(map: THREE.Texture): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aEmote;\nvarying float vEmoteA;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>\n  vMapUv = vec2((vMapUv.x + aEmote.x) / ${EMOTE_CELLS}.0, vMapUv.y);\n  vEmoteA = aEmote.y;`)
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vEmoteA;')
      .replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n  diffuseColor.a *= vEmoteA;')
  }
  m.customProgramCacheKey = () => 'emote-atlas'
  return m
}
