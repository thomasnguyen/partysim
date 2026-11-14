// Turns a Layout into merged low-poly geometry. Pure data-to-geometry, no React. Everything here derives
// from walls/openings/rooms so a new layout needs no scene changes.
import * as THREE from 'three'
import type { Layout, Opening, Wall } from '../layout/types'
import { WALL_DEFAULTS } from '../layout/types'
import { alongWall, roomAt, toWorld, wallHeight, wallLength, wallPieces, wallThickness } from '../layout/derive'
import { beam, bevelPrism, extrudeAcross, merge, wallPoint, type V2, type WallFrame } from './geometry'
import { EXTERIOR_GROW } from '../layout/heights'
import { doorKey, isInteriorDoor } from '../layout/arrange'

const SLOPE_LEN = 1.25
const JUNCTION_TOL = 0.35

export interface WindowSpec {
  id: string
  roomId: string | null
  /** world centre of the opening, on the wall's mid plane */
  position: [number, number, number]
  yaw: number
  width: number
  height: number
}

export interface DoorSpec {
  id: string
  wallId: string
  /** a door between two rooms (not the front or back door, not in an outside wall): the host may shut it for the night */
  interior: boolean
  /** plan-space centre of the opening, where guests are measured from */
  plan: [number, number]
  /** world centre of the door opening */
  position: [number, number, number]
  yaw: number
  width: number
  height: number
  /** which side the door swings toward (1 = outward, -1 = inward) */
  swingDir: number
}

export interface BuiltWall {
  id: string
  geometry: THREE.BufferGeometry
  /** plan-space midpoint, used to assign the wall to a room for the rise stagger */
  mid: [number, number]
}

export interface BuiltHouse {
  walls: BuiltWall[]
  /** dark window frames and mullions, merged */
  trim: THREE.BufferGeometry | null
  windows: WindowSpec[]
  doors: DoorSpec[]
}

const openingTop = (o: Opening, H: number) => {
  const sill = o.kind === 'window' ? (o.sill ?? WALL_DEFAULTS.windowSill) : 0
  const h =
    o.height ??
    (o.kind === 'door' ? WALL_DEFAULTS.doorHeight : o.kind === 'arch' ? WALL_DEFAULTS.archHeight : WALL_DEFAULTS.windowHeight)
  return { sill, top: Math.min(H, sill + h) }
}

const distToSegment = (p: V2, a: V2, b: V2) => {
  const dx = b[0] - a[0], dy = b[1] - a[1]
  const l2 = dx * dx + dy * dy || 1
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2))
  return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t)
}

/** wall-local frame in world space; +n points outward for exterior walls */
export function frameOf(layout: Layout, w: Wall): WallFrame {
  const [ox, oz] = toWorld(layout, w.from[0], w.from[1])
  const len = wallLength(w) || 1
  const dx = (w.to[0] - w.from[0]) / len
  const dz = (w.to[1] - w.from[1]) / len
  let nx = -dz
  let nz = dx
  const mx = ox + dx * (len / 2)
  const mz = oz + dz * (len / 2)
  if (mx * nx + mz * nz < 0) {
    nx = -nx
    nz = -nz
  }
  return { ox, oz, dx, dz, nx, nz }
}

export const wallSpan = (w: Wall) => {
  const t = wallThickness(w)
  return { w0: -t / 2, w1: t / 2 + (w.exterior ? EXTERIOR_GROW : 0) }
}

export function buildHouse(layout: Layout): BuiltHouse {
  const walls: BuiltWall[] = []
  const trims: THREE.BufferGeometry[] = []
  const windows: WindowSpec[] = []
  const doors: DoorSpec[] = []

  const lowWalls = layout.walls.filter((w) => w.low)
  const meetsLow = (w: Wall, p: V2) =>
    lowWalls.some((o) => o !== w && distToSegment(p, o.from, o.to) < JUNCTION_TOL)

  for (const wall of layout.walls) {
    const H = wallHeight(wall)
    const len = wallLength(wall)
    if (len <= 0) continue
    const f = frameOf(layout, wall)
    const { w0, w1 } = wallSpan(wall)
    const bevelTop = Math.min(wall.exterior ? 0.13 : 0.1, (w1 - w0) * 0.36)
    const grow = wall.exterior ? EXTERIOR_GROW : 0
    const pieces = wallPieces(wall)
    const geos: THREE.BufferGeometry[] = []

    const slopeStart = !wall.low && meetsLow(wall, wall.from)
    const slopeEnd = !wall.low && meetsLow(wall, wall.to)
    const lowH = WALL_DEFAULTS.lowHeight

    const addBlock = (
      u0: number,
      u1: number,
      y0: number,
      topAtU: (u: number) => number,
      bevel: number,
      capStart: boolean,
      capEnd: boolean,
    ) => {
      const c = bevel * 0.62
      const uv: V2[] = []
      const ins: number[] = []
      // walk the outline: long side, end, long side, end. Capped ends get cut corners and a chamfer.
      if (capStart) uv.push([u0 + c, w0])
      else uv.push([u0, w0])
      ins.push(bevel)
      if (capEnd) {
        uv.push([u1 - c, w0], [u1, w0 + c], [u1, w1 - c], [u1 - c, w1])
        ins.push(bevel, bevel, bevel, bevel)
      } else {
        uv.push([u1, w0], [u1, w1])
        ins.push(0, bevel)
      }
      if (capStart) {
        uv.push([u0 + c, w1], [u0, w1 - c], [u0, w0 + c])
        ins.push(bevel, bevel, bevel)
      } else {
        uv.push([u0, w1])
        ins.push(0)
      }
      const poly: V2[] = uv.map(([u, w]) => {
        const p = wallPoint(f, u, 0, w)
        return [p[0], p[2]]
      })
      geos.push(
        bevelPrism(poly, {
          y0,
          bevel,
          insets: ins,
          top: (x, z) => topAtU((x - f.ox) * f.dx + (z - f.oz) * f.dz),
        }),
      )
    }

    for (const piece of pieces) {
      const isRun = Math.abs(piece.top - H) < 1e-4
      const atStart = piece.start <= 1e-4
      const atEnd = piece.end >= len - 1e-4
      const u0 = atStart ? -grow : piece.start
      const u1 = atEnd ? len + grow : piece.end
      if (!isRun) {
        // a window sill inside the opening: small chamfer, no caps
        addBlock(u0, u1, piece.bottom, () => piece.top, 0.03, false, false)
        continue
      }
      const continues = (at: number) =>
        pieces.some(
          (p) =>
            p !== piece &&
            Math.abs(p.top - H) < 1e-4 &&
            (Math.abs(p.start - at) < 1e-4 || Math.abs(p.end - at) < 1e-4),
        )
      const capStart = atStart || !continues(piece.start)
      const capEnd = atEnd || !continues(piece.end)
      // tall walls ease down into low walls with a slope, like the reference's crooked edges
      const slopeHereStart = slopeStart && atStart && piece.bottom === 0 && u1 - u0 > 0.5
      const slopeHereEnd = slopeEnd && atEnd && piece.bottom === 0 && u1 - u0 > 0.5
      let a = u0
      let b = u1
      if (slopeHereStart) {
        const s = Math.min(SLOPE_LEN, b - a - 0.05)
        const e = a + s
        const ua = a
        addBlock(ua, e, 0, (u) => lowH + (H - lowH) * ((u - ua) / s), bevelTop, true, false)
        a = e
      }
      if (slopeHereEnd) {
        const s = Math.min(SLOPE_LEN, b - a - 0.05)
        const e = b - s
        const ub = b
        addBlock(e, ub, 0, (u) => lowH + (H - lowH) * ((ub - u) / s), bevelTop, false, true)
        b = e
      }
      addBlock(a, b, piece.bottom, () => H, bevelTop, slopeHereStart ? false : capStart, slopeHereEnd ? false : capEnd)
    }

    // openings: faceted tops, window frames and panes, door specs for animation
    for (const o of wall.openings ?? []) {
      if (o.front) continue
      const { sill, top } = openingTop(o, H)
      if (top >= H && o.kind !== 'door') continue
      if (sill >= H) continue
      const a = o.at - o.width / 2
      const b = o.at + o.width / 2
      if (o.kind === 'door' && top >= H) continue

      // collect door specs for animated doors (skip front doors - they stay open as "slightly ajar")
      if (o.kind === 'door' && !o.front) {
        const mid = (w0 + w1) / 2
        const cv = top / 2 // mid-height of door
        const c = wallPoint(f, o.at, cv, mid)
        // determine swing direction: exterior doors swing outward
        const swingDir = wall.exterior ? 1 : -1
        doors.push({
          id: doorKey(wall, o),
          wallId: wall.id,
          interior: isInteriorDoor(wall, o) && !o.back,
          plan: alongWall(wall, o.at),
          position: c,
          yaw: Math.atan2(f.nx, f.nz),
          width: o.width,
          height: top,
          swingDir,
        })
        continue
      }

      const facet = Math.min(0.3, o.width * 0.26, (top - sill) * 0.3)
      if (top < H && o.kind !== 'door') {
        geos.push(extrudeAcross(f, [[a, top], [a + facet, top], [a, top - facet]], w0, w1))
        geos.push(extrudeAcross(f, [[b, top], [b - facet, top], [b, top - facet]], w0, w1))
      }
      if (o.kind !== 'window') continue

      // chunky frame following the faceted outline, plus a cross of mullions
      const fw = 0.07
      const inset = fw * 0.45
      const mid = (w0 + w1) / 2
      const bd0 = mid - 0.06
      const bd1 = mid + 0.06
      const outline: V2[] = [
        [a + inset, sill + inset],
        [b - inset, sill + inset],
        [b - inset, top - facet - inset * 0.4],
        [b - facet - inset * 0.4, top - inset],
        [a + facet + inset * 0.4, top - inset],
        [a + inset, top - facet - inset * 0.4],
      ]
      for (let i = 0; i < outline.length; i++) {
        trims.push(beam(f, outline[i], outline[(i + 1) % outline.length], fw, bd0, bd1))
      }
      const cu = (a + b) / 2
      const cv = (sill + top) / 2
      trims.push(beam(f, [cu, sill], [cu, top - 0.03], 0.055, bd0, bd1))
      trims.push(beam(f, [a, cv], [b, cv], 0.055, bd0, bd1))

      const [px, py] = alongWall(wall, o.at)
      const insideA = roomAt(layout, px + f.nx * 0.35, py + f.nz * 0.35)
      const insideB = roomAt(layout, px - f.nx * 0.35, py - f.nz * 0.35)
      const c = wallPoint(f, o.at, cv, mid)
      windows.push({
        id: `${wall.id}:${o.at}`,
        roomId: (insideB ?? insideA)?.id ?? null,
        position: c,
        yaw: Math.atan2(f.nx, f.nz),
        width: o.width,
        height: top - sill,
      })
    }

    const [mx, my] = alongWall(wall, len / 2)
    walls.push({ id: wall.id, geometry: merge(geos), mid: [mx, my] })
  }

  return { walls, trim: trims.length ? merge(trims) : null, windows, doors }
}
