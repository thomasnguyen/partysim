// Low-poly decoration pieces, authored in local space (origin on the ground, front faces +Z) and merged by
// the caller into one vertex-coloured mesh. Flat-shaded triangles throughout: the toy look, one draw call.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LONG_HALF_ACROSS, LONG_HALF_ALONG, ROUND_R } from '../../sim/types'

const C = (s: string) => new THREE.Color(s)
export const PAL = {
  stone: C('#a49bb2'),
  stoneDark: C('#7d7390'),
  moss: C('#6f8a4a'),
  soil: C('#4d2f3a'),
  bark: C('#4a3040'),
  barkLight: C('#5e3c4c'),
  hay: C('#e2b45c'),
  hayBand: C('#b8873a'),
  corn: C('#d2a957'),
  cornLeaf: C('#b08a45'),
  post: C('#4a2e3c'),
  iron: C('#2e2232'),
  cord: C('#2a1c2a'),
  mailbox: C('#47406a'),
  flag: C('#e2553a'),
  car: C('#6f93b4'),
  carDark: C('#4d6c8c'),
  glass: C('#2c2640'),
  tyre: C('#231a26'),
  lamp: C('#f6e2b0'),
  cat: C('#1e1426'),
  couch: C('#9c86bc'),
  couchDeep: C('#7c6a9e'),
  cushion: C('#f0a069'),
  walnut: C('#8a4f33'),
  walnutDark: C('#6a3a28'),
  cream: C('#f3dfc2'),
  pumpkinCup: C('#f08a3a'),
  ash: C('#3a2a30'),
  log: C('#6a3a28'),
}

const m4 = new THREE.Matrix4()
const q = new THREE.Quaternion()
const e = new THREE.Euler()
const v = new THREE.Vector3()
const sc = new THREE.Vector3()

/** a transform from position, Euler rotation and scale */
export const xf = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), sc.set(sx, sy, sz))

export class Kit {
  private parts: THREE.BufferGeometry[] = []
  /** add a geometry under `base * local`, tinted one colour */
  add(geo: THREE.BufferGeometry, color: THREE.Color, base: THREE.Matrix4, local?: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    geo.dispose()
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k)
    g.applyMatrix4(local ? m4.multiplyMatrices(base, local) : base)
    const n = g.attributes.position.count
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      a[i * 3] = color.r
      a[i * 3 + 1] = color.g
      a[i * 3 + 2] = color.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3))
    this.parts.push(g)
  }
  box(base: THREE.Matrix4, c: THREE.Color, x: number, y: number, z: number, w: number, h: number, d: number, ry = 0, rx = 0, rz = 0) {
    this.add(new THREE.BoxGeometry(w, h, d), c, base, xf(x, y, z, rx, ry, rz))
  }
  build() {
    if (!this.parts.length) return null
    const g = mergeGeometries(this.parts, false)
    for (const p of this.parts) p.dispose()
    this.parts = []
    g.computeVertexNormals()
    return g
  }
}

/** jitter an icosahedron's vertices for a hand-cut rock or bush */
const lumpy = (r: number, detail: number, seed: number, amt = 0.18) => {
  const g = new THREE.IcosahedronGeometry(r, detail)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const k = 1 - amt / 2 + amt * (0.5 + 0.5 * Math.sin(p.getX(i) * 31.7 + p.getY(i) * 17.3 + p.getZ(i) * 23.1 + seed * 7.1))
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  return g
}

export function tombstone(k: Kit, b: THREE.Matrix4, variant: number) {
  k.add(lumpy(0.36, 0, variant, 0.25), PAL.soil, b, xf(0, 0.0, 0.18, 0, 0, 0, 1, 0.22, 1.25))
  if (variant % 3 === 2) {
    // a stone cross
    k.box(b, PAL.stone, 0, 0.42, 0, 0.13, 0.84, 0.12)
    k.box(b, PAL.stone, 0, 0.6, 0, 0.46, 0.12, 0.12)
    return
  }
  const lean = variant % 3 === 1 ? 0.14 : -0.05
  const local = xf(0, 0, 0, 0, 0, lean)
  const base = new THREE.Matrix4().multiplyMatrices(b, local)
  k.box(base, PAL.stone, 0, 0.27, 0, 0.5, 0.54, 0.14)
  const top = new THREE.CylinderGeometry(0.25, 0.25, 0.14, 8, 1, false, 0, Math.PI)
  k.add(top, PAL.stone, base, xf(0, 0.54, 0, Math.PI / 2, Math.PI / 2, 0))
  k.box(base, PAL.stoneDark, 0, 0.42, 0.072, 0.26, 0.05, 0.01)
  k.box(base, PAL.stoneDark, 0, 0.33, 0.072, 0.2, 0.04, 0.01)
  k.add(lumpy(0.09, 0, variant + 3), PAL.moss, base, xf(0.2, 0.04, 0.05, 0, 0, 0, 1, 0.6, 1))
}

/** a bare twisted tree: tapered trunk, crooked limbs, a few twigs */
export function deadTree(k: Kit, b: THREE.Matrix4, seed: number) {
  const limb = (x: number, y: number, z: number, len: number, r0: number, r1: number, rx: number, rz: number, ry = 0, c = PAL.bark) => {
    const g = new THREE.CylinderGeometry(r1, r0, len, 5)
    g.translate(0, len / 2, 0)
    k.add(g, c, b, xf(x, y, z, rx, ry, rz))
    // tip position for chaining
    const tip = new THREE.Vector3(0, len, 0).applyEuler(new THREE.Euler(rx, ry, rz))
    return [x + tip.x, y + tip.y, z + tip.z] as const
  }
  k.add(lumpy(0.4, 0, seed, 0.3), PAL.soil, b, xf(0, 0, 0, 0, 0, 0, 1, 0.25, 1))
  const [ax, ay, az] = limb(0, 0, 0, 1.05, 0.2, 0.13, 0.05, -0.12)
  const [bx, by, bz] = limb(ax, ay, az, 0.75, 0.13, 0.09, -0.08, 0.32)
  limb(bx, by, bz, 0.6, 0.08, 0.035, 0.1, 0.75, 0, PAL.barkLight)
  limb(bx, by, bz, 0.55, 0.07, 0.03, -0.2, -0.45, 0.4, PAL.barkLight)
  const [cx, cy, cz] = limb(ax, ay - 0.15, az, 0.85, 0.1, 0.05, 0.25, -0.95)
  limb(cx, cy, cz, 0.38, 0.04, 0.02, 0, -0.2, 0, PAL.barkLight)
  limb(cx, cy, cz, 0.32, 0.04, 0.02, 0.3, -1.6, 0, PAL.barkLight)
  limb(ax, ay - 0.35, az, 0.62, 0.08, 0.03, -0.6, 1.0, 0, PAL.barkLight)
  // roots
  limb(0, 0.05, 0, 0.4, 0.07, 0.03, 0, 1.75)
  limb(0, 0.05, 0, 0.36, 0.07, 0.03, 0, -1.8)
}

export function hayBale(k: Kit, b: THREE.Matrix4) {
  k.box(b, PAL.hay, 0, 0.22, 0, 0.92, 0.44, 0.5)
  k.box(b, PAL.hayBand, -0.22, 0.22, 0, 0.04, 0.45, 0.51)
  k.box(b, PAL.hayBand, 0.22, 0.22, 0, 0.04, 0.45, 0.51)
}

export function cornSheaf(k: Kit, b: THREE.Matrix4) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2
    const g = new THREE.ConeGeometry(0.06, 1.55, 4)
    g.translate(0, 0.77, 0)
    k.add(g, i % 2 ? PAL.corn : PAL.cornLeaf, b, xf(Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, Math.sin(a) * 0.16, 0, -Math.cos(a) * 0.16))
  }
  k.add(new THREE.CylinderGeometry(0.13, 0.13, 0.07, 7), PAL.hayBand, b, xf(0, 0.55, 0))
}

export function mailbox(k: Kit, b: THREE.Matrix4) {
  k.box(b, PAL.post, 0, 0.5, 0, 0.09, 1.0, 0.09)
  k.box(b, PAL.mailbox, 0, 1.05, 0.02, 0.24, 0.18, 0.46)
  const top = new THREE.CylinderGeometry(0.12, 0.12, 0.46, 8, 1, false, 0, Math.PI)
  k.add(top, PAL.mailbox, b, xf(0, 1.14, 0.02, Math.PI / 2, 0, Math.PI / 2))
  k.box(b, PAL.flag, 0.14, 1.2, -0.08, 0.02, 0.2, 0.04)
  k.box(b, PAL.flag, 0.14, 1.28, -0.02, 0.02, 0.07, 0.12)
}

export function car(k: Kit, b: THREE.Matrix4, body = PAL.car, dark = PAL.carDark) {
  k.box(b, body, 0, 0.42, 0, 3.4, 0.5, 1.5)
  k.box(b, dark, 0, 0.2, 0, 3.46, 0.14, 1.52)
  // cabin: a trapezoid from a scaled box with a shrunken top
  const cab = new THREE.BoxGeometry(1.8, 0.5, 1.32)
  const p = cab.attributes.position
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setX(i, p.getX(i) * 0.72 - 0.1)
  k.add(cab, body, b, xf(-0.15, 0.92, 0))
  const win = new THREE.BoxGeometry(1.84, 0.34, 1.34)
  const w = win.attributes.position
  for (let i = 0; i < w.count; i++) if (w.getY(i) > 0) w.setX(i, w.getX(i) * 0.7 - 0.1)
  k.add(win, PAL.glass, b, xf(-0.15, 0.9, 0))
  for (const x of [-1.05, 1.05]) for (const z of [-0.7, 0.7]) {
    k.add(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 10), PAL.tyre, b, xf(x, 0.3, z, Math.PI / 2))
  }
  k.box(b, PAL.lamp, 1.71, 0.5, 0.48, 0.03, 0.12, 0.26)
  k.box(b, PAL.lamp, 1.71, 0.5, -0.48, 0.03, 0.12, 0.26)
  k.box(b, PAL.flag, -1.71, 0.52, 0.5, 0.03, 0.1, 0.22)
  k.box(b, PAL.flag, -1.71, 0.52, -0.5, 0.03, 0.1, 0.22)
}

/** a sitting cat, facing +Z. Eyes are glow instances placed by the caller at (±0.045, 0.43, 0.13). */
export function cat(k: Kit, b: THREE.Matrix4) {
  k.add(new THREE.IcosahedronGeometry(0.13, 1), PAL.cat, b, xf(0, 0.14, -0.02, 0, 0, 0, 1, 1.3, 1.05))
  k.add(new THREE.IcosahedronGeometry(0.095, 1), PAL.cat, b, xf(0, 0.4, 0.06))
  for (const s of [-1, 1]) k.add(new THREE.ConeGeometry(0.04, 0.09, 4), PAL.cat, b, xf(s * 0.055, 0.5, 0.05, 0, 0, -s * 0.25))
  const tail = new THREE.TorusGeometry(0.16, 0.025, 4, 8, Math.PI * 0.9)
  k.add(tail, PAL.cat, b, xf(0.12, 0.17, -0.12, 0, Math.PI / 2, -0.4))
}

/** a low lounge couch, origin at the middle of its back edge, facing +Z */
export function couch(k: Kit, b: THREE.Matrix4, w = 1.7) {
  const d = 0.82
  k.box(b, PAL.couchDeep, 0, 0.16, d / 2, w, 0.3, d)
  k.box(b, PAL.couch, 0, 0.36, d / 2 + 0.08, w - 0.4, 0.12, d - 0.2)
  k.box(b, PAL.couch, 0, 0.45, 0.12, w, 0.6, 0.24)
  k.box(b, PAL.couch, -w / 2 + 0.11, 0.3, d / 2, 0.22, 0.42, d)
  k.box(b, PAL.couch, w / 2 - 0.11, 0.3, d / 2, 0.22, 0.42, d)
  k.box(b, PAL.cushion, -w * 0.22, 0.55, 0.32, 0.36, 0.3, 0.12, 0.1, -0.25)
}

export function coffeeTable(k: Kit, b: THREE.Matrix4) {
  k.box(b, PAL.walnut, 0, 0.36, 0, 0.9, 0.07, 0.56)
  k.box(b, PAL.walnutDark, 0, 0.12, 0, 0.78, 0.05, 0.44)
  for (const x of [-0.38, 0.38]) for (const z of [-0.22, 0.22]) k.box(b, PAL.walnutDark, x, 0.17, z, 0.06, 0.34, 0.06)
  k.add(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 7), PAL.cream, b, xf(0.2, 0.45, 0.05))
  k.add(new THREE.CylinderGeometry(0.06, 0.05, 0.11, 7), PAL.pumpkinCup, b, xf(-0.12, 0.45, -0.1))
}

export function firePit(k: Kit, b: THREE.Matrix4) {
  k.add(new THREE.CylinderGeometry(0.5, 0.52, 0.04, 10), PAL.ash, b, xf(0, 0.02, 0))
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2
    k.add(lumpy(0.15, 0, i, 0.3), i % 3 ? PAL.stone : PAL.stoneDark, b, xf(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55, 0, a, 0, 1.2, 0.85, 1))
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    k.add(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 5), PAL.log, b, xf(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12, Math.PI / 2 - 0.35, a + Math.PI / 2, 0))
  }
}

export function post(k: Kit, b: THREE.Matrix4, h: number) {
  k.box(b, PAL.post, 0, h / 2, 0, 0.1, h, 0.1)
  k.add(new THREE.ConeGeometry(0.08, 0.12, 4), PAL.post, b, xf(0, h + 0.06, 0, 0, Math.PI / 4, 0))
}

/** a shepherd's-hook lantern post; the arm reaches +X to the hook at (0.26, 1.08, 0) */
export const HOOK: [number, number, number] = [0.26, 1.06, 0]
export function lanternPost(k: Kit, b: THREE.Matrix4) {
  k.box(b, PAL.iron, 0, 0.58, 0, 0.06, 1.16, 0.06)
  k.box(b, PAL.iron, 0.13, 1.13, 0, 0.3, 0.04, 0.04)
  k.box(b, PAL.iron, 0.26, 1.095, 0, 0.03, 0.07, 0.03)
  k.add(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 6), PAL.iron, b, xf(0, 0.03, 0))
}

export function longTable(k: Kit, b: THREE.Matrix4, seed: number) {
  k.box(b, PAL.walnut, 0, 0.74, 0, LONG_HALF_ALONG * 2, 0.07, LONG_HALF_ACROSS * 2)
  for (const x of [-0.7, 0.7]) {
    k.box(b, PAL.walnutDark, x, 0.36, 0.2, 0.07, 0.78, 0.07, 0, 0.32)
    k.box(b, PAL.walnutDark, x, 0.36, -0.2, 0.07, 0.78, 0.07, 0, -0.32)
  }
  k.box(b, PAL.walnutDark, 0, 0.3, 0, 1.46, 0.06, 0.06)
  const cups: [number, number][] = [[-0.55, 0.12], [-0.42, -0.14], [-0.3, 0.1], [0.42, 0.05], [0.55, -0.12], [0.62, 0.14]]
  cups.forEach(([x, z], i) => {
    k.add(new THREE.CylinderGeometry(0.05, 0.038, 0.11, 7), (i + seed) % 3 ? PAL.pumpkinCup : PAL.cream, b, xf(x, 0.83, z))
  })
}

export function roundTable(k: Kit, b: THREE.Matrix4) {
  k.add(new THREE.CylinderGeometry(ROUND_R, ROUND_R, 0.06, 14), PAL.walnut, b, xf(0, 1.02, 0))
  k.add(new THREE.CylinderGeometry(0.05, 0.06, 1.0, 6), PAL.walnutDark, b, xf(0, 0.5, 0))
  k.add(new THREE.CylinderGeometry(0.28, 0.32, 0.05, 10), PAL.walnutDark, b, xf(0, 0.025, 0))
  k.add(new THREE.CylinderGeometry(0.05, 0.038, 0.11, 7), PAL.cream, b, xf(-0.22, 1.1, 0.18))
  k.add(new THREE.CylinderGeometry(0.05, 0.038, 0.11, 7), PAL.pumpkinCup, b, xf(-0.3, 1.1, -0.12))
}

/** a sagging cord between two world points as a thin 3-sided tube */
export function cord(k: Kit, a: THREE.Vector3, bp: THREE.Vector3, sag: number, r = 0.013) {
  const pts: THREE.Vector3[] = []
  const n = 10
  for (let i = 0; i <= n; i++) {
    const t = i / n
    pts.push(new THREE.Vector3().lerpVectors(a, bp, t).add(new THREE.Vector3(0, -sag * 4 * t * (1 - t), 0)))
  }
  k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, r, 3), PAL.cord, new THREE.Matrix4())
}

/** the catenary point at t for bulbs */
export const swagPoint = (a: THREE.Vector3, b: THREE.Vector3, sag: number, t: number, out: THREE.Vector3) =>
  out.lerpVectors(a, b, t).add(v.set(0, -sag * 4 * t * (1 - t), 0))
