// Front and back yards from siteOf(layout): a toy base plate, faceted turf, pavers, street and curb, beds,
// a low fence and trees. Everything merges down to a handful of draw calls because it covers most of the
// screen. Plan space goes through toWorld; surfaces sit at YARD_Y so walkers stand on them.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Feature, Layout, Site, SiteZone } from '../layout/types'
import { fenceRect, gatesOf, isSidePassage, siteOf, toWorld } from '../layout/derive'
import { GROUND, useArrival, WAVE, waveAt } from './arrival'
import { env, smoothstep } from './env'
import { bevelPrism, merge, rect, roundedRect } from './geometry'
import { mats } from './materials'
import { fileTexture } from './textures'
import lawnGrainUrl from '../assets/textures/lawn-grain.png'
import paversUrl from '../assets/textures/pavers.png'
import deckUrl from '../assets/textures/deck-planks.png'
import { YARD_Y, GROUND_Y, STREET_Y } from '../layout/heights'
import { hash01 } from '../sim/rng'

const TURF_Y = YARD_Y - 0.006
const PAVER_TOP = YARD_Y + 0.014
const FENCE_H = 0.58

const turfA = new THREE.Color('#628f4a')
const turfB = new THREE.Color('#568548')
/** a warm yellow-green facet now and then, the sunlit tuft that makes the lawn read as grass */
const turfHi = new THREE.Color('#9caa4e')
const tmpC = new THREE.Color()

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

/** lawn: big flat triangles in two close greens, the low-poly read of grass */
function turfGeometry(layout: Layout, zones: SiteZone[]) {
  const pos: number[] = []
  const col: number[] = []
  const nor: number[] = []
  const CELL = 1.35
  const push = (a: number[], b: number[], c: number[], tone: number) => {
    if (tone > 0.95) tmpC.copy(turfHi).lerp(turfA, (tone - 0.95) * 8)
    else tmpC.copy(turfA).lerp(turfB, tone / 0.95)
    for (const p of [a, b, c]) {
      pos.push(p[0], TURF_Y, p[1])
      nor.push(0, 1, 0)
      col.push(tmpC.r, tmpC.g, tmpC.b)
    }
  }
  for (const z of zones) {
    const [x0, z0] = toWorld(layout, z.x, z.y)
    const nx = Math.max(1, Math.round(z.w / CELL))
    const nz = Math.max(1, Math.round(z.d / CELL))
    const cx = z.w / nx
    const cz = z.d / nz
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < nz; j++) {
        const a = [x0 + i * cx, z0 + j * cz]
        const b = [x0 + (i + 1) * cx, z0 + j * cz]
        const c = [x0 + (i + 1) * cx, z0 + (j + 1) * cz]
        const d = [x0 + i * cx, z0 + (j + 1) * cz]
        const key = `${z.id}${i},${j}`
        // winding faces up (+Y)
        push(a, d, c, hash01(`${key}a`))
        push(a, c, b, hash01(`${key}b`))
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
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
    const g = bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w - 0.04, z.d - 0.04), {
      y0: YARD_Y - 0.02,
      top: PAVER_TOP + i * 0.0015,
      bevel: deck ? 0.02 : 0.03,
    })
    parts.push(planarUV(g, deck ? 1.6 : 2.3, deck && z.d > z.w))
  })
  return parts.length ? merge(parts) : null
}

/** street strip, centre dashes, and a curb broken where the front path meets it */
function streetGeometry(layout: Layout, site: Site) {
  const parts: THREE.BufferGeometry[] = []
  const asphalt = new THREE.Color('#3f4257')
  const dash = new THREE.Color('#e3cfa8')
  const curb = new THREE.Color('#b3a6ac')
  const paths = site.zones.filter((z) => z.kind === 'path')
  for (const z of site.zones) {
    if (z.kind !== 'street') continue
    const [x0, z0] = toWorld(layout, z.x, z.y)
    parts.push(tint(bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w, z.d), { y0: GROUND_Y + 0.1, top: STREET_Y, bevel: 0.001 }), asphalt))
    const midZ = z0 + z.d * 0.56
    for (let x = x0 + 0.6; x < x0 + z.w - 1.2; x += 2.1) {
      parts.push(box(x + 0.5, STREET_Y + 0.003, midZ, 1.0, 0.004, 0.1, dash))
    }
    // the curb runs along the street's north edge, split by each path it meets
    const breaks = paths
      .filter((p) => p.y + p.d >= z.y - 0.2 && p.y <= z.y + 0.2)
      .map((p): [number, number] => {
        const [a] = toWorld(layout, p.x, 0)
        return [a - 0.04, a + p.w + 0.04]
      })
      .sort((a, b) => a[0] - b[0])
    let cursor = x0
    const run = (a: number, b: number) => {
      if (b - a < 0.05) return
      parts.push(tint(bevelPrism(rect((a + b) / 2, z0, b - a, 0.16), { y0: STREET_Y, top: YARD_Y + 0.05, bevel: 0.02 }), curb))
    }
    for (const [a, b] of breaks) {
      run(cursor, a)
      cursor = b
    }
    run(cursor, x0 + z.w)
  }
  return parts.length ? merge(parts) : null
}

const hedgeMoss = new THREE.Color('#6f8a4a')
const hedgeOlive = new THREE.Color('#5f7f3a')

/** planting beds: raised dark soil with a few low faceted tufts, or a hedge row when long and narrow */
function bedGeometry(layout: Layout, zones: SiteZone[]) {
  const parts: THREE.BufferGeometry[] = []
  const soil = new THREE.Color('#4a2c36')
  const leaf = new THREE.Color('#5e8a3e')
  const bloom = new THREE.Color('#d9823f')
  for (const z of zones) {
    const [x0, z0] = toWorld(layout, z.x, z.y)
    parts.push(tint(bevelPrism(rect(x0 + z.w / 2, z0 + z.d / 2, z.w, z.d), { y0: YARD_Y - 0.02, top: YARD_Y + 0.05, bevel: 0.03 }), soil))
    const long = Math.max(z.w, z.d)
    const short = Math.min(z.w, z.d)
    if (long > 3 && short < 1.8) {
      // a long narrow bed is a hedge row: a few low rounded shrubs along it, moss and olive
      const n = Math.min(5, Math.max(3, Math.round(long / 2.4)))
      const alongX = z.w >= z.d
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        const r = Math.min(0.5, short * 0.42) * (0.9 + hash01(`${z.id}h${i}`) * 0.2)
        const stretch = Math.min(1.9, (long / n) / (r * 2) * 0.92)
        const raw = new THREE.IcosahedronGeometry(1, 1)
        const p = raw.attributes.position
        for (let k = 0; k < p.count; k++) {
          const j = 0.9 + 0.18 * hash01(`${p.getX(k).toFixed(3)}|${p.getY(k).toFixed(3)}|${p.getZ(k).toFixed(3)}|${z.id}${i}`)
          p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j)
        }
        raw.scale(alongX ? r * stretch : r, r * 0.82, alongX ? r : r * stretch)
        const cx = alongX ? x0 + z.w * t : x0 + z.w / 2
        const cz = alongX ? z0 + z.d / 2 : z0 + z.d * t
        raw.translate(cx, YARD_Y + 0.05 + r * 0.62, cz)
        raw.deleteAttribute('uv')
        raw.computeVertexNormals()
        parts.push(tint(raw, i % 2 ? hedgeOlive : hedgeMoss))
      }
      continue
    }
    const n = Math.max(2, Math.round((z.w * z.d) / 0.8))
    for (let i = 0; i < n; i++) {
      const hx = hash01(`${z.id}x${i}`)
      const hz = hash01(`${z.id}z${i}`)
      const r = 0.13 + hash01(`${z.id}r${i}`) * 0.1
      const raw = new THREE.IcosahedronGeometry(r, 0)
      raw.scale(1, 0.8, 1)
      raw.translate(x0 + 0.2 + hx * (z.w - 0.4), YARD_Y + 0.08 + r * 0.5, z0 + 0.2 + hz * (z.d - 0.4))
      raw.deleteAttribute('uv')
      raw.computeVertexNormals()
      parts.push(tint(raw, hash01(`${z.id}c${i}`) > 0.7 ? bloom : leaf))
    }
  }
  return parts.length ? merge(parts) : null
}

/** low toy fence on three sides plus the street edge, with a gate gap at each path */
function fenceGeometry(layout: Layout, site: Site) {
  const parts: THREE.BufferGeometry[] = []
  const c = new THREE.Color('#e9d3bd')
  const fence = fenceRect(site)
  const [x0, z0] = toWorld(layout, fence.x0, fence.y0)
  const [x1, z1] = toWorld(layout, fence.x1, fence.y1)
  const SPAN = 1.5
  const POST = 0.1
  const run = (ax: number, az: number, bx: number, bz: number) => {
    const len = Math.hypot(bx - ax, bz - az)
    if (len < 0.2) return
    const n = Math.max(1, Math.round(len / SPAN))
    const alongX = Math.abs(bx - ax) > Math.abs(bz - az)
    for (let i = 0; i <= n; i++) {
      const t = i / n
      parts.push(box(ax + (bx - ax) * t, YARD_Y + FENCE_H / 2, az + (bz - az) * t, POST, FENCE_H, POST, c))
    }
    const mx = (ax + bx) / 2
    const mz = (az + bz) / 2
    parts.push(box(mx, YARD_Y + FENCE_H * 0.74, mz, alongX ? len : 0.05, 0.07, alongX ? 0.05 : len, c))
    parts.push(box(mx, YARD_Y + FENCE_H * 0.38, mz, alongX ? len : 0.05, 0.07, alongX ? 0.05 : len, c))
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
  return parts.length ? merge(parts) : null
}

const yardMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, emissive: '#2c3a5c', emissiveIntensity: 0 })
/** turf: the facet colours stay in charge; the grain texture only nudges luminance (~12 %) */
const turfMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, emissive: '#2c3a5c', emissiveIntensity: 0 })
turfMat.map = fileTexture(lawnGrainUrl, { repeat: true, color: false })
turfMat.onBeforeCompile = (sh) => {
  sh.fragmentShader = sh.fragmentShader.replace(
    '#include <map_fragment>',
    'float grain = dot(texture2D(map, vMapUv).rgb, vec3(0.3, 0.59, 0.11)) / 0.42;\ndiffuseColor.rgb *= mix(1.0, grain, 0.14);',
  )
}
const paverMat = new THREE.MeshStandardMaterial({ map: fileTexture(paversUrl, { repeat: true }), color: '#f4e4dc', roughness: 0.92, metalness: 0, emissive: '#3c3462', emissiveIntensity: 0 })
const deckMat = new THREE.MeshStandardMaterial({ map: fileTexture(deckUrl, { repeat: true }), color: '#ffe9dc', roughness: 0.88, metalness: 0, emissive: '#3c3462', emissiveIntensity: 0 })
const hardMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, emissive: '#3c3462', emissiveIntensity: 0 })
const baseMat = new THREE.MeshStandardMaterial({ color: '#8c4c62', roughness: 0.92, metalness: 0 })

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

function Tree({ f, layout }: { f: Feature; layout: Layout }) {
  const [X, Z] = toWorld(layout, f.x, f.y)
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'pop', waveAt(layout, X, Z), WAVE.dur + 0.06)
  const { trunk, canopy } = useMemo(() => {
    const h = hash01(`${f.x}|${f.y}`)
    const rawTrunk = new THREE.CylinderGeometry(0.15, 0.26, 1.35, 6)
    rawTrunk.translate(0, 0.67, 0)
    const trunk = rawTrunk.toNonIndexed()
    rawTrunk.dispose()
    trunk.computeVertexNormals()
    const blobs: [number, number, number, number][] = [
      [0, 1.95, 0, 1.0],
      [-0.5 + h * 0.3, 1.5, 0.22, 0.72],
      [0.52, 1.62 + h * 0.2, -0.16, 0.68],
    ]
    const parts = blobs.map(([x, y, z, r], i) => {
      const raw = new THREE.IcosahedronGeometry(r, 1)
      const p = raw.attributes.position
      for (let k = 0; k < p.count; k++) {
        const j = 0.92 + 0.16 * hash01(`${p.getX(k).toFixed(2)}${p.getY(k).toFixed(2)}${p.getZ(k).toFixed(2)}${h}${i}`)
        p.setXYZ(k, p.getX(k) * j, p.getY(k) * j, p.getZ(k) * j)
      }
      raw.translate(x, y, z)
      raw.deleteAttribute('uv')
      raw.computeVertexNormals()
      return raw
    })
    return { trunk, canopy: merge(parts) }
  }, [f.x, f.y])
  const autumn = hash01(`${f.x},${f.y}`) > 0.5
  return (
    <group ref={ref} position={[X, YARD_Y, Z]} rotation={[0, hash01(f.x * 3 + f.y) * 6.28, 0]}>
      <mesh geometry={trunk} material={mats.doorWood} castShadow />
      <mesh geometry={canopy} material={autumn ? mats.canopyRust : mats.canopyOlive} castShadow receiveShadow />
    </group>
  )
}

export function Yard({ layout }: { layout: Layout }) {
  const site = useMemo(() => siteOf(layout), [layout])
  const built = useMemo(() => {
    const lawns = site.zones.filter((z) => z.kind === 'lawn')
    const paved = site.zones.filter((z) => z.kind === 'path' || z.kind === 'patio')
    const beds = site.zones.filter((z) => z.kind === 'bed')
    const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
    const base = bevelPrism(roundedRect(cx, cz, site.w + 0.72, site.d + 0.72, 0.42), {
      y0: GROUND_Y,
      top: YARD_Y - 0.012,
      bevel: 0.09,
    })
    return {
      base,
      turf: turfGeometry(layout, lawns),
      pavers: paverGeometry(layout, paved, false),
      deck: paverGeometry(layout, paved, true),
      street: streetGeometry(layout, site),
      beds: bedGeometry(layout, beds),
      fence: fenceGeometry(layout, site),
    }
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
    // moonlight alone leaves grass near-black (green reflects almost none of it), so the yard carries a
    // little cool self-light at night to stay brighter than the backdrop
    const k = smoothstep(0.15, 1, env.haunt)
    yardMat.emissiveIntensity = k * 0.5
    turfMat.emissiveIntensity = k * 0.5
    hardMat.emissiveIntensity = k * 0.42
    paverMat.emissiveIntensity = k * 0.36
    deckMat.emissiveIntensity = k * 0.36
    mats.canopyOlive.emissiveIntensity = k * 0.5
    mats.canopyRust.emissiveIntensity = k * 0.5
  })

  const ground = useRef<THREE.Group>(null)
  useArrival(ground, 'lift', GROUND.at, GROUND.dur, GROUND_Y)

  return (
    <group>
      <group ref={ground}>
      <mesh geometry={built.base} material={baseMat} receiveShadow castShadow />
      <mesh geometry={built.turf} material={turfMat} receiveShadow />
      {built.street && <mesh geometry={built.street} material={hardMat} receiveShadow />}
      {built.pavers && <mesh geometry={built.pavers} material={paverMat} receiveShadow />}
      {built.deck && <mesh geometry={built.deck} material={deckMat} receiveShadow />}
      {built.beds && <mesh geometry={built.beds} material={yardMat} receiveShadow />}
      {built.fence && <mesh geometry={built.fence} material={hardMat} castShadow />}
      </group>
      {layout.features.map((f, i) => (f.kind === 'tree' ? <Tree key={i} f={offPaving(f, site)} layout={layout} /> : null))}
    </group>
  )
}
