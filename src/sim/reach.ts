// What a guest can and cannot walk to from the street. The door feature reads it: a shut door may close a room off
// (it takes no guests all night), but never cut the street off from what the night needs. Pure; one siteNav build per
// layout, so it runs on a click, never in a frame loop.
import { roomAt } from '../layout/derive'
import type { Layout, Room } from '../layout/types'
import { siteNav } from './siteNav'

/** something the night needs a guest to reach: a point (a table, the reaper, an event's spot) or a whole zone (a lawn) */
export interface Need {
  /** what to call it in the refusal: "the food table", "the back yard", "the Costume contest" */
  label: string
  x: number
  y: number
  /** a zone: reachable when any cell inside it is */
  w?: number
  d?: number
}

/** a point counts as reached from a free cell this close (a table's own cells are blocked) */
const NEAR = 1.5

function reachOf(layout: Layout) {
  const { grid, reachable } = siteNav(layout)
  /** any reachable cell inside the box; `inRoom` (a room or null) keeps it to the point's own side of any wall */
  const any = (x0: number, y0: number, x1: number, y1: number, ok: (x: number, y: number) => boolean) => {
    const c0 = Math.max(0, grid.colOf(x0))
    const c1 = Math.min(grid.cols - 1, grid.colOf(x1))
    const r0 = Math.max(0, grid.rowOf(y0))
    const r1 = Math.min(grid.rows - 1, grid.rowOf(y1))
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        if (!reachable[grid.cellIndex(col, row)]) continue
        const [x, y] = grid.worldOf(col, row)
        if (ok(x, y)) return true
      }
    }
    return false
  }
  const room = (r: Room) => any(r.x, r.y, r.x + r.w, r.y + r.d, (x, y) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.d)
  const need = (n: Need) => {
    if (n.w !== undefined && n.d !== undefined) return any(n.x, n.y, n.x + n.w, n.y + n.d, () => true)
    const home = roomAt(layout, n.x, n.y)
    return any(n.x - NEAR, n.y - NEAR, n.x + NEAR, n.y + NEAR, (x, y) => (x - n.x) ** 2 + (y - n.y) ** 2 <= NEAR * NEAR && roomAt(layout, x, y) === home)
  }
  return { room, need }
}

/** ids of the rooms with no floor cell reachable on foot from the street */
export function strandedRooms(layout: Layout): string[] {
  const { room } = reachOf(layout)
  return layout.rooms.filter((r) => !room(r)).map((r) => r.id)
}

/** the labels of `needs` a guest could reach in `before` and cannot in `after` (deduplicated, in order) */
export function cutOff(before: Layout, after: Layout, needs: readonly Need[]): string[] {
  const was = reachOf(before).need
  const now = reachOf(after).need
  const out: string[] = []
  for (const n of needs) if (!out.includes(n.label) && was(n) && !now(n)) out.push(n.label)
  return out
}
