// The walkable site a world runs on, from layout data alone: the walk grid with the drinks table and the party
// tables blocked, the cells reachable on foot from the street, and the places guests go. Pure; built once per world
// (and by the trailer when there is no world yet), never per step.
import type { Hangout, Layout, Site, SiteZone, Table } from '../layout/types'
import { siteOf, tablesOf } from '../layout/derive'
import { buildGrid, type ExtraObstacle } from './grid'
import { LONG_HALF_ACROSS, LONG_HALF_ALONG, ROUND_R, type SimGrid } from './types'

export interface SiteNav {
  site: Site
  tables: Table[]
  /** the walk grid; the attraction's footprint and yard props are the world's to set */
  grid: SimGrid
  /** 1 = reachable on foot from the street; gatherings only use these, so no guest is sent somewhere walled off */
  reachable: Uint8Array
  /** the site's hangouts, then an implicit ring round every table (never written back into the site data) */
  hangouts: Hangout[]
  /** indices into `hangouts` that are in the backyard (y < 0), in order */
  backyard: number[]
  /** the lawn zones, in site order: where a wandering guest strolls */
  lawns: SiteZone[]
}

export function siteNav(layout: Layout): SiteNav {
  const site = siteOf(layout)
  const tables = tablesOf(site)
  const obstacles: ExtraObstacle[] = [
    { x: site.drinks.x, y: site.drinks.y, rect: { angle: -site.drinks.yaw, halfAlong: LONG_HALF_ALONG, halfAcross: LONG_HALF_ACROSS } },
  ]
  for (const t of tables) {
    // yaw turns the table about scene Y; in plan space its long axis points along angle -yaw (as the drinks table)
    if (t.kind === 'long') obstacles.push({ x: t.x, y: t.y, rect: { angle: -t.yaw, halfAlong: LONG_HALF_ALONG, halfAcross: LONG_HALF_ACROSS } })
    else obstacles.push({ x: t.x, y: t.y, circle: { r: ROUND_R } })
  }
  const grid = buildGrid(layout, site, obstacles)
  const hangouts: Hangout[] = [...site.hangouts, ...tables.map((t) => ({ x: t.x, y: t.y, r: t.kind === 'long' ? 1.45 : 1.2 }))]
  const backyard: number[] = []
  for (let k = 0; k < hangouts.length; k++) if (hangouts[k].y < 0) backyard.push(k)

  // flood fill from the street over the static layer
  const reachable = new Uint8Array(grid.cols * grid.rows)
  const [ax0, ay0] = grid.nearestFree(site.arrival.x, site.arrival.y)
  const stack = [grid.cellIndex(grid.colOf(ax0), grid.rowOf(ay0))]
  reachable[stack[0]] = 1
  while (stack.length) {
    const k = stack.pop()!
    const col = k % grid.cols
    const row = (k - col) / grid.cols
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const c = col + dc
      const r = row + dr
      if (!grid.inBounds(c, r)) continue
      const kk = grid.cellIndex(c, r)
      if (reachable[kk] || grid.blockedStatic[kk]) continue
      reachable[kk] = 1
      stack.push(kk)
    }
  }

  return { site, tables, grid, reachable, hangouts, backyard, lawns: site.zones.filter((z) => z.kind === 'lawn') }
}
