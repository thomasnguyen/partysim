// The host's rearrangement applied to a Layout: doors shut all night, rooms pushed back, the drinks table, party tables
// and fire pit moved. Pure. The moved things are folded into the site, so the scene, the sim, the looks and the insight
// all read one arranged house without knowing an arrangement exists; the flags (doors, push-back) ride on
// `layout.arrangement` for the code that draws and walks them.
import type { Arrangement, Layout, Opening, Site, Wall } from './types'
import { siteOf, tablesOf } from './derive'

/** a door's stable key: its wall and where along the wall it stands (@public: the door feature keys shut doors by it) */
export const doorKey = (wall: Wall, o: Opening): string => `${wall.id}:${o.at}`

/** a door between two rooms: not the front door, not in an outside wall, not an arch (@public: the scare box finds slams by it) */
export const isInteriorDoor = (wall: Wall, o: Opening): boolean => o.kind === 'door' && !o.front && !wall.exterior

export const isEmptyArrangement = (a: Arrangement): boolean =>
  !a.doorsShut?.length && !a.pushedBack?.length && !a.drinks && !a.tables?.length && !a.firePit

/** the same house with `a` folded in (same id); the layout itself when `a` is empty */
export function arrange(layout: Layout, a: Arrangement): Layout {
  if (isEmptyArrangement(a)) return layout
  if (!a.drinks && !a.tables?.length && !a.firePit) return { ...layout, arrangement: a }
  const base = siteOf(layout)
  const site: Site = { ...base }
  if (a.drinks) site.drinks = { ...a.drinks }
  if (a.tables?.length) {
    const tables = tablesOf(base).slice()
    for (const t of a.tables) if (t.i >= 0 && t.i < tables.length) tables[t.i] = { ...tables[t.i], x: t.x, y: t.y, yaw: t.yaw }
    site.tables = tables
  }
  if (a.firePit) site.firePit = { ...a.firePit }
  return { ...layout, arrangement: a, site }
}

/** `a` with the doors, rooms and table indices `layout` (unarranged) no longer has dropped; `a` itself when all survive */
export function carryArrangement(a: Arrangement, layout: Layout): Arrangement {
  const doors = new Set<string>()
  for (const w of layout.walls) for (const o of w.openings ?? []) if (isInteriorDoor(w, o)) doors.add(doorKey(w, o))
  const rooms = new Set(layout.rooms.map((r) => r.id))
  const nTables = tablesOf(siteOf(layout)).length
  const doorsShut = a.doorsShut?.filter((k) => doors.has(k))
  const pushedBack = a.pushedBack?.filter((id) => rooms.has(id))
  const tables = a.tables?.filter((t) => t.i >= 0 && t.i < nTables)
  if (doorsShut?.length === a.doorsShut?.length && pushedBack?.length === a.pushedBack?.length && tables?.length === a.tables?.length) return a
  const out: Arrangement = { ...a }
  if (doorsShut) out.doorsShut = doorsShut
  if (pushedBack) out.pushedBack = pushedBack
  if (tables) out.tables = tables
  return out
}
