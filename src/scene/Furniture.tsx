// Furniture kit keyed by room.kind. Pieces are placed against wall spans that are free of doors, so a new
// layout furnishes itself. Nothing refers to a specific room name.
import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { roomLight, useToy } from '../state/store'
import { damp, easeOutCubic, env, smoothstep } from './env'
import { glowTexture } from './textures'
import { WALL_DEFAULTS, type Layout, type Room } from '../layout/types'
import { FLOOR_Y } from '../layout/heights'
import { alongWall, toWorld } from '../layout/derive'
import { useArrival, WAVE, waveAt } from './arrival'
import { mats, painted } from './materials'
import { fileTexture } from './textures'
import rugWarmUrl from '../assets/textures/rug-warm.webp'
import rugCoolUrl from '../assets/textures/rug-cool.webp'
import concreteUrl from '../assets/textures/concrete.webp'
import { hash01 } from '../sim/rng'
import { galleyRun, galleySides, isGalley } from '../sim/grid'
import { CHAIR_TUCK, OTTOMAN, pushedPieces, type CentreKind, type PushedPiece } from '../layout/pushBack'

const feltWarm = new THREE.MeshStandardMaterial({ map: fileTexture(rugWarmUrl), roughness: 0.97, metalness: 0 })
const feltCool = new THREE.MeshStandardMaterial({ map: fileTexture(rugCoolUrl), roughness: 0.97, metalness: 0 })

type Mat = THREE.Material
/** what the furniture reads of a layout: memoising on these, not the whole layout, keeps a moved yard table from
    refurnishing every room */
type HouseShape = Pick<Layout, 'walls' | 'features'>
type Side = 'n' | 'e' | 's' | 'w'
const YAW: Record<Side, number> = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }

interface Spot {
  side: Side
  /** plan point on the wall face at the middle of the piece */
  x: number
  y: number
  yaw: number
  width: number
  a: number
  b: number
  /** room depth available from this wall */
  reach: number
}

/** Tracks which stretches of each room edge are still free. */
class Planner {
  spans: Record<Side, [number, number][]>
  windows: Record<Side, [number, number][]> = { n: [], e: [], s: [], w: [] }
  private room: Room
  constructor(layout: HouseShape, room: Room) {
    this.room = room
    const r = room
    this.spans = {
      n: [[r.x, r.x + r.w]],
      s: [[r.x, r.x + r.w]],
      w: [[r.y, r.y + r.d]],
      e: [[r.y, r.y + r.d]],
    }
    const near = 0.42
    const edge = (x: number, y: number): [Side, number] | null => {
      if (x < r.x - near || x > r.x + r.w + near || y < r.y - near || y > r.y + r.d + near) return null
      if (Math.abs(y - r.y) < near) return ['n', x]
      if (Math.abs(y - (r.y + r.d)) < near) return ['s', x]
      if (Math.abs(x - r.x) < near) return ['w', y]
      if (Math.abs(x - (r.x + r.w)) < near) return ['e', y]
      return null
    }
    for (const w of layout.walls) {
      for (const o of w.openings ?? []) {
        const [px, py] = alongWall(w, o.at)
        const hit = edge(px, py)
        if (!hit) continue
        const pad = o.front ? 0.7 : 0.22
        const range: [number, number] = [hit[1] - o.width / 2 - pad, hit[1] + o.width / 2 + pad]
        if (o.kind === 'window') this.windows[hit[0]].push(range)
        else this.block(hit[0], range[0], range[1])
      }
    }
    for (const f of layout.features) {
      if (f.kind !== 'chimney') continue
      const hit = edge(f.x, f.y)
      if (hit) this.block(hit[0], hit[1] - 0.72, hit[1] + 0.72)
    }
  }
  /** length of the longest free span on a side */
  spanLen(side: Side) {
    const s = this.longest(side)
    return s ? s[1] - s[0] : 0
  }
  /** a wall-face spot of `width` centred at `at` along `side`, blocking it */
  spotAt(side: Side, at: number, width: number): Spot {
    const r = this.room
    const horizontal = side === 'n' || side === 's'
    const c = Math.min((horizontal ? r.x + r.w : r.y + r.d) - width / 2 - 0.05, Math.max((horizontal ? r.x : r.y) + width / 2 + 0.05, at))
    this.block(side, c - width / 2 - 0.1, c + width / 2 + 0.1)
    return {
      side,
      x: horizontal ? c : side === 'w' ? r.x : r.x + r.w,
      y: horizontal ? (side === 'n' ? r.y : r.y + r.d) : c,
      yaw: YAW[side],
      width,
      a: c - width / 2,
      b: c + width / 2,
      reach: horizontal ? r.d : r.w,
    }
  }
  /** longest free span on a side; near-equal spans resolve to the far one, which walls hide less */
  private longest(side: Side) {
    return [...this.spans[side]].sort((p, q) => {
      const diff = q[1] - q[0] - (p[1] - p[0])
      return Math.abs(diff) > 0.05 ? diff : p[0] - q[0]
    })[0]
  }
  block(side: Side, a: number, b: number) {
    const out: [number, number][] = []
    for (const [s, e] of this.spans[side]) {
      if (b <= s || a >= e) out.push([s, e])
      else {
        if (a > s) out.push([s, a])
        if (b < e) out.push([b, e])
      }
    }
    this.spans[side] = out
  }
  /** the longest stretch of [a, b] with no window over it */
  clearOfWindows(side: Side, a: number, b: number): [number, number] {
    let parts: [number, number][] = [[a, b]]
    for (const [ws, we] of this.windows[side]) {
      const next: [number, number][] = []
      for (const [s, e] of parts) {
        if (we <= s || ws >= e) next.push([s, e])
        else {
          if (ws > s) next.push([s, ws])
          if (we < e) next.push([we, e])
        }
      }
      parts = next
    }
    return parts.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0] ?? [a, a]
  }
  /** take `width` from the first side that fits; shrink onto the largest span if none does */
  take(width: number, prefs: Side[], align: 'center' | 'start' = 'center', minWidth = 0.4): Spot | null {
    const margin = 0.1
    let pick: { side: Side; s: number; e: number } | null = null
    for (const side of prefs) {
      const span = this.longest(side)
      if (span && span[1] - span[0] >= width + margin * 2) {
        pick = { side, s: span[0], e: span[1] }
        break
      }
    }
    if (!pick) {
      // nothing fits at full size: shrink onto the first preferred side that can still hold the piece
      for (const side of prefs) {
        const span = this.longest(side)
        if (span && span[1] - span[0] - margin * 2 >= minWidth) {
          pick = { side, s: span[0], e: span[1] }
          width = Math.min(width, span[1] - span[0] - margin * 2)
          break
        }
      }
      if (!pick) return null
    }
    const { side, s, e } = pick
    const c = align === 'center' ? (s + e) / 2 : s + margin + width / 2
    const a = c - width / 2
    const b = c + width / 2
    this.block(side, a - 0.06, b + 0.06)
    const r = this.room
    const horizontal = side === 'n' || side === 's'
    return {
      side,
      x: horizontal ? c : side === 'w' ? r.x : r.x + r.w,
      y: horizontal ? (side === 'n' ? r.y : r.y + r.d) : c,
      yaw: YAW[side],
      width,
      a,
      b,
      reach: horizontal ? r.d : r.w,
    }
  }
}

function Block({ size, at, mat, r = 0.07, castShadow = true }: { size: [number, number, number]; at: [number, number, number]; mat: Mat; r?: number; castShadow?: boolean }) {
  const radius = Math.min(r, Math.min(...size) / 2 - 0.002)
  return (
    <RoundedBox
      args={size}
      radius={radius}
      smoothness={2}
      position={[at[0], at[1] + size[1] / 2, at[2]]}
      material={mat}
      castShadow={castShadow}
      receiveShadow
    />
  )
}

function Pop({ delay, position, yaw = 0, children }: { delay: number; position: [number, number, number]; yaw?: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'pop', delay, WAVE.dur)
  return (
    <group ref={ref} position={position} rotation={[0, yaw, 0]}>
      {children}
    </group>
  )
}

/* ---- pieces: origin on the floor at the middle of the back edge, front faces +Z ---- */

/** an upholstered sofa in one merged piece: feet, a base, seat and back cushions, rolled arms, a throw cushion */
function Sofa({ w, tone = 'apricot' }: { w: number; tone?: 'apricot' | 'lavender' }) {
  const geo = useMemo(() => sofaGeometry(w, tone), [w, tone])
  return <Solid geo={geo} />
}

function Armchair({ w = 1.05 }: { w?: number }) {
  return <Sofa w={w} tone="lavender" />
}

function Counter({ w, upper }: { w: number; upper: [number, number] }) {
  const d = 0.62
  const units = Math.max(2, Math.round(w / 0.72))
  const uw = (w - 0.02) / units
  const upperLen = upper[1] - upper[0]
  const upperCount = Math.max(1, Math.round(upperLen / 0.62))
  const upperW = upperLen / upperCount
  return (
    <>
      {Array.from({ length: units }, (_, i) => (
        <Block key={i} size={[uw - 0.03, 0.62, d - 0.04]} at={[-w / 2 + uw * (i + 0.5), 0, d / 2 - 0.01]} mat={mats.clay} r={0.03} />
      ))}
      <Block size={[w, 0.08, d + 0.04]} at={[0, 0.62, d / 2]} mat={mats.cream} r={0.03} />
      <Block size={[0.62, 0.025, 0.44]} at={[-w / 2 + 0.42, 0.7, d / 2]} mat={mats.ink} r={0.01} castShadow={false} />
      {upperLen >= 0.55 &&
        Array.from({ length: upperCount }, (_, i) => (
          <Block
            key={i}
            size={[upperW - 0.03, 0.56, 0.32]}
            at={[upper[0] + upperW * (i + 0.5), 1.26, 0.17]}
            mat={mats.apricot}
            r={0.04}
          />
        ))}
    </>
  )
}

function Fridge() {
  return (
    <>
      <Block size={[0.72, 1.42, 0.66]} at={[0, 0, 0.34]} mat={mats.lavender} r={0.08} />
      <Block size={[0.72, 0.02, 0.02]} at={[0, 0.92, 0.67]} mat={mats.lavenderDeep} r={0.005} castShadow={false} />
    </>
  )
}

function Table({ r }: { r: number }) {
  return (
    <>
      <mesh position={[0, 0.54, 0]} material={mats.clay} castShadow receiveShadow>
        <cylinderGeometry args={[r, r * 0.96, 0.1, 18]} />
      </mesh>
      <mesh position={[0, 0.25, 0]} material={mats.clayDark} castShadow>
        <cylinderGeometry args={[r * 0.2, r * 0.26, 0.5, 10]} />
      </mesh>
      <mesh position={[0, 0.03, 0]} material={mats.clayDark} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.52, r * 0.56, 0.06, 14]} />
      </mesh>
    </>
  )
}

function Chair() {
  return (
    <>
      <Block size={[0.46, 0.34, 0.46]} at={[0, 0, 0]} mat={mats.clay} r={0.07} />
      <Block size={[0.46, 0.62, 0.13]} at={[0, 0.1, -0.2]} mat={mats.apricotDeep} r={0.05} />
    </>
  )
}

/** the slide of a pushed-back room's centre pieces, seconds (Requirement 4.2) */
const SLIDE_S = 0.6
/** true inside a centre piece that stands pushed back: the dining chairs tuck under the table */
const Tucked = createContext(false)

function Dining({ reachR }: { reachR: number }) {
  const r = reachR
  const off = r + 0.3
  const tucked = useContext(Tucked)
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  // the chairs slide in under the top as the table slides to the wall, and out again
  const anim = useRef({ from: off, to: off, t: 1, first: true })
  useLayoutEffect(() => {
    const a = anim.current
    const to = tucked ? r - CHAIR_TUCK : off
    a.from = a.first || useToy.getState().reducedMotion ? to : (right.current?.position.x ?? off)
    a.to = to
    a.t = a.from === to ? 1 : 0
    a.first = false
    if (left.current && right.current && a.t >= 1) {
      left.current.position.x = -to
      right.current.position.x = to
    }
  }, [tucked, r, off])
  useFrame((_, dt) => {
    const a = anim.current
    if (a.t >= 1 || !left.current || !right.current) return
    a.t = Math.min(1, a.t + dt / SLIDE_S)
    const x = a.from + (a.to - a.from) * easeOutCubic(a.t)
    left.current.position.x = -x
    right.current.position.x = x
  })
  return (
    <>
      <Table r={r} />
      <group ref={left} position={[-off, 0, 0.05]} rotation={[0, Math.PI / 2, 0]}>
        <Chair />
      </group>
      <group ref={right} position={[off, 0, 0.05]} rotation={[0, -Math.PI / 2, 0]}>
        <Chair />
      </group>
    </>
  )
}

/**
 * A centre piece's move from where the planner stood it to where it stands pushed back: `to` is the offset in its own
 * frame (x, z, turn), null for where it stood. Position and turn only, eased over SLIDE_S; reduced motion snaps.
 */
function Slide({ to, children }: { to: readonly [number, number, number] | null; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  const anim = useRef({ from: [0, 0, 0], to: [0, 0, 0], t: 1, first: true })
  const [x, z, yaw] = to ?? [0, 0, 0]
  useLayoutEffect(() => {
    const g = ref.current
    const a = anim.current
    if (!g) return
    a.to = [x, z, yaw]
    a.from = [g.position.x, g.position.z, g.rotation.y]
    a.t = 0
    // where it stands on first sight (a reloaded night) or with reduced motion: no slide
    if (a.first || useToy.getState().reducedMotion) {
      a.t = 1
      g.position.set(x, 0, z)
      g.rotation.y = yaw
    }
    a.first = false
  }, [x, z, yaw])
  useFrame((_, dt) => {
    const a = anim.current
    const g = ref.current
    if (a.t >= 1 || !g) return
    a.t = Math.min(1, a.t + dt / SLIDE_S)
    const k = easeOutCubic(a.t)
    g.position.x = a.from[0] + (a.to[0] - a.from[0]) * k
    g.position.z = a.from[1] + (a.to[1] - a.from[1]) * k
    g.rotation.y = a.from[2] + (a.to[2] - a.from[2]) * k
  })
  return (
    <group ref={ref}>
      <Tucked.Provider value={!!to}>{children}</Tucked.Provider>
    </group>
  )
}

/** a felt rug: a thin bevelled block with the printed felt laid on top */
function Rug({ w, d, mat = mats.rug, felt = feltWarm }: { w: number; d: number; mat?: Mat; felt?: Mat }) {
  return (
    <>
      <Block size={[w, 0.035, d]} at={[0, 0, 0]} mat={mat} r={0.015} castShadow={false} />
      <mesh position={[0, 0.0365, 0]} rotation={[-Math.PI / 2, 0, 0]} material={felt} receiveShadow>
        <planeGeometry args={[w - 0.05, d - 0.05]} />
      </mesh>
    </>
  )
}

function Bed({ w }: { w: number }) {
  const d = 2
  return (
    <>
      <Block size={[w, 0.3, d]} at={[0, 0, d / 2]} mat={mats.clay} r={0.08} />
      <Block size={[w - 0.08, 0.2, d - 0.1]} at={[0, 0.24, d / 2 + 0.03]} mat={mats.cream} r={0.09} />
      <Block size={[w - 0.04, 0.16, d * 0.56]} at={[0, 0.36, d * 0.7]} mat={mats.lavender} r={0.07} />
      <Block size={[w * 0.7, 0.14, 0.38]} at={[0, 0.42, 0.28]} mat={mats.apricot} r={0.07} />
    </>
  )
}

function Tub({ w }: { w: number }) {
  return (
    <>
      <Block size={[w, 0.56, 0.8]} at={[0, 0, 0.42]} mat={mats.cream} r={0.15} />
      <Block size={[w - 0.28, 0.03, 0.52]} at={[0, 0.555, 0.42]} mat={mats.lavender} r={0.01} castShadow={false} />
    </>
  )
}

/* ---- merged pieces: every part of a piece in one vertex-coloured geometry, one draw call per piece ---- */

const C = (s: string) => new THREE.Color(s)
const PAL = {
  clay: C('#c7795a'),
  clayDark: C('#a65f4f'),
  cream: C('#f2d6b8'),
  apricot: C('#f4a066'),
  lavender: C('#9c86bc'),
  lavenderDeep: C('#7c6a9e'),
  ink: C('#3a2235'),
  kraft: C('#d9a46c'),
  kraftDark: C('#b9844f'),
  tub: C('#8f8aa6'),
  tubLid: C('#6d6888'),
  moss: C('#6f8a4a'),
  joint: C('#93857f'),
  slab: C('#b9a99f'),
}
const kitMat = painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0 }))
/** the garage slab: cool grey, and at night a faint cool self-light so the closed garage is not a hole */
const slabMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, emissive: '#43507a', emissiveIntensity: 0 })
slabMat.onBeforeCompile = (sh) => {
  sh.uniforms.uConcrete = { value: fileTexture(concreteUrl, { mirror: true, color: false }) }
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSlabP;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSlabP = position;')
  sh.fragmentShader = sh.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
      varying vec3 vSlabP;
      uniform sampler2D uConcrete;
      float sh1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(sh1(i), sh1(i + vec2(1.0, 0.0)), f.x), mix(sh1(i + vec2(0.0, 1.0)), sh1(i + vec2(1.0, 1.0)), f.x), f.y); }`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      vec2 sp = vSlabP.xz;
      // poured concrete: broad trowel clouds, a fine fleck, and the stain where the car usually sleeps
      float cloud = sn(sp * 0.9) * 0.6 + sn(sp * 2.7 + 4.0) * 0.4;
      float fleck = sh1(floor(sp * 26.0));
      diffuseColor.rgb *= 0.96 + cloud * 0.07;
      diffuseColor.rgb *= 1.0 + (texture2D(uConcrete, sp / 2.6).g / 0.651 - 1.0) * 2.4;
      diffuseColor.rgb *= 1.0 - step(0.93, fleck) * 0.1 + step(fleck, 0.05) * 0.07;
      vec2 st = sp - vec2(0.35, 0.5);
      float stain = smoothstep(0.62, 0.1, length(st * vec2(1.0, 1.5)) + (sn(sp * 5.0) - 0.5) * 0.3);
      diffuseColor.rgb *= 1.0 - stain * 0.2;`,
    )
}
slabMat.customProgramCacheKey = () => 'garage-slab'
/** the warm pool under the garage's bare bulb, so the garage joins the lit rooms after dark */
const garagePool = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffa55a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
/** warm glass and embers: dark by day, glowing after dark */
const lampMat = new THREE.MeshStandardMaterial({ color: '#f6d9a8', roughness: 0.6, metalness: 0, emissive: '#ffb25a', emissiveIntensity: 0, toneMapped: false })
const emberMat = new THREE.MeshStandardMaterial({ color: '#5a2a24', roughness: 0.9, metalness: 0, emissive: '#ff6a1f', emissiveIntensity: 0.15, toneMapped: false })
const hearthGlow = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ff7a2a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })

class Parts {
  list: THREE.BufferGeometry[] = []
  add(geo: THREE.BufferGeometry, c: THREE.Color, m: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    geo.dispose()
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
    g.applyMatrix4(m)
    const n = g.attributes.position.count
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(a, i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    this.list.push(g)
    return this
  }
  /** rounded box, (x, z) centre, `y` the bottom */
  rb(w: number, h: number, d: number, x: number, y: number, z: number, c: THREE.Color, r = 0.05, ry = 0) {
    const rad = Math.min(r, Math.min(w, h, d) / 2 - 0.002)
    return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.max(0.001, rad)), c, xf(x, y + h / 2, z, 0, ry, 0))
  }
  build() {
    const g = mergeGeometries(this.list, false)
    for (const p of this.list) p.dispose()
    this.list = []
    return g
  }
}
const _v = new THREE.Vector3()
const _q = new THREE.Quaternion()
const _e = new THREE.Euler()
const _s = new THREE.Vector3()
const xf = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s = 1) =>
  new THREE.Matrix4().compose(_v.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz)), _s.set(s, s, s))

function Solid({ geo, mat = kitMat, castShadow = true }: { geo: THREE.BufferGeometry; mat?: Mat; castShadow?: boolean }) {
  useLayoutEffect(() => () => geo.dispose(), [geo])
  return <mesh geometry={geo} material={mat} castShadow={castShadow} receiveShadow />
}

const SLAB = 0.036

/** the garage floor: a concrete slab over the room's rug-coloured floor, with saw-cut joints */
function slabGeometry(w: number, d: number) {
  const p = new Parts()
  p.rb(w, SLAB, d, 0, 0, 0, PAL.slab, 0.012)
  const nx = Math.max(1, Math.round(w / 2.4))
  const nz = Math.max(1, Math.round(d / 2.4))
  for (let i = 1; i < nx; i++) p.add(new THREE.BoxGeometry(0.035, 0.004, d - 0.1), PAL.joint, xf(-w / 2 + (w * i) / nx, SLAB + 0.001, 0))
  for (let j = 1; j < nz; j++) p.add(new THREE.BoxGeometry(w - 0.1, 0.004, 0.035), PAL.joint, xf(0, SLAB + 0.001, -d / 2 + (d * j) / nz))
  return p.build()
}

/** steel-and-board shelving with boxes; origin at the back edge middle, front +Z */
function shelfGeometry(w: number, seed: number) {
  const p = new Parts()
  const d = 0.46
  const H = 1.78
  for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) for (const z of [0.05, d - 0.05]) p.rb(0.05, H, 0.05, x, SLAB, z, PAL.clayDark, 0.015)
  const levels = [0.12, 0.62, 1.12, 1.62]
  levels.forEach((y) => p.rb(w, 0.045, d, 0, SLAB + y, d / 2, PAL.cream, 0.015))
  // boxes on every board but the top one gets a couple of tubs
  levels.slice(0, 3).forEach((y, li) => {
    let x = -w / 2 + 0.1
    let k = 0
    while (x < w / 2 - 0.3) {
      const h1 = hash01(`${seed}:${li}:${k}`)
      const bw = 0.3 + h1 * 0.22
      if (x + bw > w / 2 - 0.08) break
      const bh = 0.26 + hash01(`${seed}h${li}${k}`) * 0.16
      const c = h1 > 0.8 ? PAL.lavender : h1 > 0.62 ? PAL.apricot : k % 2 ? PAL.kraftDark : PAL.kraft
      p.rb(bw, bh, 0.36, x + bw / 2, SLAB + y + 0.045, d / 2, c, 0.02)
      x += bw + 0.05 + hash01(`${seed}g${li}${k}`) * 0.08
      k++
    }
  })
  p.rb(0.42, 0.2, 0.34, -w / 4, SLAB + 1.665, d / 2, PAL.tub, 0.04)
  p.rb(0.38, 0.16, 0.3, w / 4, SLAB + 1.665, d / 2, PAL.kraft, 0.02)
  return p.build()
}

const SOFA_TONES = {
  apricot: { body: PAL.apricot, deep: C('#e0814c'), soft: C('#f8b784'), throwA: C('#7a4a6e'), throwB: PAL.cream },
  lavender: { body: PAL.lavender, deep: PAL.lavenderDeep, soft: C('#b3a0cf'), throwA: PAL.apricot, throwB: PAL.cream },
}
/** origin at the middle of the back edge, front +Z; 1.04 deep and 0.76 tall, whatever the width */
function sofaGeometry(w: number, tone: keyof typeof SOFA_TONES) {
  const t = SOFA_TONES[tone]
  const p = new Parts()
  const d = 1.04
  const arm = Math.min(0.28, w * 0.2)
  const foot = 0.07
  for (const x of [-w / 2 + 0.13, w / 2 - 0.13]) for (const z of [0.12, d - 0.12]) p.rb(0.1, foot, 0.1, x, 0, z, PAL.ink, 0.02)
  p.rb(w, 0.27, d, 0, foot, d / 2, t.deep, 0.08)
  p.rb(w, 0.69, 0.28, 0, foot, 0.16, t.body, 0.12)
  const inner = w - arm * 2
  const n = inner > 1.7 ? 3 : inner > 0.95 ? 2 : 1
  const cw = inner / n
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5)
    p.rb(cw - 0.025, 0.17, d - 0.36, x, foot + 0.24, d / 2 + 0.16, t.body, 0.07)
    p.rb(cw - 0.05, 0.36, 0.17, x, foot + 0.38, 0.36, t.soft, 0.075)
  }
  for (const sx of [-1, 1]) {
    const x = sx * (w / 2 - arm / 2)
    p.rb(arm, 0.46, d, x, foot, d / 2, t.body, 0.1)
    p.rb(arm + 0.05, 0.15, d + 0.03, x, foot + 0.4, d / 2, t.soft, 0.07)
  }
  // a throw cushion slumped in one corner, a second on a long sofa
  p.rb(0.34, 0.3, 0.13, -inner / 2 + 0.2, foot + 0.4, 0.5, t.throwA, 0.06, 0.38)
  if (n > 2) p.rb(0.3, 0.26, 0.12, inner / 2 - 0.19, foot + 0.4, 0.5, t.throwB, 0.055, -0.3)
  return p.build()
}

/** a garage workbench under a pegboard of tools, with a toolbox and paint cans; origin at the wall, front +Z */
function workbenchGeometry(w: number) {
  const p = new Parts()
  const d = 0.62
  const H = 0.86
  for (const x of [-w / 2 + 0.06, w / 2 - 0.06]) for (const z of [0.07, d - 0.07]) p.rb(0.08, H, 0.08, x, SLAB, z, PAL.clayDark, 0.02)
  p.rb(w, 0.08, d + 0.03, 0, SLAB + H, d / 2, PAL.kraft, 0.02)
  p.rb(w - 0.16, 0.04, d - 0.14, 0, SLAB + 0.22, d / 2, PAL.kraftDark, 0.015)
  // under the bench: a crate and a tub
  p.rb(0.5, 0.3, 0.38, -w / 4, SLAB + 0.26, d / 2, PAL.kraft, 0.02)
  p.rb(0.46, 0.26, 0.36, w / 4, SLAB + 0.26, d / 2, PAL.tub, 0.04)
  p.rb(0.5, 0.045, 0.4, w / 4, SLAB + 0.52, d / 2, PAL.tubLid, 0.02)
  // the pegboard and what hangs on it
  const py = SLAB + H + 0.2
  p.rb(w - 0.08, 0.74, 0.04, 0, py, 0.035, PAL.cream, 0.015)
  const z = 0.07
  // hammer
  p.rb(0.035, 0.3, 0.03, -w * 0.36, py + 0.16, z, PAL.kraftDark, 0.01)
  p.rb(0.16, 0.07, 0.05, -w * 0.36, py + 0.46, z, PAL.ink, 0.015)
  // saw
  p.rb(0.34, 0.13, 0.02, -w * 0.12, py + 0.34, z, PAL.tub, 0.008, 0)
  p.rb(0.1, 0.15, 0.035, -w * 0.12 - 0.2, py + 0.33, z, PAL.kraftDark, 0.02)
  // wrenches
  for (let i = 0; i < 3; i++) p.rb(0.035, 0.2 + i * 0.05, 0.02, w * 0.1 + i * 0.075, py + 0.36 - i * 0.05, z, PAL.tubLid, 0.008)
  // a coil of hose on its hook
  p.add(new THREE.TorusGeometry(0.13, 0.035, 6, 16), PAL.moss, xf(w * 0.36, py + 0.36, z + 0.02))
  p.add(new THREE.TorusGeometry(0.09, 0.03, 6, 14), PAL.moss, xf(w * 0.36, py + 0.36, z + 0.055))
  // on the bench top: a toolbox and two paint cans
  const ty = SLAB + H + 0.08
  p.rb(0.42, 0.18, 0.22, -w * 0.2, ty, d / 2 + 0.06, PAL.apricot, 0.03)
  p.rb(0.2, 0.03, 0.05, -w * 0.2, ty + 0.2, d / 2 + 0.06, PAL.ink, 0.012)
  p.add(new THREE.CylinderGeometry(0.085, 0.085, 0.17, 12), PAL.lavender, xf(w * 0.24, ty + 0.085, d / 2 + 0.02))
  p.add(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 12), PAL.cream, xf(w * 0.24 + 0.18, ty + 0.07, d / 2 + 0.12))
  return p.build()
}

/** a ping-pong table with its net, two bats and a cooler beside it: the garage's own corner of the party */
function pingPongGeometry() {
  const p = new Parts()
  const W = 2.3
  const D = 1.28
  const H = 0.72
  for (const x of [-W / 2 + 0.22, W / 2 - 0.22]) {
    for (const z of [-D / 2 + 0.14, D / 2 - 0.14]) p.rb(0.07, H, 0.07, x, SLAB, z, PAL.ink, 0.02)
    p.rb(0.05, 0.05, D - 0.28, x, SLAB + 0.2, 0, PAL.ink, 0.015)
  }
  p.rb(W, 0.06, D, 0, SLAB + H, 0, PAL.moss, 0.02)
  // the painted lines and the net
  const y = SLAB + H + 0.06
  p.add(new THREE.BoxGeometry(W - 0.04, 0.004, 0.03), PAL.cream, xf(0, y, 0))
  for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) p.add(new THREE.BoxGeometry(W - 0.04, 0.004, 0.03), PAL.cream, xf(0, y, z))
  for (const x of [-W / 2 + 0.03, W / 2 - 0.03]) p.add(new THREE.BoxGeometry(0.03, 0.004, D - 0.04), PAL.cream, xf(x, y, 0))
  p.rb(0.025, 0.15, D + 0.1, 0, y, 0, PAL.cream, 0.008)
  for (const z of [-D / 2 - 0.05, D / 2 + 0.05]) p.rb(0.04, 0.19, 0.04, 0, y - 0.02, z, PAL.ink, 0.01)
  // two bats and a ball left mid-game
  p.add(new THREE.CylinderGeometry(0.09, 0.09, 0.018, 12), PAL.clay, xf(-0.6, y + 0.01, 0.25))
  p.rb(0.035, 0.018, 0.12, -0.6, y, 0.38, PAL.kraft, 0.006)
  p.add(new THREE.CylinderGeometry(0.09, 0.09, 0.018, 12), PAL.lavender, xf(0.7, y + 0.01, -0.3))
  p.rb(0.12, 0.018, 0.035, 0.83, y, -0.3, PAL.kraft, 0.006)
  p.add(new THREE.SphereGeometry(0.03, 8, 6), PAL.cream, xf(0.3, y + 0.03, 0.2))
  // the cooler
  p.rb(0.6, 0.36, 0.4, W / 2 + 0.55, SLAB, 0.2, PAL.lavender, 0.05)
  p.rb(0.63, 0.09, 0.43, W / 2 + 0.55, SLAB + 0.36, 0.2, PAL.cream, 0.035)
  p.rb(0.3, 0.03, 0.05, W / 2 + 0.55, SLAB + 0.47, 0.2, PAL.ink, 0.012)
  return p.build()
}

/** an apple crate of pumpkins beside a short step ladder: what the garage holds the week of the party */
function crateGeometry() {
  const p = new Parts()
  p.rb(0.62, 0.3, 0.46, 0, SLAB, 0.27, PAL.kraftDark, 0.02)
  for (const y of [0.06, 0.2]) p.rb(0.66, 0.07, 0.5, 0, SLAB + y, 0.27, PAL.kraft, 0.012)
  const pk: [number, number, number][] = [[-0.16, 0.2, 0.13], [0.13, 0.32, 0.14], [0.0, 0.24, 0.11]]
  for (const [x, z, r] of pk) {
    p.add(new THREE.SphereGeometry(r, 10, 7), PAL.apricot, xf(x, SLAB + 0.3 + r * 0.55, z).scale(_s.set(1, 0.8, 1)))
    p.add(new THREE.CylinderGeometry(0.014, 0.02, 0.06, 5), PAL.moss, xf(x, SLAB + 0.3 + r * 1.35, z))
  }
  return p.build()
}

/** a stack of lidded storage tubs */
function tubsGeometry() {
  const p = new Parts()
  for (let i = 0; i < 3; i++) {
    const y = SLAB + i * 0.34
    const off = (i % 2) * 0.03 - 0.015
    p.rb(0.62, 0.28, 0.44, off, y, 0.24, PAL.tub, 0.04)
    p.rb(0.66, 0.05, 0.48, off, y + 0.28, 0.24, PAL.tubLid, 0.02)
  }
  return p.build()
}

/** a bike leaning on the wall, side-on along local X */
function bikeGeometry() {
  const p = new Parts()
  const R = 0.33
  const y = SLAB + R
  const z = 0.2
  for (const x of [-0.52, 0.52]) {
    p.add(new THREE.TorusGeometry(R, 0.035, 6, 18), PAL.ink, xf(x, y, z))
    p.add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 8), PAL.cream, xf(x, y, z, Math.PI / 2))
  }
  const bar = (ax: number, ay: number, bx: number, by: number, c = PAL.lavenderDeep, r = 0.024) => {
    const len = Math.hypot(bx - ax, by - ay)
    p.add(new THREE.CylinderGeometry(r, r, len, 6), c, xf((ax + bx) / 2, (ay + by) / 2, z, 0, 0, Math.atan2(by - ay, bx - ax) - Math.PI / 2))
  }
  bar(-0.52, y, -0.08, y)
  bar(-0.08, y, -0.2, y + 0.42)
  bar(-0.08, y, 0.3, y + 0.42)
  bar(-0.2, y + 0.42, 0.3, y + 0.42)
  bar(-0.52, y, -0.2, y + 0.42)
  bar(0.3, y + 0.42, 0.52, y)
  bar(-0.22, y + 0.42, -0.24, y + 0.5, PAL.ink)
  p.rb(0.22, 0.05, 0.1, -0.24, y + 0.5, z, PAL.ink, 0.02)
  bar(0.3, y + 0.42, 0.34, y + 0.6, PAL.ink)
  p.add(new THREE.CylinderGeometry(0.02, 0.02, 0.44, 6), PAL.ink, xf(0.34, y + 0.6, z, Math.PI / 2))
  return p.build()
}

/** a washer and a dryer side by side, cream cubes with dark round doors */
function laundryGeometry(w: number) {
  const p = new Parts()
  const uw = Math.min(0.66, (w - 0.04) / 2)
  for (const s of [-1, 1]) {
    const x = s * (uw / 2 + 0.01)
    p.rb(uw, 0.86, 0.62, x, 0, 0.33, PAL.cream, 0.05)
    p.rb(uw - 0.04, 0.1, 0.14, x, 0.86, 0.1, PAL.clay, 0.03)
    p.add(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 20), PAL.ink, xf(x, 0.42, 0.64, Math.PI / 2))
    p.add(new THREE.TorusGeometry(0.2, 0.025, 6, 20), PAL.clayDark, xf(x, 0.42, 0.655))
    p.add(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 8), PAL.ink, xf(x + uw * 0.28, 0.91, 0.18, Math.PI / 2))
  }
  return p.build()
}

/** six clay steps with cream treads, rising along local +X, against the wall at local z = 0 */
function stairGeometry(run: number, depth: number) {
  const p = new Parts()
  const n = 6
  const step = run / n
  const rise = 0.25
  for (let i = 0; i < n; i++) {
    const x = -run / 2 + step * (i + 0.5)
    const h = rise * (i + 1)
    p.rb(step + 0.004, h - 0.03, depth, x, 0, depth / 2, PAL.clay, 0.025)
    p.rb(step + 0.03, 0.04, depth + 0.03, x, h - 0.035, depth / 2 + 0.01, PAL.cream, 0.015)
  }
  // a stringer rail on the open side
  const top = rise * n
  const len = Math.hypot(run, top)
  p.add(new THREE.BoxGeometry(len, 0.06, 0.06), PAL.clayDark, xf(0, top / 2 + 0.55, depth + 0.01, 0, 0, Math.atan2(top, run)))
  p.rb(0.06, 0.62 + top, 0.06, run / 2 - 0.05, 0, depth + 0.01, PAL.clayDark, 0.02)
  p.rb(0.06, 0.82, 0.06, -run / 2 + 0.05, 0, depth + 0.01, PAL.clayDark, 0.02)
  return p.build()
}

/** a pendant hangs from just under the wall tops */
const PENDANT_TOP = WALL_DEFAULTS.height - 0.05
/** a pendant over the dining table: cord and shade in one piece, the glowing bulb separate */
function pendantGeometry(h: number) {
  const p = new Parts()
  p.add(new THREE.CylinderGeometry(0.012, 0.012, PENDANT_TOP - h, 5), PAL.ink, xf(0, (PENDANT_TOP + h) / 2, 0))
  p.add(new THREE.ConeGeometry(0.24, 0.22, 14, 1, true), PAL.clayDark, xf(0, h, 0))
  p.add(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 8), PAL.ink, xf(0, h + 0.15, 0))
  return p.build()
}

/** a clay fireplace with a cream mantel and a dark firebox; origin at the wall, front +Z */
function fireplaceGeometry(w: number) {
  const p = new Parts()
  p.rb(w, 1.06, 0.4, 0, 0, 0.2, PAL.clay, 0.06)
  p.rb(w + 0.22, 0.09, 0.5, 0, 1.06, 0.25, PAL.cream, 0.03)
  p.rb(w * 0.56, 0.62, 0.06, 0, 0.1, 0.41, PAL.ink, 0.03)
  p.rb(w + 0.1, 0.06, 0.66, 0, 0, 0.36, PAL.clayDark, 0.02)
  // a pumpkin and a candle on the mantel
  p.add(new THREE.SphereGeometry(0.1, 10, 7), PAL.apricot, xf(-w * 0.32, 1.24, 0.24, 0, 0, 0, 1).scale(_s.set(1, 0.8, 1)))
  p.rb(0.06, 0.16, 0.06, w * 0.3, 1.15, 0.24, PAL.cream, 0.02)
  return p.build()
}

/** the embers: two logs over a glowing bed, inside the firebox */
function embersGeometry(w: number) {
  const p = new Parts()
  p.rb(w * 0.46, 0.06, 0.16, 0, 0.1, 0.36, PAL.clay, 0.02)
  p.add(new THREE.CylinderGeometry(0.05, 0.055, w * 0.4, 6), PAL.clay, xf(0, 0.2, 0.34, 0, 0.25, Math.PI / 2))
  p.add(new THREE.CylinderGeometry(0.045, 0.05, w * 0.36, 6), PAL.clay, xf(0.02, 0.24, 0.38, 0, -0.3, Math.PI / 2))
  return p.build()
}

interface Item {
  key: string
  node: ReactNode
  /** plan position */
  x: number
  y: number
  yaw: number
  /** a centre piece, which pushing the room back slides to its south wall */
  centre?: CentreKind
}

const inward = (s: Spot, v: number): [number, number] => {
  if (s.side === 'n') return [s.x, s.y + v]
  if (s.side === 's') return [s.x, s.y - v]
  if (s.side === 'w') return [s.x + v, s.y]
  return [s.x - v, s.y]
}

/** the kit: at most ~4 pieces per room, scaled to the room */
function furnish(layout: HouseShape, room: Room): Item[] {
  const p = new Planner(layout, room)
  const items: Item[] = []
  const put = (key: string, node: ReactNode, s: Spot, v = 0.02) => {
    const [x, y] = inward(s, v)
    items.push({ key, node, x, y, yaw: s.yaw })
  }
  const minDim = Math.min(room.w, room.d)
  const center = (dx = 0, dy = 0): [number, number] => [room.x + room.w / 2 + dx, room.y + room.d / 2 + dy]

  // a chimney on one of this room's walls gets a fireplace under it (living rooms and family rooms only)
  if (room.kind === 'living' || room.kind === 'family') {
    for (const f of layout.features) {
      if (f.kind !== 'chimney') continue
      const sides: [Side, number, number][] = [
        ['n', Math.abs(f.y - room.y), f.x],
        ['s', Math.abs(f.y - (room.y + room.d)), f.x],
        ['w', Math.abs(f.x - room.x), f.y],
        ['e', Math.abs(f.x - (room.x + room.w)), f.y],
      ]
      const hit = sides
        .filter(([side, dist, at]) => {
          const horizontal = side === 'n' || side === 's'
          const lo = horizontal ? room.x : room.y
          const hi = horizontal ? room.x + room.w : room.y + room.d
          return dist < 0.95 && at > lo + 0.5 && at < hi - 0.5
        })
        .sort((a, b) => a[1] - b[1])[0]
      if (!hit) continue
      const s = p.spotAt(hit[0], hit[2], 1.3)
      put('fireplace', (
        <>
          <Solid geo={fireplaceGeometry(s.width)} />
          <Solid geo={embersGeometry(s.width)} mat={emberMat} castShadow={false} />
          <mesh position={[0, 0.012, 0.9]} rotation={[-Math.PI / 2, 0, 0]} material={hearthGlow} raycast={() => null}>
            <planeGeometry args={[2.2, 1.6]} />
          </mesh>
        </>
      ), s)
      break
    }
  }

  switch (room.kind) {
    case 'garage': {
      // closed up for the party: a concrete slab, storage on the back wall, a bike; nothing to sit on
      const [x, y] = center()
      items.push({ key: 'slab', node: <Solid geo={slabGeometry(room.w, room.d)} mat={slabMat} castShadow={false} />, x, y, yaw: 0 })
      for (let i = 0; i < 2; i++) {
        const s = p.take(1.5, ['n'], 'start', 1.0)
        if (s) put(`shelf${i}`, <Solid geo={shelfGeometry(s.width, i + 1)} />, s)
      }
      const t = p.take(0.7, ['n', 'w', 'e'], 'start', 0.66)
      if (t) put('tubs', <Solid geo={tubsGeometry()} />, t)
      const b = p.take(1.5, ['w', 'e', 'n'], 'start', 1.4)
      if (b) put('bike', <Solid geo={bikeGeometry()} />, b)
      const wb = p.take(1.9, ['w', 'e', 'n'], 'center', 1.5)
      if (wb) put('bench', <Solid geo={workbenchGeometry(wb.width)} />, wb)
      const cr = p.take(0.8, ['e', 'w', 'n'], 'start', 0.7)
      if (cr) put('crate', <Solid geo={crateGeometry()} />, cr)
      // a bare bulb on a cord over the middle of the slab
      items.push({
        key: 'bulb',
        node: (
          <>
            {room.w > 4.4 && room.d > 3.6 && <Solid geo={pingPongGeometry()} />}
            <Solid geo={pendantGeometry(1.75)} />
            <mesh position={[0, 1.53, 0]} material={lampMat} raycast={() => null}>
              <sphereGeometry args={[0.1, 12, 8]} />
            </mesh>
            <mesh position={[0, SLAB + 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} material={garagePool} raycast={() => null}>
              <planeGeometry args={[Math.min(room.w, 6.5), Math.min(room.d, 6.5)]} />
            </mesh>
          </>
        ),
        x,
        y,
        yaw: 0,
      })
      break
    }
    case 'laundry': {
      // the washer and the dryer, side by side against one wall, nothing else
      const s = p.take(1.32, ['n', 'w', 'e', 's'], 'center', 1.2)
      if (s) put('laundry', <Solid geo={laundryGeometry(s.width)} />, s)
      break
    }
    case 'living':
    case 'family': {
      // the sofa wants to face the camera from the back wall, even if that makes it smaller
      const s =
        p.take(2.5, ['n'], 'center', 1.5) ??
        p.take(Math.min(2.5, Math.max(room.w, room.d) * 0.48), ['w', 'e'], 'center', 1.2)
      if (s) {
        put('sofa', <Sofa w={s.width} />, s)
        const rugD = Math.min(1.45, s.reach - 1.04 - 0.55)
        if (rugD > 0.6) {
          const rugW = Math.min(Math.max(s.width * 1.15, 2), s.side === 'n' || s.side === 's' ? room.w - 0.5 : room.d - 0.5)
          const v = 1.04 + 0.22 + rugD / 2
          const [ix, iy] = inward(s, v)
          const horizontal = s.side === 'n' || s.side === 's'
          const hx = (horizontal ? rugW : rugD) / 2 + 0.2
          const hy = (horizontal ? rugD : rugW) / 2 + 0.2
          const x = Math.min(room.x + room.w - hx, Math.max(room.x + hx, ix))
          const y = Math.min(room.y + room.d - hy, Math.max(room.y + hy, iy))
          items.push({ key: 'rug', node: <Rug w={rugW} d={rugD} />, x, y, yaw: s.yaw })
          items.push({ key: 'ottoman', node: <Block size={[OTTOMAN.halfAlong * 2, 0.36, OTTOMAN.halfAcross * 2]} at={[0, 0.03, 0]} mat={mats.apricot} r={0.09} />, x, y, yaw: s.yaw, centre: 'ottoman' })
        }
        const t = p.take(0.56, [s.side], 'start')
        if (t) put('side', <Block size={[0.56, 0.46, 0.56]} at={[0, 0, 0.3]} mat={mats.clay} r={0.06} />, t)
      }
      break
    }
    case 'kitchen': {
      if (isGalley(room)) {
        // a galley: a counter down each long wall, uppers wherever no window is behind them, nothing in the aisle
        for (const side of galleySides(room)) {
          const c = p.take(galleyRun(room), [side], 'center', 1.2)
          if (!c) continue
          const [ua, ub] = p.clearOfWindows(c.side, c.a, c.b)
          const sign = c.side === 'n' || c.side === 'e' ? 1 : -1
          const mid = (c.a + c.b) / 2
          const u0 = (ua - mid) * sign
          const u1 = (ub - mid) * sign
          put(`counter-${side}`, <Counter w={c.width} upper={[Math.min(u0, u1), Math.max(u0, u1)]} />, c)
        }
        break
      }
      const s = p.take(Math.min(2.7, Math.max(room.w, room.d) * 0.55), ['n', 'w', 'e'], 'start', 1.2)
      if (s) {
        // uppers run over whatever part of the counter has no window behind it; local +x flips by side
        const [ua, ub] = p.clearOfWindows(s.side, s.a, s.b)
        const sign = s.side === 'n' || s.side === 'e' ? 1 : -1
        const mid = (s.a + s.b) / 2
        const u0 = (ua - mid) * sign
        const u1 = (ub - mid) * sign
        put('counter', <Counter w={s.width} upper={[Math.min(u0, u1), Math.max(u0, u1)]} />, s)
        const f = p.take(0.74, [s.side, 'e', 'w'], 'start', 0.74)
        if (f) put('fridge', <Fridge />, f)
        const r = Math.min(0.68, minDim * 0.19)
        const v = 0.62 + (s.reach - 0.62) * 0.46
        const [x, y] = inward({ ...s, x: room.x + room.w / 2, y: s.y }, v)
        const horizontal = s.side === 'n' || s.side === 's'
        items.push({
          key: 'table',
          node: <Dining reachR={r} />,
          x: horizontal ? x : center()[0],
          y: horizontal ? y : center()[1],
          yaw: 0,
          centre: 'table',
        })
      }
      break
    }
    case 'dining': {
      const [x, y] = center()
      items.push({ key: 'table', node: <Dining reachR={Math.min(0.7, minDim * 0.2)} />, x, y, yaw: 0, centre: 'table' })
      // the pendant hangs from the ceiling over the middle, so it stays when the table is pushed back
      items.push({
        key: 'pendant',
        node: (
          <>
            <Solid geo={pendantGeometry(1.5)} />
            <mesh position={[0, 1.42, 0]} material={lampMat} raycast={() => null}>
              <sphereGeometry args={[0.1, 12, 8]} />
            </mesh>
          </>
        ),
        x,
        y,
        yaw: 0,
      })
      const s = p.take(1.5, ['n', 'w', 'e'], 'center', 0.8)
      if (s) put('sideboard', <Block size={[s.width, 0.7, 0.46]} at={[0, 0, 0.25]} mat={mats.clay} r={0.05} />, s)
      break
    }
    case 'entry': {
      const s = p.take(Math.min(1.5, room.w * 0.4), ['n', 'w', 'e'], 'center', 0.7)
      if (s) {
        put('bench', (
          <>
            <Block size={[s.width, 0.3, 0.46]} at={[0, 0, 0.25]} mat={mats.clay} r={0.06} />
            <Block size={[s.width - 0.06, 0.1, 0.42]} at={[0, 0.28, 0.25]} mat={mats.apricot} r={0.05} />
          </>
        ), s)
      }
      const c = p.take(0.5, ['n', 'w', 'e'], 'start', 0.4)
      if (c) put('coat', <Block size={[0.5, 1.12, 0.42]} at={[0, 0, 0.23]} mat={mats.lavender} r={0.1} />, c)
      break
    }
    case 'stairs':
    case 'hall': {
      if (room.kind === 'stairs' || /stair/i.test(room.name)) {
        // the room is named for its staircase: six steps rising along its longest free wall
        const side = (['n', 'w', 'e', 's'] as Side[]).reduce((best, sd) => (p.spanLen(sd) > p.spanLen(best) + 0.05 ? sd : best), 'n')
        const s = p.take(Math.min(2.1, p.spanLen(side) - 0.3), [side], 'start', 1.4)
        if (s) put('stairs', <Solid geo={stairGeometry(s.width, Math.min(0.92, s.reach * 0.36))} />, s)
        if (room.kind === 'stairs') break
      }
      const [x, y] = center()
      const long = room.w >= room.d
      items.push({
        key: 'runner',
        node: <Rug w={Math.min(room.w * 0.62, 3)} d={Math.min(0.85, minDim * 0.45)} mat={mats.rugCool} felt={feltCool} />,
        x, y, yaw: long ? 0 : Math.PI / 2,
      })
      const s = p.take(0.9, ['n', 'w', 'e'], 'center', 0.5)
      if (s) put('console', <Block size={[s.width, 0.56, 0.34]} at={[0, 0, 0.18]} mat={mats.clay} r={0.05} />, s)
      break
    }
    case 'bedroom': {
      const wide = Math.min(1.5, minDim * 0.6)
      const s = p.take(wide, ['n', 'w', 'e'], 'center', 0.9)
      if (s && s.reach > 2.05) put('bed', <Bed w={s.width} />, s)
      else if (s) {
        // too shallow to run the bed off this wall: lay it along the wall instead
        const t = p.take(2.0, [s.side, 'n', 'w', 'e'], 'center', 1.6)
        const place = t ?? s
        const [x, y] = inward(place, 0.02)
        items.push({ key: 'bed', node: <Block size={[place.width, 0.42, 1.05]} at={[0, 0, 0.54]} mat={mats.lavender} r={0.12} />, x, y, yaw: place.yaw })
      }
      const n = p.take(0.46, ['n', 'w', 'e'], 'start', 0.4)
      if (n) put('stand', <Block size={[0.46, 0.42, 0.42]} at={[0, 0, 0.23]} mat={mats.clay} r={0.05} />, n)
      break
    }
    case 'study': {
      const s = p.take(1.15, ['n', 'w', 'e'], 'center', 0.8)
      if (s) put('armchair', <Armchair w={s.width} />, s)
      const t = p.take(0.56, s ? [s.side, 'w', 'e'] : ['w', 'e', 'n'], 'start', 0.4)
      if (t) put('side', <Block size={[0.56, 0.42, 0.56]} at={[0, 0, 0.3]} mat={mats.clay} r={0.06} />, t)
      break
    }
    case 'bath': {
      const s = p.take(Math.min(1.5, Math.max(room.w, room.d) * 0.5), ['n', 'w', 'e'], 'center', 0.9)
      if (s) put('tub', <Tub w={s.width} />, s)
      const t = p.take(0.42, ['n', 'w', 'e'], 'start', 0.36)
      if (t) put('stool', <Block size={[0.42, 0.38, 0.42]} at={[0, 0, 0.22]} mat={mats.rugCool} r={0.1} />, t)
      break
    }
    case 'other':
      // an unlabelled room stays empty: guessing its furniture would put a bed in someone's office
      break
    default: {
      const unhandled: never = room.kind
      return unhandled
    }
  }
  return items
}

/** the last array kept under each name: Furniture mounts once, inside the one Canvas */
const kept = new Map<string, readonly unknown[]>()
/** `next` itself, or the last array kept under `name` when it holds the same items: a storey filtered afresh keeps its memo */
function sameItems<T>(name: string, next: T[]): T[] {
  const prev = kept.get(name) as T[] | undefined
  if (prev && prev.length === next.length && prev.every((v, i) => v === next[i])) return prev
  kept.set(name, next)
  return next
}

/** the offset, in a piece's own frame, from where it stood to where it stands pushed back; a centre piece turns by
    under a quarter, since the ottoman and the round table look the same either way round */
function slideTo(it: Item, p: PushedPiece): readonly [number, number, number] {
  const dx = p.x - it.x
  const dz = p.y - it.y
  const c = Math.cos(it.yaw)
  const s = Math.sin(it.yaw)
  let turn = (-p.yaw - it.yaw) % Math.PI
  if (turn > Math.PI / 2) turn -= Math.PI
  if (turn < -Math.PI / 2) turn += Math.PI
  return [dx * c - dz * s, dx * s + dz * c, turn]
}

export function Furniture({ layout }: { layout: Layout }) {
  // only what the kit reads: an arrangement that moves a yard table keeps these, and nothing is refurnished
  const roomList = sameItems('rooms', layout.rooms)
  const walls = sameItems('walls', layout.walls)
  const features = sameItems('features', layout.features)
  const shape = useMemo<HouseShape>(() => ({ walls, features }), [walls, features])
  const rooms = useMemo(() => roomList.map((r) => ({ room: r, items: furnish(shape, r) })), [roomList, shape])
  const pushedIds = layout.arrangement?.pushedBack?.join('\n') ?? ''
  // the pushed-back rooms' centre pieces, where they stand against the south wall (layout/pushBack.ts, as the grid walks them)
  const pushed = useMemo(() => {
    const ids = new Set(pushedIds ? pushedIds.split('\n') : [])
    const out = new Map<string, PushedPiece[]>()
    for (const r of roomList) {
      if (!ids.has(r.id)) continue
      const p = pushedPieces(shape, r)
      if (p) out.set(r.id, p)
    }
    return out
  }, [pushedIds, roomList, shape])
  const lit = useMemo(() => {
    const dining = roomList.find((r) => r.kind === 'dining')?.id ?? null
    const hearth = roomList.find((r) => r.kind === 'living' || r.kind === 'family')?.id ?? null
    return { dining, hearth }
  }, [roomList])
  const on = useRef({ lamp: 1, hearth: 1 })
  useFrame((_, dt) => {
    const s = useToy.getState()
    const o = on.current
    // a cozy dining room keeps its pendant low; the hearth burns on in a cozy room (it is half of what cozy is)
    o.lamp = damp(o.lamp, !lit.dining ? 1 : roomLight(s, lit.dining) === 'bright' ? 1 : roomLight(s, lit.dining) === 'cozy' ? 0.45 : 0, 6, dt)
    o.hearth = damp(o.hearth, !lit.hearth || roomLight(s, lit.hearth) !== 'dark' ? 1 : 0, 6, dt)
    const k = smoothstep(0.15, 0.85, env.haunt)
    slabMat.emissiveIntensity = smoothstep(0.2, 1, env.haunt) * 0.26
    lampMat.emissiveIntensity = 0.12 + k * 2.4 * o.lamp
    garagePool.opacity = k * 0.5 * o.lamp
    const flicker = useToy.getState().reducedMotion ? 1 : 0.88 + 0.12 * Math.sin(env.time * 7.3) * Math.sin(env.time * 2.9 + 1)
    emberMat.emissiveIntensity = 0.25 + k * 2.6 * flicker * o.hearth
    hearthGlow.opacity = k * 0.55 * flicker * o.hearth
  })
  return (
    <>
      {rooms.map(({ room, items }, ri) => {
        const pieces = pushed.get(room.id)
        const slideOf = (it: Item) => {
          const p = pieces?.find((q) => q.kind === it.centre)
          return p ? slideTo(it, p) : null
        }
        return items.map((it, i) => {
          const [X, Z] = toWorld(layout, it.x, it.y)
          return (
            <Pop key={`${room.id}:${it.key}`} delay={waveAt(layout, X, Z) + ((ri * 7 + i * 3) % 5) * 0.008} position={[X, FLOOR_Y, Z]} yaw={it.yaw}>
              {it.centre ? <Slide to={slideOf(it)}>{it.node}</Slide> : it.node}
            </Pop>
          )
        })
      })}
    </>
  )
}
