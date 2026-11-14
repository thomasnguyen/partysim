// The trailer flight: the real guest route (the sim's own A* over its own walk grid) turned into five camera
// beats. Each beat is a dolly or an orbit with a smooth-step; beats hand over by easing from where the last one
// ended. The one cut is the snap to the reaper.
import * as THREE from 'three'
import { WALL_DEFAULTS, type Layout } from '../layout/types'
import { courtAt, openingPoint, siteOf, tablesOf, toWorld } from '../layout/derive'
import { FLOOR_Y, YARD_Y } from '../layout/heights'
import { siteNav } from '../sim/siteNav'
import { makePathFinder } from '../sim/astar'
import type { ScareCue, SimGrid } from '../sim/types'
import { SCARE_FOG_R, SCARE_SLAM_R } from '../sim/tuning'
import { AZ0, POL0, extents, frameBox, rectBox, ringBox, type Band } from './framing'
import { BEATS } from './timeline'

const D = THREE.MathUtils.degToRad
const ss = (x: number) => {
  const t = Math.min(1, Math.max(0, x))
  return t * t * (3 - 2 * t)
}
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export interface Shot {
  target: THREE.Vector3
  az: number
  pol: number
  zoom: number
}
const shot = (): Shot => ({ target: new THREE.Vector3(), az: AZ0, pol: D(43), zoom: 1 })
const copyShot = (o: Shot, s: Shot) => {
  o.target.copy(s.target)
  o.az = s.az
  o.pol = s.pol
  o.zoom = s.zoom
  return o
}
/** blend two shots; zoom in log space so a pull-back reads even */
const mix = (o: Shot, a: Shot, b: Shot, k: number) => {
  o.target.lerpVectors(a.target, b.target, k)
  o.az = lerp(a.az, b.az, k)
  o.pol = lerp(a.pol, b.pol, k)
  o.zoom = Math.exp(lerp(Math.log(a.zoom), Math.log(b.zoom), k))
  return o
}

/* ---------- the route ---------- */

/** a polyline in scene space (X, Z) with arc-length lookup */
class Polyline {
  pts: [number, number][]
  acc: number[]
  length: number
  constructor(pts: [number, number][]) {
    this.pts = pts.length ? pts : [[0, 0]]
    this.acc = [0]
    for (let i = 1; i < this.pts.length; i++) {
      const [ax, az] = this.pts[i - 1]
      const [bx, bz] = this.pts[i]
      this.acc.push(this.acc[i - 1] + Math.hypot(bx - ax, bz - az))
    }
    this.length = this.acc[this.acc.length - 1]
  }
  at(s: number, out: THREE.Vector3, y = 0) {
    const d = Math.min(this.length, Math.max(0, s))
    let i = 1
    while (i < this.pts.length - 1 && this.acc[i] < d) i++
    if (this.pts.length === 1) return out.set(this.pts[0][0], y, this.pts[0][1])
    const seg = this.acc[i] - this.acc[i - 1] || 1
    const k = (d - this.acc[i - 1]) / seg
    const [ax, az] = this.pts[i - 1]
    const [bx, bz] = this.pts[i]
    return out.set(lerp(ax, bx, k), y, lerp(az, bz, k))
  }
}

/**
 * The way a guest walks in: gate → (side passage | front path → door → house → back door) → the bar.
 * Uses the live world's grid when there is one (so it is the exact route guests take), else the same site grid without the reaper.
 * Plan space.
 */
export function guestRoute(layout: Layout, worldGrid: SimGrid | null): [number, number][] {
  const site = siteOf(layout)
  const grid = worldGrid ?? siteNav(layout).grid
  const pf = makePathFinder(grid, grid.cols * grid.rows * 4)
  const [sx, sy] = grid.nearestFree(site.arrival.x, site.arrival.y)
  const [gx, gy] = grid.nearestFree(site.drinks.x + Math.sin(site.drinks.yaw) * 1.2, site.drinks.y + Math.cos(site.drinks.yaw) * 1.2)
  const pts = pf.findPath(sx, sy, gx, gy)
  if (pts && pts.length > 1) return [[site.arrival.x, site.arrival.y], ...pts]
  // no walkable route (should not happen on a valid house): street → front door → back door → bar
  const out: [number, number][] = [[site.arrival.x, site.arrival.y]]
  const f = openingPoint(layout, 'front')
  const b = openingPoint(layout, 'back')
  if (f) out.push(f)
  if (b) out.push(b)
  out.push([site.drinks.x, site.drinks.y])
  return out
}

/* ---------- the beats ---------- */

export interface FlightInput {
  layout: Layout
  grid: SimGrid | null
  /** the home view's zoom: every beat's zoom is relative to it */
  homeZoom: number
  /** the home view's azimuth (a deep lot swings past AZ0): every beat's angle is relative to it */
  homeAz?: number
  w: number
  h: number
  attraction: { x: number; y: number; yaw: number }
  /** the DJ set's booth (plan space), when the night has one: the backyard beat orbits its dance floor instead */
  dj?: { x: number; y: number } | null
  /** the host's scare the scare beat plays (trailer/store.ts trailerScare); null or absent: the reaper */
  scare?: ScareCue | null
}

export interface Flight {
  /** plan-space route the dolly follows */
  route: [number, number][]
  hero: Shot
  /** the camera at trailer time t (seconds); `from` is where the camera was when the take began */
  at(t: number, from: Shot, out: Shot): Shot
}

const POL_ARRIVE = D(58)
const POL_INSIDE = D(42)
const POL_YARD = D(49)
const POL_SCARE = D(54)
const POL_HERO = D(46)
/** metres round the booth the party beat holds: the booth, the floor's rings (from DJ_FLOOR_R0) and the dancers' edge */
const DJ_FRAME_R = 2.8
/** where the floor sits: mid-frame, above the events card (y 0.71) */
const DJ_BAND = { x0: 0.2, x1: 0.8, y0: 0.14, y1: 0.62 }
/** a host's scare indoors: the room close-up's angle (scene/roomVeil.ts ROOM_POL), so the view drops in over the near walls */
const POL_SCARE_IN = POL0 - D(6)
/** a host's scare in the yard: a touch over the reaper's angle, so the house does not hide the lawn behind it */
const POL_SCARE_OUT = D(48)
/** where a host's scare sits: the middle of the frame, with room for the push to grow it */
const SCARE_BAND: Band = { x0: 0.2, x1: 0.8, y0: 0.2, y1: 0.8 }
/** figures and fog stand this high over the ground the scare is on (metres) */
const SCARE_TOP = 1.2

/**
 * The scare beat's shot on a host's scare: the room it flickers (or fogs), floor to wall top, or the reach ring of a yard
 * fog roll or a slammed door, fitted into the middle of the frame at the home azimuth (the cutaway's low walls face it).
 */
function scareShot(layout: Layout, c: ScareCue, homeZoom: number, homeAz: number, w: number, h: number): Shot {
  const room = c.roomId ? layout.rooms.find((r) => r.id === c.roomId) : undefined
  const indoors = !!room || c.scare === 'slam' || !!courtAt(layout, c.x, c.y)
  const pol = indoors ? POL_SCARE_IN : POL_SCARE_OUT
  const az = homeAz
  let box
  if (room && c.scare !== 'slam') {
    const t = WALL_DEFAULTS.thickness / 2
    const [x0, z0] = toWorld(layout, room.x - t, room.y - t)
    const [x1, z1] = toWorld(layout, room.x + room.w + t, room.y + room.d + t)
    box = rectBox(Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1), FLOOR_Y, FLOOR_Y + WALL_DEFAULTS.height, az, pol)
  } else {
    const [X, Z] = toWorld(layout, c.x, c.y)
    const base = indoors ? FLOOR_Y : YARD_Y
    box = ringBox(X, Z, c.scare === 'slam' ? SCARE_SLAM_R : SCARE_FOG_R, az, pol, base + SCARE_TOP, base)
  }
  const fit = frameBox(box, az, pol, w, h, SCARE_BAND)
  return { target: fit.target, az, pol, zoom: THREE.MathUtils.clamp(fit.zoom, homeZoom * 1.6, homeZoom * 3.8) }
}

export function planFlight({ layout, grid, homeZoom, homeAz = AZ0, w, h, attraction, dj, scare }: FlightInput): Flight {
  const AZ_HERO = homeAz + D(1.5)
  const site = siteOf(layout)
  const W = (x: number, y: number, Y: number, out = new THREE.Vector3()) => {
    const [X, Z] = toWorld(layout, x, y)
    return out.set(X, Y, Z)
  }

  const routePlan = guestRoute(layout, grid)
  const route = new Polyline(routePlan.map(([x, y]) => toWorld(layout, x, y)))

  // beat 1: from the gate, a slow dolly up the route; the target leads the walker so the way ahead fills the frame
  const sA = Math.min(2.4, route.length * 0.15)
  const sB = Math.min(sA + 7.5, route.length * 0.6)
  const pA = route.at(sA, new THREE.Vector3(), 0.5)
  const pB = route.at(sB, new THREE.Vector3(), 0.5)
  const azArrive = THREE.MathUtils.clamp(Math.atan2(-(pB.x - pA.x), -(pB.z - pA.z)), homeAz - D(45), homeAz + D(45))
  const Z1 = homeZoom * 2.4

  // beat 2: above the front door, panning across the lit ground floor to the back door
  const fd = openingPoint(layout, 'front') ?? [layout.width * 0.6, layout.depth]
  const bd = openingPoint(layout, 'back') ?? [layout.width * 0.4, 0]
  const front = W(fd[0], fd[1] - 0.6, 0.4)
  const back = W(bd[0], bd[1] + 0.6, 0.4)
  const Z2 = homeZoom * 1.9

  // beat 3: the backyard's focal group (bar, patio, fire pit, the long table), a gentle 12° orbit
  const patio = site.zones.find((z) => z.kind === 'patio')
  // the bar counts twice: it is where the crowd stands
  const pts: [number, number][] = [[site.drinks.x, site.drinks.y], [site.drinks.x, site.drinks.y]]
  if (patio) {
    pts.push([patio.x + patio.w / 2, patio.y + patio.d / 2])
    // the fire pit sits on the lawn just beyond the patio (shop/decorPlan.ts)
    pts.push([patio.x + patio.w / 2, patio.y + patio.d <= 0.3 ? patio.y - 1.6 : patio.y + patio.d + 1.6])
  }
  const long = tablesOf(site).find((t) => t.kind === 'long')
  if (long) pts.push([long.x, long.y])
  const fx = pts.reduce((a, p) => a + p[0], 0) / pts.length
  const fy = pts.reduce((a, p) => a + p[1], 0) / pts.length
  let focal = W(fx, fy, 0.5)
  let Z3 = homeZoom * 1.65
  if (dj) {
    // a DJ set: the booth and the packed floor round it, set above the events card, framed at the orbit's middle
    const [bx, bz] = toWorld(layout, dj.x, dj.y)
    const azMid = homeAz + D(8)
    const fit = frameBox(ringBox(bx, bz, DJ_FRAME_R, azMid, POL_YARD), azMid, POL_YARD, w, h, DJ_BAND)
    focal = fit.target
    Z3 = fit.zoom
  }

  // beat 4: the reaper, from in front of it
  const reaper = W(attraction.x, attraction.y, 1.0)
  let azR = Math.atan2(Math.sin(attraction.yaw), Math.cos(attraction.yaw))
  azR = THREE.MathUtils.clamp(azR, homeAz - D(55), homeAz + D(55))
  const Z4 = homeZoom * 3.8
  // or the host's own scare, where it startled the most guests in the rehearsal
  const host = scare ? scareShot(layout, scare, homeZoom, homeAz, w, h) : null

  // beat 5: the whole house large in the lower half between the letterbox bars; the end titles sit above it
  const heroFit = frameBox(extents(layout, AZ_HERO, POL_HERO, 'house'), AZ_HERO, POL_HERO, w, h, { x0: 0.22, x1: 0.78, y0: 0.41, y1: 0.87 })
  const hero: Shot = { target: heroFit.target.clone(), az: AZ_HERO, pol: POL_HERO, zoom: heroFit.zoom }

  const beatShot = [
    // arrive
    (t: number, o: Shot) => {
      const k = ss((t - BEATS.arrive[0]) / (BEATS.arrive[1] - BEATS.arrive[0]))
      route.at(lerp(sA, sB, k), o.target, 0.5)
      o.az = azArrive
      // low at the gate, and a slow push the whole walk in
      o.pol = POL_ARRIVE + D(1.5) - D(2.5) * k
      o.zoom = Z1 * (0.9 + 0.16 * k)
      return o
    },
    // inside
    (t: number, o: Shot) => {
      const k = ss((t - BEATS.inside[0]) / (BEATS.inside[1] - BEATS.inside[0]))
      o.target.lerpVectors(front, back, k)
      o.az = homeAz - D(4) + D(6) * k
      o.pol = POL_INSIDE
      o.zoom = Z2
      return o
    },
    // backyard
    (t: number, o: Shot) => {
      const k = ss((t - BEATS.backyard[0]) / (BEATS.backyard[1] - BEATS.backyard[0]))
      o.target.copy(focal)
      o.az = homeAz + D(2) + D(12) * k
      o.pol = POL_YARD
      o.zoom = Z3 * (1 + 0.04 * k)
      return o
    },
    // scare: a slow push on the reaper (or the host's scare) after the snap
    (t: number, o: Shot) => {
      const k = ss((t - BEATS.scare[0]) / (BEATS.scare[1] - BEATS.scare[0]))
      if (host) {
        o.target.copy(host.target)
        o.az = host.az + D(3) * k
        o.pol = host.pol - D(2) * k
        o.zoom = host.zoom * (1 + 0.18 * k)
        return o
      }
      o.target.copy(reaper)
      o.az = azR + D(5) * k
      // the push is harder and the camera lifts a touch, so the reaper grows under it
      o.pol = POL_SCARE - D(2) * k
      o.zoom = Z4 * (1 + 0.18 * k)
      return o
    },
    // night: a last slow pull-back and rise that lands on the hero frame as the titles finish
    (t: number, o: Shot) => {
      const k = ss((t - BEATS.night[0]) / (BEATS.night[1] - BEATS.night[0]))
      copyShot(o, hero)
      o.az = AZ_HERO + D(2.5) * (k - 1)
      o.pol = POL_HERO + D(1.5) * (1 - k)
      o.zoom = hero.zoom * (1.1 - 0.1 * k)
      return o
    },
  ]
  const starts = [BEATS.arrive[0], BEATS.inside[0], BEATS.backyard[0], BEATS.scare[0], BEATS.night[0]]
  /** how long each beat eases in from where the last one ended; 0 = the cut */
  const blendIn = [1.5, 1.7, 2.2, 0, 2.6]

  const prevEnd = shot()
  const own = shot()
  const tmp = shot()
  return {
    route: routePlan,
    hero,
    at(t, from, out) {
      let i = 0
      while (i < starts.length - 1 && t >= starts[i + 1]) i++
      beatShot[i](t, own)
      const b = blendIn[i]
      const k = b > 0 ? ss((t - starts[i]) / b) : 1
      if (k >= 1) return copyShot(out, own)
      // where the previous beat ended (or where the camera was when the take began)
      if (i === 0) copyShot(prevEnd, from)
      else beatShot[i - 1](starts[i], prevEnd)
      mix(tmp, prevEnd, own, k)
      return copyShot(out, tmp)
    },
  }
}
