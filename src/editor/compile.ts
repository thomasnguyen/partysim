// HousePlan -> Layout, with problems instead of a house guests walk through.
//
// Rules (see src/layout/plan.ts for the model):
// - Rooms are shrunk by half a wall on every side; the ground footprint's min wall-centre corner lands at
//   (0.14, 0.14), so Layout.width/depth = ground bounding box + one wall, like the bundled samples.
// - Walls come from room sides: per line, split at corners, classify interior/exterior, merge runs.
//   Every wall is extended half a thickness at both ends so corners close. Exterior walls facing south
//   or west are `low` (the cutaway), everything else is full height. Walls carry `level`.
// - Openings are placed on the wall that carries their room side; interior ones must sit on the span
//   the two rooms share, exterior ones on an exterior wall.
// - Fatal problems block applying (no front door, a room guests cannot reach, a door into a wall...).
import type { CompiledPlan, HousePlan, PlanOpening, PlanProblem, PlanRoom, Side } from '../layout/plan'
import { HOUSE_PLAN_VERSION, SITE_DEFAULTS, opposite } from '../layout/plan'
import type { Feature, Layout, Opening, Room, Site, Table, Wall } from '../layout/types'
import { courtsOf, defaultSite, garageDoorOf, levelOf, ZONE_ID } from '../layout/derive'
import { validateLayout, type LayoutProblemCode } from '../layout/validate'
import { EPS, HALF, MIN_ROOM, levelRooms, near, openingAbs, planOffset, planSegments, rectsOverlap, round, sideLine, type PlanSeg } from './geom'

/** Layout checks compile already reports in plain words of its own (overlaps, the front and back doors) */
const REPORTED_ABOVE: ReadonlySet<LayoutProblemCode> = new Set<LayoutProblemCode>(['rooms-overlap', 'no-front-door', 'many-front-doors', 'no-back-door', 'many-back-doors'])

const roomLabel = (r: PlanRoom | undefined) => (r ? r.name || 'Unnamed room' : 'a missing room')
const what = (o: PlanOpening) => (o.kind === 'window' ? 'Window' : o.kind === 'arch' ? 'Opening' : o.front ? 'Front door' : o.back ? 'Back door' : 'Door')

/** "1,450 sq ft" / "135 m²" -> square metres, or null when the basis has no area in it */
const basisArea = (basis: string): number | null => {
  const m = basis.match(/([\d][\d,.]*)\s*(m²|m2|sq\.?\s*m\b|square met|sq\.?\s*ft|ft²|ft2|square f)/i)
  if (!m) return null
  const n = Number(m[1].replace(/,/g, ''))
  if (!Number.isFinite(n) || n <= 0) return null
  return /ft|square f/i.test(m[2]) ? n * 0.0929 : n
}

export function compilePlan(plan: HousePlan): CompiledPlan {
  const problems: PlanProblem[] = []
  const fatal = (message: string, ref: { roomId?: string; openingId?: string } = {}) => problems.push({ fatal: true, message, ...ref })
  const warn = (message: string, ref: { roomId?: string; openingId?: string } = {}) => problems.push({ fatal: false, message, ...ref })

  const byId = new Map(plan.rooms.map((r) => [r.id, r]))
  const ground = levelRooms(plan, 0)
  if (!ground.length) fatal('There are no rooms on the ground floor.')
  const { ox, oy, minX, minY, maxX, maxY } = planOffset(plan)
  const W = round(maxX - minX + HALF * 2)
  const D = round(maxY - minY + HALF * 2)
  const X = (x: number) => round(x + ox)
  const Y = (y: number) => round(y + oy)

  /* ---------- rooms ---------- */
  const levels = [...new Set(plan.rooms.map((r) => r.level))].sort((a, b) => a - b)
  for (const lv of levels) {
    const rs = levelRooms(plan, lv)
    for (let i = 0; i < rs.length; i++)
      for (let j = i + 1; j < rs.length; j++)
        if (rectsOverlap(rs[i], rs[j])) fatal(`${roomLabel(rs[i])} and ${roomLabel(rs[j])} overlap.`, { roomId: rs[j].id })
  }
  for (const r of plan.rooms) {
    if (Math.min(r.w, r.d) < MIN_ROOM - EPS) fatal(`${roomLabel(r)} is narrower than ${MIN_ROOM} m.`, { roomId: r.id })
  }
  const rooms: Room[] = plan.rooms.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    level: r.level,
    confidence: r.confidence,
    note: r.note,
    x: X(r.x + HALF),
    y: Y(r.y + HALF),
    w: round(r.w - HALF * 2),
    d: round(r.d - HALF * 2),
  }))

  /* ---------- walls ---------- */
  const segs: PlanSeg[] = levels.flatMap((lv) => planSegments(levelRooms(plan, lv), lv))
  const walls: Wall[] = segs.map((s) => ({
    id: s.id,
    from: s.axis === 'h' ? [X(s.a - HALF), Y(s.c)] : [X(s.c), Y(s.a - HALF)],
    to: s.axis === 'h' ? [X(s.b + HALF), Y(s.c)] : [X(s.c), Y(s.b + HALF)],
    exterior: s.exterior || undefined,
    low: s.exterior && (s.faces === 's' || s.faces === 'w') ? true : undefined,
    level: s.level,
    openings: [],
  }))
  const wallOf = new Map(segs.map((s, i) => [s, walls[i]]))

  /* ---------- openings ---------- */
  const placed: { o: PlanOpening; seg: PlanSeg; u: number }[] = []
  for (const o of plan.openings) {
    const owner = byId.get(o.room)
    if (!owner) {
      fatal(`${what(o)} belongs to a room that no longer exists.`, { openingId: o.id })
      continue
    }
    const to = o.to === 'outside' ? null : byId.get(o.to)
    if (o.to !== 'outside' && !to) {
      fatal(`${what(o)} in ${roomLabel(owner)} leads to a room that no longer exists.`, { openingId: o.id, roomId: owner.id })
      continue
    }
    const { axis, c, s0, s1, u } = openingAbs(owner, o)
    const half = o.width / 2
    if (o.width > s1 - s0 - 0.6 + EPS) {
      fatal(`${what(o)} in ${roomLabel(owner)} is wider than its wall allows (${(s1 - s0 - 0.6).toFixed(1)} m max).`, { openingId: o.id, roomId: owner.id })
      continue
    }
    const seg = segs.find((s) => s.level === owner.level && s.axis === axis && near(s.c, c) && s.a <= u - half + EPS && s.b >= u + half - EPS)
    if (!seg) {
      fatal(`${what(o)} in ${roomLabel(owner)} runs across a wall junction; slide it along.`, { openingId: o.id, roomId: owner.id })
      continue
    }
    if (to) {
      const t = sideLine(to, opposite(o.side))
      const shared = to.level === owner.level && near(t.c, c) && t.s0 <= u - half - HALF + EPS && t.s1 >= u + half + HALF - EPS
      if (!shared || seg.exterior) {
        fatal(`${what(o)} from ${roomLabel(owner)} to ${roomLabel(to)} is not on a wall they share.`, { openingId: o.id, roomId: owner.id })
        continue
      }
    } else if (!seg.exterior) {
      const other = [...seg.minus, ...seg.plus].map((id) => byId.get(id)).find((r) => r && r.id !== owner.id)
      fatal(`${what(o)} from ${roomLabel(owner)} to outside opens into ${roomLabel(other)}.`, { openingId: o.id, roomId: owner.id })
      continue
    }
    if ((o.front || o.back) && o.kind === 'window') fatal(`A window cannot be the ${o.front ? 'front' : 'back'} door.`, { openingId: o.id })
    const op: Opening = { kind: o.kind, at: round(u - (seg.a - HALF)), width: o.width }
    if (o.front) op.front = true
    if (o.back) op.back = true
    wallOf.get(seg)!.openings!.push(op)
    placed.push({ o, seg, u })
  }
  for (const seg of segs) {
    const on = placed.filter((p) => p.seg === seg).sort((p, q) => p.u - q.u)
    for (let i = 0; i + 1 < on.length; i++) {
      const p = on[i]
      const q = on[i + 1]
      if (p.u + p.o.width / 2 + 0.05 > q.u - q.o.width / 2) fatal(`${what(p.o)} and ${what(q.o).toLowerCase()} overlap on the same wall.`, { openingId: q.o.id })
    }
  }
  for (const w of walls) {
    w.openings!.sort((p, q) => p.at - q.at)
    if (!w.openings!.length) delete w.openings
  }

  /* ---------- front / back doors ---------- */
  const fronts = plan.openings.filter((o) => o.front)
  const backs = plan.openings.filter((o) => o.back)
  if (fronts.length !== 1) fatal(fronts.length ? `${fronts.length} doors are marked as the front door; pick one.` : 'No door is marked as the front door.', { openingId: fronts[1]?.id })
  if (backs.length !== 1) fatal(backs.length ? `${backs.length} doors are marked as the back door; pick one.` : 'No door is marked as the back door.', { openingId: backs[1]?.id })
  for (const [o, label, faces] of [
    ...fronts.map((o) => [o, 'front', 's'] as const),
    ...backs.map((o) => [o, 'back', 'n'] as const),
  ]) {
    const r = byId.get(o.room)
    if (o.to !== 'outside') fatal(`The ${label} door must lead outside.`, { openingId: o.id })
    else if (r && r.level !== 0) fatal(`The ${label} door must be on the ground floor.`, { openingId: o.id })
    else if (o.side !== faces)
      warn(`The ${label} door faces ${{ n: 'north', s: 'south', e: 'east', w: 'west' }[o.side]}; guests arrive from the ${label === 'front' ? 'street (south)' : 'backyard (north)'}.`, { openingId: o.id })
  }

  /* ---------- every ground room reachable from the front door ---------- */
  const front = fronts.length === 1 ? fronts[0] : null
  if (front && byId.get(front.room)?.level === 0) {
    const links = new Map<string, string[]>()
    const link = (a: string, b: string) => links.set(a, [...(links.get(a) ?? []), b])
    for (const { o } of placed) {
      if (o.kind === 'window') continue
      const a = o.room
      const b = o.to === 'outside' ? (o.front || o.back ? 'outside' : null) : o.to
      if (b) {
        link(a, b)
        link(b, a)
      }
    }
    const seen = new Set([front.room, 'outside'])
    const queue = [front.room, 'outside']
    while (queue.length) {
      for (const n of links.get(queue.shift()!) ?? []) {
        if (seen.has(n)) continue
        seen.add(n)
        queue.push(n)
      }
    }
    for (const r of ground) {
      if (r.kind === 'garage' || seen.has(r.id)) continue
      fatal(`Guests cannot reach ${roomLabel(r)}: add a door to a neighbour.`, { roomId: r.id })
    }
  }

  /* ---------- advice ---------- */
  for (const r of plan.rooms) if (r.confidence === 'unknown') warn(`${roomLabel(r)} is schematic: nobody has seen it yet.`, { roomId: r.id })
  const upper = plan.rooms.filter((r) => r.level > 0)
  if (upper.length) warn(`Upstairs is plan only (${upper.length} room${upper.length === 1 ? '' : 's'}): it is not rendered or walked.`)
  const listed = basisArea(plan.scale?.basis ?? '')
  if (listed) {
    const total = plan.rooms.reduce((s, r) => s + r.w * r.d, 0)
    if (Math.abs(total - listed) / listed > 0.3)
      warn(`Rooms add up to ${Math.round(total)} m² but the scale basis says about ${Math.round(listed)} m²; check the room sizes.`)
  }

  /* ---------- features + site ---------- */
  const features = placeFeatures(plan, X, Y, W, D, walls)
  const layout: Layout = {
    id: plan.id,
    name: plan.name,
    blurb: 'Your house, estimated',
    width: W,
    depth: D,
    rooms,
    walls,
    features,
    source: 'imported',
    scale: plan.scale,
    assumptions: plan.assumptions,
  }
  layout.site = buildSite(plan, levelOf(layout, 0), X, Y, warn)
  // a garage on the street face with a driveway up to it gets its roll-up door
  const garageDoor = garageDoorOf(levelOf(layout, 0), layout.site)
  if (garageDoor) layout.features.push(garageDoor)

  /* ---------- the existing Layout checks, on the walkable storey ---------- */
  if (ground.length) {
    const groundSegs = segs.filter((s) => s.level === 0)
    // a room whose side is split between an exterior and an interior wall (L-shaped footprints) is
    // walled by construction but trips validate's single-wall-per-side test; connectivity is checked above
    const split = new Set(
      ground
        .filter((r) =>
          (['n', 's', 'e', 'w'] as Side[]).some((side) => {
            const l = sideLine(r, side)
            return groundSegs.filter((s) => s.axis === l.axis && near(s.c, l.c) && s.b > l.s0 + EPS && s.a < l.s1 - EPS).length > 1
          }),
        )
        .map((r) => r.id),
    )
    const garages = new Set(ground.filter((r) => r.kind === 'garage').map((r) => r.id))
    for (const p of validateLayout(levelOf(layout, 0))) {
      if (REPORTED_ABOVE.has(p.code)) continue
      const id = p.roomId
      if (id && (split.has(id) || garages.has(id)) && (p.code === 'room-missing-wall' || p.code === 'room-no-opening')) continue
      fatal(`Layout check: ${p.message}`, id ? { roomId: id } : {})
    }
  }

  return { layout, problems }
}

/** offset the plan's features into the Layout and keep the entrance pieces with the doors */
function placeFeatures(plan: HousePlan, X: (x: number) => number, Y: (y: number) => number, W: number, D: number, walls: Wall[]): Feature[] {
  // derived pieces (the garage door) are rebuilt from the site below, never carried over from a round trip
  const fs = plan.features.filter((f) => f.kind !== 'garageDoor').map((f) => ({ ...f, x: X(f.x), y: Y(f.y) }))
  const doorAt = (flag: 'front' | 'back') => {
    for (const w of walls) {
      const o = w.openings?.find((o) => o[flag])
      if (o) {
        const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]) || 1
        const k = o.at / len
        return [w.from[0] + (w.to[0] - w.from[0]) * k, w.from[1] + (w.to[1] - w.from[1]) * k] as [number, number]
      }
    }
    return null
  }
  const front = doorAt('front')
  if (front) {
    const steps = fs.find((f) => f.kind === 'steps' && f.y >= D / 2)
    const sx = steps?.x ?? front[0]
    const sy = steps?.y ?? D + 0.35
    const dx = front[0] - sx
    const dy = D + 0.35 - sy
    // the front steps, porch light and the shrubs flanking them follow the front door
    for (const f of fs) {
      const flank = f.kind === 'shrub' && Math.hypot(f.x - sx, f.y - sy) < 2.5
      if (f === steps || f.kind === 'porchLight' || flank) {
        f.x = round(f.x + dx)
        f.y = round(f.kind === 'porchLight' ? front[1] : f.y + dy)
      }
    }
    if (!steps) fs.push({ kind: 'steps', x: round(front[0]), y: round(D + 0.35) })
  }
  const back = doorAt('back')
  const backSteps = fs.find((f) => f.kind === 'steps' && f.y < D / 2)
  if (back && backSteps) {
    backSteps.x = round(back[0])
    backSteps.y = -0.35
  }
  // trees and shrubs the footprint grew over would stand inside the house (a tree in an open-air court stays)
  const courts = (plan.site.courts ?? []).map((c) => ({ x: X(c.x), y: Y(c.y), w: c.w, d: c.d }))
  const inCourt = (f: Feature) => courts.some((c) => f.x >= c.x && f.x <= c.x + c.w && f.y >= c.y && f.y <= c.y + c.d)
  return fs.filter((f) => !((f.kind === 'tree' || f.kind === 'shrub') && f.x > -0.4 && f.x < W + 0.4 && f.y > -0.4 && f.y < D + 0.4 && !(f.kind === 'tree' && inCourt(f))))
}

/** the smallest yards the default patio, drinks, reaper spot and path fit in */
export const MIN_MARGINS = { west: 1, east: 1, back: 5.5, front: 4.5 } as const

function buildSite(plan: HousePlan, layout: Layout, X: (x: number) => number, Y: (y: number) => number, warn: (m: string) => void): Site {
  const ps = plan.site
  const m = { west: 0, east: 0, back: 0, front: 0 }
  for (const k of ['west', 'east', 'back', 'front'] as const) {
    const v = ps[k] ?? SITE_DEFAULTS[k]
    m[k] = Math.max(MIN_MARGINS[k], v)
    if (v < MIN_MARGINS[k]) warn(`The ${k === 'back' ? 'backyard' : k === 'front' ? 'front yard' : `${k} lawn`} is drawn at ${MIN_MARGINS[k]} m so the party fits.`)
  }
  const site = defaultSite(layout, m)
  const D = layout.depth
  if (ps.patio) {
    const z = site.zones.find((z) => z.kind === 'patio')
    if (z) Object.assign(z, { x: X(ps.patio.x), y: Y(ps.patio.y), w: ps.patio.w, d: ps.patio.d })
  }
  if (ps.driveway) {
    const garage = layout.rooms.find((r) => r.kind === 'garage')
    const top = garage ? Math.min(D, garage.y + garage.d + HALF) : D
    site.zones.push({ id: ZONE_ID.driveway, kind: 'path', x: X(ps.driveway.x), y: top, w: ps.driveway.w, d: D + m.front - top })
  }
  if (ps.sidePath) {
    // a deck/paver run from a gate in the street fence, along the house, into the backyard
    const W = layout.width
    const w = Math.min(ps.sidePath.w, ps.sidePath.side === 'e' ? m.east : m.west)
    const patio = site.zones.find((z) => z.kind === 'patio')
    const top = Math.min(patio ? patio.y : -3.4, -1.5)
    site.zones.push({
      id: ZONE_ID.sidePath,
      kind: 'path',
      x: ps.sidePath.side === 'e' ? W : -w,
      y: top,
      w,
      d: D + m.front - top,
    })
  }
  if (ps.closedSide) {
    // a planting bed fills the other side yard, so the only way round is the side path
    const W = layout.width
    const margin = ps.closedSide === 'e' ? m.east : m.west
    site.zones.push({ id: 'closed-side', kind: 'bed', x: ps.closedSide === 'e' ? W : -margin, y: 0.2, w: margin, d: D - 0.4 })
  }
  for (const c of ps.courts ?? []) site.zones.push({ id: c.id, ...(c.name ? { name: c.name } : {}), kind: 'court', x: X(c.x), y: Y(c.y), w: c.w, d: c.d })
  if (ps.firePit) site.firePit = { x: X(ps.firePit.x), y: Y(ps.firePit.y) }
  if (ps.arrival) site.arrival = { x: X(ps.arrival.x), y: Y(ps.arrival.y) }
  if (ps.drinks) site.drinks = { ...ps.drinks, x: X(ps.drinks.x), y: Y(ps.drinks.y) }
  if (ps.attraction) site.attraction = { ...ps.attraction, x: X(ps.attraction.x), y: Y(ps.attraction.y) }
  if (ps.hangouts) site.hangouts = ps.hangouts.map((h) => ({ ...h, x: X(h.x), y: Y(h.y) }))
  // narrow yards: keep the defaults' anchors on the lot instead of failing validation
  const cx = (x: number) => Math.min(site.x + site.w - 0.8, Math.max(site.x + 0.8, x))
  site.attraction.x = cx(site.attraction.x)
  site.drinks.x = cx(site.drinks.x)
  site.hangouts = site.hangouts.map((h) => ({ ...h, x: cx(h.x) }))
  site.tables = fitTables(site, layout)
  return site
}

/**
 * The default tables follow the patio; on an owner's yard the bar, reaper or trees can land on top of them.
 * Keep each one where it is when it fits, else move it to the nearest back-lawn spot that does: clear of the
 * bar and its queue lane, the reaper, trees, paths, the patio (the costume stage), the house and the other tables.
 */
function fitTables(site: Site, layout: Layout): Table[] {
  const trees = layout.features.filter((f) => f.kind === 'tree')
  const keepOff = site.zones.filter((z) => z.kind === 'patio' || z.kind === 'path' || z.kind === 'bed')
  const fx = Math.sin(site.drinks.yaw)
  const fy = Math.cos(site.drinks.yaw)
  const placed: Table[] = []
  const fits = (x: number, y: number, kind: Table['kind']) => {
    const r = kind === 'long' ? 1.0 : 0.6
    if (x - r < site.x + 1.2 || x + r > site.x + site.w - 1.2 || y - r < site.y + 1.2 || y + r > -1.6) return false
    if (Math.hypot(x - site.drinks.x, y - site.drinks.y) < 3) return false
    // the drinks line runs out in front of the bar
    const along = (x - site.drinks.x) * fx + (y - site.drinks.y) * fy
    const across = Math.abs(-(x - site.drinks.x) * fy + (y - site.drinks.y) * fx)
    if (along > 0 && along < 4.5 && across < r + 0.9) return false
    if (Math.hypot(x - site.attraction.x, y - site.attraction.y) < 2.6) return false
    if (trees.some((t) => Math.hypot(x - t.x, y - t.y) < r + 1.0)) return false
    if (placed.some((t) => Math.hypot(x - t.x, y - t.y) < 2.8)) return false
    return !keepOff.some((z) => x + r + 0.5 > z.x && x - r - 0.5 < z.x + z.w && y + r + 0.5 > z.y && y - r - 0.5 < z.y + z.d)
  }
  for (const t of site.tables ?? []) {
    if (fits(t.x, t.y, t.kind)) {
      placed.push(t)
      continue
    }
    let best: Table | null = null
    let bestD = Infinity
    for (let y = site.y + 1.2; y < -1.6; y += 0.25) {
      for (let x = site.x + 1.2; x < site.x + site.w - 1.2; x += 0.25) {
        const d = Math.hypot(x - t.x, y - t.y)
        if (d < bestD && fits(x, y, t.kind)) {
          bestD = d
          best = { ...t, x: round(x), y: round(y) }
        }
      }
    }
    if (best) placed.push(best)
  }
  return placed
}

/**
 * A bundled sample (or any Layout) as an editable HousePlan: rooms grown by half a wall back onto the
 * wall centre lines, each opening attached to the room side it sits on. Samples are authored, so their
 * rooms come in 'confirmed'.
 */
export function planFromLayout(layout: Layout): HousePlan {
  const rooms: PlanRoom[] = layout.rooms.map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind,
    level: r.level ?? 0,
    x: round(r.x - HALF),
    y: round(r.y - HALF),
    w: round(r.w + HALF * 2),
    d: round(r.d + HALF * 2),
    confidence: r.confidence ?? (layout.source === 'imported' ? 'estimated' : 'confirmed'),
    note: r.note,
  }))
  const openings: PlanOpening[] = []
  let n = 0
  for (const w of layout.walls) {
    const lv = w.level ?? 0
    const horizontal = Math.abs(w.from[1] - w.to[1]) < 1e-6
    const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]) || 1
    for (const o of w.openings ?? []) {
      const k = o.at / len
      const px = w.from[0] + (w.to[0] - w.from[0]) * k
      const py = w.from[1] + (w.to[1] - w.from[1]) * k
      const c = horizontal ? py : px
      const u = horizontal ? px : py
      const onLine = (side: Side) =>
        rooms.find((r) => {
          if (r.level !== lv) return false
          const l = sideLine(r, side)
          return Math.abs(l.c - c) < 0.02 && u > l.s0 && u < l.s1
        })
      const minus = onLine(horizontal ? 's' : 'e')
      const plus = onLine(horizontal ? 'n' : 'w')
      const owner = minus ?? plus
      if (!owner) continue
      const side: Side = owner === minus ? (horizontal ? 's' : 'e') : horizontal ? 'n' : 'w'
      const l = sideLine(owner, side)
      const other = owner === minus ? plus : null
      openings.push({
        id: `o${n++}`,
        kind: o.kind,
        room: owner.id,
        side,
        to: other ? other.id : 'outside',
        t: Math.round(((u - l.s0) / (l.s1 - l.s0)) * 1e6) / 1e6,
        width: o.width,
        ...(o.front ? { front: true } : {}),
        ...(o.back ? { back: true } : {}),
        confidence: 'confirmed',
      })
    }
  }
  // margins come from the authored site; only the hand-placed reaper spot and hangouts carry over as
  // overrides, so the path, arrival, patio and drinks keep following the doors as the owner edits
  const s = layout.site
  const street = s?.zones.find((z) => z.kind === 'street')
  // a courtyard house keeps its courts, its fire pit and its driveway through an edit
  const courts = s ? courtsOf(s).map((z) => ({ id: z.id, ...(z.name ? { name: z.name } : {}), x: z.x, y: z.y, w: z.w, d: z.d })) : []
  const drive = courts.length && s ? s.zones.find((z) => z.id === ZONE_ID.driveway) : undefined
  return {
    version: HOUSE_PLAN_VERSION,
    id: layout.id,
    name: layout.name,
    levels: [{ level: 0, name: 'Ground floor' }, ...(rooms.some((r) => r.level > 0) ? [{ level: 1, name: 'Upstairs' }] : [])],
    rooms,
    openings,
    features: layout.features.filter((f) => f.kind !== 'garageDoor').map((f) => ({ ...f })),
    site: s
      ? {
          west: round(-s.x),
          east: round(s.x + s.w - layout.width),
          back: round(-s.y),
          front: round((street ? street.y : s.y + s.d - SITE_DEFAULTS.street) - layout.depth),
          attraction: { ...s.attraction },
          hangouts: s.hangouts.map((h) => ({ ...h })),
          ...(courts.length ? { courts } : {}),
          ...(courts.length && s.firePit ? { firePit: { ...s.firePit } } : {}),
          ...(drive ? { driveway: { x: drive.x, w: drive.w } } : {}),
          confidence: 'confirmed',
        }
      : { west: SITE_DEFAULTS.west, east: SITE_DEFAULTS.east, back: SITE_DEFAULTS.back, front: SITE_DEFAULTS.front, confidence: 'confirmed' },
    scale: layout.scale ?? { basis: 'Fictional sample, drawn to scale', confidence: 'confirmed' },
    assumptions: layout.assumptions ?? [],
    corrections: [],
  }
}
