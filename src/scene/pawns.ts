// The guests as painted wooden pawns: one turned body and one head per costume, the paint baked into vertex
// colours so a costume reads from its silhouette and its paint, not from a tint. Every body stands on the same
// bare-wood turned rim, like the pieces of one board game. Built once; Crowd.tsx instances them.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { COSTUMES, type Costume } from '../sim/types'

/** the face atlas rows (src/scene/faces.ts): how each costume's face is painted */
export const FACE_STYLE = { bead: 0, jack: 1, vamp: 2, skull: 3, cat: 4 } as const
type FaceStyle = (typeof FACE_STYLE)[keyof typeof FACE_STYLE]

export interface Pawn {
  body: THREE.BufferGeometry
  /** in head space: the head and whatever the costume wears on it */
  head: THREE.BufferGeometry
  headY: number
  headR: number
  /** the highest point (hat tip, ears), where bubbles and the bang start */
  top: number
  /** the right hand, where the cup sits */
  hand: readonly [number, number, number]
  face: FaceStyle
  /** contact shadow radius */
  shadow: number
}

type Paint = (x: number, y: number, z: number) => THREE.Color

const C = (hex: string) => new THREE.Color(hex)
const WOOD = C('#d9a06a')
const WOOD_LIGHT = C('#e8b985')
const WOOD_DARK = C('#9c6a44')
/** top of the turned rim every body stands on */
const RIM_TOP = 0.106
const RIM: [number, number][] = [
  [0.001, 0], [0.24, 0], [0.28, 0.01], [0.298, 0.034], [0.302, 0.06], [0.29, 0.086], [0.262, 0.1], [0.245, RIM_TOP],
]

/** the bare-wood base: a lighter bevel on the bead, the underside darker */
const wood = (y: number) => (y < 0.004 ? WOOD_DARK : y > 0.03 && y < 0.07 ? WOOD_LIGHT : WOOD)
/** 0 is the front (+z), the face side */
const ang = (x: number, z: number) => Math.atan2(x, z)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))

/** flat paint per quad: the two triangles that share an edge take the colour at their joint centre, so painted
 *  bands follow the turning's rings and columns instead of a sawtooth along each diagonal */
function painted(g: THREE.BufferGeometry, paint: Paint): THREE.BufferGeometry {
  const p = g.getAttribute('position')
  const idx = g.index
  const tris = idx ? idx.count / 3 : p.count / 3
  const at = (t: number, k: number) => (idx ? idx.getX(t * 3 + k) : t * 3 + k)
  const shares = (t: number, u: number) => {
    let n = 0
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) if (at(t, a) === at(u, b)) n++
    return n >= 2
  }
  const tone: THREE.Color[] = []
  for (let t = 0; t < tris; ) {
    const pair = t + 1 < tris && shares(t, t + 1) ? 2 : 1
    let cx = 0, cy = 0, cz = 0
    for (let u = t; u < t + pair; u++) {
      for (let k = 0; k < 3; k++) {
        const v = at(u, k)
        cx += p.getX(v)
        cy += p.getY(v)
        cz += p.getZ(v)
      }
    }
    const n = pair * 3
    const c = paint(cx / n, cy / n, cz / n)
    for (let u = 0; u < pair; u++) tone.push(c)
    t += pair
  }
  const out = idx ? g.toNonIndexed() : g
  for (const name of Object.keys(out.attributes)) if (name !== 'position' && name !== 'normal') out.deleteAttribute(name)
  const col = new Float32Array(out.getAttribute('position').count * 3)
  for (let t = 0; t < tone.length; t++) for (let v = 0; v < 3; v++) col.set([tone[t].r, tone[t].g, tone[t].b], (t * 3 + v) * 3)
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return out
}
const solid = (g: THREE.BufferGeometry, c: THREE.Color) => painted(g, () => c)

/** a turned body: the shared rim, then the costume's profile smoothed through a spline. Seam at the back. */
function turned(profile: [number, number][], rings: number, segs = 20, warp?: (v: THREE.Vector3) => void) {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)))
  const pts = [...RIM.map(([r, y]) => new THREE.Vector2(r, y)), ...curve.getSpacedPoints(rings).slice(1)]
  const g = new THREE.LatheGeometry(pts, segs, Math.PI, Math.PI * 2)
  if (warp) {
    const p = g.getAttribute('position')
    const v = new THREE.Vector3()
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      if (v.y > RIM_TOP + 0.002) warp(v)
      p.setXYZ(i, v.x, v.y, v.z)
    }
    g.computeVertexNormals()
  }
  return g
}

/** a nub arm, hung from the shoulder and splayed a little */
function arm(x: number, y: number, z: number, c: THREE.Color, splay = 0.28) {
  const g = new THREE.SphereGeometry(0.072, 10, 7)
  g.scale(0.9, 1.65, 0.9)
  g.rotateZ(x > 0 ? splay : -splay)
  g.translate(x, y, z)
  return solid(g, c)
}
const arms = (x: number, y: number, c: THREE.Color, splay?: number) => [arm(-x, y, 0.02, c, splay), arm(x, y, 0.02, c, splay)]

/** a smooth head with its seam turned to the back */
function ball(r: number, paint: Paint, segs = 20) {
  const g = new THREE.SphereGeometry(r, segs, 14)
  g.rotateY(-Math.PI / 2)
  return painted(g, paint)
}

const join = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts, false)

type Build = (c: Costume) => Pawn

const witch: Build = (c) => {
  const robe = C(c.body), trim = C(c.accentColor ?? '#3a2a54'), skin = C(c.head), gold = C('#ffc93f'), hair = C('#33263f')
  const body = painted(
    turned([[0.235, 0.114], [0.315, 0.15], [0.305, 0.24], [0.255, 0.45], [0.205, 0.68], [0.17, 0.84], [0.12, 0.94], [0.06, 0.985], [0.001, 0.995]], 24),
    (x, y, z) => (y < RIM_TOP ? wood(y) : y < 0.2 ? trim : y > 0.5 && y < 0.575 ? (z > 0 && Math.abs(x) < 0.055 ? gold : trim) : robe),
  )
  const headR = 0.26
  // hair falls behind and beside the face; the hat sits high and tipped back so the face shows from above
  const head = ball(headR, (x, y, z) => (z < -0.04 || y > 0.15 || (Math.abs(x) > 0.2 && y > -0.05) ? hair : skin))
  const brim = solid(new THREE.CylinderGeometry(0.32, 0.33, 0.032, 22), trim)
  const crown = solid(new THREE.CylinderGeometry(0.135, 0.215, 0.26, 16).translate(0, 0.145, 0), trim)
  const band = solid(new THREE.CylinderGeometry(0.212, 0.218, 0.055, 16).translate(0, 0.05, 0), gold)
  const tip = solid(new THREE.ConeGeometry(0.135, 0.3, 14).rotateZ(-0.55).translate(0.075, 0.38, 0), trim)
  const hat = join([brim, crown, band, tip])
  hat.translate(0, 0.19, -0.04)
  hat.rotateX(-0.82)
  return {
    body: join([body, ...arms(0.235, 0.62, robe)]),
    head: join([head, hat]),
    headY: 1.2,
    headR,
    top: 1.2 + 0.5,
    hand: [0.27, 0.5, 0.16],
    face: FACE_STYLE.bead,
    shadow: 0.44,
  }
}

const pumpkin: Build = (c) => {
  const peel = C(c.body), groove = C(c.body).multiplyScalar(0.72), skin = C(c.head), moss = C(c.accentColor ?? '#5f6a2c')
  const ridge = (v: THREE.Vector3) => {
    const k = 0.93 + 0.07 * Math.abs(Math.cos(4 * ang(v.x, v.z)))
    v.x *= k
    v.z *= k
  }
  const body = painted(
    turned([[0.235, 0.114], [0.33, 0.15], [0.4, 0.25], [0.425, 0.37], [0.395, 0.5], [0.3, 0.6], [0.16, 0.66], [0.001, 0.675]], 18, 40, ridge),
    (x, y, z) => (y < RIM_TOP ? wood(y) : Math.abs(Math.cos(4 * ang(x, z))) < 0.2 ? groove : peel),
  )
  const collar = solid(new THREE.CylinderGeometry(0.2, 0.25, 0.05, 12).translate(0, 0.675, 0), moss)
  const headR = 0.25
  const head = ball(headR, (x, _y, z) => (Math.abs(Math.cos(4 * ang(x, z))) < 0.2 ? skin.clone().multiplyScalar(0.82) : skin), 24)
  const stem = solid(new THREE.CylinderGeometry(0.035, 0.058, 0.15, 7).rotateZ(-0.25).translate(0.02, 0.3, 0), moss)
  const leaf = solid(new THREE.SphereGeometry(0.085, 8, 5).scale(1, 0.24, 0.55).rotateZ(0.45).translate(-0.085, 0.275, 0.02), moss)
  return {
    body: join([body, collar, ...arms(0.415, 0.4, peel, 0.5)]),
    head: join([head, stem, leaf]),
    headY: 0.885,
    headR,
    top: 0.885 + 0.38,
    hand: [0.44, 0.3, 0.14],
    face: FACE_STYLE.jack,
    shadow: 0.52,
  }
}

const ghost: Build = (c) => {
  const sheet = C(c.body), fold = C('#dcd3e2'), skin = C(c.head)
  // the hem waves: six soft folds that lift and flare toward the ground
  const hem = (v: THREE.Vector3) => {
    const w = 1 - THREE.MathUtils.smoothstep(v.y, 0.12, 0.34)
    const s = Math.sin(6 * ang(v.x, v.z))
    v.x *= 1 + 0.07 * s * w
    v.z *= 1 + 0.07 * s * w
    v.y += 0.03 * s * w
  }
  const body = painted(
    turned([[0.235, 0.114], [0.345, 0.13], [0.35, 0.18], [0.3, 0.32], [0.265, 0.5], [0.245, 0.7], [0.23, 0.86], [0.15, 0.98], [0.001, 1.0]], 22, 30, hem),
    (x, y, z) => (y < RIM_TOP ? wood(y) : y < 0.34 && Math.sin(6 * ang(x, z)) < -0.55 ? fold : sheet),
  )
  const headR = 0.275
  return {
    body: join([body, ...arms(0.25, 0.7, sheet, 0.75)]),
    head: ball(headR, () => skin),
    headY: 1.16,
    headR,
    top: 1.16 + headR,
    hand: [0.3, 0.58, 0.16],
    face: FACE_STYLE.bead,
    shadow: 0.46,
  }
}

const vampire: Build = (c) => {
  const vest = C(c.body), cape = C(c.accentColor ?? '#2a1026'), shirt = C('#efe2d0'), skin = C(c.head), lining = C(c.body).multiplyScalar(0.8)
  const body = painted(
    turned([[0.235, 0.114], [0.275, 0.14], [0.25, 0.26], [0.21, 0.5], [0.19, 0.72], [0.16, 0.86], [0.1, 0.955], [0.001, 0.975]], 22),
    (x, y, z) => {
      const a = Math.abs(ang(x, z))
      if (y < RIM_TOP) return wood(y)
      if (a < 0.14 && y > 0.48) return shirt
      return a < 0.58 && y > 0.3 ? vest : cape
    },
  )
  // the collar stands up off the shoulders: dark outside, the vest's colour inside, and stays below the face
  const collar = (r0: number, r1: number) =>
    new THREE.CylinderGeometry(r0, r1, 0.2, 20, 1, true, Math.PI - 1.75, 3.5).rotateX(-0.2).translate(0, 0.98, -0.03)
  const headR = 0.25
  // slicked hair with a widow's peak
  const head = ball(headR, (x, y, z) => {
    const n = y / headR
    const a = Math.abs(ang(x, z))
    const line = a > 1.7 ? -0.35 : 0.5 - 0.16 * Math.exp((-a * a) / 0.04)
    return n > line ? cape : skin
  })
  return {
    body: join([body, solid(collar(0.32, 0.17), cape), solid(collar(0.305, 0.16), lining), ...arms(0.22, 0.64, cape)]),
    head,
    headY: 1.19,
    headR,
    top: 1.19 + headR,
    hand: [0.26, 0.52, 0.16],
    face: FACE_STYLE.vamp,
    shadow: 0.42,
  }
}

const skeleton: Build = (c) => {
  const suit = C(c.body), bone = C(c.accentColor ?? '#ece0c6'), skull = C(c.head)
  const body = painted(
    turned([[0.235, 0.114], [0.28, 0.14], [0.27, 0.26], [0.235, 0.5], [0.2, 0.74], [0.16, 0.88], [0.1, 0.96], [0.001, 0.98]], 40, 24),
    (x, y, z) => {
      if (y < RIM_TOP) return wood(y)
      const a = ang(x, z)
      const f = Math.abs(a)
      if (Math.abs(wrap(a - Math.PI)) < 0.12 && y > 0.36) return bone // spine
      if (f < 0.13 && y > 0.55 && y < 0.88) return bone // sternum
      for (let k = 0; k < 3; k++) if (f < 1.05 && Math.abs(y - (0.81 - k * 0.088 - 0.055 * f)) < 0.026) return bone // ribs
      if (f < 0.95 && y > 0.885 && y < 0.92) return bone // collar bones
      if (f < 0.62 && y > 0.36 && y < 0.46 && !(f < 0.12 && y < 0.4)) return bone // pelvis
      if (y > 0.13 && y < 0.34 && Math.abs(f - 0.3) < 0.07) return bone // legs
      return suit
    },
  )
  const headR = 0.265
  // a neck of three cream vertebrae ties the skull to the body
  const neck = [
    solid(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 8).translate(0, 1.0, 0), suit),
    ...[0.975, 1.006, 1.037].map((y) => solid(new THREE.CylinderGeometry(0.062, 0.066, 0.02, 12).translate(0, y, 0), bone)),
  ]
  return {
    body: join([body, ...neck, ...arms(0.235, 0.62, bone)]),
    head: ball(headR, () => skull),
    headY: 1.29,
    headR,
    top: 1.29 + headR,
    hand: [0.27, 0.5, 0.16],
    face: FACE_STYLE.skull,
    shadow: 0.43,
  }
}

const cat: Build = (c) => {
  const fur = C(c.body), belly = C('#8a78a4'), inner = C('#cfbaff'), skin = C(c.head)
  const body = painted(
    turned([[0.235, 0.114], [0.27, 0.14], [0.255, 0.3], [0.215, 0.55], [0.18, 0.78], [0.13, 0.92], [0.06, 0.98], [0.001, 0.99]], 26, 28),
    (x, y, z) => {
      if (y < RIM_TOP) return wood(y)
      const a = ang(x, z)
      return (a / 0.52) ** 2 + ((y - 0.48) / 0.24) ** 2 < 1 ? belly : fur
    },
  )
  // the tail curls up behind, its tip pale
  const curve = new THREE.CatmullRomCurve3(
    [[0, 0.2, -0.22], [0, 0.24, -0.4], [0.04, 0.48, -0.46], [0.1, 0.68, -0.4], [0.15, 0.72, -0.28], [0.14, 0.64, -0.22]].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
  )
  const tail = painted(new THREE.TubeGeometry(curve, 22, 0.048, 7, false), (_x, y, z) => (y > 0.6 && z > -0.36 ? belly : fur))
  const headR = 0.26
  const head = ball(headR, (_x, y, z) => (z > headR * 0.55 && y < headR * 0.05 ? belly : skin))
  const ear = (s: number) => {
    const outer = solid(new THREE.ConeGeometry(0.115, 0.25, 12).rotateZ(-s * 0.32).translate(s * 0.155, 0.255, -0.03), skin)
    const pad = solid(new THREE.ConeGeometry(0.07, 0.16, 10).scale(1, 1, 0.45).rotateZ(-s * 0.32).translate(s * 0.15, 0.24, 0.045), inner)
    return [outer, pad]
  }
  return {
    body: join([body, tail, ...arms(0.215, 0.62, fur)]),
    head: join([head, ...ear(-1), ...ear(1)]),
    headY: 1.2,
    headR,
    top: 1.2 + 0.4,
    hand: [0.25, 0.5, 0.16],
    face: FACE_STYLE.cat,
    shadow: 0.42,
  }
}

const BUILD: Record<string, Build> = { witch, pumpkin, 'ghost sheet': ghost, vampire, skeleton, cat }

/** one pawn per costume, in COSTUMES order; an unknown costume gets the plain ghost turning in its colours */
export const buildPawns = (): Pawn[] => COSTUMES.map((c) => (BUILD[c.name] ?? ghost)(c))
