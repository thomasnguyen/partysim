// Where a party event's crowd stands: rows of standing spots round a stage, along the long table, round the bar, in
// a loose circle or packed round the DJ booth, kept to open ground reachable from the street and off the house plinth. Pure geometry over the
// site's walk grid. It runs when an event starts (it allocates), never on an ordinary step.
import type { Layout } from '../layout/types'
import { PLINTH_MARGIN } from './elevation'
import { eventSpotOf } from './places'
import type { SiteNav } from './siteNav'
import { DJ_FLOOR_R0, QUEUE_DRAWN, QUEUE_SPACING, QUEUE_START, ROW_SPACING, SLOT_SPACING } from './tuning'
import { LONG_HALF_ACROSS, LONG_HALF_ALONG, MAX_GUESTS, ROUND_R, type EventKind, type PartyEvent } from './types'

export interface Gathering {
  key: string
  kind: EventKind
  style: PartyEvent['style']
  share: number
  /** mood boost while attending */
  fun: number
  /** party minute the event ends; leaving at or after it is a natural end (the costume contest crowns a winner) */
  end: number
  /** where gathered guests stand, best first */
  sx: Float32Array
  sy: Float32Array
  /** guest index holding each slot, -1 = free */
  taken: Int16Array
  n: number
  /** what everyone faces */
  fx: number
  fy: number
}

/** a spot a gathered guest may stand on: open, reachable from the street, off the house plinth, a little clear of walls */
function standOk(nav: SiteNav, layout: Layout, x: number, y: number) {
  const { grid, reachable } = nav
  const m = PLINTH_MARGIN + 0.25
  if (x > -m && x < layout.width + m && y > -m && y < layout.depth + m) return false
  const col = grid.colOf(x)
  const row = grid.rowOf(y)
  if (!grid.inBounds(col, row) || !reachable[grid.cellIndex(col, row)]) return false
  const c = 0.22
  return !grid.isBlocked(x, y) && !grid.isBlocked(x + c, y) && !grid.isBlocked(x - c, y) && !grid.isBlocked(x, y + c) && !grid.isBlocked(x, y - c)
}

/** the queue lane in front of the bar stays open during a toast / last call */
function inQueueLane(nav: SiteNav, x: number, y: number) {
  const { drinks } = nav.site
  const fx = Math.sin(drinks.yaw)
  const fy = Math.cos(drinks.yaw)
  const dx = x - drinks.x
  const dy = y - drinks.y
  const along = dx * fx + dy * fy
  const across = Math.abs(-dx * fy + dy * fx)
  return along > 0.3 && along < QUEUE_START + QUEUE_DRAWN * QUEUE_SPACING && across < 0.45
}

/** concentric rows of standing spots round a centre, from radius r0 outward */
function ringSlots(cx: number, cy: number, r0: number, rows: number, keep: (x: number, y: number) => boolean) {
  const out: [number, number][] = []
  for (let row = 0; row < rows; row++) {
    const r = r0 + row * ROW_SPACING
    const n = Math.max(6, Math.floor((Math.PI * 2 * r) / SLOT_SPACING))
    const off = row * 0.5
    for (let k = 0; k < n; k++) {
      const a = off + (k / n) * Math.PI * 2
      const x = cx + Math.sin(a) * r
      const y = cy + Math.cos(a) * r
      if (keep(x, y)) out.push([x, y])
    }
  }
  return out
}

/** rows of standing spots along the sides and ends of a long table (plan angle = -yaw) */
function tableSlots(cx: number, cy: number, yaw: number, rows: number, keep: (x: number, y: number) => boolean) {
  const out: [number, number][] = []
  const ca = Math.cos(-yaw)
  const sa = Math.sin(-yaw)
  const at = (u: number, v: number): [number, number] => [cx + u * ca - v * sa, cy + u * sa + v * ca]
  for (let row = 0; row < rows; row++) {
    const d = 0.45 + row * ROW_SPACING
    const reach = LONG_HALF_ALONG + row * 0.3
    const nLong = Math.max(2, Math.round((reach * 2) / SLOT_SPACING) + 1)
    for (let k = 0; k < nLong; k++) {
      const u = -reach + (k / (nLong - 1)) * reach * 2
      out.push(at(u, -(LONG_HALF_ACROSS + d)), at(u, LONG_HALF_ACROSS + d))
    }
    const nEnd = row + 1
    for (let k = 0; k < nEnd; k++) {
      const v = nEnd === 1 ? 0 : -LONG_HALF_ACROSS + (k / (nEnd - 1)) * LONG_HALF_ACROSS * 2
      out.push(at(-(LONG_HALF_ALONG + d), v), at(LONG_HALF_ALONG + d, v))
    }
  }
  return out.filter(([x, y]) => keep(x, y))
}

/** the standing spots for an event, best first, round the place eventSpotOf picks (the reaper at `attraction`) */
export function planGathering(nav: SiteNav, layout: Layout, attraction: { x: number; y: number; yaw: number }, ev: PartyEvent, key: string): Gathering {
  const { x: cx, y: cy } = eventSpotOf(ev, layout, attraction)
  const ok = (x: number, y: number) => standOk(nav, layout, x, y)
  let pts: [number, number][]
  if (ev.style === 'table') {
    const t = !ev.spot ? (nav.tables.find((t) => t.kind === 'long') ?? nav.tables[0] ?? null) : null
    if (t && t.kind === 'long') pts = tableSlots(t.x, t.y, t.yaw, 3, ok)
    else pts = ringSlots(cx, cy, t ? ROUND_R + 0.45 : 1.2, 4, ok)
  } else if (ev.style === 'bar') {
    // round the bar, front first, leaving the queue lane open; everyone faces the bar
    const atBar = !ev.spot
    pts = ringSlots(cx, cy, atBar ? 1.35 : 1.2, 7, (x, y) => ok(x, y) && (!atBar || !inQueueLane(nav, x, y)))
    if (atBar) {
      const ffx = cx + Math.sin(nav.site.drinks.yaw) * 2
      const ffy = cy + Math.cos(nav.site.drinks.yaw) * 2
      pts.sort((a, b) => Math.hypot(a[0] - ffx, a[1] - ffy) - Math.hypot(b[0] - ffx, b[1] - ffy))
    }
  } else if (ev.style === 'circle') {
    // a loose ring everyone faces into (a dance-off, apple bobbing, a movie)
    pts = ringSlots(cx, cy, 0.9, 3, ok)
  } else if (ev.style === 'dj') {
    // a dance floor packed round the booth (and the speaker against it), everyone facing the decks
    pts = ringSlots(cx, cy, DJ_FLOOR_R0, 5, ok)
  } else {
    // an audience in rows round the stage, nearest row first
    pts = ringSlots(cx, cy, 1.5, 7, ok)
  }
  const n = Math.min(pts.length, MAX_GUESTS)
  const sx = new Float32Array(n)
  const sy = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    sx[k] = pts[k][0]
    sy[k] = pts[k][1]
  }
  return { key, kind: ev.kind, style: ev.style, share: ev.share, fun: ev.fun, end: ev.at + ev.duration, sx, sy, taken: new Int16Array(n).fill(-1), n, fx: cx, fy: cy }
}
