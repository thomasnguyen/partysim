// A vision model's reading of a floor plan picture (rooms and openings in image pixels) -> a draft HousePlan.
//
// Pure: no DOM, no store. The reader names the rooms and says roughly where they are; the picture's ink says
// exactly where the walls and doors are. The steps, in order:
// 1. stretch the reading onto the drawing's walls (small models box the rooms over the whole picture);
// 2. the rooms as the drawing encloses them (drawnRooms.ts), each named by the reader room that fits it best,
//    with the drawing's doors; when the walls cannot be read from the ink, the reader's own rectangles;
// 3. turn the picture (in quarter turns) so the front door faces down, the plan model's south;
// 4. without the drawing's rooms: cluster the reading's edges into wall lines, snapped onto the dark wall bands;
// 5. take the scale from the room size labels against the rectangles (wall thickness measured, not assumed),
//    else the printed total area, else the model's estimate;
// 6. to metres with the ground floor's top-left wall corner at plan (0, 0), so the picture lines up under the
//    editor by construction (Underlay.originPx / pxPerMeter);
// 7. make the rooms tile: overlaps split, slivers absorbed, enclosed gaps filled;
// 8. openings re-attached by geometry, fitted to their walls; exactly one front and one back door;
//    every room reachable; then compile, and whatever is still fatal becomes a doubt.
import type { RawOpening, RawPlanRead, RawRoom } from '../../convex/planReaderPrompt'
import type { HousePlan, PlanOpening, PlanRoom, Side } from '../layout/plan'
import { HOUSE_PLAN_VERSION, SITE_DEFAULTS } from '../layout/plan'
import type { RoomKind } from '../layout/types'
import { compilePlan } from './compile'
import { inkAlong, inkBox, roomsFromDrawing, wallIn, type Mask, type Rect } from './drawnRooms'
import { MIN_ROOM, sideLine } from './geom'

/** RGBA pixels of the exact image the model read */
interface Pixels {
  width: number
  height: number
  data: Uint8ClampedArray
}

interface Draft {
  plan: HousePlan
  /** clockwise quarter turns applied to the picture so the front door faces down */
  turns: number
  /** in the turned picture's pixels (the size the model read) */
  pxPerMeter: number
  originPx: { x: number; y: number }
  doubts: string[]
}

/** a typical house's long side, for a picture nobody has measured */
const GUESS_HOUSE_M = 14
const r2 = (v: number) => Math.round(v * 100) / 100

/* ---------- pixels ---------- */

const maskOf = (p: Pixels): Mask => {
  const n = p.width * p.height
  const dark = new Uint8Array(n)
  for (let i = 0; i < n; i++) {
    const lum = 0.299 * p.data[i * 4] + 0.587 * p.data[i * 4 + 1] + 0.114 * p.data[i * 4 + 2]
    // transparent pixels (a PNG with no background) count as paper
    dark[i] = p.data[i * 4 + 3] > 128 && lum < 110 ? 1 : 0
  }
  return { w: p.width, h: p.height, dark }
}

/** one clockwise quarter turn: (x, y) in a w x h picture -> (h - y, x) in an h x w one */
const turnMask = (m: Mask): Mask => {
  const out = new Uint8Array(m.w * m.h)
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) out[x * m.h + (m.h - 1 - y)] = m.dark[y * m.w + x]
  return { w: m.h, h: m.w, dark: out }
}

/**
 * Where the drawing sits when nobody has read it: the bounding box of rows and columns that carry real ink,
 * sized as a typical house. Used for the tracing paper when the reader is off or fails.
 */
export function guessUnderlay(p: Pixels): { pxPerMeter: number; originPx: { x: number; y: number } } {
  const { x0, x1, y0, y1 } = inkBox(maskOf(p))
  const long = Math.max(x1 - x0, y1 - y0, 1)
  return { pxPerMeter: long / GUESS_HOUSE_M, originPx: { x: x0, y: y0 } }
}

/* ---------- turning the reading ---------- */

const TURN_SIDE: Record<Side, Side> = { n: 'e', e: 's', s: 'w', w: 'n' }

/** the reading as seen after one clockwise quarter turn of a w x h picture */
const turnRead = (rooms: RawRoom[], openings: RawOpening[], h: number) => ({
  rooms: rooms.map((r) => ({ ...r, x0: h - r.y1, x1: h - r.y0, y0: r.x0, y1: r.x1, label_w_m: r.label_d_m, label_d_m: r.label_w_m })),
  openings: openings.map((o) => ({ ...o, side: TURN_SIDE[o.side], at: o.side === 'n' || o.side === 's' ? o.at : h - o.at })),
})

/** after one clockwise quarter turn, which rectangle edge each edge has become */
const TURN_EDGE: Record<string, string> = { y1: 'x0', y0: 'x1', x0: 'y0', x1: 'y1' }

/** quarter turns that bring a door on `side` (facing outward) to the bottom */
const turnsFor = (side: Side) => ({ s: 0, w: 3, n: 2, e: 1 })[side]

/* ---------- wall lines ---------- */

interface Edge {
  room: number
  /** which rectangle field this edge is */
  key: 'x0' | 'x1' | 'y0' | 'y1'
  c: number
  a: number
  b: number
}

/** group edges whose coordinates are within tol into one line (weighted by length) */
function clusterEdges(edges: Edge[], tol: number): Edge[][] {
  const sorted = [...edges].sort((p, q) => p.c - q.c)
  const groups: Edge[][] = []
  for (const e of sorted) {
    const g = groups[groups.length - 1]
    const mean = g ? g.reduce((s, q) => s + q.c * (q.b - q.a), 0) / Math.max(1e-6, g.reduce((s, q) => s + (q.b - q.a), 0)) : 0
    if (g && e.c - mean <= tol) g.push(e)
    else groups.push([e])
  }
  return groups
}

/**
 * The dark band a wall line sits on: within `reach` of c, the runs of columns (or rows) mostly inked along the
 * line's spans. A wall is thick and long, a door leaf or a sofa edge thin or short, so the run with the most
 * ink wins, nearer ones a little ahead. Returns its centre and width, or null when no wall-like band is there
 * (the line keeps the model's coordinate).
 */
function bandAt(m: Mask, vertical: boolean, c: number, spans: [number, number][], reach: number): { c: number; width: number } | null {
  const lo = Math.max(0, Math.floor(c - reach))
  const hi = Math.min((vertical ? m.w : m.h) - 1, Math.ceil(c + reach))
  if (hi <= lo) return null
  const lim = vertical ? m.h : m.w
  const score = new Float32Array(hi - lo + 1)
  for (let i = lo; i <= hi; i++) {
    let ink = 0
    let n = 0
    for (const [a, b] of spans) {
      // skip the ends, where the crossing walls are dark anyway
      const pad = (b - a) * 0.08
      for (let t = Math.max(0, Math.round(a + pad)); t <= Math.min(lim - 1, Math.round(b - pad)); t++) {
        ink += vertical ? m.dark[t * m.w + i] : m.dark[i * m.w + t]
        n++
      }
    }
    score[i - lo] = n ? ink / n : 0
  }
  // a wall with a door and a window in it is still mostly ink; a line of text is not
  let pick: { c: number; width: number } | null = null
  let pickValue = 0
  for (let i = lo; i <= hi; i++) {
    if (score[i - lo] < 0.35) continue
    let j = i
    let mass = 0
    while (j <= hi && score[j - lo] >= 0.35) mass += score[j++ - lo]
    const a = i
    const b = j - 1
    i = j
    // a run cut off by the search window may be a different wall's edge
    if (a === lo || b === hi) continue
    const centre = (a + b) / 2
    const value = mass * (1 - (0.4 * Math.abs(centre - c)) / reach)
    if (value > pickValue) {
      pickValue = value
      pick = { c: centre, width: b - a + 1 }
    }
  }
  return pick
}

/** cluster every level's room edges into lines and snap each line onto its wall band; returns band widths */
function snapToWalls(rooms: (RawRoom & Rect)[], m: Mask, tol: number, reach: number): Map<string, number> {
  const widths = new Map<string, number>()
  const levels = [...new Set(rooms.map((r) => r.level))]
  for (const lv of levels) {
    for (const vertical of [true, false]) {
      const edges: Edge[] = []
      rooms.forEach((r, i) => {
        if (r.level !== lv) return
        if (vertical) {
          edges.push({ room: i, key: 'x0', c: r.x0, a: r.y0, b: r.y1 }, { room: i, key: 'x1', c: r.x1, a: r.y0, b: r.y1 })
        } else {
          edges.push({ room: i, key: 'y0', c: r.y0, a: r.x0, b: r.x1 }, { room: i, key: 'y1', c: r.y1, a: r.x0, b: r.x1 })
        }
      })
      for (const g of clusterEdges(edges, tol)) {
        const len = g.reduce((s, e) => s + (e.b - e.a), 0)
        let c = g.reduce((s, e) => s + e.c * (e.b - e.a), 0) / Math.max(1e-6, len)
        const band = bandAt(m, vertical, c, g.map((e) => [e.a, e.b]), reach)
        if (band) c = band.c
        for (const e of g) {
          rooms[e.room][e.key] = c
          if (band) widths.set(`${e.room}:${e.key}`, band.width)
        }
      }
    }
  }
  return widths
}

/* ---------- the reading onto the drawing ---------- */

/** a per-axis stretch: v -> p0 + (v - u0) * k */
interface Stretch {
  u0: number
  p0: number
  k: number
}
const along = (s: Stretch, v: number) => s.p0 + (v - s.u0) * s.k

/** how well the rectangles' sides lie on drawn walls once stretched: inked length over total length */
function wallScore(rooms: Rect[], m: Mask, sx: Stretch, sy: Stretch): number {
  let ink = 0
  let len = 0
  for (const r of rooms) {
    const x0 = along(sx, r.x0)
    const x1 = along(sx, r.x1)
    const y0 = along(sy, r.y0)
    const y1 = along(sy, r.y1)
    const w = x1 - x0
    const h = y1 - y0
    ink += h * (inkAlong(m, true, x0, y0, y1) + inkAlong(m, true, x1, y0, y1)) + w * (inkAlong(m, false, y0, x0, x1) + inkAlong(m, false, y1, x0, x1))
    len += 2 * (w + h)
  }
  return len ? ink / len : 0
}

/**
 * Small vision models box the rooms in the right order and proportion but often stretched over the whole picture,
 * the margins and title included. Find the stretch per axis that lays the rectangles' sides on the drawn walls:
 * the reading as it is, and the reading's outline fitted inside the drawing's outer walls, each nudged to where the
 * most of its sides sit on ink. The reading moves only when that is clearly better, so a careful reading is kept.
 */
function fitToDrawing(rooms: Rect[], m: Mask): { sx: Stretch; sy: Stretch } {
  const ux0 = Math.min(...rooms.map((r) => r.x0))
  const ux1 = Math.max(...rooms.map((r) => r.x1))
  const uy0 = Math.min(...rooms.map((r) => r.y0))
  const uy1 = Math.max(...rooms.map((r) => r.y1))
  const same = { sx: { u0: ux0, p0: ux0, k: 1 }, sy: { u0: uy0, p0: uy0, k: 1 } }
  if (ux1 - ux0 < 8 || uy1 - uy0 < 8) return same
  const box = inkBox(m)
  if (box.x1 - box.x0 < 8 || box.y1 - box.y0 < 8) return same
  // the reading's outline runs along the middle of the outer walls: half a wall in from the ink's edge
  const hw = (vertical: boolean, from: number, dir: 1 | -1) => wallIn(m, vertical, from, dir, vertical ? box.y0 : box.x0, vertical ? box.y1 : box.x1) / 2
  const inside = {
    x0: box.x0 + hw(true, box.x0, 1),
    x1: box.x1 - hw(true, box.x1, -1),
    y0: box.y0 + hw(false, box.y0, 1),
    y1: box.y1 - hw(false, box.y1, -1),
  }
  const stretch = (u0: number, u1: number, p0: number, p1: number): Stretch => ({ u0, p0, k: (p1 - p0) / (u1 - u0) })
  const fitted = { sx: stretch(ux0, ux1, inside.x0, inside.x1), sy: stretch(uy0, uy1, inside.y0, inside.y1) }

  /** move each end of one axis's outline a few px at a time, keeping whatever lays more sides on walls */
  const nudge = (fit: { sx: Stretch; sy: Stretch }) => {
    let best = { ...fit, score: wallScore(rooms, m, fit.sx, fit.sy) }
    for (const axis of ['sx', 'sy', 'sx', 'sy'] as const) {
      const [u0, u1] = axis === 'sx' ? [ux0, ux1] : [uy0, uy1]
      const s = best[axis]
      const p0 = along(s, u0)
      const p1 = along(s, u1)
      const reach = Math.max(6, 0.05 * (p1 - p0))
      for (const [range, step] of [
        [reach, Math.max(1, reach / 12)],
        [3, 1],
      ]) {
        const c0 = along(best[axis], u0)
        const c1 = along(best[axis], u1)
        for (let d0 = -range; d0 <= range; d0 += step) {
          for (let d1 = -range; d1 <= range; d1 += step) {
            if (c1 + d1 - (c0 + d0) < 8) continue
            const trial = { ...best, [axis]: stretch(u0, u1, c0 + d0, c1 + d1) }
            const score = wallScore(rooms, m, trial.sx, trial.sy)
            if (score > best.score + 1e-6) best = { ...trial, score }
          }
        }
      }
    }
    return best
  }
  const kept = nudge(same)
  const moved = nudge(fitted)
  return moved.score > kept.score + 0.05 ? moved : kept
}

/** the reading stretched onto the drawing: rooms, and where along its wall each opening sits */
function stretchRead(rooms: (RawRoom & Rect)[], openings: RawOpening[], sx: Stretch, sy: Stretch) {
  return {
    rooms: rooms.map((r) => ({ ...r, x0: along(sx, r.x0), x1: along(sx, r.x1), y0: along(sy, r.y0), y1: along(sy, r.y1) })),
    openings: openings.map((o) => {
      const s = o.side === 'n' || o.side === 's' ? sx : sy
      return { ...o, at: along(s, o.at), width: o.width * s.k }
    }),
  }
}

/* ---------- scale ---------- */

/** "12'4\" x 10'", "3.76 x 3.05m", "376cm x 305cm" -> metres in printed order, or null */
function parseSizeLabel(label: string): [number, number] | null {
  const parts = label
    .replace(/[’′]/g, "'")
    .replace(/[”″]/g, '"')
    .split(/\s*(?:x|×|X|by)\s*/)
    .filter(Boolean)
  if (parts.length < 2) return null
  const one = (s: string): number | null => {
    const ft = s.match(/(\d+(?:\.\d+)?)\s*(?:'|ft)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in)?)?/)
    if (ft) return Number(ft[1]) * 0.3048 + (ft[2] ? Number(ft[2]) * 0.0254 : 0)
    const n = s.match(/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?/)
    if (!n) return null
    const v = Number(n[1].replace(',', '.'))
    if (n[2] === 'mm' || (!n[2] && v > 300)) return v / 1000
    if (n[2] === 'cm' || (!n[2] && v > 30)) return v / 100
    return v
  }
  const a = one(parts[0])
  const b = one(parts[1])
  return a && b && a > 0.5 && b > 0.5 && a < 40 && b < 40 ? [a, b] : null
}

/** "1,450 sq ft" / "135 m²" -> square metres */
const areaOf = (text: string): number | null => {
  const m = text.match(/([\d][\d,.]*)\s*(m²|m2|sq\.?\s*m\b|sq\.?\s*metres|sq\.?\s*meters|square met|sq\.?\s*f(?:ee|oo)?t|ft²|ft2|square f)/i)
  if (!m) return null
  const n = Number(m[1].replace(/,/g, ''))
  if (!Number.isFinite(n) || n <= 0) return null
  return /f/i.test(m[2]) ? n * 0.0929 : n
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : NaN
}

interface Scale {
  ppm: number
  source: 'label' | 'area' | 'estimated'
  basis: string
  /** rooms whose label disagrees with the drawing */
  odd: string[]
}

/**
 * Labels give the inside size, wall face to wall face; the rectangles run wall centre to centre. So
 * centre px = ppm * label + half of each bounding wall's drawn width (measured from the bands when snapped).
 */
function scaleOf(rooms: (RawRoom & Rect)[], widths: Map<string, number>, raw: RawPlanRead, fallbackPpm: number): Scale {
  const per: { name: string; label: string; ppm: number }[] = []
  rooms.forEach((r, i) => {
    if (r.level !== 0 && rooms.some((q) => q.level === 0 && q.label)) return
    const parsed = parseSizeLabel(r.label) ?? (r.label_w_m && r.label_d_m ? ([r.label_w_m, r.label_d_m] as [number, number]) : null)
    if (!parsed) return
    const wallX = ((widths.get(`${i}:x0`) ?? 0) + (widths.get(`${i}:x1`) ?? 0)) / 2
    const wallY = ((widths.get(`${i}:y0`) ?? 0) + (widths.get(`${i}:y1`) ?? 0)) / 2
    const pw = r.x1 - r.x0 - wallX
    const pd = r.y1 - r.y0 - wallY
    if (pw <= 0 || pd <= 0) return
    // which printed number runs across the picture: the pairing whose two scales agree
    const [a, b] = parsed
    const straight = [pw / a, pd / b]
    const swapped = [pw / b, pd / a]
    const spread = (p: number[]) => Math.abs(p[0] - p[1]) / (p[0] + p[1])
    const pick = spread(straight) <= spread(swapped) ? straight : swapped
    if (spread(pick) > 0.15) return // the label is not this rectangle's (an L-shaped room, a misread)
    per.push({ name: r.name, label: r.label, ppm: (pick[0] + pick[1]) / 2 })
  })
  if (per.length) {
    const ppm = median(per.map((p) => p.ppm))
    const odd = per.filter((p) => Math.abs(p.ppm - ppm) / ppm > 0.12).map((p) => p.name)
    const used = per.filter((p) => !odd.includes(p.name))
    const names = used.slice(0, 3).map((p) => `${p.name} ${p.label}`)
    return { ppm, source: 'label', basis: `Read from ${used.length} room size label${used.length === 1 ? '' : 's'} (${names.join(', ')}${used.length > 3 ? ', ...' : ''})`, odd }
  }
  const area = areaOf(raw.area_text)
  const ground = rooms.filter((r) => r.level === 0)
  if (area && ground.length) {
    // a printed area counts floor, wall face to wall face: take the measured walls off each rectangle
    const px2 = ground.reduce((s, r) => {
      const i = rooms.indexOf(r)
      const wx = ((widths.get(`${i}:x0`) ?? 0) + (widths.get(`${i}:x1`) ?? 0)) / 2
      const wy = ((widths.get(`${i}:y0`) ?? 0) + (widths.get(`${i}:y1`) ?? 0)) / 2
      return s + Math.max(0, r.x1 - r.x0 - wx) * Math.max(0, r.y1 - r.y0 - wy)
    }, 0)
    // ink can swallow every room (a tiny or solid-dark picture): no floor left to measure, so use the next source
    if (px2 > 0) return { ppm: Math.sqrt(px2 / area), source: 'area', basis: `From the printed total area (${raw.area_text})`, odd: [] }
  }
  if (raw.scale.px_per_meter && raw.scale.px_per_meter > 0) return { ppm: raw.scale.px_per_meter, source: 'estimated', basis: `Estimated by the reader: ${raw.scale.basis || 'typical room sizes'}`, odd: [] }
  return { ppm: fallbackPpm, source: 'estimated', basis: 'Guessed from the size of the drawing (no labels)', odd: [] }
}

/* ---------- tiling in metres ---------- */

interface MRoom {
  id: string
  name: string
  kind: RoomKind
  level: number
  x0: number
  y0: number
  x1: number
  y1: number
  label: string
  /** raw room ids folded into this one */
  from: string[]
}

const EPS = 0.005
const overlaps = (p: MRoom, q: MRoom) => p.level === q.level && p.x0 < q.x1 - EPS && p.x1 > q.x0 + EPS && p.y0 < q.y1 - EPS && p.y1 > q.y0 + EPS

/** snap coordinates within tol of each other to one value (per level, per axis) */
function unifyLines(rooms: MRoom[], tol: number) {
  for (const lv of new Set(rooms.map((r) => r.level))) {
    for (const keys of [['x0', 'x1'] as const, ['y0', 'y1'] as const]) {
      const refs: { r: MRoom; k: 'x0' | 'x1' | 'y0' | 'y1' }[] = []
      for (const r of rooms) if (r.level === lv) for (const k of keys) refs.push({ r, k })
      refs.sort((p, q) => p.r[p.k] - q.r[q.k])
      let group: typeof refs = []
      const flush = () => {
        if (!group.length) return
        const c = r2(group.reduce((s, g) => s + g.r[g.k], 0) / group.length)
        for (const g of group) g.r[g.k] = c
        group = []
      }
      for (const ref of refs) {
        if (group.length && ref.r[ref.k] - group[0].r[group[0].k] > tol) flush()
        group.push(ref)
      }
      flush()
    }
  }
}

/** two rooms that overlap give up the overlap at its middle, along the thinner direction */
function splitOverlaps(rooms: MRoom[]): boolean {
  let changed = false
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      const a = rooms[i]
      const b = rooms[j]
      if (!overlaps(a, b)) continue
      changed = true
      const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)
      const oy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0)
      // one inside the other: the inner one is a closet or a mislabel; fold it into the outer
      const inside = (p: MRoom, q: MRoom) => p.x0 >= q.x0 - EPS && p.x1 <= q.x1 + EPS && p.y0 >= q.y0 - EPS && p.y1 <= q.y1 + EPS
      if (inside(a, b) || inside(b, a)) {
        const [inner, outer] = inside(a, b) ? [a, b] : [b, a]
        outer.from.push(...inner.from)
        rooms.splice(rooms.indexOf(inner), 1)
        return true
      }
      if (ox < oy) {
        const m = r2((Math.max(a.x0, b.x0) + Math.min(a.x1, b.x1)) / 2)
        const [l, r] = a.x0 + a.x1 < b.x0 + b.x1 ? [a, b] : [b, a]
        l.x1 = m
        r.x0 = m
      } else {
        const m = r2((Math.max(a.y0, b.y0) + Math.min(a.y1, b.y1)) / 2)
        const [t, u] = a.y0 + a.y1 < b.y0 + b.y1 ? [a, b] : [b, a]
        t.y1 = m
        u.y0 = m
      }
    }
  }
  return changed
}

/** a room narrower than the editor allows joins the neighbour it shares a whole side with */
function absorbSlivers(rooms: MRoom[]): string[] {
  const notes: string[] = []
  for (let guard = 0; guard < 20; guard++) {
    const thin = rooms.find((r) => Math.min(r.x1 - r.x0, r.y1 - r.y0) < MIN_ROOM - EPS)
    if (!thin) break
    const host = rooms
      .filter((q) => q !== thin && q.level === thin.level)
      .filter(
        (q) =>
          (Math.abs(q.y0 - thin.y0) < EPS && Math.abs(q.y1 - thin.y1) < EPS && (Math.abs(q.x1 - thin.x0) < EPS || Math.abs(q.x0 - thin.x1) < EPS)) ||
          (Math.abs(q.x0 - thin.x0) < EPS && Math.abs(q.x1 - thin.x1) < EPS && (Math.abs(q.y1 - thin.y0) < EPS || Math.abs(q.y0 - thin.y1) < EPS)),
      )
      .sort((p, q) => (q.x1 - q.x0) * (q.y1 - q.y0) - (p.x1 - p.x0) * (p.y1 - p.y0))[0]
    if (!host) break
    host.x0 = Math.min(host.x0, thin.x0)
    host.y0 = Math.min(host.y0, thin.y0)
    host.x1 = Math.max(host.x1, thin.x1)
    host.y1 = Math.max(host.y1, thin.y1)
    host.from.push(...thin.from)
    rooms.splice(rooms.indexOf(thin), 1)
    notes.push(`${thin.name} was too narrow to walk into, so it is part of ${host.name} for now.`)
  }
  return notes
}

/** empty space enclosed by rooms (not open to the outside) becomes a room of its own, or joins a neighbour */
function fillHoles(rooms: MRoom[], ids: { next: () => string }): string[] {
  const notes: string[] = []
  for (const lv of new Set(rooms.map((r) => r.level))) {
    const rs = rooms.filter((r) => r.level === lv)
    const xs = [...new Set(rs.flatMap((r) => [r.x0, r.x1]))].sort((a, b) => a - b)
    const ys = [...new Set(rs.flatMap((r) => [r.y0, r.y1]))].sort((a, b) => a - b)
    const nx = xs.length - 1
    const ny = ys.length - 1
    if (nx < 1 || ny < 1) continue
    const covered = (i: number, j: number) => {
      const cx = (xs[i] + xs[i + 1]) / 2
      const cy = (ys[j] + ys[j + 1]) / 2
      return rs.some((r) => cx > r.x0 && cx < r.x1 && cy > r.y0 && cy < r.y1)
    }
    // 0 room, 1 outside, 2 hole. Each empty region is a hole when it is enclosed, or when it reaches the
    // outside only through a narrow mouth far shallower than it is deep (a hall the reader left out), not a
    // real notch in the footprint like an L-shaped house's missing corner
    const cell = new Uint8Array(nx * ny)
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cell[j * nx + i] = covered(i, j) ? 0 : 2
    const done = new Uint8Array(nx * ny)
    for (let k0 = 0; k0 < nx * ny; k0++) {
      if (cell[k0] !== 2 || done[k0]) continue
      const region: number[] = []
      const stack = [k0]
      done[k0] = 1
      let mouth = 0
      let area = 0
      while (stack.length) {
        const k = stack.pop()!
        region.push(k)
        const i = k % nx
        const j = (k - i) / nx
        const cw = xs[i + 1] - xs[i]
        const ch = ys[j + 1] - ys[j]
        area += cw * ch
        if (i === 0) mouth += ch
        if (i === nx - 1) mouth += ch
        if (j === 0) mouth += cw
        if (j === ny - 1) mouth += cw
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const a = i + di
          const b = j + dj
          if (a < 0 || b < 0 || a >= nx || b >= ny || cell[b * nx + a] !== 2 || done[b * nx + a]) continue
          done[b * nx + a] = 1
          stack.push(b * nx + a)
        }
      }
      const enclosed = mouth === 0 || (mouth < 2.5 && area / mouth > 2.5)
      if (!enclosed) for (const k of region) cell[k] = 1
    }
    // greedy rectangles over the hole cells
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        if (cell[j * nx + i] !== 2) continue
        let i1 = i
        while (i1 + 1 < nx && cell[j * nx + i1 + 1] === 2) i1++
        let j1 = j
        const rowFull = (b: number) => {
          for (let a = i; a <= i1; a++) if (cell[b * nx + a] !== 2) return false
          return true
        }
        while (j1 + 1 < ny && rowFull(j1 + 1)) j1++
        for (let b = j; b <= j1; b++) for (let a = i; a <= i1; a++) cell[b * nx + a] = 0
        const hole: MRoom = { id: ids.next(), name: 'Unlabelled space', kind: 'other', level: lv, x0: xs[i], y0: ys[j], x1: xs[i1 + 1], y1: ys[j1 + 1], label: '', from: [] }
        if (Math.min(hole.x1 - hole.x0, hole.y1 - hole.y0) < MIN_ROOM) {
          // a strip between rooms the reader drew apart: the neighbour sharing its whole side takes it
          const host = rooms.find(
            (q) =>
              q.level === lv &&
              ((Math.abs(q.y0 - hole.y0) < EPS && Math.abs(q.y1 - hole.y1) < EPS && (Math.abs(q.x1 - hole.x0) < EPS || Math.abs(q.x0 - hole.x1) < EPS)) ||
                (Math.abs(q.x0 - hole.x0) < EPS && Math.abs(q.x1 - hole.x1) < EPS && (Math.abs(q.y1 - hole.y0) < EPS || Math.abs(q.y0 - hole.y1) < EPS))),
          )
          if (host) {
            host.x0 = Math.min(host.x0, hole.x0)
            host.y0 = Math.min(host.y0, hole.y0)
            host.x1 = Math.max(host.x1, hole.x1)
            host.y1 = Math.max(host.y1, hole.y1)
            continue
          }
        }
        rooms.push(hole)
        notes.push(`There was a gap between rooms; it is drawn as an unlabelled space of ${r2(hole.x1 - hole.x0)} x ${r2(hole.y1 - hole.y0)} m.`)
      }
    }
  }
  return notes
}

/* ---------- openings ---------- */

const WIDTH_RANGE = { door: [0.7, 1.6], arch: [0.8, 3.2], window: [0.5, 2.6] } as const
/** clear of the walls at either end, a bit more than compile's half wall and validate's 0.3 m */
const END_CLEAR = 0.3

interface Placed {
  o: PlanOpening
  axis: 'h' | 'v'
  c: number
  u: number
}

/** the parts of a room's side with no room of the same level across it */
function exteriorRuns(rooms: PlanRoom[], r: PlanRoom, side: Side): [number, number][] {
  const l = sideLine(r, side)
  const opp: Side = side === 'n' ? 's' : side === 's' ? 'n' : side === 'e' ? 'w' : 'e'
  const covers = rooms
    .filter((q) => q !== r && q.level === r.level)
    .map((q) => sideLine(q, opp))
    .filter((q) => Math.abs(q.c - l.c) < EPS && q.s1 > l.s0 + EPS && q.s0 < l.s1 - EPS)
    .map((q) => [Math.max(l.s0, q.s0), Math.min(l.s1, q.s1)] as [number, number])
    .sort((a, b) => a[0] - b[0])
  const runs: [number, number][] = []
  let u = l.s0
  for (const [a, b] of covers) {
    if (a > u + EPS) runs.push([u, a])
    u = Math.max(u, b)
  }
  if (l.s1 > u + EPS) runs.push([u, l.s1])
  return runs
}

/** the rooms either side of a line at u: minus is north/west of it, plus south/east */
function across(rooms: PlanRoom[], level: number, axis: 'h' | 'v', c: number, u: number) {
  const at = (side: Side) =>
    rooms.find((r) => {
      if (r.level !== level) return false
      const l = sideLine(r, side)
      return Math.abs(l.c - c) < EPS && u > l.s0 + EPS && u < l.s1 - EPS
    })
  return axis === 'h' ? { minus: at('s'), plus: at('n') } : { minus: at('e'), plus: at('w') }
}

/** fit width w around u inside [a, b] with END_CLEAR at both ends; null when it cannot fit at a usable width */
const fitIn = (a: number, b: number, u: number, w: number, min: number): { u: number; w: number } | null => {
  const room = b - a - END_CLEAR * 2
  if (room < min) return null
  const width = Math.min(w, room)
  return { u: Math.min(Math.max(u, a + END_CLEAR + width / 2), b - END_CLEAR - width / 2), w: width }
}

const sideOf = (axis: 'h' | 'v', owner: 'minus' | 'plus'): Side => (axis === 'h' ? (owner === 'minus' ? 's' : 'n') : owner === 'minus' ? 'e' : 'w')

/* ---------- the whole read ---------- */

export function draftFromRead(raw: RawPlanRead, pixels: Pixels): Draft {
  const doubts: string[] = []
  let mask = maskOf(pixels)
  let W = pixels.width
  let H = pixels.height

  // clean the reading: ordered rectangles inside the picture, unique ids, levels 0 and 1 only
  const seen = new Set<string>()
  const idOf = new Map<string, string>()
  let rooms: (RawRoom & Rect)[] = raw.rooms
    .map((r, i) => {
      let id = (r.id || `r${i + 1}`).replace(/[^\w-]/g, '') || `r${i + 1}`
      while (seen.has(id)) id += 'b'
      seen.add(id)
      if (!idOf.has(r.id)) idOf.set(r.id, id)
      const x0 = Math.max(0, Math.min(W, Math.min(r.x0, r.x1)))
      const x1 = Math.max(0, Math.min(W, Math.max(r.x0, r.x1)))
      const y0 = Math.max(0, Math.min(H, Math.min(r.y0, r.y1)))
      const y1 = Math.max(0, Math.min(H, Math.max(r.y0, r.y1)))
      return { ...r, id, x0, x1, y0, y1 }
    })
    .filter((r) => r.x1 - r.x0 > 2 && r.y1 - r.y0 > 2)
  for (const [k, id] of idOf) if (!rooms.some((r) => r.id === id)) idOf.delete(k)
  const levels = [...new Set(rooms.map((r) => r.level))].sort((a, b) => a - b)
  const groundLevel = levels.includes(0) ? 0 : (levels[0] ?? 0)
  rooms = rooms.filter((r) => r.level === groundLevel || r.level === groundLevel + 1).map((r) => ({ ...r, level: r.level - groundLevel }))
  if (levels.some((l) => l > groundLevel + 1)) doubts.push('Only the main floor and the one above it are kept; the other floors on the drawing were left out.')
  let openings: RawOpening[] = raw.openings.filter((o) => idOf.has(o.room)).map((o) => ({ ...o, room: idOf.get(o.room)!, to: o.to === 'outside' ? 'outside' : (idOf.get(o.to) ?? 'outside') }))

  // 1. the reading laid onto the drawing's walls, when the reader boxed the rooms stretched or shifted
  if (rooms.length) {
    const { sx, sy } = fitToDrawing(rooms, mask)
    const s = stretchRead(rooms, openings, sx, sy)
    rooms = s.rooms
    openings = s.openings
  }

  // 2. the rooms as the drawing encloses them, named by the reading, with the drawing's doors
  const guess = scaleOf(rooms, new Map(), raw, guessUnderlay(pixels).pxPerMeter).ppm
  let drawn = roomsFromDrawing(mask, rooms, openings, guess)
  // door widths are judged in metres: once the drawn rooms give a truer scale, judge them again with it
  const truer = drawn && scaleOf(drawn.rooms, drawn.widths, raw, guess)
  if (truer && truer.source === 'label' && Math.abs(truer.ppm - guess) / guess > 0.08) drawn = roomsFromDrawing(mask, rooms, openings, truer.ppm) ?? drawn
  let widths = new Map<string, number>()
  if (drawn) {
    rooms = drawn.rooms
    openings = drawn.openings
    widths = drawn.widths
    doubts.push(...drawn.notes)
  }

  // 3. turn so the front door faces down
  let turns = 0
  const front = openings.find((o) => o.front && rooms.find((r) => r.id === o.room)?.level === 0)
  if (front) {
    turns = turnsFor(front.side)
    for (let k = 0; k < turns; k++) {
      const t = turnRead(rooms, openings, H)
      rooms = t.rooms
      openings = t.openings
      mask = turnMask(mask)
      ;[W, H] = [H, W]
      widths = new Map([...widths].map(([key, v]) => {
        const [i, f] = key.split(':')
        return [`${i}:${TURN_EDGE[f]}`, v]
      }))
    }
    if (turns) doubts.push(`The picture was turned ${turns === 2 ? 'upside down' : 'a quarter turn'} so the front door faces the street.`)
  }

  // 4. without the drawing's rooms: one wall line per shared edge of the reading, snapped onto the drawn wall
  const prelim = scaleOf(rooms, widths, raw, guessUnderlay(pixels).pxPerMeter)
  if (!drawn) widths = snapToWalls(rooms, mask, 0.3 * prelim.ppm, Math.max(6, 0.6 * prelim.ppm))
  // 5. the scale, now from the snapped rectangles and measured walls
  const scale = scaleOf(rooms, widths, raw, prelim.ppm)
  const ppm = scale.ppm
  if (scale.odd.length) doubts.push(`The size label${scale.odd.length > 1 ? 's' : ''} for ${scale.odd.join(', ')} ${scale.odd.length > 1 ? "don't" : "doesn't"} match the drawing; check ${scale.odd.length > 1 ? 'those rooms' : 'that room'}.`)
  // the reader often says so itself
  if (scale.source !== 'label' && !raw.doubts.some((d) => /\bscale\b/i.test(d))) doubts.push(scale.source === 'area' ? 'No room sizes were printed, so the scale comes from the total area.' : 'No sizes were printed, so the scale is a guess; drag a wall to a size you know.')

  // 6. metres, the ground floor's top-left wall corner at plan (0, 0)
  const ground = rooms.filter((r) => r.level === 0)
  const base = ground.length ? ground : rooms
  const ox = Math.min(...base.map((r) => r.x0))
  const oy = Math.min(...base.map((r) => r.y0))
  const upper = rooms.filter((r) => r.level === 1)
  // the floor above is drawn beside the ground floor: lay its top-left corner on the ground floor's
  const ux = upper.length ? Math.min(...upper.map((r) => r.x0)) - ox : 0
  const uy = upper.length ? Math.min(...upper.map((r) => r.y0)) - oy : 0
  if (upper.length) doubts.push('Upstairs is laid over the ground floor by its top-left corner; check that the stairs line up.')
  const m: MRoom[] = rooms.map((r) => {
    const dx = r.level === 1 ? ux : 0
    const dy = r.level === 1 ? uy : 0
    return { id: r.id, name: r.name || 'Room', kind: r.kind, level: r.level, x0: r2((r.x0 - ox - dx) / ppm), y0: r2((r.y0 - oy - dy) / ppm), x1: r2((r.x1 - ox - dx) / ppm), y1: r2((r.y1 - oy - dy) / ppm), label: r.label, from: [r.id] }
  })

  // 7. tile
  unifyLines(m, 0.12)
  for (let pass = 0; pass < 12 && splitOverlaps(m); pass++) unifyLines(m, 0.05)
  doubts.push(...absorbSlivers(m))
  let n = 0
  doubts.push(...fillHoles(m, { next: () => `gap${++n}` }))
  doubts.push(...absorbSlivers(m))
  const merged = new Map<string, string>()
  for (const r of m) for (const f of r.from) merged.set(f, r.id)

  const planRooms: PlanRoom[] = m.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    level: r.level,
    x: r.x0,
    y: r.y0,
    w: r2(r.x1 - r.x0),
    d: r2(r.y1 - r.y0),
    confidence: 'estimated',
    note: r.label ? `Label on the drawing: ${r.label}` : 'Read from the floor plan picture; no size label',
  }))

  // 8. openings, re-attached to whatever room now sits on each side of the wall at that spot
  const placed: Placed[] = []
  let oid = 0
  const place = (o: Omit<PlanOpening, 'id' | 't'>, axis: 'h' | 'v', c: number, u: number) => {
    const owner = planRooms.find((r) => r.id === o.room)!
    const l = sideLine(owner, o.side)
    const op: PlanOpening = { ...o, id: `o${++oid}`, t: Math.round(((u - l.s0) / (l.s1 - l.s0)) * 1e4) / 1e4, width: r2(o.width), confidence: 'estimated' }
    placed.push({ o: op, axis, c, u })
    return op
  }
  for (const o of openings) {
    const rawOwner = rooms.find((r) => r.id === o.room)
    const ownerId = merged.get(o.room)
    const owner = planRooms.find((r) => r.id === ownerId)
    if (!rawOwner || !owner) continue
    const axis: 'h' | 'v' = o.side === 'n' || o.side === 's' ? 'h' : 'v'
    const dx = rawOwner.level === 1 ? ux : 0
    const dy = rawOwner.level === 1 ? uy : 0
    // the line: the owner's matching side (after tiling), the along-coordinate from the reading
    const u = r2(axis === 'h' ? (o.at - ox - dx) / ppm : (o.at - oy - dy) / ppm)
    const c = sideLine(owner, o.side).c
    const { minus, plus } = across(planRooms, owner.level, axis, c, u)
    if (!minus && !plus) continue
    const [lo, hi] = WIDTH_RANGE[o.kind]
    const want = Math.min(hi, Math.max(lo, o.width / ppm))
    if (minus && plus) {
      if (o.kind === 'window') continue
      const own = minus.id === owner.id ? 'minus' : plus.id === owner.id ? 'plus' : 'minus'
      const a = own === 'minus' ? minus : plus
      const b = own === 'minus' ? plus : minus
      const la = sideLine(a, sideOf(axis, own))
      const lb = sideLine(b, sideOf(axis, own === 'minus' ? 'plus' : 'minus'))
      const fit = fitIn(Math.max(la.s0, lb.s0), Math.min(la.s1, lb.s1), u, want, lo)
      if (!fit) continue
      place({ kind: o.kind, room: a.id, side: sideOf(axis, own), to: b.id, width: fit.w }, axis, c, fit.u)
    } else {
      const solo = (minus ?? plus)!
      const side = sideOf(axis, minus ? 'minus' : 'plus')
      const runs = exteriorRuns(planRooms, solo, side)
      const run = runs.find(([a, b]) => u >= a && u <= b) ?? runs.sort((p, q) => Math.min(Math.abs(p[0] - u), Math.abs(p[1] - u)) - Math.min(Math.abs(q[0] - u), Math.abs(q[1] - u)))[0]
      if (!run) continue
      const fit = fitIn(run[0], run[1], u, want, lo)
      if (!fit) continue
      const kind = o.front || o.back ? 'door' : o.kind
      place({ kind, room: solo.id, side, to: 'outside', width: fit.w, ...(o.front ? { front: true } : {}), ...(o.back ? { back: true } : {}) }, axis, c, fit.u)
    }
  }

  // two openings on one wall that overlap: the more important one stays
  const rank = (p: Placed) => (p.o.front || p.o.back ? 3 : p.o.kind === 'door' ? 2 : p.o.kind === 'arch' ? 1 : 0)
  const level = (p: Placed) => planRooms.find((r) => r.id === p.o.room)!.level
  const keep = [...placed].sort((p, q) => rank(q) - rank(p))
  const kept: Placed[] = []
  for (const p of keep) {
    const clash = kept.some((q) => q.axis === p.axis && Math.abs(q.c - p.c) < EPS && level(q) === level(p) && Math.abs(q.u - p.u) < (q.o.width + p.o.width) / 2 + 0.1)
    if (!clash) kept.push(p)
  }

  // exactly one front door and one back door, outside doors on the ground floor
  const outsideDoors = () => kept.filter((p) => p.o.to === 'outside' && p.o.kind !== 'window' && level(p) === 0)
  const roomOf = (p: Placed) => planRooms.find((r) => r.id === p.o.room)!
  const fronts = outsideDoors().filter((p) => p.o.front)
  for (const p of fronts.slice(1)) delete p.o.front
  let frontDoor: Placed | undefined = fronts[0]
  // the side first: a drawn door on the street side is likelier the front than a door from a room the reader named
  const pref = (kinds: RoomKind[], side: Side) => (p: Placed) => (p.o.side === side ? 2 : 0) + (kinds.includes(roomOf(p).kind) ? 1 : 0)
  if (!frontDoor) {
    frontDoor = outsideDoors().filter((p) => !p.o.back && roomOf(p).kind !== 'garage').sort((p, q) => pref(['entry', 'hall', 'living'], 's')(q) - pref(['entry', 'hall', 'living'], 's')(p))[0]
    if (frontDoor) {
      frontDoor.o.front = true
      frontDoor.o.kind = 'door'
      doubts.push(`No front door was marked; the outside door from the ${roomOf(frontDoor).name} is the front door for now.`)
    }
  }
  const addDoor = (kinds: RoomKind[], side: Side, flag: 'front' | 'back', avoid?: Placed) => {
    const candidates = planRooms
      .filter((r) => r.level === 0 && r.kind !== 'garage')
      .flatMap((r) =>
        (['s', 'n', 'e', 'w'] as Side[]).flatMap((s) =>
          exteriorRuns(planRooms, r, s)
            .filter(([a, b]) => b - a >= 0.9 + END_CLEAR * 2)
            .map(([a, b]) => ({ r, s, a, b, score: (kinds.includes(r.kind) ? 4 : 0) + (s === side ? 2 : 0) + (avoid && s === avoid.o.side ? -3 : 0) + (b - a) / 100 })),
        ),
      )
      .sort((p, q) => q.score - p.score)
    const best = candidates[0]
    if (!best) return undefined
    const l = sideLine(best.r, best.s)
    const u = r2((best.a + best.b) / 2)
    const axis: 'h' | 'v' = best.s === 'n' || best.s === 's' ? 'h' : 'v'
    place({ kind: 'door', room: best.r.id, side: best.s, to: 'outside', width: 0.9, [flag]: true }, axis, l.c, u)
    const p = placed[placed.length - 1]
    // a window drawn where the new door goes gives way
    for (let i = kept.length - 1; i >= 0; i--) {
      const q = kept[i]
      if (q.axis === axis && Math.abs(q.c - l.c) < EPS && level(q) === 0 && Math.abs(q.u - u) < (q.o.width + 0.9) / 2 + 0.1) kept.splice(i, 1)
    }
    kept.push(p)
    doubts.push(`No ${flag} door shows on the drawing, so one was added to the ${best.r.name}; move it to where yours is.`)
    return p
  }
  if (!frontDoor) frontDoor = addDoor(['entry', 'hall', 'living'], 's', 'front')
  const backs = outsideDoors().filter((p) => p.o.back && p !== frontDoor)
  for (const p of outsideDoors()) if (p.o.back && p !== backs[0]) delete p.o.back
  if (!backs.length) {
    const back = outsideDoors()
      .filter((p) => p !== frontDoor && roomOf(p).kind !== 'garage')
      .sort((p, q) => pref(['kitchen', 'family', 'living', 'dining'], 'n')(q) - pref(['kitchen', 'family', 'living', 'dining'], 'n')(p))[0]
    if (back) {
      back.o.back = true
      back.o.kind = 'door'
      doubts.push(`No back door was marked; the outside door from the ${roomOf(back).name} is the back door for now.`)
    } else addDoor(['kitchen', 'family', 'living', 'dining'], 'n', 'back', frontDoor)
  }

  // every ground floor room reachable from the front door: add a door where the drawing showed none
  const linked = () => {
    const links = new Map<string, Set<string>>()
    const link = (a: string, b: string) => links.set(a, (links.get(a) ?? new Set()).add(b))
    for (const p of kept) {
      if (p.o.kind === 'window') continue
      const b = p.o.to === 'outside' ? (p.o.front || p.o.back ? 'outside' : null) : p.o.to
      if (!b) continue
      link(p.o.room, b)
      link(b, p.o.room)
    }
    const start = frontDoor?.o.room
    const seenR = new Set(start ? [start, 'outside'] : ['outside'])
    const queue = [...seenR]
    while (queue.length) for (const nb of links.get(queue.shift()!) ?? []) if (!seenR.has(nb)) {
          seenR.add(nb)
          queue.push(nb)
        }
    return seenR
  }
  for (let guard = 0; guard < planRooms.length; guard++) {
    const reach = linked()
    const lost = planRooms.filter((r) => r.level === 0 && r.kind !== 'garage' && !reach.has(r.id))
    if (!lost.length) break
    let added = false
    for (const r of lost) {
      for (const side of ['n', 's', 'e', 'w'] as Side[]) {
        const l = sideLine(r, side)
        const axis: 'h' | 'v' = side === 'n' || side === 's' ? 'h' : 'v'
        const opp: Side = side === 'n' ? 's' : side === 's' ? 'n' : side === 'e' ? 'w' : 'e'
        const nb = planRooms.find((q) => {
          if (q.level !== r.level || !reach.has(q.id)) return false
          const ql = sideLine(q, opp)
          return Math.abs(ql.c - l.c) < EPS && Math.min(l.s1, ql.s1) - Math.max(l.s0, ql.s0) >= 0.8 + END_CLEAR * 2
        })
        if (!nb) continue
        const ql = sideLine(nb, opp)
        const a = Math.max(l.s0, ql.s0)
        const b = Math.min(l.s1, ql.s1)
        const u = r2((a + b) / 2)
        if (kept.some((p) => p.axis === axis && Math.abs(p.c - l.c) < EPS && Math.abs(p.u - u) < (p.o.width + 0.8) / 2 + 0.1)) continue
        place({ kind: 'door', room: r.id, side, to: nb.id, width: 0.8 }, axis, l.c, u)
        kept.push(placed[placed.length - 1])
        doubts.push(`No way into the ${r.name} shows on the drawing, so a door to the ${nb.name} was added; move it if yours is elsewhere.`)
        added = true
        break
      }
      if (added) break
    }
    if (!added) break
  }

  const plan: HousePlan = {
    version: HOUSE_PLAN_VERSION,
    id: 'picture',
    name: 'My house',
    levels: [{ level: 0, name: 'Ground floor' }, ...(planRooms.some((r) => r.level === 1) ? [{ level: 1, name: 'Upstairs' }] : [])],
    rooms: planRooms,
    openings: kept.map((p) => p.o),
    features: [],
    site: { west: SITE_DEFAULTS.west, east: SITE_DEFAULTS.east, back: SITE_DEFAULTS.back, front: SITE_DEFAULTS.front, confidence: 'unknown' },
    scale: { basis: scale.basis, confidence: scale.source === 'label' ? 'observed' : 'estimated' },
    assumptions: [
      'Traced from a floor plan picture by an AI reader; the picture stays under the editor so you can check every wall.',
      scale.basis,
      'The yard is a standard size; nothing on a floor plan says how big yours is.',
    ],
    corrections: [],
    provenance: 'floor plan picture, read by AI',
  }

  // whatever compile still finds fatal is something the host has to fix by hand
  const fatal = compilePlan(plan).problems.filter((p) => p.fatal)
  for (const p of fatal) doubts.push(p.message)
  const modelDoubts = raw.doubts.filter((d) => d.trim()).slice(0, 5)
  const all = [...new Set([...modelDoubts, ...doubts])]
  plan.corrections = all.slice(0, 5)

  return { plan, turns, pxPerMeter: ppm, originPx: { x: ox, y: oy }, doubts: all }
}
