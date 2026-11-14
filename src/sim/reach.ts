// Which rooms a guest cannot walk into from the street: the door feature refuses a shut door that would add one.
// Pure; one siteNav build per call, so it runs on a click, never in a frame loop.
import type { Layout } from '../layout/types'
import { siteNav } from './siteNav'

/** ids of the rooms with no floor cell reachable on foot from the street */
export function strandedRooms(layout: Layout): string[] {
  const { grid, reachable } = siteNav(layout)
  const out: string[] = []
  for (const r of layout.rooms) {
    const c0 = Math.max(0, grid.colOf(r.x))
    const c1 = Math.min(grid.cols - 1, grid.colOf(r.x + r.w))
    const r0 = Math.max(0, grid.rowOf(r.y))
    const r1 = Math.min(grid.rows - 1, grid.rowOf(r.y + r.d))
    let open = false
    for (let row = r0; row <= r1 && !open; row++) {
      for (let col = c0; col <= c1; col++) {
        const [x, y] = grid.worldOf(col, row)
        if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.d && reachable[grid.cellIndex(col, row)]) {
          open = true
          break
        }
      }
    }
    if (!open) out.push(r.id)
  }
  return out
}
