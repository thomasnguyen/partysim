// Front and back yards from siteOf(layout): a toy base plate, the lawn and its small things, pavers, street and
// kerb, beds, a picket fence and swaying trees. Everything merges down to a handful of draw calls because it covers most of the
// screen. Plan space goes through toWorld; surfaces sit at YARD_Y so walkers stand on them.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { painted } from './materials'
import type { Feature, Layout, Site, SiteZone } from '../layout/types'
import { courtAt, fenceRect, gatesOf, isSidePassage, siteOf, toWorld } from '../layout/derive'
import { GROUND, useArrival, WAVE, waveAt } from './arrival'
import { env, smoothstep } from './env'
import { bevelPrism, merge, rect, roundedRect } from './geometry'
import { ColorSoup, addSway, flowerDot, grassPair, lawnRects, leaf, patchAsphalt, patchLawn, picket, wind } from './yardKit'
import { useToy } from '../state/store'
import { fileTexture } from './textures'
import lawnGrainUrl from '../assets/textures/lawn-grain.webp'
import paversUrl from '../assets/textures/pavers.webp'
import deckUrl from '../assets/textures/deck-planks.webp'
import { YARD_Y, GROUND_Y, STREET_Y, EXTERIOR_GROW, FLOOR_Y } from '../layout/heights'
import { hash01 } from '../sim/rng'

const TURF_Y = YARD_Y - 0.006
const PAVER_TOP = YARD_Y + 0.014
const FENCE_H = 0.58

/** set one colour on every vertex, so differently toned pieces can share a material after merging */
const tint = (g: THREE.BufferGeometry, c: THREE.Color) => {
  const n = g.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r
    a[i * 3 + 1] = c.g
    a[i * 3 + 2] = c.b
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}

/** a box as a position+normal+color soup, mergeable with bevelPrism output */
const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color) => {
  const raw = new THREE.BoxGeometry(sx, sy, sz)
  const g = raw.toNonIndexed()
  raw.dispose()
  g.deleteAttribute('uv')
  g.translate(x, y, z)
  return tint(g, c)
}

/** lawn: one flat quad per zone; the colour work (patches, mow stripes, the rim) is the lawn shader's */
function turfGeometry(layout: Layout, zones: SiteZone[]) {
  const pos: number[] = []
  for (const z of zones) {
    const [x0, z0] = toWorld(layout, z.x, z.y)
    const x1 = x0 + z.w
    const z1 = z0 + z.d
    // winding faces up (+Y)
    pos.push(x0, TURF_Y, z0, x0, TURF_Y, z1, x1, TURF_Y, z1, x0, TURF_Y, z0, x1, TURF_Y, z1, x1, TURF_Y, z0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return planarUV(g, 4.2)
}

/** world-space planar UVs on the ground plane; `across` turns the texture a quarter for planks */
const planarUV = (g: THREE.BufferGeometry, tile: number, across = false) => {
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / tile
    const b = p.getZ(i) / tile
    uv[i * 2] = across ? b : a
    uv[i * 2 + 1] = across ? a : b
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}


/** paved zones: one bevelled slab each, flagstone or plank texture in world space (no slab grid) */
function paverGeometry(layout: Layout, zones: SiteZone[], deck: boolean) {
  const parts: THREE.BufferGeometry[] = []
  zones.forEach((z, i) => {
    if (isSidePassage(layout, z) !== deck) return
    const [x0, z0] = toWorld(layout, z.x, z.y)
    // a court is paved level with the floors, over the plinth; everything else sits on the yard
    const court = z.kind === 'court'
    const g = bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w - 0.04, z.d - 0.04), {
      y0: court ? FLOOR_Y - 0.03 : YARD_Y - 0.02,
      top: (court ? FLOOR_Y + 0.004 : PAVER_TOP) + i * 0.0015,
      bevel: deck ? 0.02 : 0.03,
    })
    parts.push(planarUV(g, deck ? 1.6 : 2.3, deck && z.d > z.w))
  })
  return parts.length ? merge(parts) : null
}

/** street strip with a gutter, centre dashes, a chunky two-tone kerb broken where a path meets it, a manhole and a drain */
function streetGeometry(layout: Layout, site: Site) {
  const parts: THREE.BufferGeometry[] = []
  const asphalt = new THREE.Color('#4a4458')
  const gutter = new THREE.Color('#57506a')
  const dash = new THREE.Color('#ecdcb6')
  const kerb = new THREE.Color('#b9adb6')
  const kerbTop = new THREE.Color('#d8cdd0')
  const iron = new THREE.Color('#6a6280')
  const ironRim = new THREE.Color('#8a8298')
  const paths = site.zones.filter((z) => z.kind === 'path')
  for (const z of site.zones) {
    if (z.kind !== 'street') continue
    const [x0, z0] = toWorld(layout, z.x, z.y)
    parts.push(tint(bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w, z.d), { y0: GROUND_Y + 0.1, top: STREET_Y, bevel: 0.001 }), asphalt))
    const midZ = z0 + z.d * 0.56
    for (let x = x0 + 0.6; x < x0 + z.w - 1.2; x += 2.1) {
      parts.push(box(x + 0.5, STREET_Y + 0.003, midZ, 1.0, 0.004, 0.11, dash))
    }
    // the kerb runs along the street's north edge, split by each path it meets
    const breaks = paths
      .filter((p) => p.y + p.d >= z.y - 0.2 && p.y <= z.y + 0.2)
      .map((p): [number, number] => {
        const [a] = toWorld(layout, p.x, 0)
        return [a - 0.04, a + p.w + 0.04]
      })
      .sort((a, b) => a[0] - b[0])
    const runs: [number, number][] = []
    let cursor = x0
    for (const [a, b] of breaks) {
      runs.push([cursor, a])
      cursor = b
    }
    runs.push([cursor, x0 + z.w])
    for (const [a, b] of runs) {
      if (b - a < 0.05) continue
      const m = (a + b) / 2
      parts.push(tint(bevelPrism(rect(m, z0 + 0.1, b - a, 0.2), { y0: STREET_Y, top: YARD_Y + 0.06, bevel: 0.025 }), kerb))
      parts.push(tint(bevelPrism(rect(m, z0 + 0.1, b - a - 0.04, 0.12), { y0: YARD_Y + 0.05, top: YARD_Y + 0.072, bevel: 0.012 }), kerbTop))
    }
    // a gutter line along the kerb's road side
    parts.push(box(x0 + z.w / 2, STREET_Y + 0.001, z0 + 0.29, z.w, 0.003, 0.18, gutter))
    // a drain grate at the kerb and a manhole in the lane, both clear of the paths
    const clear = (x: number) => breaks.every(([a, b]) => x < a - 0.8 || x > b + 0.8)
    const drainX = [x0 + z.w * 0.3, x0 + z.w * 0.18, x0 + z.w * 0.42].find(clear)
    if (drainX !== undefined) {
      parts.push(box(drainX, STREET_Y + 0.001, z0 + 0.3, 0.62, 0.006, 0.24, ironRim))
      for (let k = 0; k < 6; k++) parts.push(box(drainX - 0.25 + k * 0.1, STREET_Y + 0.005, z0 + 0.3, 0.05, 0.004, 0.18, iron))
    }
    const holeX = x0 + z.w * 0.64
    const disc = new THREE.CylinderGeometry(0.34, 0.36, 0.012, 14, 1)
    disc.translate(holeX, STREET_Y + 0.004, z0 + z.d * 0.78)
    const discN = disc.toNonIndexed()
    disc.dispose()
    discN.deleteAttribute('uv')
    parts.push(tint(discN, ironRim))
    for (let k = -2; k <= 2; k++) parts.push(box(holeX + k * 0.1, STREET_Y + 0.011, z0 + z.d * 0.78, 0.035, 0.004, 0.44 - Math.abs(k) * 0.08, iron))
  }
  return parts.length ? merge(parts) : null
}

const lerp3 = (out: THREE.Color, a: THREE.Color, b: THREE.Color, c: THREE.Color, t: number) =>
  t < 0.5 ? out.copy(a).lerp(b, t * 2) : out.copy(b).lerp(c, (t - 0.5) * 2)

/** colour a non-indexed lump face by face: darker underside, mid flank, lighter sunlit top, a little hand-made jitter */
function faceTone(g: THREE.BufferGeometry, under: THREE.Color, mid: THREE.Color, top: THREE.Color, yMin: number, yMax: number, seed: string) {
  const p = g.attributes.position
  const n = g.attributes.normal
  const a = new Float32Array(p.count * 3)
  const c = new THREE.Color()
  for (let f = 0; f < p.count; f += 3) {
    const cy = (p.getY(f) + p.getY(f + 1) + p.getY(f + 2)) / 3
    const ny = (n.getY(f) + n.getY(f + 1) + n.getY(f + 2)) / 3
    const h = (cy - yMin) / Math.max(0.01, yMax - yMin)
    const t = Math.min(1, Math.max(0, 0.08 + 0.38 * ny + 0.45 * h + (hash01(`${seed}${f}`) - 0.5) * 0.18))
    lerp3(c, under, mid, top, t)
    for (let k = 0; k < 3; k++) {
      a[(f + k) * 3] = c.r
      a[(f + k) * 3 + 1] = c.g
      a[(f + k) * 3 + 2] = c.b
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}

/** a jittered faceted lump (icosahedron, one subdivision), non-indexed with flat normals */
function lump(r: number, seed: string, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail)
  const p = g.attributes.position
  for (let k = 0; k < p.count; k++) {
    const j = 0.9 + 0.18 * hash01(`${p.getX(k).toFixed(3)}|${p.getY(k).toFixed(3)}|${p.getZ(k).toFixed(3)}|${seed}`)
    p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j)
  }
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  return g
}

const hedgeUnder = new THREE.Color('#46623a')
const hedgeMid = new THREE.Color('#5f8243')
const hedgeTop = new THREE.Color('#86a65a')
const leafUnder = new THREE.Color('#4c6d3a')
const leafTop = new THREE.Color('#7f9f52')
const bloomUnder = new THREE.Color('#c66d38')
const bloomTop = new THREE.Color('#f0a050')

/** planting beds: raised dark soil with a few low faceted tufts, or a hedge row when long and narrow */
function bedGeometry(layout: Layout, zones: SiteZone[]) {
  const parts: THREE.BufferGeometry[] = []
  const soil = new THREE.Color('#4a2c36')
  for (const z of zones) {
    const [x0, z0] = toWorld(layout, z.x, z.y)
    parts.push(tint(bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w, z.d), { y0: YARD_Y - 0.02, top: YARD_Y + 0.05, bevel: 0.03 }), soil))
    const long = Math.max(z.w, z.d)
    const short = Math.min(z.w, z.d)
    if (long > 3 && short < 1.8) {
      // a long narrow bed is a hedge row: low rounded shrubs along it, toned by face so the tops catch the sun
      const n = Math.min(5, Math.max(3, Math.round(long / 2.4)))
      const alongX = z.w >= z.d
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        const r = Math.min(0.5, short * 0.42) * (0.9 + hash01(`${z.id}h${i}`) * 0.2)
        const stretch = Math.min(1.9, (long / n) / (r * 2) * 0.92)
        const raw = lump(1, `${z.id}${i}`)
        raw.scale(alongX ? r * stretch : r, r * 0.82, alongX ? r : r * stretch)
        const cx = alongX ? x0 + z.w * t : x0 + z.w / 2
        const cz = alongX ? z0 + z.d / 2 : z0 + z.d * t
        raw.translate(cx, YARD_Y + 0.05 + r * 0.62, cz)
        raw.computeVertexNormals()
        const base = YARD_Y + 0.05
        parts.push(faceTone(raw, hedgeUnder, i % 2 ? hedgeMid : leafTop.clone().lerp(hedgeMid, 0.6), hedgeTop, base, base + r * 1.5, `${z.id}${i}`))
      }
      continue
    }
    const n = Math.max(2, Math.round((z.w * z.d) / 0.8))
    for (let i = 0; i < n; i++) {
      const hx = hash01(`${z.id}x${i}`)
      const hz = hash01(`${z.id}z${i}`)
      const r = 0.13 + hash01(`${z.id}r${i}`) * 0.1
      const raw = lump(r, `${z.id}t${i}`, 0)
      raw.scale(1, 0.8, 1)
      const y = YARD_Y + 0.08 + r * 0.5
      raw.translate(x0 + 0.2 + hx * (z.w - 0.4), y, z0 + 0.2 + hz * (z.d - 0.4))
      raw.computeVertexNormals()
      const bloom = hash01(`${z.id}c${i}`) > 0.7
      parts.push(faceTone(raw, bloom ? bloomUnder : leafUnder, bloom ? new THREE.Color('#e0823f') : hedgeMid, bloom ? bloomTop : leafTop, y - r, y + r, `${z.id}c${i}`))
    }
  }
  return parts
}

const FENCE = {
  cream: new THREE.Color('#ecd3bc'),
  post: new THREE.Color('#ecd8c6'),
  rail: new THREE.Color('#e0c9b6'),
  cap: new THREE.Color('#f8ece0'),
}

/** chunky toy picket fence on three sides plus the street edge, with a gate gap at each path: one soup, one mesh */
function fenceGeometry(layout: Layout, site: Site) {
  const s = new ColorSoup()
  const fence = fenceRect(site)
  const [x0, z0] = toWorld(layout, fence.x0, fence.y0)
  const [x1, z1] = toWorld(layout, fence.x1, fence.y1)
  const cx = (x0 + x1) / 2
  const cz = (z0 + z1) / 2
  const SPAN = 1.5
  const POST = 0.11
  const PITCH = 0.246
  const run = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az)
    if (len < 0.2) return
    const dir: [number, number] = [(bx - ax) / len, (bz - az) / len]
    const alongX = Math.abs(dir[0]) > Math.abs(dir[1])
    // rails sit on the yard side of the pickets
    const mx = (ax + bx) / 2
    const mz = (az + bz) / 2
    const inX = alongX ? 0 : Math.sign(cx - mx) * 0.04
    const inZ = alongX ? Math.sign(cz - mz) * 0.04 : 0
    const n = Math.max(1, Math.round(len / SPAN))
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const px = ax + (bx - ax) * t
      const pz = az + (bz - az) * t
      s.box(px, YARD_Y, pz, POST, FENCE_H, POST, FENCE.post)
      s.box(px, YARD_Y + FENCE_H, pz, POST + 0.03, 0.025, POST + 0.03, FENCE.cap)
      s.pyramid(px, YARD_Y + FENCE_H + 0.025, pz, (POST + 0.03) / 2, 0.075, FENCE.cap)
    }
    for (const ry of [0.14, 0.4]) {
      s.box(mx + inX, YARD_Y + ry, mz + inZ, alongX ? len : 0.035, 0.055, alongX ? 0.035 : len, FENCE.rail)
    }
    const m = Math.floor(len / PITCH)
    const off = (len - (m - 1) * PITCH) / 2
    for (let k = 0; k < m; k++) {
      const u = off + k * PITCH
      // leave room around each post
      const toPost = (u / len) * n
      if (Math.abs(toPost - Math.round(toPost)) * (len / n) < POST / 2 + 0.05) continue
      const tall = k % 2 === 0
      picket(s, ax + dir[0] * u, YARD_Y + 0.02, az + dir[1] * u, dir, 0.115, 0.03, tall ? 0.44 : 0.4, 0.08, FENCE.cream)
    }
  }
  run(x0, z0, x1, z0)
  run(x0, z0, x0, z1)
  run(x1, z0, x1, z1)
  const gates = gatesOf(site)
    .map((z): [number, number] => {
      const [a] = toWorld(layout, z.x, 0)
      return [a - 0.12, a + z.w + 0.12]
    })
    .sort((a, b) => a[0] - b[0])
  let cursor = x0
  for (const [a, b] of gates) {
    run(cursor, z1, a, z1)
    cursor = b
  }
  run(cursor, z1, x1, z1)
  return s.pos.length ? s.build() : null
}

interface TreeSpot {
  f: Feature
  X: number
  Z: number
  autumn: boolean
}

const grassDark = new THREE.Color('#4d7639')
const grassLight = new THREE.Color('#7f9d52')
const FLOWERS: [THREE.Color, THREE.Color][] = [
  [new THREE.Color('#ffe08a'), new THREE.Color('#f2b84a')],
  [new THREE.Color('#cfbaff'), new THREE.Color('#ffe08a')],
  [new THREE.Color('#f6e2cc'), new THREE.Color('#ffc93f')],
]
const LEAVES = ['#c87a40', '#dfa354', '#f08a3c', '#b8673c'].map((c) => new THREE.Color(c))

/**
 * The small things on the lawn: sparse paired grass strokes, clumps only at fence feet, tree bases and path
 * edges, about sixty flower dots, and fallen leaves under the autumn trees. No sway (the lawn stays still).
 */
function lawnBits(layout: Layout, site: Site, trees: TreeSpot[]) {
  const s = new ColorSoup()
  const lawns = site.zones.filter((z) => z.kind === 'lawn')
  const paved = site.zones.filter((z) => z.kind === 'path' || z.kind === 'patio' || z.kind === 'bed')
  const inLawn = (x: number, y: number, m = 0.08) => lawns.some((z) => x > z.x + m && x < z.x + z.w - m && y > z.y + m && y < z.y + z.d - m)
  const Y = YARD_Y - 0.004
  const clump = (x: number, y: number, seed: string, h = 0.15) => {
    if (!inLawn(x, y)) return
    const [X, Z] = toWorld(layout, x, y)
    grassPair(s, X, Y, Z, h, seed, grassDark)
    grassPair(s, X + 0.05, Y, Z + 0.04, h * 0.8, `${seed}b`, grassLight)
  }
  // sparse strokes across the lawn
  for (const z of lawns) {
    const n = Math.round((z.w * z.d) / 3.2)
    for (let i = 0; i < n; i++) {
      const x = z.x + hash01(`${z.id}gx${i}`) * z.w
      const y = z.y + hash01(`${z.id}gy${i}`) * z.d
      if (!inLawn(x, y)) continue
      const [X, Z] = toWorld(layout, x, y)
      grassPair(s, X, Y, Z, 0.1 + hash01(`${z.id}gh${i}`) * 0.04, `${z.id}g${i}`, i % 3 ? grassDark : grassLight)
    }
  }
  // fence feet
  const f = fenceRect(site)
  const edge = (ax: number, ay: number, bx: number, by: number, key: string) => {
    const len = Math.hypot(bx - ax, by - ay)
    for (let d = 0.2; d < len; d += 0.42) {
      const t = d / len
      if (hash01(`${key}${d.toFixed(2)}`) < 0.35) continue
      const j = (hash01(`${key}j${d.toFixed(2)}`) - 0.5) * 0.12
      clump(ax + (bx - ax) * t + (ay === by ? j : 0), ay + (by - ay) * t + (ax === bx ? j : 0), `${key}${d.toFixed(2)}`)
    }
  }
  edge(f.x0 + 0.16, f.y0 + 0.16, f.x1 - 0.16, f.y0 + 0.16, 'fn')
  edge(f.x0 + 0.16, f.y1 - 0.16, f.x1 - 0.16, f.y1 - 0.16, 'fs')
  edge(f.x0 + 0.16, f.y0 + 0.16, f.x0 + 0.16, f.y1 - 0.16, 'fw')
  edge(f.x1 - 0.16, f.y0 + 0.16, f.x1 - 0.16, f.y1 - 0.16, 'fe')
  // path, patio and bed edges
  for (const z of paved) {
    const o = 0.13
    edge(z.x - o, z.y - o, z.x + z.w + o, z.y - o, `${z.id}n`)
    edge(z.x - o, z.y + z.d + o, z.x + z.w + o, z.y + z.d + o, `${z.id}s`)
    edge(z.x - o, z.y - o, z.x - o, z.y + z.d + o, `${z.id}w`)
    edge(z.x + z.w + o, z.y - o, z.x + z.w + o, z.y + z.d + o, `${z.id}e`)
  }
  // tree bases, and fallen leaves under the autumn ones
  for (const t of trees) {
    const px = t.f.x
    const py = t.f.y
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + hash01(`${px}tb${i}`)
      const r = 0.36 + hash01(`${py}tr${i}`) * 0.18
      clump(px + Math.cos(a) * r, py + Math.sin(a) * r, `${px}t${i}`, 0.16)
    }
    if (!t.autumn) continue
    for (let i = 0; i < 38; i++) {
      const a = hash01(`${px}la${i}`) * Math.PI * 2
      const r = 0.3 + Math.sqrt(hash01(`${py}lr${i}`)) * 1.5
      const x = px + Math.cos(a) * r
      const y = py + Math.sin(a) * r * 0.85
      if (!inLawn(x, y, 0.02)) continue
      const [X, Z] = toWorld(layout, x, y)
      leaf(s, X, Y + 0.002 + i * 0.00005, Z, 0.055 + hash01(`${px}ll${i}`) * 0.03, hash01(`${py}lg${i}`) * 6.28, LEAVES[i % LEAVES.length])
    }
  }
  // flowers: about sixty dots in little clusters, spread by lawn area
  const area = lawns.reduce((a, z) => a + z.w * z.d, 0)
  for (const z of lawns) {
    const clusters = Math.round((8 * z.w * z.d) / Math.max(1, area))
    for (let c = 0; c < clusters; c++) {
      const cx = z.x + 0.3 + hash01(`${z.id}fx${c}`) * (z.w - 0.6)
      const cy = z.y + 0.3 + hash01(`${z.id}fy${c}`) * (z.d - 0.6)
      const [col, heart] = FLOWERS[Math.floor(hash01(`${z.id}fc${c}`) * FLOWERS.length)]
      for (let k = 0; k < 6; k++) {
        const x = cx + (hash01(`${z.id}f${c}x${k}`) - 0.5) * 0.7
        const y = cy + (hash01(`${z.id}f${c}y${k}`) - 0.5) * 0.7
        if (!inLawn(x, y)) continue
        const [X, Z] = toWorld(layout, x, y)
        flowerDot(s, X, Y, Z, 0.042 + hash01(`${z.id}f${c}r${k}`) * 0.02, col, heart)
      }
    }
  }
  return s.pos.length ? s.build() : null
}

const yardMat = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, emissive: '#2a3f40', emissiveIntensity: 0 }), YARD_Y + 0.1, 0.03, 'beds')
/** lawn: one colour; patches, mow stripes and the rim come from the shader, the grain image is a faint nudge */
const turfMat = patchLawn(new THREE.MeshStandardMaterial({ color: '#5f8c48', roughness: 0.95, metalness: 0, emissive: '#22423a', emissiveIntensity: 0 }))
turfMat.map = fileTexture(lawnGrainUrl, { repeat: true, color: false })
const paverMat = new THREE.MeshStandardMaterial({ map: fileTexture(paversUrl, { repeat: true }), color: '#f4e4dc', roughness: 0.92, metalness: 0, emissive: '#3c3462', emissiveIntensity: 0 })
const deckMat = new THREE.MeshStandardMaterial({ map: fileTexture(deckUrl, { repeat: true }), color: '#ffe9dc', roughness: 0.88, metalness: 0, emissive: '#3c3462', emissiveIntensity: 0 })
const streetMat = patchAsphalt(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, emissive: '#34306e', emissiveIntensity: 0 }), new THREE.Color('#5c5670'))
const fenceMat = painted(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, emissive: '#8a80a6', emissiveIntensity: 0 }))
const baseMat = new THREE.MeshStandardMaterial({ color: '#8c4c62', roughness: 0.92, metalness: 0 })
const barkMat = new THREE.MeshStandardMaterial({ color: '#8a4a3c', roughness: 0.9, metalness: 0, flatShading: true, emissive: '#6a3424', emissiveIntensity: 0 })
/** canopies: per-face vertex colour carries the tone; the crown leans in the wind above the trunk */
const CANOPY_BASE = 1.05
const canopyGreen = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true, emissive: '#2a4446', emissiveIntensity: 0 }), CANOPY_BASE, 0.026, 'canopy-g')
const canopyAutumn = addSway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: true, emissive: '#b0521e', emissiveIntensity: 0 }), CANOPY_BASE, 0.026, 'canopy-a')
const GREEN = [new THREE.Color('#526e42'), new THREE.Color('#66864b'), new THREE.Color('#82a05a')] as const
const AUTUMN = [new THREE.Color('#c0703a'), new THREE.Color('#f08a3c'), new THREE.Color('#dfa354')] as const

/** a tree whose canopy would stand on a deck, path or patio steps off it onto the nearest lawn side */
function offPaving(f: Feature, site: Site): Feature {
  const R = 0.95
  let { x, y } = f
  for (const z of site.zones) {
    if (z.kind !== 'path' && z.kind !== 'patio') continue
    if (x < z.x - R || x > z.x + z.w + R || y < z.y - R || y > z.y + z.d + R) continue
    const moves: [number, number][] = [
      [z.x - R - x, 0],
      [z.x + z.w + R - x, 0],
      [0, z.y - R - y],
      [0, z.y + z.d + R - y],
    ]
    const inside = (px: number, py: number) => px > site.x + 0.9 && px < site.x + site.w - 0.9 && py > site.y + 0.9 && py < site.y + site.d - 0.9
    const best = moves.filter(([dx, dy]) => inside(x + dx, y + dy)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]
    if (best) {
      x += best[0]
      y += best[1]
    }
  }
  return x === f.x && y === f.y ? f : { ...f, x, y }
}

/** trunk: a lathed post with a root flare, plus one short branch reaching into the crown */
function trunkGeometry(h: number) {
  const prof = [
    [0.27, 0],
    [0.21, 0.04],
    [0.17, 0.14],
    [0.145, 0.45],
    [0.13, 1.0],
    [0.11, 1.45],
    [0, 1.5],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const lathe = new THREE.LatheGeometry(prof, 7)
  const trunk = lathe.toNonIndexed()
  lathe.dispose()
  const cyl = new THREE.CylinderGeometry(0.035, 0.065, 0.8, 5, 1)
  cyl.translate(0, 0.4, 0)
  cyl.rotateZ(-0.85 - h * 0.2)
  cyl.rotateY(h * 6.28)
  cyl.translate(0, 0.92, 0)
  const branch = cyl.toNonIndexed()
  cyl.dispose()
  for (const g of [trunk, branch]) {
    g.deleteAttribute('uv')
    g.computeVertexNormals()
  }
  return merge([trunk, branch])
}

/** crown: three to six unequal overlapping masses, never symmetric, toned by face and height */
function crownGeometry(h: number, autumn: boolean) {
  const n = 3 + Math.floor(hash01(`${h}n`) * 4)
  const masses: [number, number, number, number][] = [[0.06, 1.98, -0.04, 0.92]]
  for (let i = 1; i < n; i++) {
    const a = i * 2.39 + h * 6.28
    const d = 0.36 + hash01(`${h}d${i}`) * 0.24
    const r = 0.5 + hash01(`${h}r${i}`) * 0.24
    const y = 1.5 + hash01(`${h}y${i}`) * 0.55 + (i === n - 1 ? 0.35 : 0)
    masses.push([Math.cos(a) * d, y, Math.sin(a) * d, i === n - 1 ? r * 0.8 : r])
  }
  const yMin = Math.min(...masses.map(([, y, , r]) => y - r))
  const yMax = Math.max(...masses.map(([, y, , r]) => y + r))
  const [under, mid, top] = autumn ? AUTUMN : GREEN
  const parts = masses.map(([x, y, z, r], i) => {
    const g = lump(r, `${h}${i}`)
    g.scale(1, 0.92, 1)
    g.translate(x, y, z)
    g.computeVertexNormals()
    return faceTone(g, under, mid, top, yMin, yMax, `${h}c${i}`)
  })
  return merge(parts)
}

function Tree({ t, layout }: { t: TreeSpot; layout: Layout }) {
  const { f, X, Z, autumn } = t
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'pop', waveAt(layout, X, Z), WAVE.dur + 0.06)
  const { trunk, canopy } = useMemo(() => {
    const h = hash01(`${f.x}|${f.y}`)
    return { trunk: trunkGeometry(h), canopy: crownGeometry(h, autumn) }
  }, [f.x, f.y, autumn])
  useLayoutEffect(
    () => () => {
      trunk.dispose()
      canopy.dispose()
    },
    [trunk, canopy],
  )
  return (
    <group ref={ref} position={[X, courtAt(layout, f.x, f.y) ? FLOOR_Y : YARD_Y, Z]} rotation={[0, hash01(f.x * 3 + f.y) * 6.28, 0]}>
      <mesh geometry={trunk} material={barkMat} castShadow />
      <mesh geometry={canopy} material={autumn ? canopyAutumn : canopyGreen} castShadow receiveShadow />
    </group>
  )
}

const FALLING = 8
const leafMat = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, side: THREE.DoubleSide, emissive: '#a0481c', emissiveIntensity: 0 })
const fallDummy = new THREE.Object3D()

/** a few leaves drifting down from each autumn tree, one instanced mesh; held still under reduced motion */
function FallingLeaves({ trees }: { trees: TreeSpot[] }) {
  const autumn = useMemo(() => trees.filter((t) => t.autumn), [trees])
  const count = Math.min(24, autumn.length * FALLING)
  const ref = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(() => {
    const s = new ColorSoup()
    leaf(s, 0, 0, 0, 0.065, 0, new THREE.Color('#ffffff'))
    const g = s.build()
    g.deleteAttribute('color')
    return g
  }, [])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  useLayoutEffect(() => {
    const m = ref.current
    if (!m) return
    for (let i = 0; i < count; i++) m.setColorAt(i, LEAVES[i % LEAVES.length])
    if (m.instanceColor) m.instanceColor.needsUpdate = true
  }, [count])
  useFrame(() => {
    const m = ref.current
    if (!m || count === 0) return
    const still = useToy.getState().reducedMotion
    const time = still ? 0 : env.time
    for (let i = 0; i < count; i++) {
      const t = autumn[i % autumn.length]
      const k = i / count
      const period = 6.5 + (k * 7.3) % 3
      const u = (time / period + k * 0.618 + ((i * 0.377) % 1) * 0.3) % 1
      const a = k * 17.3
      const r = 0.4 + ((k * 5.1) % 1) * 0.8
      const sway = Math.sin(u * 9 + a) * 0.25
      fallDummy.position.set(t.X + Math.cos(a) * r + sway, YARD_Y + 2.2 * (1 - u) + 0.02, t.Z + Math.sin(a) * r + Math.cos(u * 7 + a) * 0.15)
      fallDummy.rotation.set(Math.sin(u * 11 + a) * 1.1, u * 8 + a, Math.cos(u * 9 + a) * 0.9)
      const s = smoothstep(0, 0.08, u) * (1 - smoothstep(0.9, 1, u))
      fallDummy.scale.setScalar(s)
      fallDummy.updateMatrix()
      m.setMatrixAt(i, fallDummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  if (count === 0) return null
  return <instancedMesh ref={ref} args={[geo, leafMat, count]} frustumCulled={false} />
}

export function Yard({ layout }: { layout: Layout }) {
  const site = useMemo(() => siteOf(layout), [layout])
  const trees = useMemo(
    () =>
      layout.features.flatMap((raw): TreeSpot[] => {
        if (raw.kind !== 'tree') return []
        const f = offPaving(raw, site)
        const [X, Z] = toWorld(layout, f.x, f.y)
        return [{ f, X, Z, autumn: hash01(`${f.x},${f.y}`) > 0.5 }]
      }),
    [layout, site],
  )
  const built = useMemo(() => {
    const lawns = site.zones.filter((z) => z.kind === 'lawn')
    const paved = site.zones.filter((z) => z.kind === 'path' || z.kind === 'patio' || z.kind === 'court')
    const beds = site.zones.filter((z) => z.kind === 'bed')
    const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
    const base = bevelPrism(roundedRect(cx, cz, site.w + 0.72, site.d + 0.72, 0.42), {
      y0: GROUND_Y,
      top: YARD_Y - 0.012,
      bevel: 0.09,
    })
    const plant = bedGeometry(layout, beds)
    const bits = lawnBits(layout, site, trees)
    if (bits) plant.push(bits)
    return {
      base,
      turf: turfGeometry(layout, lawns),
      pavers: paverGeometry(layout, paved, false),
      deck: paverGeometry(layout, paved, true),
      street: streetGeometry(layout, site),
      beds: plant.length ? merge(plant) : null,
      fence: fenceGeometry(layout, site),
    }
  }, [layout, site, trees])

  useLayoutEffect(() => {
    const f = fenceRect(site)
    const [fx0, fz0] = toWorld(layout, f.x0, f.y0)
    const [fx1, fz1] = toWorld(layout, f.x1, f.y1)
    lawnRects.fence.value.set(fx0, fz0, fx1, fz1)
    const g = EXTERIOR_GROW
    lawnRects.house.value.set(-layout.width / 2 - g, -layout.depth / 2 - g, layout.width / 2 + g, layout.depth / 2 + g)
  }, [layout, site])

  useLayoutEffect(
    () => () => {
      built.base.dispose()
      built.turf.dispose()
      built.pavers?.dispose()
      built.deck?.dispose()
      built.street?.dispose()
      built.beds?.dispose()
      built.fence?.dispose()
    },
    [built],
  )

  useFrame(() => {
    const still = useToy.getState().reducedMotion
    wind.time.value = env.time
    wind.amp.value = still ? 0 : 1
    // moonlight alone leaves grass near-black (green reflects almost none of it), so the yard carries a
    // little self-light at night; each surface gets its own hue so lawn, street, paving and fence separate
    const k = smoothstep(0.15, 1, env.haunt)
    yardMat.emissiveIntensity = k * 0.5
    turfMat.emissiveIntensity = k * 0.6
    streetMat.emissiveIntensity = k * 0.42
    fenceMat.emissiveIntensity = k * 0.28
    paverMat.emissiveIntensity = k * 0.36
    deckMat.emissiveIntensity = k * 0.36
    barkMat.emissiveIntensity = k * 0.4
    canopyGreen.emissiveIntensity = k * 0.62
    canopyAutumn.emissiveIntensity = k * 0.55
    leafMat.emissiveIntensity = k * 0.5
  })

  const ground = useRef<THREE.Group>(null)
  useArrival(ground, 'lift', GROUND.at, GROUND.dur, GROUND_Y)

  return (
    <group>
      <group ref={ground}>
      <mesh geometry={built.base} material={baseMat} receiveShadow castShadow />
      <mesh geometry={built.turf} material={turfMat} receiveShadow />
      {built.street && <mesh geometry={built.street} material={streetMat} receiveShadow />}
      {built.pavers && <mesh geometry={built.pavers} material={paverMat} receiveShadow />}
      {built.deck && <mesh geometry={built.deck} material={deckMat} receiveShadow />}
      {built.beds && <mesh geometry={built.beds} material={yardMat} receiveShadow />}
      {built.fence && <mesh geometry={built.fence} material={fenceMat} castShadow receiveShadow />}
      </group>
      {trees.map((t, i) => (
        <Tree key={i} t={t} layout={layout} />
      ))}
      <FallingLeaves trees={trees} />
    </group>
  )
}
