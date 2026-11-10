// Pure plan-space geometry shared by compile, ops and the editor view.
// Plan rooms are rectangles on wall CENTRE lines; walls are the merged runs of room sides on a line.
import type { HousePlan, PlanOpening, PlanRoom, Side } from '../layout/plan'
import { opposite } from '../layout/plan'
import { WALL_DEFAULTS } from '../layout/types'

export const HALF = WALL_DEFAULTS.thickness / 2
/** narrowest room the editor and compile accept, centre line to centre line */
export const MIN_ROOM = 1.2
/** an opening stays this far from the centre line of the walls at either end of its span */
export const OPENING_MARGIN = 0.2
export const SNAP = 0.1
export const EPS = 0.005

export const near = (a: number, b: number) => Math.abs(a - b) < EPS
export const snap = (v: number) => Math.round(v / SNAP) * SNAP
export const round = (v: number) => Math.round(v * 1e4) / 1e4
const fmt = (v: number) => (Math.round(v * 100) / 100).toString()

/** h: a horizontal line y = c running along x; v: a vertical line x = c running along y */
export type Axis = 'h' | 'v'

export const sideAxis = (s: Side): Axis => (s === 'n' || s === 's' ? 'h' : 'v')

/** a room side as a line coordinate `c` and an along-span [s0, s1] */
export const sideLine = (r: PlanRoom, side: Side) => {
  switch (side) {
    case 'n':
      return { axis: 'h' as Axis, c: r.y, s0: r.x, s1: r.x + r.w }
    case 's':
      return { axis: 'h' as Axis, c: r.y + r.d, s0: r.x, s1: r.x + r.w }
    case 'w':
      return { axis: 'v' as Axis, c: r.x, s0: r.y, s1: r.y + r.d }
    case 'e':
      return { axis: 'v' as Axis, c: r.x + r.w, s0: r.y, s1: r.y + r.d }
  }
}

/** for a line, which side letters face it from the minus (north/west) and plus (south/east) side */
export const minusSide = (axis: Axis): Side => (axis === 'h' ? 's' : 'e')
export const plusSide = (axis: Axis): Side => (axis === 'h' ? 'n' : 'w')

export interface PlanSeg {
  id: string
  level: number
  axis: Axis
  c: number
  a: number
  b: number
  exterior: boolean
  /** exterior only: the direction the outside lies in */
  faces: Side | null
  /** rooms north (h) or west (v) of the line along this run */
  minus: string[]
  /** rooms south (h) or east (v) of the line along this run */
  plus: string[]
}

export const levelRooms = (plan: HousePlan, level: number) => plan.rooms.filter((r) => r.level === level)

/**
 * Walls of one storey, derived from the room sides: on every line, split at each room corner, keep the
 * spans some room borders, classify each as interior (rooms both sides) or exterior (one side), and
 * merge contiguous spans of the same class. Exterior walls know which way they face.
 */
export function planSegments(rooms: PlanRoom[], level: number): PlanSeg[] {
  const out: PlanSeg[] = []
  for (const axis of ['h', 'v'] as Axis[]) {
    const ms = minusSide(axis)
    const ps = plusSide(axis)
    const lines: number[] = []
    for (const r of rooms) {
      for (const s of [ms, ps]) {
        const c = sideLine(r, s).c
        if (!lines.some((l) => near(l, c))) lines.push(c)
      }
    }
    lines.sort((p, q) => p - q)
    for (const c of lines) {
      const minus = rooms.filter((r) => near(sideLine(r, ms).c, c))
      const plus = rooms.filter((r) => near(sideLine(r, ps).c, c))
      const pts: number[] = []
      for (const r of [...minus, ...plus]) {
        const l = sideLine(r, ms)
        for (const p of [l.s0, l.s1]) if (!pts.some((q) => near(q, p))) pts.push(p)
      }
      pts.sort((p, q) => p - q)
      let cur: PlanSeg | null = null
      for (let i = 0; i < pts.length - 1; i++) {
        const lo = pts[i]
        const hi = pts[i + 1]
        const mid = (lo + hi) / 2
        const m = minus.filter((r) => covers(sideLine(r, ms), mid))
        const p = plus.filter((r) => covers(sideLine(r, ps), mid))
        if (!m.length && !p.length) {
          cur = null
          continue
        }
        const exterior = !m.length || !p.length
        const faces: Side | null = exterior ? (m.length ? ms : ps) : null
        if (cur && near(cur.b, lo) && cur.exterior === exterior && cur.faces === faces) {
          cur.b = hi
          for (const r of m) if (!cur.minus.includes(r.id)) cur.minus.push(r.id)
          for (const r of p) if (!cur.plus.includes(r.id)) cur.plus.push(r.id)
        } else {
          cur = { id: '', level, axis, c, a: lo, b: hi, exterior, faces, minus: m.map((r) => r.id), plus: p.map((r) => r.id) }
          out.push(cur)
        }
      }
    }
  }
  for (const s of out) s.id = `${s.level}-${s.axis}-${fmt(s.c)}-${fmt(s.a)}-${fmt(s.b)}`
  return out
}

const covers = (l: { s0: number; s1: number }, u: number) => u > l.s0 + EPS && u < l.s1 - EPS

/** the absolute position of an opening: its owner side's line and the centre along it */
export const openingAbs = (r: PlanRoom, o: PlanOpening) => {
  const l = sideLine(r, o.side)
  return { ...l, u: l.s0 + o.t * (l.s1 - l.s0) }
}

/**
 * Where an opening's centre may sit along its line: inside the owner's side, and for interior openings
 * inside the span the `to` room shares, OPENING_MARGIN clear of the walls at each end. Null when the
 * opening cannot fit (or the `to` room does not share that line).
 */
export function openingRange(rooms: PlanRoom[], o: PlanOpening): { lo: number; hi: number } | null {
  const owner = rooms.find((r) => r.id === o.room)
  if (!owner) return null
  const l = sideLine(owner, o.side)
  let a = l.s0
  let b = l.s1
  if (o.to !== 'outside') {
    const to = rooms.find((r) => r.id === o.to)
    if (!to || to.level !== owner.level) return null
    const t = sideLine(to, opposite(o.side))
    if (!near(t.c, l.c)) return null
    a = Math.max(a, t.s0)
    b = Math.min(b, t.s1)
  }
  const lo = a + OPENING_MARGIN + o.width / 2
  const hi = b - OPENING_MARGIN - o.width / 2
  return lo <= hi + EPS ? { lo, hi: Math.max(lo, hi) } : null
}

/** plan-space offset that puts the ground footprint's min corner at (0, 0) of the Layout */
export function planOffset(plan: HousePlan): { ox: number; oy: number; minX: number; minY: number; maxX: number; maxY: number } {
  const ground = levelRooms(plan, 0)
  const rs = ground.length ? ground : plan.rooms
  if (!rs.length) return { ox: HALF, oy: HALF, minX: 0, minY: 0, maxX: 0, maxY: 0 }
  const minX = Math.min(...rs.map((r) => r.x))
  const minY = Math.min(...rs.map((r) => r.y))
  const maxX = Math.max(...rs.map((r) => r.x + r.w))
  const maxY = Math.max(...rs.map((r) => r.y + r.d))
  return { ox: HALF - minX, oy: HALF - minY, minX, minY, maxX, maxY }
}

export const rectsOverlap = (p: PlanRoom, q: PlanRoom) =>
  p.x < q.x + q.w - EPS && p.x + p.w > q.x + EPS && p.y < q.y + q.d - EPS && p.y + p.d > q.y + EPS
