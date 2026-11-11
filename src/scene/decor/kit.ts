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
  hayLight: C('#f0cc7c'),
  hayDeep: C('#c99a48'),
  post: C('#483047'),
  postLight: C('#5e4060'),
  iron: C('#2e2232'),
  cord: C('#2a1c2a'),
  mailbox: C('#47406a'),
  mailboxLight: C('#5d5588'),
  flag: C('#e8774a'),
  car: C('#568f9c'),
  carDark: C('#3f6874'),
  glass: C('#30283e'),
  glint: C('#6c6488'),
  tyre: C('#342a38'),
  hubcap: C('#f6d3b8'),
  lamp: C('#f6e2b0'),
  tail: C('#ee8a5c'),
  grille: C('#4a4566'),
  cat: C('#1e1426'),
  couch: C('#9c86bc'),
  couchDeep: C('#7c6a9e'),
  couchLight: C('#b3a0d0'),
  cushion: C('#f0a069'),
  plum: C('#6e4a7e'),
  walnut: C('#8a4f33'),
  walnutDark: C('#6a3a28'),
  walnutLight: C('#a0613f'),
  runner: C('#81935a'),
  cream: C('#f3dfc2'),
  pumpkinCup: C('#f08a3a'),
  candy: C('#9a78c4'),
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

/**
 * A soft toy block: w x h x d centred on the origin, rounded corners in the XY face and bevelled Z edges, so a
 * flat-shaded slab catches light on its edges like a sanded wooden piece.
 */
export function rounded(w: number, h: number, d: number, r = Math.min(w, h, d) * 0.22) {
  const b = Math.min(r * 0.55, d * 0.3)
  const hw = w / 2 - b
  const hh = h / 2 - b
  const c = Math.min(r * 0.6, hw * 0.9, hh * 0.9)
  const s = new THREE.Shape()
  s.moveTo(-hw + c, -hh)
  s.lineTo(hw - c, -hh)
  s.quadraticCurveTo(hw, -hh, hw, -hh + c)
  s.lineTo(hw, hh - c)
  s.quadraticCurveTo(hw, hh, hw - c, hh)
  s.lineTo(-hw + c, hh)
  s.quadraticCurveTo(-hw, hh, -hw, hh - c)
  s.lineTo(-hw, -hh + c)
  s.quadraticCurveTo(-hw, -hh, -hw + c, -hh)
  const depth = Math.max(0.002, d - 2 * b)
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 2 })
  g.translate(0, 0, -depth / 2)
  return g
}

/** a side profile (x along, y up) extruded across z, bevelled; the profile is inset by `bev` so the outline lands where drawn */
const profile = (s: THREE.Shape, width: number, bev: number, curveSegments = 6, bevelSegments = 2) => {
  const depth = width - 2 * bev
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments, curveSegments })
  g.translate(0, 0, -depth / 2)
  return g
}

/** a thin bar from (x0, y0) to (x1, y1) in the XY plane at depth z: pillars, braces, glints */
const strut = (k: Kit, b: THREE.Matrix4, c: THREE.Color, x0: number, y0: number, x1: number, y1: number, z: number, t: number, dz: number) => {
  const len = Math.hypot(x1 - x0, y1 - y0)
  k.box(b, c, (x0 + x1) / 2, (y0 + y1) / 2, z, len, t, dz, 0, 0, Math.atan2(y1 - y0, x1 - x0))
}

/** a ribbed, squashed pumpkin of radius r sitting on y = 0, with a stem */
const pumpkin = (k: Kit, b: THREE.Matrix4, x: number, y: number, z: number, r: number, c = PAL.pumpkinCup) => {
  const g = new THREE.SphereGeometry(r, 16, 5)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i))
    const rib = 1 - 0.09 * (0.5 - 0.5 * Math.cos(a * 8))
    p.setXYZ(i, p.getX(i) * rib, p.getY(i) * 0.72, p.getZ(i) * rib)
  }
  k.add(g, c, b, xf(x, y + r * 0.72, z))
  k.add(new THREE.CylinderGeometry(r * 0.12, r * 0.17, r * 0.45, 5), PAL.moss, b, xf(x, y + r * 1.5, z, 0, 0, 0.25))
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

/** a headstone outline: straight sides, a round shoulder on top; half width hw, shoulder at y = sh */
const headstone = (hw: number, sh: number) => {
  const s = new THREE.Shape()
  s.moveTo(-hw, 0)
  s.lineTo(hw, 0)
  s.lineTo(hw, sh)
  s.absarc(0, sh, hw, 0, Math.PI, false)
  s.lineTo(-hw, 0)
  return s
}

export function tombstone(k: Kit, b: THREE.Matrix4, variant: number) {
  k.add(lumpy(0.36, 0, variant, 0.25), PAL.soil, b, xf(0, 0.0, 0.18, 0, 0, 0, 1, 0.22, 1.25))
  const kind = variant % 3
  if (kind === 2) {
    // a stone cross on a stepped plinth
    k.add(rounded(0.4, 0.1, 0.24, 0.05), PAL.stoneDark, b, xf(0, 0.05, 0))
    k.add(rounded(0.13, 0.82, 0.12, 0.04), PAL.stone, b, xf(0, 0.5, 0))
    k.add(rounded(0.46, 0.12, 0.12, 0.04), PAL.stone, b, xf(0, 0.66, 0))
    k.box(b, PAL.stoneDark, 0, 0.66, 0.062, 0.05, 0.05, 0.01)
    k.add(lumpy(0.07, 0, variant + 5), PAL.moss, b, xf(-0.17, 0.71, 0.01, 0, 0, 0, 1, 0.55, 1))
    k.add(lumpy(0.08, 0, variant + 3), PAL.moss, b, xf(0.13, 0.11, 0.06, 0, 0, 0, 1.2, 0.6, 1))
    return
  }
  const lean = kind === 1 ? 0.16 : -0.05
  const base = new THREE.Matrix4().multiplyMatrices(b, xf(0, 0, 0, kind === 1 ? -0.08 : 0, 0, lean))
  // plinth, then the slab: a bevelled stone with a round top
  k.add(rounded(0.62, 0.1, 0.26, 0.05), PAL.stoneDark, base, xf(0, 0.05, 0))
  k.add(profile(headstone(0.22, 0.42), 0.15, 0.03, 8, 1), PAL.stone, base, xf(0, 0.1, 0))
  // the engraving: an arch line under the shoulder and two bars where a name would be
  k.add(new THREE.TorusGeometry(0.15, 0.014, 3, 8, Math.PI), PAL.stoneDark, base, xf(0, 0.53, 0.076))
  k.box(base, PAL.stoneDark, 0, 0.44, 0.076, 0.22, 0.04, 0.012)
  k.box(base, PAL.stoneDark, 0, 0.36, 0.076, 0.15, 0.03, 0.012)
  k.box(base, PAL.stoneDark, 0, 0.29, 0.076, 0.18, 0.03, 0.012)
  if (kind === 1) {
    // a crack running down from the shoulder, and a chipped corner
    strut(k, base, PAL.stoneDark, 0.12, 0.68, 0.05, 0.58, 0.077, 0.02, 0.012)
    strut(k, base, PAL.stoneDark, 0.05, 0.58, 0.1, 0.48, 0.077, 0.02, 0.012)
    k.add(lumpy(0.06, 0, variant + 7, 0.3), PAL.stoneDark, base, xf(-0.21, 0.6, 0.03))
  }
  k.add(lumpy(0.09, 0, variant + 3), PAL.moss, base, xf(0.2, 0.12, 0.06, 0, 0, 0, 1.2, 0.6, 1))
  k.add(lumpy(0.06, 0, variant + 4), PAL.moss, base, xf(-0.12, 0.74, 0.0, 0, 0, 0, 1.3, 0.5, 1))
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

/** straw stripes along a bale: [y or z offset, thickness, light?] on the top and the front and back faces */
const STRAW: [number, number, boolean][] = [[-0.19, 0.03, true], [-0.1, 0.02, false], [-0.02, 0.035, true], [0.07, 0.02, false], [0.15, 0.03, true]]

export function hayBale(k: Kit, b: THREE.Matrix4) {
  k.add(rounded(0.92, 0.44, 0.5, 0.07), PAL.hay, b, xf(0, 0.22, 0))
  for (const [o, t, light] of STRAW) {
    const c = light ? PAL.hayLight : PAL.hayDeep
    k.box(b, c, 0.02, 0.442, o, 0.84, 0.012, t)
    k.box(b, c, -0.02, 0.22 + o * 0.9, 0.252, 0.82, t, 0.012)
    k.box(b, c, 0.03, 0.22 - o * 0.9, -0.252, 0.82, t, 0.012)
  }
  // two twine bands wrapping the bale
  for (const x of [-0.24, 0.24]) {
    k.box(b, PAL.hayBand, x, 0.448, 0, 0.035, 0.012, 0.51)
    k.box(b, PAL.hayBand, x, 0.22, 0.257, 0.035, 0.42, 0.012)
    k.box(b, PAL.hayBand, x, 0.22, -0.257, 0.035, 0.42, 0.012)
  }
  // loose straw poking out of the cut ends
  for (const [s, y, z] of [[1, 0.3, 0.1], [1, 0.14, -0.12], [-1, 0.26, -0.06], [-1, 0.12, 0.14]] as const) {
    k.add(new THREE.ConeGeometry(0.03, 0.12, 3), PAL.hayLight, b, xf(s * 0.47, y, z, 0, 0, -s * 1.3))
  }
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
  // a turned post on a foot, with a bracket under the box
  k.add(rounded(0.24, 0.08, 0.24, 0.05), PAL.post, b, xf(0, 0.04, 0))
  k.add(rounded(0.1, 0.96, 0.1, 0.03), PAL.post, b, xf(0, 0.52, 0))
  k.add(rounded(0.18, 0.05, 0.36, 0.03), PAL.postLight, b, xf(0, 0.98, 0.02))
  strut(k, b, PAL.post, -0.02, 0.72, 0, 0.97, 0.12, 0.04, 0.04)
  // the box: straight sides and a round top, along z, its door on +z
  const s = new THREE.Shape()
  s.moveTo(-0.12, 0)
  s.lineTo(0.12, 0)
  s.lineTo(0.12, 0.1)
  s.absarc(0, 0.1, 0.12, 0, Math.PI, false)
  s.lineTo(-0.12, 0)
  k.add(profile(s, 0.46, 0.025, 8, 1), PAL.mailbox, b, xf(0, 1.0, 0.02, 0, Math.PI / 2, 0))
  const door = new THREE.Shape()
  door.moveTo(-0.1, 0)
  door.lineTo(0.1, 0)
  door.lineTo(0.1, 0.1)
  door.absarc(0, 0.1, 0.1, 0, Math.PI, false)
  door.lineTo(-0.1, 0)
  k.add(new THREE.ExtrudeGeometry(door, { depth: 0.02, bevelEnabled: false, curveSegments: 8 }), PAL.mailboxLight, b, xf(0, 1.02, 0.25))
  k.box(b, PAL.cream, 0, 1.17, 0.28, 0.06, 0.03, 0.03)
  // the flag on its arm, raised: there is post to collect
  k.box(b, PAL.cream, 0.135, 1.1, -0.06, 0.02, 0.02, 0.02)
  k.box(b, PAL.flag, 0.145, 1.2, -0.08, 0.02, 0.24, 0.035)
  k.box(b, PAL.flag, 0.145, 1.27, 0.0, 0.025, 0.1, 0.15)
  // a house number plate on the other side
  k.box(b, PAL.cream, -0.135, 1.08, 0.02, 0.012, 0.08, 0.18)
}

/** the car's side profile: sill, both wheel arches, nose, hood and boot (the cabin is a separate glass block) */
const carBody = () => {
  const s = new THREE.Shape()
  const ar = 0.46
  s.moveTo(-1.65, 0.22)
  s.lineTo(-1.08 - ar, 0.22)
  s.absarc(-1.08, 0.3, ar, Math.PI, 0, true)
  s.lineTo(1.08 - ar, 0.22)
  s.absarc(1.08, 0.3, ar, Math.PI, 0, true)
  s.lineTo(1.65, 0.22)
  s.lineTo(1.65, 0.5)
  s.quadraticCurveTo(1.66, 0.7, 1.42, 0.73)
  s.lineTo(0.62, 0.8)
  s.lineTo(-1.1, 0.8)
  s.lineTo(-1.48, 0.77)
  s.quadraticCurveTo(-1.66, 0.74, -1.65, 0.54)
  s.lineTo(-1.65, 0.22)
  return s
}

/** the cabin's side outline: windscreen, roof, rear window */
const CAB: [number, number][] = [[0.62, 0.78], [0.04, 1.24], [-0.86, 1.24], [-1.12, 0.78]]

export function car(k: Kit, b: THREE.Matrix4, body = PAL.car, dark = PAL.carDark) {
  const paint = body.clone().lerp(PAL.cream, 0.2)
  k.add(profile(carBody(), 1.5, 0.05, 6, 1), body, b)
  // the glass greenhouse, then the body-colour pillars and roof over it
  const cab = new THREE.Shape()
  cab.moveTo(CAB[0][0], CAB[0][1])
  for (let i = 1; i < CAB.length; i++) cab.lineTo(CAB[i][0], CAB[i][1])
  cab.closePath()
  k.add(profile(cab, 1.26, 0.03, 1, 1), PAL.glass, b)
  for (const z of [-0.62, 0.62]) {
    strut(k, b, body, 0.62, 0.8, 0.04, 1.24, z, 0.07, 0.07)
    strut(k, b, body, -1.12, 0.8, -0.86, 1.24, z, 0.18, 0.07)
    k.box(b, body, -0.32, 1.02, z, 0.08, 0.46, 0.07)
  }
  k.add(rounded(1.04, 0.08, 1.34, 0.05), body, b, xf(-0.41, 1.27, 0))
  k.box(b, paint, -0.41, 1.315, 0, 0.8, 0.02, 1.08)
  // a glint across the windscreen
  for (const [z, w] of [[0.18, 0.09], [0.36, 0.04]] as const) strut(k, b, PAL.glint, 0.55, 0.85, 0.12, 1.18, z, 0.03, w)
  // wheels: tyre, cream hubcap, nut, and a dark trim round each arch
  for (const x of [-1.08, 1.08]) {
    for (const s of [-1, 1]) {
      k.add(new THREE.CylinderGeometry(0.31, 0.31, 0.24, 12), PAL.tyre, b, xf(x, 0.31, s * 0.6, Math.PI / 2))
      k.add(new THREE.CylinderGeometry(0.16, 0.17, 0.04, 8), PAL.hubcap, b, xf(x, 0.31, s * 0.735, Math.PI / 2))
      k.add(new THREE.TorusGeometry(0.43, 0.035, 3, 6, Math.PI), dark, b, xf(x, 0.3, s * 0.75))
    }
  }
  for (const s of [-1, 1]) {
    const z = s * 0.752
    // sill, door seams, handles, wing mirror
    k.box(b, dark, 0, 0.27, z, 1.2, 0.08, 0.02)
    for (const x of [0.6, -0.26, -0.64]) k.box(b, dark, x, 0.55, z, 0.018, 0.5, 0.012)
    for (const x of [0.38, -0.46]) k.box(b, PAL.cream, x, 0.68, s * 0.762, 0.13, 0.035, 0.03)
    k.box(b, dark, 0.5, 0.86, s * 0.74, 0.04, 0.06, 0.08)
    k.box(b, body, 0.5, 0.9, s * 0.83, 0.1, 0.09, 0.15)
  }
  // the nose: grille, round headlamps in dark rims, the bumper
  k.box(b, PAL.grille, 1.69, 0.43, 0, 0.05, 0.16, 0.56)
  for (const y of [0.4, 0.46]) k.box(b, paint, 1.715, y, 0, 0.012, 0.022, 0.5)
  for (const z of [-0.48, 0.48]) {
    k.add(new THREE.CylinderGeometry(0.125, 0.125, 0.05, 8), dark, b, xf(1.67, 0.52, z, 0, 0, Math.PI / 2))
    k.add(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8), PAL.lamp, b, xf(1.69, 0.52, z, 0, 0, Math.PI / 2))
  }
  k.add(rounded(0.16, 0.14, 1.46, 0.06), PAL.cream, b, xf(1.68, 0.27, 0))
  // the tail: lamps, a plate, the bumper
  for (const z of [-0.5, 0.5]) k.box(b, PAL.tail, -1.69, 0.6, z, 0.04, 0.13, 0.24)
  k.box(b, PAL.cream, -1.7, 0.43, 0, 0.012, 0.1, 0.28)
  k.add(rounded(0.16, 0.14, 1.46, 0.06), PAL.cream, b, xf(-1.68, 0.27, 0))
  // a roof rack with one pumpkin strapped on
  for (const z of [-0.44, 0.44]) k.box(b, dark, -0.41, 1.35, z, 0.86, 0.035, 0.04)
  for (const x of [-0.12, -0.7]) k.box(b, dark, x, 1.35, 0, 0.04, 0.035, 0.92)
  pumpkin(k, b, -0.38, 1.36, 0.02, 0.2)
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
  // short feet under a deep frame
  for (const x of [-w / 2 + 0.12, w / 2 - 0.12]) for (const z of [0.1, d - 0.1]) k.box(b, PAL.walnutDark, x, 0.035, z, 0.07, 0.07, 0.07)
  k.add(rounded(w - 0.04, 0.22, d - 0.04, 0.06), PAL.couchDeep, b, xf(0, 0.18, d / 2))
  // the back, then two back cushions leaning on it
  k.add(rounded(w - 0.04, 0.5, 0.2, 0.08), PAL.couch, b, xf(0, 0.48, 0.12))
  // two seat cushions with a gap, and two back cushions
  const cw = (w - 0.48) / 2 - 0.015
  for (const s of [-1, 1]) {
    k.add(rounded(cw, 0.13, d - 0.3, 0.06), PAL.couchLight, b, xf(s * (cw / 2 + 0.015), 0.355, d / 2 + 0.1))
    k.add(rounded(cw, 0.34, 0.14, 0.07), PAL.couchLight, b, xf(s * (cw / 2 + 0.015), 0.56, 0.29, -0.18))
  }
  // rounded arms: a block topped with a roll
  for (const s of [-1, 1]) {
    k.add(rounded(0.2, 0.3, d - 0.04, 0.06), PAL.couch, b, xf(s * (w / 2 - 0.12), 0.38, d / 2))
    k.add(new THREE.CylinderGeometry(0.11, 0.11, d - 0.06, 8), PAL.couch, b, xf(s * (w / 2 - 0.12), 0.52, d / 2, Math.PI / 2))
  }
  // throw pillows: one orange, one plum
  k.add(rounded(0.32, 0.3, 0.12, 0.08), PAL.cushion, b, xf(-w * 0.24, 0.6, 0.38, -0.3, 0.12, -0.2))
  k.add(rounded(0.28, 0.26, 0.11, 0.08), PAL.plum, b, xf(w * 0.27, 0.58, 0.38, -0.3, -0.15, 0.18))
}

/** a cup of punch: a tapered tumbler and, sometimes, a cream rim */
const cup = (k: Kit, b: THREE.Matrix4, x: number, y: number, z: number, c: THREE.Color, h = 0.11) => {
  k.add(new THREE.CylinderGeometry(0.05, 0.038, h, 7), c, b, xf(x, y + h / 2, z))
  k.add(new THREE.CylinderGeometry(0.052, 0.052, 0.015, 7), PAL.cream, b, xf(x, y + h, z))
}

export function coffeeTable(k: Kit, b: THREE.Matrix4) {
  k.add(rounded(0.9, 0.08, 0.56, 0.04), PAL.walnut, b, xf(0, 0.355, 0))
  k.add(rounded(0.78, 0.05, 0.44, 0.03), PAL.walnutDark, b, xf(0, 0.12, 0))
  for (const x of [-0.38, 0.38]) for (const z of [-0.22, 0.22]) k.add(rounded(0.06, 0.32, 0.06, 0.02), PAL.walnutDark, b, xf(x, 0.16, z))
  cup(k, b, 0.2, 0.395, 0.05, PAL.cream)
  cup(k, b, -0.12, 0.395, -0.1, PAL.pumpkinCup)
  cup(k, b, -0.02, 0.395, -0.16, PAL.pumpkinCup, 0.09)
}

/** the ring's stones: angle offset, scale, height, tone (0 stone, 1 dark, 2 light) */
const RING: [number, number, number, number][] = [
  [0.02, 1.1, 0.85, 0], [-0.03, 0.9, 1.0, 1], [0.04, 1.2, 0.8, 0], [0, 1.0, 0.95, 2], [-0.05, 0.85, 1.05, 0],
  [0.03, 1.15, 0.8, 1], [0, 1.0, 0.9, 0], [-0.02, 1.2, 0.85, 2], [0.04, 0.9, 1.0, 0], [-0.03, 1.05, 0.9, 1],
]
const STONE_LIGHT = C('#bdb4c8')

export function firePit(k: Kit, b: THREE.Matrix4) {
  k.add(new THREE.CylinderGeometry(0.5, 0.52, 0.04, 10), PAL.ash, b, xf(0, 0.02, 0))
  RING.forEach(([da, s, h, tone], i) => {
    const a = (i / RING.length) * Math.PI * 2 + da
    const c = tone === 1 ? PAL.stoneDark : tone === 2 ? STONE_LIGHT : PAL.stone
    k.add(lumpy(0.15 * s, 0, i, 0.3), c, b, xf(Math.cos(a) * 0.55, 0.08 * h, Math.sin(a) * 0.55, 0, a, 0, 1.2, 0.85 * h, 1))
  })
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2
    k.add(new THREE.CylinderGeometry(0.06, 0.07, 0.62, 5), PAL.log, b, xf(Math.cos(a) * 0.12, 0.17, Math.sin(a) * 0.12, Math.PI / 2 - 0.35, a + Math.PI / 2, 0))
  }
}

/** a string-light pole: a squat foot, the painted pole, a cap; the cord ties on at h */
export function post(k: Kit, b: THREE.Matrix4, h: number) {
  k.add(rounded(0.24, 0.1, 0.24, 0.04), PAL.post, b, xf(0, 0.05, 0))
  k.add(new THREE.CylinderGeometry(0.07, 0.1, 0.12, 6), PAL.postLight, b, xf(0, 0.16, 0, 0, Math.PI / 6, 0))
  k.box(b, PAL.post, 0, h / 2, 0, 0.1, h, 0.1)
  k.add(rounded(0.15, 0.05, 0.15, 0.02), PAL.postLight, b, xf(0, h - 0.01, 0))
  k.add(new THREE.ConeGeometry(0.08, 0.12, 4), PAL.post, b, xf(0, h + 0.07, 0, 0, Math.PI / 4, 0))
}

/** a shepherd's-hook lantern post; the arm reaches +X to the hook at (0.26, 1.08, 0) */
export const HOOK: [number, number, number] = [0.26, 1.06, 0]
export function lanternPost(k: Kit, b: THREE.Matrix4) {
  k.box(b, PAL.iron, 0, 0.58, 0, 0.06, 1.16, 0.06)
  k.box(b, PAL.iron, 0.13, 1.13, 0, 0.3, 0.04, 0.04)
  k.box(b, PAL.iron, 0.26, 1.095, 0, 0.03, 0.07, 0.03)
  k.add(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 6), PAL.iron, b, xf(0, 0.03, 0))
}

/** cup clusters on the long table: [x, z, tall?]; uneven on purpose, as guests left them */
const LONG_CUPS: [number, number, boolean][] = [[-0.62, 0.14, true], [-0.52, 0.2, false], [-0.56, -0.12, true], [0.4, 0.16, true], [0.5, 0.1, false], [0.47, 0.22, true], [0.66, -0.15, false]]

export function longTable(k: Kit, b: THREE.Matrix4, seed: number) {
  const L = LONG_HALF_ALONG * 2
  const A = LONG_HALF_ACROSS * 2
  // a thick top, its surface at 0.775 as before
  k.add(rounded(L, 0.09, A, 0.04), PAL.walnut, b, xf(0, 0.73, 0))
  k.box(b, PAL.walnutLight, 0, 0.776, -A / 2 + 0.12, L - 0.1, 0.004, 0.012)
  k.box(b, PAL.walnutLight, 0, 0.776, A / 2 - 0.14, L - 0.1, 0.004, 0.012)
  for (const x of [-0.7, 0.7]) {
    k.box(b, PAL.walnutDark, x, 0.36, 0.2, 0.08, 0.78, 0.08, 0, 0.32)
    k.box(b, PAL.walnutDark, x, 0.36, -0.2, 0.08, 0.78, 0.08, 0, -0.32)
    k.box(b, PAL.walnutDark, x, 0.66, 0, 0.09, 0.07, A - 0.12)
    k.box(b, PAL.walnutDark, x, 0.03, 0, 0.12, 0.06, 0.36)
  }
  k.box(b, PAL.walnutDark, 0, 0.3, 0, 1.46, 0.06, 0.06)
  // a folded runner down the middle, dropping over both ends
  k.box(b, PAL.runner, 0, 0.781, 0, L - 0.02, 0.012, 0.3)
  for (const s of [-1, 1]) k.box(b, PAL.runner, s * (L / 2 + 0.008), 0.68, 0, 0.012, 0.2, 0.3)
  k.box(b, PAL.cream, 0, 0.789, 0.1, L - 0.04, 0.004, 0.02)
  LONG_CUPS.forEach(([x, z, tall], i) => cup(k, b, x, 0.775, z, (i + seed) % 3 ? PAL.pumpkinCup : PAL.cream, tall ? 0.12 : 0.09))
  // a bowl of candy in the middle
  const bowl = new THREE.SphereGeometry(0.15, 10, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
  k.add(bowl, PAL.cream, b, xf(0, 0.92, 0, 0, 0, 0, 1, 0.8, 1))
  k.add(new THREE.CylinderGeometry(0.135, 0.135, 0.02, 10), PAL.pumpkinCup, b, xf(0, 0.91, 0))
  for (const [x, z, c] of [[-0.05, 0.03, PAL.candy], [0.05, -0.04, PAL.hayLight], [0.03, 0.06, PAL.candy], [-0.06, -0.05, PAL.cream]] as const) {
    k.add(new THREE.IcosahedronGeometry(0.04, 0), c, b, xf(x, 0.935, z))
  }
}

export function roundTable(k: Kit, b: THREE.Matrix4) {
  k.add(new THREE.CylinderGeometry(ROUND_R, ROUND_R, 0.07, 16), PAL.walnut, b, xf(0, 1.015, 0))
  k.add(new THREE.CylinderGeometry(ROUND_R - 0.02, ROUND_R - 0.06, 0.04, 16), PAL.walnutDark, b, xf(0, 0.965, 0))
  k.add(new THREE.CylinderGeometry(0.06, 0.07, 0.96, 6), PAL.walnutDark, b, xf(0, 0.5, 0))
  k.add(new THREE.CylinderGeometry(0.1, 0.07, 0.08, 6), PAL.walnutDark, b, xf(0, 0.92, 0))
  // three splayed feet
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3
    k.add(rounded(0.42, 0.07, 0.08, 0.03), PAL.walnutDark, b, xf(Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.17, 0, -a, 0))
  }
  // a runner across the top and a little cluster of cups
  k.box(b, PAL.runner, 0, 1.054, 0, ROUND_R * 2 - 0.02, 0.01, 0.24)
  for (const s of [-1, 1]) k.box(b, PAL.runner, s * ROUND_R, 0.97, 0, 0.012, 0.16, 0.24)
  cup(k, b, -0.22, 1.05, 0.2, PAL.cream)
  cup(k, b, -0.31, 1.05, -0.1, PAL.pumpkinCup, 0.09)
  cup(k, b, -0.18, 1.05, -0.2, PAL.pumpkinCup)
  cup(k, b, 0.28, 1.05, 0.18, PAL.pumpkinCup, 0.09)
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
