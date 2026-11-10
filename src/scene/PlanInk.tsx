// The plan-ink cut: the night opens top-down on the plan's own lines, on its sheet, where stage 1 drew them; the paper
// goes, the walls rise out of the ink and the camera (CameraRig) eases to the night. The trailer opens the same way.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { toWorld } from '../layout/derive'
import { FLOOR_Y } from '../layout/heights'
import { INK_DASH, INK_PAD, INK_STROKE, inkLines, inkUnit, type InkKind } from '../layout/ink'
import { fitLabel } from '../editor/glyphs'
import { useToy } from '../state/store'
import { planInk, type InkTiming, type PlanMatch } from '../state/planInk'
import { glide, OPENER_INK } from '../trailer/timeline'
import { trailerTime, useTrailer } from '../trailer/store'
import { ARRIVAL_TOTAL, replayArrival, WALLS } from './arrival'
import type { Shot } from '../trailer/flight'
import { clamp01 } from './env'
import { exposeDev } from '../dev'
import { useDoor } from '../state/door'

/** the top-down polar angle: a hair off vertical so the camera's up stays defined; screen up is world -Z */
const TOP = 1e-3
/** the chalk lies over the floor slabs (clear of the ground's overshoot as it lands), the paper just under it */
const INK_Y = FLOOR_Y + 0.06
const PAPER_Y = FLOOR_Y + 0.054
/** the trailer's sheet: this many metres of paper round the plan, and how much of the frame it fills */
const TRAILER_MARGIN = 1.1
const TRAILER_FILL = { w: 0.6, h: 0.58 }
/** each kind of line at the sheet's opacity (setup.css: .planart__walls, .sill, .planart__doors) */
const INK_ALPHA: Record<InkKind, number> = { wall: 0.92, sill: 0.42, door: 0.45 }
/** the house's own lines, chalk on the floor once the paper has gone: a wall, a sill, a threshold */
const CHALK_ALPHA: Record<InkKind, number> = { wall: 0.9, sill: 0.5, door: 0.55 }
/** px of canvas round the sheet, for its shadow and its tape */
const SHEET_MARGIN = 40
/** the rooms' wash on the sheet (setup.css .planart__rooms) */
const ROOM_WASH = 'rgba(90, 45, 75, .07)'

export interface InkRun {
  active: boolean
  /** seconds into the cut */
  t: number
  /** the trailer's opener (its clock is the take's), else the stage 1 to 2 cut */
  trailer: boolean
  /** bumps every cut, so the sheet redraws */
  run: number
  timing: InkTiming
  /** the camera on the sheet, top-down */
  shot: Shot
  /** the sheet as drawn, in canvas px, for the paper */
  match: PlanMatch | null
  /** the canvas size when the cut began */
  w: number
  h: number
  layout: Layout | null
  /** dev: the probe holds the clock to shoot exact frames, and lifts the sheet to shoot the house's own lines */
  paused: boolean
  sheetOff: boolean
}

export const inkRun: InkRun = {
  active: false,
  t: 0,
  trailer: false,
  run: 0,
  timing: { ...OPENER_INK },
  shot: { target: new THREE.Vector3(), az: 0, pol: TOP, zoom: 1 },
  match: null,
  w: 1,
  h: 1,
  layout: null,
  paused: false,
  sheetOff: false,
}
exposeDev('__ink', inkRun)

/** the cut is over once the camera has landed and the wave has finished */
const runEnd = (r: InkRun) => r.timing.hold + Math.max(r.trailer ? 0 : r.timing.fly, ARRIVAL_TOTAL)

/** the top-down shot that puts plan (0, 0) at the match's pixel at the match's scale */
function shotOf(layout: Layout, m: PlanMatch, w: number, h: number, out: Shot) {
  const [x0, z0] = toWorld(layout, 0, 0)
  out.zoom = m.scale
  out.az = 0
  out.pol = TOP
  out.target.set(x0 - (m.x - w / 2) / m.scale, INK_Y, z0 - (m.y - h / 2) / m.scale)
  return out
}

/** the trailer's sheet: the plan centred, a margin of paper round it */
function trailerMatch(layout: Layout, w: number, h: number): PlanMatch {
  const pad = INK_PAD + TRAILER_MARGIN
  const sw = layout.width + pad * 2
  const sd = layout.depth + pad * 2
  const scale = Math.min((w * TRAILER_FILL.w) / sw, (h * TRAILER_FILL.h) / sd)
  const x = w / 2 - (layout.width / 2) * scale
  const y = h / 2 - (layout.depth / 2) * scale
  return { scale, x, y, sheet: { x: x - pad * scale, y: y - pad * scale, w: sw * scale, h: sd * scale, r: 6 }, timing: { ...OPENER_INK } }
}

function begin(layout: Layout, m: PlanMatch, trailer: boolean, w: number, h: number) {
  const r = inkRun
  r.active = true
  r.t = 0
  r.trailer = trailer
  r.run++
  r.timing = m.timing
  r.match = m
  r.w = w
  r.h = h
  r.layout = layout
  shotOf(layout, m, w, h, r.shot)
  // the house goes back under the paper and comes up again as the paper goes
  replayArrival(m.timing.hold)
  if (!trailer) useToy.getState().setPhase('intro')
}

/**
 * Starts a cut when stage 1 hands over a sheet (state/planInk.ts) or a trailer take begins, and runs its clock. Runs
 * before the camera rig and everything that draws, so the first frame of a cut is drawn at t = 0.
 */
export function InkDriver({ layout }: { layout: Layout }) {
  const seen = useRef({ take: planInk.take, trailer: useTrailer.getState().take })
  const fresh = useRef(false)
  useFrame((state, dt) => {
    const s = useToy.getState()
    const { width: w, height: h } = state.size
    const r = inkRun
    if (planInk.take !== seen.current.take) {
      seen.current.take = planInk.take
      const m = planInk.match
      if (m && !s.reducedMotion && !s.cinematic && !s.editing) {
        begin(layout, m, false, w, h)
        fresh.current = true
      }
    }
    const take = useTrailer.getState().take
    if (s.cinematic && take !== seen.current.trailer) {
      seen.current.trailer = take
      // a guest's take starts at the front door, not on the sheet
      const fromDoor = s.doorShot && useDoor.getState().phase !== 'closed'
      if (!s.reducedMotion && !fromDoor) begin(layout, trailerMatch(layout, w, h), true, w, h)
    }
    if (!r.active) return
    // a house swapped, the trailer ending or starting, the editor opening: the cut gives way
    if (r.layout !== layout || r.trailer !== s.cinematic || s.editing) {
      r.active = false
      return
    }
    if (r.paused) return
    if (r.trailer) r.t = trailerTime()
    else if (fresh.current) fresh.current = false
    else r.t += Math.min(dt, 1 / 30)
    if (r.t >= runEnd(r)) r.active = false
  }, -1)
  return null
}

/** the plan's lines of one kind as flat quads on the floor: square caps for walls and sills, dashes for thresholds */
function inkGeometry(layout: Layout, kind: InkKind) {
  const unit = inkUnit(layout)
  const half = (INK_STROKE[kind] * unit) / 2
  const pos: number[] = []
  const quad = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay) || 1
    const dx = (bx - ax) / len, dy = (by - ay) / len
    // caps: the stroke runs half its width past each end (square on walls, round on dashes, drawn square: 1 px)
    const [sx, sy] = toWorld(layout, ax - dx * half, ay - dy * half)
    const [ex, ey] = toWorld(layout, bx + dx * half, by + dy * half)
    const nx = -dy * half, ny = dx * half
    pos.push(sx + nx, INK_Y, sy + ny, sx - nx, INK_Y, sy - ny, ex + nx, INK_Y, ey + ny)
    pos.push(ex + nx, INK_Y, ey + ny, sx - nx, INK_Y, sy - ny, ex - nx, INK_Y, ey - ny)
  }
  for (const l of inkLines(layout)) {
    if (l.kind !== kind) continue
    if (kind !== 'door') {
      quad(l.x1, l.y1, l.x2, l.y2)
      continue
    }
    const len = Math.hypot(l.x2 - l.x1, l.y2 - l.y1)
    const dash = INK_DASH[0] * unit
    const step = (INK_DASH[0] + INK_DASH[1]) * unit
    for (let s = 0; s < len; s += step) {
      const e = Math.min(len, s + dash)
      const a = s / len, b = e / len
      quad(l.x1 + (l.x2 - l.x1) * a, l.y1 + (l.y2 - l.y1) * a, l.x1 + (l.x2 - l.x1) * b, l.y1 + (l.y2 - l.y1) * b)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  return g
}

const cssVar = (name: string, fallback: string) => {
  if (typeof document === 'undefined') return fallback
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback
}

/**
 * The sheet as stage 1 painted it (setup.css .setup__planart and .planart): cream with the lamp top-left, the drafting
 * grid, the rooms' wash, their names and the plan's ink. It is drawn over the finished frame, so its colours are the
 * page's own and the cut cannot be seen; the house's own lines (the ink meshes) lie under it, on the same places.
 */
function drawSheet(canvas: HTMLCanvasElement, layout: Layout, m: PlanMatch) {
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const { w, h, r } = m.sheet
  canvas.width = Math.max(1, Math.round((w + SHEET_MARGIN * 2) * dpr))
  canvas.height = Math.max(1, Math.round((h + SHEET_MARGIN * 2) * dpr))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  // the sheet's own px, with room round it for its shadow and its tape
  const base = () => ctx.setTransform(dpr, 0, 0, dpr, SHEET_MARGIN * dpr, SHEET_MARGIN * dpr)
  base()
  ctx.clearRect(-SHEET_MARGIN, -SHEET_MARGIN, w + SHEET_MARGIN * 2, h + SHEET_MARGIN * 2)
  // a sheet lying on the glass: a crisp edge shadow and a soft one under it (0 2px 0 .28, 0 12px 24px -8px .6)
  ctx.save()
  ctx.fillStyle = 'rgba(0, 0, 0, .28)'
  ctx.beginPath()
  ctx.roundRect(0, 2, w, h, r)
  ctx.fill()
  ctx.shadowColor = 'rgba(0, 0, 0, .6)'
  ctx.shadowBlur = 24 * dpr
  ctx.shadowOffsetY = 12 * dpr
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.roundRect(8, 8, w - 16, h - 16, r)
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, w, h, r)
  ctx.clip()
  // linear-gradient(150deg, --paper-hi 0%, --paper 45%)
  const a = (150 * Math.PI) / 180
  const dx = Math.sin(a), dy = -Math.cos(a)
  const half = (Math.abs(w * dx) + Math.abs(h * dy)) / 2
  const grad = ctx.createLinearGradient(w / 2 - dx * half, h / 2 - dy * half, w / 2 + dx * half, h / 2 + dy * half)
  grad.addColorStop(0, cssVar('--paper-hi', '#f8e7d6'))
  grad.addColorStop(0.45, cssVar('--paper', '#efd9c3'))
  grad.addColorStop(1, cssVar('--paper', '#efd9c3'))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  // the drafting grid: repeating 1 px stripes every 22 px (110 for the major), the image placed 10 px in and tiled, so
  // the tile before it lands a line inside the near edge too. 90deg runs left to right; 0deg runs bottom to top, so
  // the rows count up from each tile's bottom edge.
  const grid = (every: number, color: string) => {
    ctx.fillStyle = color
    for (const tile of [-1, 0]) {
      for (let x = 10 + tile * w; x < 10 + (tile + 1) * w; x += every) if (x > -1 && x < w) ctx.fillRect(x, 0, 1, h)
      for (let y = 10 + (tile + 1) * h - 1; y >= 10 + tile * h - 1; y -= every) if (y > -1 && y < h) ctx.fillRect(0, y, w, 1)
    }
  }
  grid(22, cssVar('--paper-grid', 'rgba(90, 45, 75, .12)'))
  grid(110, cssVar('--paper-grid-major', 'rgba(90, 45, 75, .22)'))
  // from here in plan metres, as the svg draws
  ctx.translate(m.x - m.sheet.x, m.y - m.sheet.y)
  ctx.scale(m.scale, m.scale)
  ctx.fillStyle = ROOM_WASH
  for (const room of layout.rooms) ctx.fillRect(room.x, room.y, room.w, room.d)
  const px = inkUnit(layout)
  const pen = cssVar('--pen', '#4a2640')
  const inks = inkLines(layout)
  const stroke = (kind: InkKind, cap: CanvasLineCap, dash: number[]) => {
    ctx.strokeStyle = pen
    ctx.globalAlpha = INK_ALPHA[kind]
    ctx.lineWidth = INK_STROKE[kind] * px
    ctx.lineCap = cap
    ctx.setLineDash(dash)
    ctx.beginPath()
    for (const l of inks) {
      if (l.kind !== kind) continue
      ctx.moveTo(l.x1, l.y1)
      ctx.lineTo(l.x2, l.y2)
    }
    ctx.stroke()
  }
  // the svg's order: thresholds, then the names, then the walls over them
  stroke('door', 'round', [INK_DASH[0] * px, INK_DASH[1] * px])
  ctx.globalAlpha = 1
  ctx.setLineDash([])
  // the names, lettered at the sheet's own px size (a canvas font a pixel high measures badly), each line's em box
  // centred on its line as the svg's central baseline does; a room too small for its name carries a mark on the sheet,
  // which this leaves to the room's wash
  ctx.save()
  base()
  ctx.fillStyle = cssVar('--pen-dim', 'rgba(74, 38, 64, .85)')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  const sx = (x: number) => m.x - m.sheet.x + x * m.scale
  const sy = (y: number) => m.y - m.sheet.y + y * m.scale
  for (const room of layout.rooms) {
    const fit = fitLabel(room.name, room.w / px, 12.5, 10)
    const fs = fit.fs * px
    if (!fit.fits || fit.lines.length * fs * 1.25 > room.d * 0.9) continue
    const size = fs * m.scale
    ctx.font = `800 ${size}px "Nunito Variable", ui-rounded, system-ui, sans-serif`
    ctx.letterSpacing = `${size * 0.01}px`
    const mt = ctx.measureText(room.name)
    const drop = (mt.fontBoundingBoxAscent - mt.fontBoundingBoxDescent) / 2
    const cy = room.y + room.d / 2
    fit.lines.forEach((line, j) => {
      const at = fit.lines.length === 1 ? cy : cy + (j === 0 ? -0.62 : 0.62) * fs
      ctx.fillText(line, sx(room.x + room.w / 2), sy(at) + drop)
    })
  }
  ctx.restore()
  stroke('sill', 'square', [])
  stroke('wall', 'square', [])
  ctx.restore()
  // the sheet's own edge (its inset 1 px ring)
  ctx.strokeStyle = 'rgba(90, 45, 75, .12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.roundRect(0.5, 0.5, w - 1, h - 1, Math.max(0, r - 0.5))
  ctx.stroke()
  // the scale in the corner (.setup__scale) and the strip of tape over the top-left corner (.setup__tape)
  ctx.font = '750 11px "Nunito Variable", ui-rounded, system-ui, sans-serif'
  ctx.letterSpacing = '0.44px'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = 'rgba(74, 38, 64, .62)'
  const label = `${layout.width.toFixed(0)} × ${layout.depth.toFixed(0)} m`
  ctx.fillText(label, w - 12 - 0.44, h - 8 - ctx.measureText(label).fontBoundingBoxDescent)
  ctx.save()
  ctx.translate(-14 + 27, 8)
  ctx.rotate((-32 * Math.PI) / 180)
  ctx.shadowColor = 'rgba(0, 0, 0, .2)'
  ctx.shadowBlur = 2 * dpr
  ctx.shadowOffsetY = dpr
  ctx.fillStyle = 'rgba(255, 250, 244, .6)'
  ctx.fillRect(-27, -8, 54, 16)
  ctx.restore()
}

/**
 * The cut while it runs: the house's own lines on its floor, in chalk, which the walls rise out of; and the sheet over
 * the finished frame (after the post chain, so no grade or tone curve touches it), fading as the house comes up.
 */
export function PlanInk({ layout }: { layout: Layout }) {
  const group = useRef<THREE.Group>(null)
  const drawn = useRef(-1)
  const gl = useThree((s) => s.gl)
  const ink = useMemo(() => {
    const color = new THREE.Color(cssVar('--paper-hi', '#f8e7d6'))
    return (['wall', 'sill', 'door'] as const).map((kind) => ({
      kind,
      geometry: inkGeometry(layout, kind),
      material: new THREE.MeshBasicMaterial({ color, transparent: true, opacity: CHALK_ALPHA[kind], depthWrite: false, side: THREE.DoubleSide }),
    }))
  }, [layout])
  useLayoutEffect(
    () => () => {
      for (const i of ink) {
        i.geometry.dispose()
        i.material.dispose()
      }
    },
    [ink],
  )
  const sheet = useMemo(() => {
    const canvas = document.createElement('canvas')
    const map = new THREE.CanvasTexture(canvas)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    const material = new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material)
    mesh.rotation.x = -Math.PI / 2
    const scene = new THREE.Scene()
    scene.add(mesh)
    return { canvas, map, material, mesh, scene }
  }, [])

  // link both programs now, so a cut's first frame never waits on a shader: the chalk as the post chain draws it (into
  // its float target, under the scene's fog), the sheet as it is drawn (straight to the screen)
  const get = useThree((s) => s.get)
  useEffect(() => {
    const { camera, scene } = get()
    const g = group.current
    const prev = gl.getRenderTarget()
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    if (g) {
      g.visible = true
      gl.setRenderTarget(rt)
      gl.compile(g, camera, scene)
      g.visible = inkRun.active
    }
    gl.setRenderTarget(null)
    gl.compile(sheet.scene, camera)
    gl.setRenderTarget(prev)
    rt.dispose()
  }, [gl, get, ink, sheet])

  const showing = () => inkRun.active && inkRun.layout === layout && !!inkRun.match
  useFrame(() => {
    const g = group.current
    if (!g) return
    const r = inkRun
    const m = r.match
    if (!showing() || !m) {
      g.visible = false
      return
    }
    if (drawn.current !== r.run) {
      drawn.current = r.run
      drawSheet(sheet.canvas, layout, m)
      sheet.map.needsUpdate = true
      gl.initTexture(sheet.map)
      // the sheet's middle, from canvas px to the floor under the top-down camera
      const t = r.shot.target
      sheet.mesh.position.set(t.x + (m.sheet.x + m.sheet.w / 2 - r.w / 2) / m.scale, PAPER_Y, t.z + (m.sheet.y + m.sheet.h / 2 - r.h / 2) / m.scale)
      sheet.mesh.scale.set((m.sheet.w + SHEET_MARGIN * 2) / m.scale, (m.sheet.h + SHEET_MARGIN * 2) / m.scale, 1)
    }
    g.visible = true
    const { hold, paper: fade } = r.timing
    sheet.material.opacity = 1 - glide(clamp01((r.t - hold) / fade))
    // the chalk outlives the paper until the walls stand on it, then the thresholds and sills let go too
    const out = glide(clamp01((r.t - hold - WALLS.end) / fade))
    for (const i of ink) i.material.opacity = CHALK_ALPHA[i.kind] * (1 - out)
  })
  // the sheet goes on after the post chain has drawn the frame (priority 1)
  useFrame(({ camera }) => {
    if (!showing() || sheet.material.opacity <= 0 || inkRun.sheetOff) return
    const auto = gl.autoClear
    gl.autoClear = false
    gl.setRenderTarget(null)
    gl.render(sheet.scene, camera)
    gl.autoClear = auto
  }, 2)
  useLayoutEffect(
    () => () => {
      sheet.map.dispose()
      sheet.material.dispose()
      sheet.mesh.geometry.dispose()
    },
    [sheet],
  )

  return (
    <group ref={group} visible={false}>
      {ink.map((i) => (
        <mesh key={i.kind} geometry={i.geometry} material={i.material} renderOrder={2} raycast={() => null} />
      ))}
    </group>
  )
}
