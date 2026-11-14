// The drag-to-place gesture for things that stand on the ground: the yard props (the speaker, the second drinks table,
// a food table) and the house's own pieces (its drinks table, the party tables, the fire pit). The reaper's raycast
// onto the ground plane, but the piece moves locally while held and commits once on drop, so the world replans once.
// The house's pieces also lift while held and settle on drop (as a carried decor toy in ./propDrag.ts does).
import { useRef } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout, PlacedYardProp } from '../layout/types'
import { siteOf, toPlan } from '../layout/derive'
import { YARD_Y } from '../layout/heights'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { useToy } from '../state/store'
import { clamp01, damp, easeOutBack, env, lerp } from './env'

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const ndc = new THREE.Vector2()

/** can a prop of radius `r` stand here: on a lawn, the patio or a court, clear of walls, tables, trees and the other props */
function placeable(layout: Layout, x: number, y: number, r: number): boolean {
  const w = simFrame.world
  if (!w || w.grid.circleHitsStatic(x, y, r)) return false
  return siteOf(layout).zones.some((z) => (z.kind === 'lawn' || z.kind === 'patio' || z.kind === 'court') && x >= z.x + r && x <= z.x + z.w - r && y >= z.y + r && y <= z.y + z.d - r)
}

/** where the piece is drawn while held (plan metres), whether the pointer is over a spot it cannot take, and hover */
export interface YardDrag {
  on: boolean
  x: number
  y: number
  rejected: boolean
  over: boolean
  /** bumps each time a carried piece is let go (dropped or sent back), so it plays its landing once */
  landed: number
  /** the last let-go was refused: the piece goes back to where it stood */
  refused: boolean
}

export interface GroundDragOptions {
  /** the spot rule; without it, a lawn, the patio or a court clear of the walk grid's static cells */
  ok?: (x: number, y: number) => boolean
  /** let go over a spot it cannot take, it goes home (the house's pieces) instead of staying at the last good spot */
  homeOnRefuse?: boolean
  /** the drag plane sits at the ground under the piece where the drag starts, not at the yard's level */
  onGround?: boolean
}

/** the pointer handlers for one piece standing at `at`; `drop` gets the spot when it moved, and may refuse it (false) */
export function useGroundDrag(layout: Layout, at: { x: number; y: number }, r: number, drop: (x: number, y: number) => boolean | void, o: GroundDragOptions = {}) {
  const drag = useRef<YardDrag>({ on: false, x: at.x, y: at.y, rejected: false, over: false, landed: 0, refused: false })
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null
  const { ok } = o

  const planAt = (clientX: number, clientY: number) => {
    const box = gl.domElement.getBoundingClientRect()
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(dragPlane, hit)) return null
    return toPlan(layout, hit.x, hit.z)
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    const store = useToy.getState()
    if (store.activeProp || store.cinematic || store.phase !== 'live') return
    e.stopPropagation()
    dragPlane.constant = -(o.onGround ? groundY(layout, at.x, at.y) : YARD_Y)
    const from = planAt(e.nativeEvent.clientX, e.nativeEvent.clientY)
    if (!from) return
    if (controls) controls.enabled = false
    const ox = at.x - from[0]
    const oy = at.y - from[1]
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    const d = drag.current
    d.x = at.x
    d.y = at.y
    let moved = false
    const move = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return
        moved = true
        d.on = true
        document.body.style.cursor = 'grabbing'
      }
      const q = planAt(ev.clientX, ev.clientY)
      if (!q) return
      const nx = q[0] + ox
      const ny = q[1] + oy
      // a spot it cannot stand on leaves it at the last good one until the pointer finds another
      d.rejected = !(ok ? ok(nx, ny) : placeable(layout, nx, ny, r))
      if (!d.rejected) {
        d.x = nx
        d.y = ny
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
      d.refused = false
      if (moved) {
        const home = !!o.homeOnRefuse && d.rejected
        if (!home && Math.hypot(d.x - at.x, d.y - at.y) > 0.05) d.refused = drop(+d.x.toFixed(2), +d.y.toFixed(2)) === false
        else d.refused = home
        if (d.refused) {
          d.x = at.x
          d.y = at.y
        }
        d.landed++
      }
      d.rejected = false
      d.on = false
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const handlers = {
    onPointerDown,
    onClick: (e: ThreeEvent<MouseEvent>) => e.stopPropagation(),
    onPointerOver: () => {
      drag.current.over = true
      document.body.style.cursor = 'grab'
    },
    onPointerOut: () => {
      drag.current.over = false
      if (!drag.current.on) document.body.style.cursor = ''
    },
  }
  return { drag, handlers }
}

/** the drag for one yard prop; `ok` replaces the lawn-or-patio rule (a food table may also stand indoors) */
export function useYardDrag(layout: Layout, p: PlacedYardProp, r: number, drop: (x: number, y: number) => void, ok?: (x: number, y: number) => boolean) {
  return useGroundDrag(layout, p, r, drop, { ok, onGround: !!ok })
}

/* ---------------- the carry: lifted while held, settling on drop ---------------- */

/** carried: how high a piece rides over the ground, how much bigger, how far it leans into the motion (./props/PropsLayer.tsx) */
const LIFT = 0.34
const HELD_SCALE = 1.04
const LEAN = 0.04
const LEAN_MAX = 0.2
/** let go: it falls the last bit, squashes, and springs back */
const DROP = 0.18
const SQUASH = 0.08
const SETTLE = 0.2

/** one piece's carry state, kept by its component */
export interface Carry {
  /** 0 standing, 1 fully lifted */
  k: number
  leanX: number
  leanZ: number
  /** where it is drawn (plan metres); NaN until the first frame */
  x: number
  y: number
  /** env.time it was let go, or -1 */
  fell: number
  landed: number
  /** the ground height last read, and where (the read walks the steps and courts, so it is kept while it stands) */
  gx: number
  gy: number
  gh: number
  gl: Layout | null
}
export const newCarry = (): Carry => ({ k: 0, leanX: 0, leanZ: 0, x: NaN, y: NaN, fell: -1, landed: 0, gx: NaN, gy: NaN, gh: 0, gl: null })

/**
 * Pose a piece's group: under the pointer and lifted while held; let go, it slides to `home` (where the store now has
 * it, or back where it stood when refused) and lands with a small squash. `ground` is the height under (x, y). Returns
 * true while the piece is anywhere but standing still at home, so a caller can skip work when it is.
 */
export function poseCarried(g: THREE.Object3D, c: Carry, d: YardDrag, homeX: number, homeY: number, layout: Layout, ground: (x: number, y: number) => number, dt: number): boolean {
  const reduced = useToy.getState().reducedMotion
  if (Number.isNaN(c.x)) {
    c.x = homeX
    c.y = homeY
  }
  const px = c.x
  const py = c.y
  if (d.on) {
    c.k = reduced ? 1 : damp(c.k, 1, 18, dt)
    c.x = d.x
    c.y = d.y
  } else {
    if (d.landed !== c.landed) {
      c.landed = d.landed
      c.fell = reduced ? -1 : env.time
    }
    // a dropped piece stays where it was let go until the store has it there; a refused one slides home
    const tx = d.refused ? homeX : Math.hypot(d.x - homeX, d.y - homeY) < 0.02 || c.fell < 0 ? homeX : d.x
    const ty = d.refused ? homeY : Math.hypot(d.x - homeX, d.y - homeY) < 0.02 || c.fell < 0 ? homeY : d.y
    c.x = reduced ? tx : damp(c.x, tx, 16, dt)
    c.y = reduced ? ty : damp(c.y, ty, 16, dt)
    if (Math.abs(c.x - tx) < 1e-3) c.x = tx
    if (Math.abs(c.y - ty) < 1e-3) c.y = ty
  }
  const vx = dt > 0 ? (c.x - px) / dt : 0
  const vz = dt > 0 ? (c.y - py) / dt : 0
  const leanX = d.on && !reduced ? Math.max(-LEAN_MAX, Math.min(LEAN_MAX, vz * LEAN)) : 0
  const leanZ = d.on && !reduced ? Math.max(-LEAN_MAX, Math.min(LEAN_MAX, -vx * LEAN)) : 0
  c.leanX = damp(c.leanX, leanX, 12, dt)
  c.leanZ = damp(c.leanZ, leanZ, 12, dt)
  let y = 0
  let sy = 1
  let sxz = 1
  if (d.on) {
    y = LIFT * c.k
    sxz = sy = lerp(1, HELD_SCALE, c.k)
  } else if (c.fell >= 0) {
    // from the carry height: fall, squash, spring back
    const t = env.time - c.fell
    const k0 = c.k
    if (t < DROP) {
      const p = t / DROP
      y = LIFT * k0 * (1 - p * p)
    } else if (t < DROP + SQUASH) {
      const p = (t - DROP) / SQUASH
      sxz = lerp(1, 1.06, p)
      sy = lerp(1, 0.93, p)
    } else if (t < DROP + SQUASH + SETTLE) {
      const p = easeOutBack(clamp01((t - DROP - SQUASH) / SETTLE), 1.6)
      sxz = lerp(1.06, 1, p)
      sy = lerp(0.93, 1, p)
    } else {
      c.fell = -1
      c.k = 0
    }
  } else c.k = 0
  if (c.x !== c.gx || c.y !== c.gy || c.gl !== layout) {
    c.gl = layout
    c.gx = c.x
    c.gy = c.y
    c.gh = ground(c.x, c.y)
  }
  g.position.set(c.x - layout.width / 2, c.gh + y, c.y - layout.depth / 2)
  g.rotation.x = c.leanX
  g.rotation.z = c.leanZ
  g.scale.set(sxz, sy, sxz)
  return d.on || c.fell >= 0 || c.x !== homeX || c.y !== homeY || Math.abs(c.leanX) > 1e-4 || Math.abs(c.leanZ) > 1e-4
}

/* ---------------- the ring under a piece: where it would stand, gold, lavender where it cannot ---------------- */

const GOLD = new THREE.Color('#ffc93f')
/** a spot a piece cannot stand on reads lavender, never red (the speaker's refusal colour) */
const NOPE = new THREE.Color('#cfbaff')
/** a unit ring on the ground; scale it to the piece's clear radius */
export const ringGeo = new THREE.RingGeometry(0.9, 1, 64).rotateX(-Math.PI / 2)
export const ringMaterial = () => new THREE.MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })

/** the ring's fade, kept by its component */
export interface RingFade {
  hover: number
  bad: number
  landed: number
}
export const newRingFade = (): RingFade => ({ hover: 0, bad: 0, landed: 0 })

/** show the ring while the piece is under the pointer or held; lavender over a refused spot, and flashing once when a
 *  let-go is refused, so the piece going home reads as "not there" */
export function poseRing(ring: THREE.Mesh, mat: THREE.MeshBasicMaterial, f: RingFade, d: YardDrag, c: Carry, layout: Layout, ground: (x: number, y: number) => number, r: number, dt: number) {
  if (d.landed !== f.landed) {
    f.landed = d.landed
    if (d.refused) {
      f.bad = 1
      f.hover = 1
    }
  }
  f.hover = damp(f.hover, d.over || d.on ? 1 : 0, d.on || d.over ? 14 : 5, dt)
  f.bad = damp(f.bad, d.rejected ? 1 : 0, d.rejected ? 18 : 4, dt)
  ring.visible = f.hover > 0.01
  if (!ring.visible) return
  mat.color.copy(GOLD).lerp(NOPE, f.bad)
  mat.opacity = 0.8 * f.hover
  ring.position.set(c.x - layout.width / 2, (c.x === c.gx && c.y === c.gy ? c.gh : ground(c.x, c.y)) + 0.035, c.y - layout.depth / 2)
  ring.scale.setScalar(r)
}
