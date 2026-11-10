// Low-poly builders with game-art "weighted normals": flat faces keep flat normals and the chamfer band
// interpolates between them, so an oversized chamfer reads as soft clay without extra polygons.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type V2 = [number, number]
type V3 = [number, number, number]

class Soup {
  pos: number[] = []
  nor: number[] = []
  tri(a: V3, b: V3, c: V3, na: V3, nb: V3, nc: V3) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx
    if (fx * fx + fy * fy + fz * fz < 1e-14) return
    const ax = na[0] + nb[0] + nc[0], ay = na[1] + nb[1] + nc[1], az = na[2] + nb[2] + nc[2]
    if (fx * ax + fy * ay + fz * az >= 0) {
      this.pos.push(...a, ...b, ...c)
      this.nor.push(...na, ...nb, ...nc)
    } else {
      this.pos.push(...a, ...c, ...b)
      this.nor.push(...na, ...nc, ...nb)
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, na: V3, nb: V3, nc: V3, nd: V3) {
    this.tri(a, b, c, na, nb, nc)
    this.tri(a, c, d, na, nc, nd)
  }
  build() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    return g
  }
}

const norm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]) || 1
  return [v[0] / l, v[1] / l, v[2] / l]
}

export interface PrismOpts {
  y0: number
  /** top height at a plan point; a constant or a plane */
  top: number | ((x: number, z: number) => number)
  /** how far below the top the chamfer starts */
  bevel: number
  /** per-edge inset of the top plateau; defaults to `bevel` on every edge */
  insets?: number | number[]
  /** side faces meeting at less than this turn share normals (soft vertical corners) */
  smoothAngle?: number
  /** false = crisp flat chamfer */
  softBand?: boolean
}

/**
 * Extrude a convex plan polygon (x, z) upward with a chamfered top. Every toy block in the house comes
 * through here: wall pieces, floors, plinth, steps, chimney. The output is a position+normal triangle
 * soup, so blocks merge with mergeGeometries.
 */
export function bevelPrism(polyIn: V2[], o: PrismOpts): THREE.BufferGeometry {
  const n = polyIn.length
  let area = 0
  for (let i = 0; i < n; i++) {
    const a = polyIn[i], b = polyIn[(i + 1) % n]
    area += a[0] * b[1] - b[0] * a[1]
  }
  const raw = o.insets
  const rawInsets = Array.isArray(raw) ? raw : new Array<number>(n).fill(raw ?? o.bevel)
  let poly = polyIn
  let insets = rawInsets
  if (area < 0) {
    poly = [...polyIn].reverse()
    insets = poly.map((_, j) => rawInsets[(n - 2 - j + 2 * n) % n])
  }
  const topAt = typeof o.top === 'number' ? () => o.top as number : o.top

  // outward normal and direction per edge (polygon is CCW in x,z coordinates)
  const dirs: V2[] = []
  const outs: V2[] = []
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n]
    const dx = b[0] - a[0], dz = b[1] - a[1]
    const l = Math.hypot(dx, dz) || 1
    dirs.push([dx / l, dz / l])
    outs.push([dz / l, -dx / l])
  }

  // inset polygon: intersect each pair of offset edge lines
  const inner: V2[] = []
  for (let i = 0; i < n; i++) {
    const p = (i - 1 + n) % n
    const d1 = dirs[p], d2 = dirs[i]
    const a1: V2 = [poly[i][0] - outs[p][0] * insets[p], poly[i][1] - outs[p][1] * insets[p]]
    const a2: V2 = [poly[i][0] - outs[i][0] * insets[i], poly[i][1] - outs[i][1] * insets[i]]
    const det = d1[0] * d2[1] - d1[1] * d2[0]
    if (Math.abs(det) < 1e-5) {
      inner.push(a2)
    } else {
      const t = ((a2[0] - a1[0]) * d2[1] - (a2[1] - a1[1]) * d2[0]) / det
      inner.push([a1[0] + d1[0] * t, a1[1] + d1[1] * t])
    }
  }

  const smooth = o.smoothAngle ?? 0.9
  const cosSmooth = Math.cos(smooth)
  const lens = dirs.map((_, i) => {
    const a = poly[i], b = poly[(i + 1) % n]
    return Math.hypot(b[0] - a[0], b[1] - a[1])
  })
  // Side normal at each end of an edge. Across a shallow corner the shorter edge does the turning: a long
  // face keeps its flat normal, or the corner's blend would shade a gradient along the whole wall.
  const sideN = (edge: number, vert: number): V3 => {
    const other = vert === edge ? (edge - 1 + n) % n : (edge + 1) % n
    const a = outs[edge], b = outs[other]
    if (a[0] * b[0] + a[1] * b[1] < cosSmooth) return [a[0], 0, a[1]]
    if (lens[edge] > lens[other] * 1.5) return [a[0], 0, a[1]]
    if (lens[other] > lens[edge] * 1.5) return [b[0], 0, b[1]]
    return norm([a[0] + b[0], 0, a[1] + b[1]])
  }

  const s = new Soup()
  const soft = o.softBand !== false

  // plateau normal: the top function may be a sloped plane
  const e0 = inner[0], e1 = inner[Math.floor(n / 3)], e2 = inner[Math.floor((2 * n) / 3)]
  const pa: V3 = [e0[0], topAt(e0[0], e0[1]), e0[1]]
  const pb: V3 = [e1[0], topAt(e1[0], e1[1]), e1[1]]
  const pc: V3 = [e2[0], topAt(e2[0], e2[1]), e2[1]]
  const ux = pb[0] - pa[0], uy = pb[1] - pa[1], uz = pb[2] - pa[2]
  const vx = pc[0] - pa[0], vy = pc[1] - pa[1], vz = pc[2] - pa[2]
  let up = norm([uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx])
  if (up[1] < 0) up = [-up[0], -up[1], -up[2]]
  if (!Number.isFinite(up[1]) || up[1] < 0.1) up = [0, 1, 0]

  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    const a = poly[i], b = poly[j]
    const ai = inner[i], bi = inner[j]
    const na = sideN(i, i), nb = sideN(i, j)
    const a0: V3 = [a[0], o.y0, a[1]]
    const b0: V3 = [b[0], o.y0, b[1]]
    const a1: V3 = [a[0], topAt(a[0], a[1]) - o.bevel, a[1]]
    const b1: V3 = [b[0], topAt(b[0], b[1]) - o.bevel, b[1]]
    const a2: V3 = [ai[0], topAt(ai[0], ai[1]), ai[1]]
    const b2: V3 = [bi[0], topAt(bi[0], bi[1]), bi[1]]
    s.quad(a0, b0, b1, a1, na, nb, nb, na)
    if (insets[i] > 1e-5) {
      if (soft) s.quad(a1, b1, b2, a2, na, nb, up, up)
      else {
        const fn = norm([na[0] + up[0], na[1] + up[1], na[2] + up[2]])
        s.quad(a1, b1, b2, a2, fn, fn, fn, fn)
      }
    } else {
      // an uncapped edge butts against its neighbour; a plain side keeps the block closed
      s.quad(a1, b1, b2, a2, na, nb, nb, na)
    }
  }

  // top and bottom fans
  const c: V3 = [inner[0][0], topAt(inner[0][0], inner[0][1]), inner[0][1]]
  for (let i = 1; i < n - 1; i++) {
    const p = inner[i], q = inner[i + 1]
    s.tri(c, [p[0], topAt(p[0], p[1]), p[1]], [q[0], topAt(q[0], q[1]), q[1]], up, up, up)
  }
  const dn: V3 = [0, -1, 0]
  const c0: V3 = [poly[0][0], o.y0, poly[0][1]]
  for (let i = 1; i < n - 1; i++) {
    const p = poly[i], q = poly[i + 1]
    s.tri(c0, [p[0], o.y0, p[1]], [q[0], o.y0, q[1]], dn, dn, dn)
  }
  return s.build()
}

/** rounded rectangle polygon around (cx, cz) */
export function roundedRect(cx: number, cz: number, w: number, d: number, r: number, seg = 4): V2[] {
  const hw = w / 2, hd = d / 2
  const R = Math.min(r, hw, hd)
  const pts: V2[] = []
  const corners: [number, number, number][] = [
    [cx + hw - R, cz - hd + R, -Math.PI / 2],
    [cx + hw - R, cz + hd - R, 0],
    [cx - hw + R, cz + hd - R, Math.PI / 2],
    [cx - hw + R, cz - hd + R, Math.PI],
  ]
  for (const [x, z, a0] of corners) {
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * (Math.PI / 2)
      pts.push([x + Math.cos(a) * R, z + Math.sin(a) * R])
    }
  }
  return pts
}

export const rect = (cx: number, cz: number, w: number, d: number): V2[] => [
  [cx - w / 2, cz - d / 2],
  [cx + w / 2, cz - d / 2],
  [cx + w / 2, cz + d / 2],
  [cx - w / 2, cz + d / 2],
]

/** A frame that maps wall-local (u along, v up, w across) to world space. */
export interface WallFrame {
  ox: number
  oz: number
  dx: number
  dz: number
  nx: number
  nz: number
}
export const wallPoint = (f: WallFrame, u: number, v: number, w: number): V3 => [
  f.ox + f.dx * u + f.nx * w,
  v,
  f.oz + f.dz * u + f.nz * w,
]

/** a chunky rectangular bar between two points in the wall plane */
export function beam(f: WallFrame, a: V2, b: V2, width: number, w0: number, w1: number) {
  const du = b[0] - a[0], dv = b[1] - a[1]
  const l = Math.hypot(du, dv) || 1
  const pu = (-dv / l) * (width / 2), pv = (du / l) * (width / 2)
  const c: V2[] = [
    [a[0] + pu, a[1] + pv],
    [b[0] + pu, b[1] + pv],
    [b[0] - pu, b[1] - pv],
    [a[0] - pu, a[1] - pv],
  ]
  return extrudeAcross(f, c, w0, w1)
}

/** a convex polygon in the wall plane, extruded across the wall thickness */
export function extrudeAcross(f: WallFrame, poly: V2[], w0: number, w1: number) {
  const s = new Soup()
  const n = poly.length
  let cu = 0, cv = 0
  for (const p of poly) {
    cu += p[0] / n
    cv += p[1] / n
  }
  const nFront: V3 = [f.nx, 0, f.nz]
  const nBack: V3 = [-f.nx, 0, -f.nz]
  for (let i = 1; i < n - 1; i++) {
    const a = poly[0], b = poly[i], c = poly[i + 1]
    s.tri(wallPoint(f, a[0], a[1], w1), wallPoint(f, b[0], b[1], w1), wallPoint(f, c[0], c[1], w1), nFront, nFront, nFront)
    s.tri(wallPoint(f, a[0], a[1], w0), wallPoint(f, b[0], b[1], w0), wallPoint(f, c[0], c[1], w0), nBack, nBack, nBack)
  }
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n]
    const du = b[0] - a[0], dv = b[1] - a[1]
    let eu = dv, ev = -du
    if (eu * ((a[0] + b[0]) / 2 - cu) + ev * ((a[1] + b[1]) / 2 - cv) < 0) {
      eu = -eu
      ev = -ev
    }
    const nn = norm([f.dx * eu, ev, f.dz * eu])
    s.quad(
      wallPoint(f, a[0], a[1], w0),
      wallPoint(f, b[0], b[1], w0),
      wallPoint(f, b[0], b[1], w1),
      wallPoint(f, a[0], a[1], w1),
      nn, nn, nn, nn,
    )
  }
  return s.build()
}

export const merge = (gs: THREE.BufferGeometry[]) => {
  const out = mergeGeometries(gs, false)
  for (const g of gs) g.dispose()
  return out
}
