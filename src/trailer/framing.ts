// Camera framing math shared by the home rig and the trailer: project the house (and some of its site) at an
// orientation, and find the zoom + orbit target that sets that box inside a screen band.
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { siteOf, toWorld } from '../layout/derive'
import { EXTERIOR_GROW, GROUND_Y, STAGE_Y } from '../layout/heights'

export const AZ0 = THREE.MathUtils.degToRad(23)
export const POL0 = THREE.MathUtils.degToRad(41)
export const RADIUS = 40
/** the home azimuth on a deep, narrow lot: its long axis runs along the screen's diagonal instead of up it */
export const AZ_DEEP = THREE.MathUtils.degToRad(40)

/**
 * How deep the lot is for its width: 0 for the samples' squarish lots (depth/width up to 1.45), 1 from 1.8 up.
 * A deep lot framed like a square one puts the house small at the bottom and the backyard over everything.
 */
export function deepness(layout: Layout) {
  const s = siteOf(layout)
  return Math.min(1, Math.max(0, (s.d / Math.max(1, s.w) - 1.45) / 0.35))
}
/** the lot is deep enough that home frames the house and its party, not the whole backyard */
export const isDeep = (layout: Layout) => deepness(layout) >= 0.5

/**
 * The layout's home azimuth: the samples' 23°, swinging toward 40° as the lot gets deep so its long axis lies
 * along the screen's diagonal. A portrait screen's diagonal is steep, so a phone swings less than half as far.
 */
export const homeAz = (layout: Layout, aspect = 16 / 10) =>
  AZ0 + (AZ_DEEP - AZ0) * deepness(layout) * Math.min(1, Math.max(0.4, (aspect - 0.5) / 0.8))

/**
 * How much of the site the box holds:
 * - 'house': the house and what sticks out of it (steps, chimney, shrubs)
 * - 'site': the whole site, street included (the editor band)
 * - 'home': the house and everything behind it, plus `front` metres of front yard; the street and the rest of
 *   the front lawn may run off the bottom of the frame
 * - 'deep': a deep lot's home: the house, `front` metres before it, and the backyard up to the bar (the bar, the
 *   patio, the reaper); the yard's far corners, the back trees and the street may run off the frame
 */
export type Extent = 'house' | 'site' | 'home' | 'deep'

export interface Box {
  minU: number
  maxU: number
  minV: number
  maxV: number
}

/** screen-space extents at a given camera orientation, in world units */
export function extents(layout: Layout, az: number, pol: number, extent: Extent, front = 2.2): Box {
  const hx = layout.width / 2 + EXTERIOR_GROW + 0.42
  const hz = layout.depth / 2 + EXTERIOR_GROW + 0.42
  // right and up vectors of a camera looking at the origin from (az, pol)
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  const add = (x: number, y: number, z: number) => {
    const u = x * rx + z * rz
    const v = x * ux + y * uy + z * uz
    minU = Math.min(minU, u); maxU = Math.max(maxU, u)
    minV = Math.min(minV, v); maxV = Math.max(maxV, v)
  }
  for (const x of [-hx, hx]) {
    for (const z of [-hz, hz]) {
      add(x, STAGE_Y, z)
      add(x, 2.6, z)
    }
  }
  const s = siteOf(layout)
  // plan y beyond which the home view lets the yard run off the frame
  const cropY = extent === 'home' || extent === 'deep' ? layout.depth + front : Infinity
  // features stick out of the footprint: the fit has to include them or they run under the UI
  for (const f of layout.features) {
    const [X, Z] = toWorld(layout, f.x, f.y)
    if (f.y > cropY) continue
    if (f.kind === 'steps') {
      add(X - 1.2, STAGE_Y, Z + 1.32)
      add(X + 1.2, STAGE_Y, Z + 1.32)
    } else if (f.kind === 'chimney') {
      add(X - 0.5, 3.7, Z - 0.4)
      add(X + 0.5, 3.7, Z - 0.4)
    } else if (f.kind === 'shrub') {
      add(X, STAGE_Y, Z + 0.5)
    } else if (f.kind === 'tree' && extent !== 'house' && extent !== 'deep') {
      add(X - 1, 3.1, Z)
      add(X + 1, 3.1, Z)
    }
  }
  if (extent === 'deep') {
    // the front strip below the house, across its width
    for (const x of [-0.3, layout.width + 0.3]) {
      const [X, Z] = toWorld(layout, x, layout.depth + front)
      add(X, GROUND_Y, Z)
    }
    // the backyard's party: the bar (with room for the crowd at it), the patio, the reaper
    const [bx, bz] = toWorld(layout, s.drinks.x, s.drinks.y)
    for (const [dx, dz] of [[-0.9, -0.6], [0.9, -0.6], [-0.9, 0.9], [0.9, 0.9]]) add(bx + dx, 1.2, bz + dz)
    const patio = s.zones.find((z) => z.kind === 'patio')
    if (patio) {
      for (const x of [patio.x, patio.x + patio.w]) {
        for (const y of [patio.y, patio.y + patio.d]) {
          const [X, Z] = toWorld(layout, x, y)
          add(X, GROUND_Y, Z)
        }
      }
    }
    const [ax, az2] = toWorld(layout, s.attraction.x, s.attraction.y)
    // the reaper's scythe arm and the guests it scares stand round it
    for (const [dx, dz] of [[-0.6, -0.6], [0.6, 0.6], [0.6, -0.6], [-0.6, 0.6]]) {
      add(ax + dx, 1.9, az2 + dz)
      add(ax + dx, GROUND_Y, az2 + dz)
    }
  } else if (extent !== 'house') {
    const [x0, z0] = toWorld(layout, s.x - 0.36, s.y - 0.36)
    const [x1, z1] = toWorld(layout, s.x + s.w + 0.36, Math.min(s.y + s.d + 0.36, cropY))
    for (const x of [x0, x1]) {
      for (const z of [z0, z1]) add(x, GROUND_Y, z)
    }
  }
  return { minU, maxU, minV, maxV }
}

/** screen-space extents (world units, as `extents`) of a ground circle at (cx, cz) and the figures standing in it, from `base` up to `top` */
export function ringBox(cx: number, cz: number, r: number, az: number, pol: number, top = 1.2, base = GROUND_Y): Box {
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  for (let k = 0; k < 16; k++) {
    const x = cx + r * Math.cos((k / 16) * Math.PI * 2)
    const z = cz + r * Math.sin((k / 16) * Math.PI * 2)
    for (const y of [base, top]) {
      const u = x * rx + z * rz
      const v = x * ux + y * uy + z * uz
      minU = Math.min(minU, u); maxU = Math.max(maxU, u)
      minV = Math.min(minV, v); maxV = Math.max(maxV, v)
    }
  }
  return { minU, maxU, minV, maxV }
}

/** screen-space extents (world units, as `extents`) of a world-space box: x0..x1, y0..y1 (height), z0..z1 */
export function rectBox(x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, az: number, pol: number): Box {
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? x1 : x0, y = i & 4 ? y1 : y0, z = i & 2 ? z1 : z0
    const u = x * rx + z * rz
    const v = x * ux + y * uy + z * uz
    minU = Math.min(minU, u); maxU = Math.max(maxU, u)
    minV = Math.min(minV, v); maxV = Math.max(maxV, v)
  }
  return { minU, maxU, minV, maxV }
}

/** a screen band, fractions of the viewport */
export interface Band {
  x0: number
  x1: number
  y0: number
  y1: number
}

/** zoom and orbit target that centre `box` (taken at az/pol) in `band` */
export function frameBox(box: Box, az: number, pol: number, w: number, h: number, band: Band, out = new THREE.Vector3()) {
  const bandW = (band.x1 - band.x0) * w
  const bandH = (band.y1 - band.y0) * h
  const zoom = Math.min(bandW / (box.maxU - box.minU), bandH / (box.maxV - box.minV))
  const sx = ((band.x0 + band.x1) / 2 - 0.5) * w
  const sy = ((band.y0 + band.y1) / 2 - 0.5) * h
  const right = (box.minU + box.maxU) / 2 - sx / zoom
  const up = (box.minV + box.maxV) / 2 + sy / zoom
  return { zoom, target: targetOf(az, pol, right, up, out) }
}

/** the orbit target whose screen centre sits `right`/`up` world units from the origin's projection */
export function targetOf(az: number, pol: number, right: number, up: number, out = new THREE.Vector3()) {
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  return out.set(rx * right + ux * up, uy * up, rz * right + uz * up)
}

export const place = (out: THREE.Vector3, target: THREE.Vector3, az: number, pol: number) =>
  out.set(
    target.x + RADIUS * Math.sin(pol) * Math.sin(az),
    target.y + RADIUS * Math.cos(pol),
    target.z + RADIUS * Math.sin(pol) * Math.cos(az),
  )
