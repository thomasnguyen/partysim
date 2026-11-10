// Pure edits on a HousePlan that keep each storey tiled.
// Every geometry edit ends in reseat(): openings keep their absolute spot, re-attach to whichever room
// now owns that stretch of wall, and slide back inside the span they are allowed to occupy.
import type { HousePlan, PlanOpening, PlanRoom, PlanSite, Side } from '../layout/plan'
import { opposite } from '../layout/plan'
import { MIN_MARGINS } from './compile'
import {
  EPS,
  MIN_ROOM,
  levelRooms,
  minusSide,
  near,
  openingAbs,
  openingRange,
  plusSide,
  rectsOverlap,
  round,
  sideLine,
  snap,
  type PlanSeg,
} from './geom'

export type OpResult = { plan: HousePlan; id?: string } | { error: string }

let counter = 0
const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`

const within = (l: { s0: number; s1: number }, u: number) => u > l.s0 + EPS && u < l.s1 - EPS
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/** slide an opening back into the span it may occupy (no-op when it cannot fit at all) */
function clampOpening(rooms: PlanRoom[], o: PlanOpening): PlanOpening {
  const owner = rooms.find((r) => r.id === o.room)
  const range = openingRange(rooms, o)
  if (!owner || !range) return o
  const { u, s0, s1 } = openingAbs(owner, o)
  const t = (clamp(u, range.lo, range.hi) - s0) / (s1 - s0)
  return near(t, o.t) ? o : { ...o, t: Math.round(t * 1e6) / 1e6 }
}

/** re-attach every opening of `before` after a geometry change produced `after` (see file header) */
export function reseat(before: HousePlan, after: HousePlan): HousePlan {
  const abs = new Map<string, { c: number; u: number; level: number }>()
  for (const o of before.openings) {
    const r = before.rooms.find((q) => q.id === o.room)
    if (r) abs.set(o.id, { ...openingAbs(r, o), level: r.level })
  }
  const openings: PlanOpening[] = []
  for (const o of after.openings) {
    const a = abs.get(o.id)
    if (!a) {
      openings.push(o)
      continue
    }
    const rs = levelRooms(after, a.level)
    // the room whose same side is still on the old line over that spot, by most overlap (a split hands
    // doors to the new half); failing that, the old owner whose side travelled with a dragged edge
    const span = (r: PlanRoom, side: Side) => {
      const l = sideLine(r, side)
      return Math.min(l.s1, a.u + o.width / 2) - Math.max(l.s0, a.u - o.width / 2)
    }
    const pick = (cands: PlanRoom[], side: Side, prefer: string) => {
      let best: PlanRoom | undefined
      let v = EPS
      for (const r of cands) {
        const s = span(r, side) + (r.id === prefer ? EPS : 0)
        if (s > v) {
          best = r
          v = s
        }
      }
      return best
    }
    let owner = pick(rs.filter((r) => near(sideLine(r, o.side).c, a.c)), o.side, o.room)
    if (!owner) owner = pick(rs.filter((r) => r.id === o.room), o.side, o.room)
    if (!owner) continue // the wall it was in is gone
    const L = sideLine(owner, o.side)
    const opp = opposite(o.side)
    const across = rs.filter((r) => r.id !== owner.id && near(sideLine(r, opp).c, L.c))
    const to = o.to === 'outside' ? 'outside' : (pick(across, opp, o.to)?.id ?? 'outside')
    openings.push(clampOpening(rs, { ...o, room: owner.id, to, t: Math.round(((a.u - L.s0) / (L.s1 - L.s0)) * 1e6) / 1e6 }))
  }
  return { ...after, openings }
}

/* ---------- walls ---------- */

/**
 * The rooms a wall drag moves: every room side on the wall's line that overlaps it, grown until no
 * room side pokes past the ends (moving part of a room side would break the tiling).
 */
export function edgeGroup(plan: HousePlan, seg: Pick<PlanSeg, 'level' | 'axis' | 'c' | 'a' | 'b'>) {
  const rs = levelRooms(plan, seg.level)
  const ms = minusSide(seg.axis)
  const ps = plusSide(seg.axis)
  let a = seg.a
  let b = seg.b
  for (;;) {
    const hit = (side: typeof ms) => rs.filter((r) => {
      const l = sideLine(r, side)
      return near(l.c, seg.c) && l.s0 < b - EPS && l.s1 > a + EPS
    })
    const minus = hit(ms)
    const plus = hit(ps)
    const all = [...minus, ...plus].map((r) => sideLine(r, ms))
    const na = Math.min(a, ...all.map((l) => l.s0))
    const nb = Math.max(b, ...all.map((l) => l.s1))
    if (near(na, a) && near(nb, b)) return { minus, plus, a, b }
    a = na
    b = nb
  }
}

/** move a wall's line to `target` (snapped by the caller), clamped so rooms stay ≥ MIN_ROOM and never overlap */
export function moveEdge(plan: HousePlan, seg: Pick<PlanSeg, 'level' | 'axis' | 'c' | 'a' | 'b'>, target: number): HousePlan {
  const g = edgeGroup(plan, seg)
  const h = seg.axis === 'h'
  const lo = Math.max(seg.c - 30, ...g.minus.map((r) => (h ? r.y : r.x) + MIN_ROOM))
  const hi = Math.min(seg.c + 30, ...g.plus.map((r) => (h ? r.y + r.d : r.x + r.w) - MIN_ROOM))
  const moved = new Set([...g.minus, ...g.plus].map((r) => r.id))
  const minus = new Set(g.minus.map((r) => r.id))
  const apply = (c: number) =>
    plan.rooms.map((r) => {
      if (!moved.has(r.id)) return r
      if (minus.has(r.id)) return h ? { ...r, d: round(c - r.y) } : { ...r, w: round(c - r.x) }
      return h ? { ...r, y: round(c), d: round(r.y + r.d - c) } : { ...r, x: round(c), w: round(r.x + r.w - c) }
    })
  let c = clamp(target, lo, hi)
  const others = levelRooms(plan, seg.level).filter((r) => !moved.has(r.id))
  for (let i = 0; i < 400; i++) {
    const rooms = apply(c)
    const ok = rooms.filter((r) => moved.has(r.id)).every((r) => others.every((q) => !rectsOverlap(r, q)))
    if (ok) return near(c, seg.c) ? plan : reseat(plan, { ...plan, rooms })
    if (near(c, seg.c)) break
    c = c > seg.c ? Math.max(seg.c, c - 0.05) : Math.min(seg.c, c + 0.05)
  }
  return plan
}

/* ---------- openings ---------- */

export function addOpening(plan: HousePlan, seg: PlanSeg, u: number): OpResult {
  const rs = levelRooms(plan, seg.level)
  const ms = minusSide(seg.axis)
  const ps = plusSide(seg.axis)
  const m = rs.find((r) => near(sideLine(r, ms).c, seg.c) && within(sideLine(r, ms), u))
  const p = rs.find((r) => near(sideLine(r, ps).c, seg.c) && within(sideLine(r, ps), u))
  const owner = m ?? p
  if (!owner) return { error: 'Click on a wall to add a door.' }
  const to = owner === m ? (p?.id ?? 'outside') : 'outside'
  const o: PlanOpening = {
    id: newId('o'),
    kind: 'door',
    room: owner.id,
    side: owner === m ? ms : ps,
    to,
    t: 0.5,
    width: to === 'outside' ? 1 : 0.9,
    confidence: 'confirmed',
  }
  const range = openingRange(rs, o)
  if (!range) return { error: 'Not enough wall here for a door.' }
  const L = sideLine(owner, o.side)
  const at = clamp(snap(u), range.lo, range.hi)
  o.t = Math.round(((at - L.s0) / (L.s1 - L.s0)) * 1e6) / 1e6
  const clash = plan.openings.some((q) => {
    const r = rs.find((x) => x.id === q.room)
    if (!r) return false
    const qa = openingAbs(r, q)
    return qa.axis === seg.axis && near(qa.c, seg.c) && Math.abs(qa.u - at) < (q.width + o.width) / 2 + 0.05
  })
  if (clash) return { error: 'There is already an opening there.' }
  return { plan: { ...plan, openings: [...plan.openings, o] }, id: o.id }
}

export function moveOpening(plan: HousePlan, id: string, u: number): HousePlan {
  const o = plan.openings.find((q) => q.id === id)
  const owner = o && plan.rooms.find((r) => r.id === o.room)
  if (!o || !owner) return plan
  const L = sideLine(owner, o.side)
  const range = openingRange(levelRooms(plan, owner.level), o) ?? { lo: L.s0 + o.width / 2, hi: L.s1 - o.width / 2 }
  const t = Math.round(((clamp(snap(u), range.lo, range.hi) - L.s0) / (L.s1 - L.s0)) * 1e6) / 1e6
  return near(t, o.t) ? plan : { ...plan, openings: plan.openings.map((q) => (q.id === id ? { ...q, t } : q)) }
}

export function patchOpening(plan: HousePlan, id: string, patch: Partial<Pick<PlanOpening, 'kind' | 'width' | 'front' | 'back'>>): HousePlan {
  let openings = plan.openings.map((o) => {
    if (o.id !== id) {
      // one front door, one back door: marking this one unmarks the previous
      if (patch.front && o.front) return { ...o, front: undefined }
      if (patch.back && o.back) return { ...o, back: undefined }
      return o
    }
    const next = { ...o, ...patch, confidence: 'confirmed' as const }
    if (patch.front) next.back = undefined
    if (patch.back) next.front = undefined
    if (next.kind === 'window') next.front = next.back = undefined
    if (patch.width !== undefined) next.width = round(clamp(patch.width, 0.6, 3))
    for (const k of ['front', 'back'] as const) if (!next[k]) delete next[k]
    return next
  })
  const owner = plan.rooms.find((r) => r.id === plan.openings.find((o) => o.id === id)?.room)
  if (owner) {
    const rs = levelRooms(plan, owner.level)
    openings = openings.map((o) => (o.id === id ? clampOpening(rs, o) : o))
  }
  return { ...plan, openings }
}

export const deleteOpening = (plan: HousePlan, id: string): HousePlan => ({ ...plan, openings: plan.openings.filter((o) => o.id !== id) })

/* ---------- rooms ---------- */

export const patchRoom = (plan: HousePlan, id: string, patch: Partial<Pick<PlanRoom, 'name' | 'kind' | 'confidence'>>): HousePlan => ({
  ...plan,
  rooms: plan.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
})

/** split a room at its midpoint: 'v' cuts a north-south wall (west/east halves), 'h' an east-west one */
export function splitRoom(plan: HousePlan, id: string, dir: 'v' | 'h'): OpResult {
  const r = plan.rooms.find((q) => q.id === id)
  if (!r) return { error: 'Pick a room first.' }
  const v = dir === 'v'
  const start = v ? r.x : r.y
  const len = v ? r.w : r.d
  if (len < MIN_ROOM * 2 - EPS) return { error: `${r.name} is too ${v ? 'narrow' : 'shallow'} to split (needs ${MIN_ROOM * 2} m).` }
  let cut = snap(start + len / 2)
  if (cut - start < MIN_ROOM || start + len - cut < MIN_ROOM) cut = round(start + len / 2)
  const a: PlanRoom = v ? { ...r, w: round(cut - r.x) } : { ...r, d: round(cut - r.y) }
  const b: PlanRoom = {
    id: newId('r'),
    name: 'New room',
    kind: 'other',
    level: r.level,
    x: v ? cut : r.x,
    y: v ? r.y : cut,
    w: v ? round(r.x + r.w - cut) : r.w,
    d: v ? r.d : round(r.y + r.d - cut),
    confidence: 'estimated',
    note: `Split from ${r.name} in the editor`,
  }
  const rooms = plan.rooms.flatMap((q) => (q.id === id ? [a, b] : [q]))
  const next = reseat(plan, { ...plan, rooms })
  // a door between the halves (off-centre, clear of the room labels), so the new room is reachable straight away
  const door: PlanOpening = { id: newId('o'), kind: 'door', room: a.id, side: v ? 'e' : 's', to: b.id, t: 0.25, width: 0.9, confidence: 'estimated' }
  return { plan: { ...next, openings: [...next.openings, door] }, id: b.id }
}

/** neighbours whose union with the room is a rectangle */
export function mergeCandidates(plan: HousePlan, id: string): PlanRoom[] {
  const r = plan.rooms.find((q) => q.id === id)
  if (!r) return []
  return plan.rooms.filter(
    (o) =>
      o.id !== id &&
      o.level === r.level &&
      ((near(o.y, r.y) && near(o.d, r.d) && (near(o.x, r.x + r.w) || near(o.x + o.w, r.x))) ||
        (near(o.x, r.x) && near(o.w, r.w) && (near(o.y, r.y + r.d) || near(o.y + o.d, r.y)))),
  )
}

export function mergeRooms(plan: HousePlan, keepId: string, goneId: string): HousePlan {
  const a = plan.rooms.find((r) => r.id === keepId)
  const b = plan.rooms.find((r) => r.id === goneId)
  if (!a || !b) return plan
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  const u: PlanRoom = { ...a, x, y, w: round(Math.max(a.x + a.w, b.x + b.w) - x), d: round(Math.max(a.y + a.d, b.y + b.d) - y) }
  const between = (o: PlanOpening) => (o.room === keepId && o.to === goneId) || (o.room === goneId && o.to === keepId)
  const before = { ...plan, openings: plan.openings.filter((o) => !between(o)) }
  return reseat(before, { ...before, rooms: plan.rooms.flatMap((r) => (r.id === keepId ? [u] : r.id === goneId ? [] : [r])) })
}

/** why a room cannot be deleted, or null when it can (it must open onto the outside along a whole side) */
export function deleteBlocker(plan: HousePlan, id: string): string | null {
  const r = plan.rooms.find((q) => q.id === id)
  if (!r) return 'Pick a room first.'
  const rs = levelRooms(plan, r.level)
  if (r.level === 0 && rs.length === 1) return 'The ground floor needs at least one room.'
  const open = (['n', 's', 'e', 'w'] as const).some((side) => {
    const l = sideLine(r, side)
    return !rs.some((q) => {
      if (q.id === r.id) return false
      const m = sideLine(q, opposite(side))
      return near(m.c, l.c) && m.s0 < l.s1 - EPS && m.s1 > l.s0 + EPS
    })
  })
  return open ? null : 'Deleting it would leave a hole in the house; merge it with a neighbour instead.'
}

export function deleteRoom(plan: HousePlan, id: string): HousePlan {
  const before = { ...plan, openings: plan.openings.filter((o) => o.room !== id) }
  return reseat(before, { ...before, rooms: plan.rooms.filter((r) => r.id !== id) })
}

/** a schematic upstairs the size of the ground floor, to split into the rooms the owner knows */
export function addUpstairs(plan: HousePlan): OpResult {
  const g = levelRooms(plan, 0)
  if (!g.length) return { error: 'Add the ground floor first.' }
  const x = Math.min(...g.map((r) => r.x))
  const y = Math.min(...g.map((r) => r.y))
  const room: PlanRoom = {
    id: newId('r'),
    name: 'Upstairs',
    kind: 'other',
    level: 1,
    x,
    y,
    w: round(Math.max(...g.map((r) => r.x + r.w)) - x),
    d: round(Math.max(...g.map((r) => r.y + r.d)) - y),
    confidence: 'unknown',
    note: 'Schematic: split it into the rooms you know',
  }
  const levels = plan.levels.some((l) => l.level === 1) ? plan.levels : [...plan.levels, { level: 1, name: 'Upstairs' }]
  return { plan: { ...plan, levels, rooms: [...plan.rooms, room] }, id: room.id }
}

/* ---------- yard ---------- */

export const setMargin = (plan: HousePlan, key: keyof typeof MIN_MARGINS, v: number): HousePlan => {
  const site: PlanSite = { ...plan.site, [key]: round(clamp(Math.round(v * 2) / 2, MIN_MARGINS[key], 20)) }
  return { ...plan, site }
}
