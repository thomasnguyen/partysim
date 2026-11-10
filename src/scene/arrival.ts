// The arrival: one clock, three stages, read by every animated group.
//   (a) ground   0.00–0.35 s  plinth, floors, steps and the yard rise together from the ground
//   (b) walls    0.25–0.85 s  every wall rises as one body, 60 ms apart by room along the house
//   (c) wave     0.65–1.30 s  furniture, trees, props, decor and the crowd pop in one sweep, back to front
// The clock holds at 0 while the scene warms (ArrivalGate in Scene.tsx compiles every shader and uploads every
// texture with the house hidden), so the first frame a viewer sees is already smooth.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import type { Layout } from '../layout/types'
import { siteOf, toWorld } from '../layout/derive'
import { useToy } from '../state/store'
import { exposeDev } from '../dev'
import { homeAz } from '../trailer/framing'
import { clamp01, easeOutCubic } from './env'

export const GROUND = { at: 0, dur: 0.35 }
export const WALLS = { at: 0.25, end: 0.85, step: 0.06 }
export const WAVE = { at: 0.65, spread: 0.35, dur: 0.3 }
export const ARRIVAL_TOTAL = 1.3

export const arrivalClock = {
  t: 0,
  done: false,
  /** false while the gate warms shaders; the clock does not run until it flips */
  ready: false,
}

/** --ease-pop: cubic-bezier(0.2, 0.9, 0.3, 1.18), solved for x by Newton steps */
const bezier = (x1: number, y1: number, x2: number, y2: number) => {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 6; i++) {
      const fx = ((ax * t + bx) * t + cx) * t - x
      const d = (3 * ax * t + 2 * bx) * t + cx
      if (Math.abs(d) < 1e-6) break
      t -= fx / d
    }
    return ((ay * t + by) * t + cy) * t
  }
}
export const easePop = bezier(0.2, 0.9, 0.3, 1.18)

/** walls: ease-out that overshoots ~3% in the last 10% and settles */
export const easeWall = (k: number) => {
  if (k < 0.9) return easeOutCubic(k / 0.9) * 1.03
  const u = (k - 0.9) / 0.1
  return 1.03 - 0.03 * (u * u * (3 - 2 * u))
}

/** pop with squash on landing: grow (slightly tall) → squash 1.08/0.92 → settle */
export const popScale = (k: number, out: { xz: number; y: number }) => {
  if (k <= 0) {
    out.xz = out.y = 0
  } else if (k < 0.6) {
    const e = easePop(k / 0.6)
    out.xz = e * 0.96
    out.y = e * 1.05
  } else if (k < 0.78) {
    const u = (k - 0.6) / 0.18
    out.xz = 0.96 + (1.08 - 0.96) * u
    out.y = 1.05 + (0.92 - 1.05) * u
  } else {
    const e = easePop((k - 0.78) / 0.22)
    out.xz = 1.08 + (1 - 1.08) * e
    out.y = 0.92 + (1 - 0.92) * e
  }
  return out
}

/**
 * Play the arrival again on the house that is already standing, `after` seconds from now (the plan-ink cut): the
 * ground, the walls and the wave run as on first load, with no shader warm-up, since nothing new was built.
 */
export const replayArrival = (after: number) => {
  arrivalClock.t = -after
  arrivalClock.done = false
}

/** 0..1 progress of a segment of the clock */
export const arrivalK = (delay: number, dur: number) => clamp01((arrivalClock.t - delay) / dur)

// --- the sweep: back of the site first, toward the camera last ---
const frames = new WeakMap<Layout, { cx: number; cz: number; span: number; sin: number; cos: number }>()
const frameOf = (layout: Layout) => {
  let f = frames.get(layout)
  if (!f) {
    const s = siteOf(layout)
    const [cx, cz] = toWorld(layout, s.x + s.w / 2, s.y + s.d / 2)
    // along the home camera's line of sight (a deep lot's home looks in at a wider angle)
    const az = homeAz(layout)
    const sin = Math.sin(az), cos = Math.cos(az)
    f = { cx, cz, span: Math.max(1, Math.abs(s.w * sin) + Math.abs(s.d * cos)), sin, cos }
    frames.set(layout, f)
  }
  return f
}
/** start time in the wave for something at world (X, Z) */
export const waveAt = (layout: Layout, X: number, Z: number) => {
  const f = frameOf(layout)
  const along = (X - f.cx) * f.sin + (Z - f.cz) * f.cos
  return WAVE.at + WAVE.spread * clamp01(0.5 + along / f.span)
}

/** Mount once. Resets on every `arrival` bump, flips the store to 'live' at the end. */
export function ArrivalDriver() {
  const arrival = useToy((s) => s.arrival)
  const reduced = useToy((s) => s.reducedMotion)
  useLayoutEffect(() => {
    arrivalClock.t = reduced ? 1000 : 0
    arrivalClock.done = false
  }, [arrival, reduced])
  useFrame((_, dt) => {
    if (arrivalClock.done || !arrivalClock.ready) return
    arrivalClock.t += Math.min(dt, 1 / 30)
    if (arrivalClock.t >= ARRIVAL_TOTAL) {
      arrivalClock.done = true
      useToy.getState().setPhase('live')
    }
  }, -1)
  return null
}

export type AnimKind = 'rise' | 'pop' | 'lift'

const TINY = 1e-4
const ps = { xz: 0, y: 0 }

/**
 * Drives a group's transform from the arrival clock. Never toggles `visible` (a light inside a hidden group
 * drops out of the light count and recompiles every lit shader); not-yet-arrived groups sit at a tiny scale
 * instead. `pivot` is the world-ish y the group grows from (default: its own origin). Only writes while
 * animating, so the settled scene pays nothing beyond a comparison.
 */
export function useArrival(
  ref: RefObject<THREE.Object3D | null>,
  kind: AnimKind,
  delay: number,
  dur: number,
  pivot?: number,
) {
  const last = useRef(-1)
  const baseY = useRef<number | null>(null)
  useFrame(() => {
    const o = ref.current
    if (!o) return
    const k = clamp01((arrivalClock.t - delay) / dur)
    if (k === last.current) return
    last.current = k
    if (baseY.current === null) baseY.current = o.position.y
    let sy: number
    if (k === 0) {
      o.scale.setScalar(TINY)
      sy = TINY
    } else if (kind === 'rise') {
      sy = Math.max(TINY, easeWall(k))
      o.scale.set(1, sy, 1)
    } else if (kind === 'pop') {
      popScale(k, ps)
      sy = Math.max(TINY, ps.y)
      o.scale.set(Math.max(TINY, ps.xz), sy, Math.max(TINY, ps.xz))
    } else {
      // lift: the ground rising, --ease-pop, a hint of spread so it reads as a body, not a blind
      const e = easePop(k)
      sy = Math.max(TINY, e)
      const xz = 0.92 + 0.08 * Math.min(1, e)
      o.scale.set(xz, sy, xz)
    }
    if (pivot !== undefined) o.position.y = pivot + (baseY.current - pivot) * sy
  })
}

exposeDev('__arrivalClock', arrivalClock)
