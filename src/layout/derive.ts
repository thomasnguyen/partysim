// Pure functions over the layout model; no three.js imports.
import type { Feature, Layout, Room, Site, SiteZone, Table, Wall } from './types'
import { WALL_DEFAULTS } from './types'
import { SITE_DEFAULTS } from './plan'

/** plan (x, y) -> scene (X, Z); the house is centred on the origin, Y is up */
export const toWorld = (layout: Layout, x: number, y: number): [number, number] => [
  x - layout.width / 2,
  y - layout.depth / 2,
]

/** scene (X, Z) -> plan (x, y) */
export const toPlan = (layout: Layout, X: number, Z: number): [number, number] => [
  X + layout.width / 2,
  Z + layout.depth / 2,
]

export const roomCenter = (r: Room): [number, number] => [r.x + r.w / 2, r.y + r.d / 2]

export const pointInRoom = (r: Room, x: number, y: number) =>
  x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.d

export const roomAt = (layout: Layout, x: number, y: number) =>
  layout.rooms.find((r) => pointInRoom(r, x, y)) ?? null

/** clamp a plan point into a room's interior, keeping a margin from the walls */
export const clampToRoom = (r: Room, x: number, y: number, margin = 0.3): [number, number] => [
  Math.min(r.x + r.w - margin, Math.max(r.x + margin, x)),
  Math.min(r.y + r.d - margin, Math.max(r.y + margin, y)),
]

export const wallLength = (w: Wall) => Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1])

/** angle of the wall direction in plan space (radians, atan2(dy, dx)) */
export const wallAngle = (w: Wall) => Math.atan2(w.to[1] - w.from[1], w.to[0] - w.from[0])

export const wallThickness = (w: Wall) => w.thickness ?? WALL_DEFAULTS.thickness
export const wallHeight = (w: Wall) => (w.low ? WALL_DEFAULTS.lowHeight : WALL_DEFAULTS.height)

export interface WallPiece {
  /** distance along the wall from `from` */
  start: number
  end: number
  /** bottom and top of the solid piece (metres from floor) */
  bottom: number
  top: number
}

/**
 * Split one wall into solid pieces around its openings so the house needs no CSG.
 * Each opening removes a span [at-width/2, at+width/2]; above the opening a lintel
 * stays (and below a window a sill stays). Pieces are sorted along the wall.
 */
export const wallPieces = (w: Wall): WallPiece[] => {
  const len = wallLength(w)
  const H = wallHeight(w)
  const ops = [...(w.openings ?? [])].sort((a, b) => a.at - b.at)
  const pieces: WallPiece[] = []
  let cursor = 0
  for (const o of ops) {
    const a = Math.max(0, o.at - o.width / 2)
    const b = Math.min(len, o.at + o.width / 2)
    if (a > cursor) pieces.push({ start: cursor, end: a, bottom: 0, top: H })
    const sill = o.kind === 'window' ? (o.sill ?? WALL_DEFAULTS.windowSill) : 0
    const h =
      o.height ??
      (o.kind === 'door'
        ? WALL_DEFAULTS.doorHeight
        : o.kind === 'arch'
          ? WALL_DEFAULTS.archHeight
          : WALL_DEFAULTS.windowHeight)
    const top = Math.min(H, sill + h)
    if (sill > 0) pieces.push({ start: a, end: b, bottom: 0, top: Math.min(sill, H) })
    if (top < H) pieces.push({ start: a, end: b, bottom: top, top: H })
    cursor = b
  }
  if (cursor < len) pieces.push({ start: cursor, end: len, bottom: 0, top: H })
  return pieces
}

/** position of a point `t` metres along a wall, in plan space */
export const alongWall = (w: Wall, t: number): [number, number] => {
  const len = wallLength(w) || 1
  const u = t / len
  return [w.from[0] + (w.to[0] - w.from[0]) * u, w.from[1] + (w.to[1] - w.from[1]) * u]
}

/** the wall carrying the front door, if any */
export const frontDoor = (layout: Layout) => {
  for (const w of layout.walls) {
    const o = w.openings?.find((o) => o.front)
    if (o) return { wall: w, opening: o }
  }
  return null
}

/** the wall carrying the back door, if any */
export const backDoor = (layout: Layout) => {
  for (const w of layout.walls) {
    const o = w.openings?.find((o) => o.back)
    if (o) return { wall: w, opening: o }
  }
  return null
}

/** plan position of an opening's centre */
export const openingPoint = (layout: Layout, which: 'front' | 'back'): [number, number] | null => {
  const d = which === 'front' ? frontDoor(layout) : backDoor(layout)
  return d ? alongWall(d.wall, d.opening.at) : null
}

/**
 * A complete default site around any house: backyard (north) with a patio behind the back door,
 * front lawn (south) with a path from the front door to the street. Hand-authored `layout.site`
 * wins when present. Everything is plan space; the house is 0..width, 0..depth.
 */
export interface SiteMargins {
  west?: number
  east?: number
  back?: number
  front?: number
  street?: number
}

export const defaultSite = (layout: Layout, m: SiteMargins = {}): Site => {
  const W = layout.width
  const D = layout.depth
  const west = m.west ?? SITE_DEFAULTS.west
  const east = m.east ?? SITE_DEFAULTS.east
  const back = m.back ?? SITE_DEFAULTS.back
  const front = m.front ?? SITE_DEFAULTS.front
  const street = m.street ?? SITE_DEFAULTS.street
  const [fx] = openingPoint(layout, 'front') ?? [W * 0.75, D]
  const [bx] = openingPoint(layout, 'back') ?? [W * 0.4, 0]
  const pathW = 1.5
  const patioW = 5
  const patioD = 3.4
  const patioGap = 1.6
  const px = Math.min(Math.max(bx - patioW / 2, -west + 0.5), W + east - patioW - 0.5)
  return {
    x: -west,
    y: -back,
    w: W + west + east,
    d: D + back + front + street,
    zones: [
      { id: 'back-lawn', kind: 'lawn', x: -west, y: -back, w: W + west + east, d: back, placeable: true },
      { id: 'patio', kind: 'patio', x: px, y: -patioGap - patioD, w: patioW, d: patioD },
      { id: 'west-lawn', kind: 'lawn', x: -west, y: 0, w: west, d: D },
      { id: 'east-lawn', kind: 'lawn', x: W, y: 0, w: east, d: D },
      { id: 'front-lawn', kind: 'lawn', x: -west, y: D, w: W + west + east, d: front, placeable: true },
      { id: ZONE_ID.frontPath, kind: 'path', x: fx - pathW / 2, y: D, w: pathW, d: front },
      { id: 'street', kind: 'street', x: -west, y: D + front, w: W + west + east, d: street },
    ],
    arrival: { x: fx, y: D + front + street * 0.5 },
    drinks: { x: px + patioW - 1.2, y: -4.2, yaw: 0 },
    attraction: { x: fx - 4.0, y: D + 3.2, yaw: Math.PI / 2 },
    hangouts: [
      { x: px + patioW + 1.6, y: -3.6, r: 1.1 },
      { x: W * 0.25, y: -4.4, r: 1.3 },
      { x: W * 0.75, y: -4.6, r: 1.3 },
      { x: fx + 2.8, y: D + 2.4, r: 1.1 },
    ],
    tables: defaultTables(W, -back, px, patioW),
  }
}

/** two tables on the back lawn: a long one for games near the patio, a round one further out */
export const defaultTables = (W: number, backY: number, patioX: number, patioW: number): Table[] => [
  { x: Math.min(W - 1.5, patioX + patioW + 2.4), y: backY + 2.6, yaw: 0, kind: 'long' },
  { x: Math.max(1.2, W * 0.3), y: backY + 1.6, yaw: 0.4, kind: 'round' },
]

export const tablesOf = (site: Site): Table[] => site.tables ?? []

export const siteOf = (layout: Layout): Site => layout.site ?? defaultSite(layout)

/* ---------- storeys ---------- */

export const roomLevel = (r: Room) => r.level ?? 0
export const wallLevel = (w: Wall) => w.level ?? 0

/** the storeys present in a layout, ascending */
export const levelsOf = (layout: Layout): number[] =>
  [...new Set([...layout.rooms.map(roomLevel), ...layout.walls.map(wallLevel)])].sort((a, b) => a - b)

/**
 * The storey the 3D scene renders and the party walks: only level-`level` rooms and walls.
 * Same id, so scene keys and the world cache treat it as the same house. Returns the input
 * untouched when it is single-storey.
 */
export const levelOf = (layout: Layout, level = 0): Layout => {
  if (!layout.rooms.some((r) => roomLevel(r) !== level) && !layout.walls.some((w) => wallLevel(w) !== level)) return layout
  return {
    ...layout,
    rooms: layout.rooms.filter((r) => roomLevel(r) === level),
    walls: layout.walls.filter((w) => wallLevel(w) === level),
  }
}

/* ---------- derived site pieces: the street, its gates and the paths through them ---------- */

/** zone ids the default site and the plan compiler write, and the yard code looks for */
export const ZONE_ID = { frontPath: 'front-path', sidePath: 'side-path', driveway: 'driveway' } as const

/** plan y of the street edge (the front fence line): the street zone's top, else the site's south edge */
export const streetYOf = (site: Site): number => site.zones.find((z) => z.kind === 'street')?.y ?? site.y + site.d

/** a path reaching (within 0.3 m of) the street is a gate in the front fence */
export const gatesOf = (site: Site): SiteZone[] => {
  const streetY = streetYOf(site)
  return site.zones.filter((z) => z.kind === 'path' && z.y + z.d >= streetY - 0.3)
}

/** the low yard fence, plan space: inset 0.1 m from the site's west, east and back edges and from the street */
export const fenceRect = (site: Site) => ({ x0: site.x + 0.1, x1: site.x + site.w - 0.1, y0: site.y + 0.1, y1: streetYOf(site) - 0.1 })

/** the front path: the zone so named, else the path the front door opens onto, else the first gate */
export const frontPathOf = (layout: Layout, site: Site = siteOf(layout)): SiteZone | null => {
  const named = site.zones.find((z) => z.kind === 'path' && z.id === ZONE_ID.frontPath)
  if (named) return named
  const f = openingPoint(layout, 'front')
  const under = f ? site.zones.find((z) => z.kind === 'path' && f[0] >= z.x - 0.2 && f[0] <= z.x + z.w + 0.2) : undefined
  return under ?? gatesOf(site)[0] ?? null
}

/** a path down the side of the house: named so, or hugging an end wall for more than 4 m */
export const isSidePassage = (layout: Layout, z: SiteZone) =>
  z.kind === 'path' && (z.id === ZONE_ID.sidePath || ((Math.abs(z.x - layout.width) < 0.35 || Math.abs(z.x + z.w) < 0.35) && z.d > 4))

/** the side passage guests can take round the house (the named one first), or null */
export const sidePassageOf = (layout: Layout, site: Site = siteOf(layout)): SiteZone | null =>
  site.zones.find((z) => z.kind === 'path' && z.id === ZONE_ID.sidePath) ?? site.zones.find((z) => isSidePassage(layout, z)) ?? null

/** the driveway: the zone the plan names so, else a front-reaching path that runs up to a garage */
export const drivewayOf = (layout: Layout, site: Site = siteOf(layout)): SiteZone | null => {
  const named = site.zones.find((z) => z.id === ZONE_ID.driveway)
  if (named) return named
  const garages = layout.rooms.filter((r) => r.kind === 'garage' && roomLevel(r) === 0)
  return (
    site.zones.find(
      (z) =>
        z.kind === 'path' &&
        z.d > 2 &&
        garages.some((g) => g.y + g.d > layout.depth - 0.6 && z.x < g.x + g.w - 0.5 && z.x + z.w > g.x + 0.5 && z.y <= layout.depth + 0.3),
    ) ?? null
  )
}

/**
 * A roll-up door where a ground-floor garage meets the street face and a driveway runs up to it. Centred on
 * the stretch the driveway and the garage share, at most a double door wide, on the wall centre line.
 */
export const garageDoorOf = (layout: Layout, site: Site = siteOf(layout)): Feature | null => {
  const drive = drivewayOf(layout, site)
  if (!drive) return null
  const r2 = (v: number) => Math.round(v * 100) / 100
  for (const g of layout.rooms) {
    if (g.kind !== 'garage' || roomLevel(g) !== 0) continue
    const face = g.y + g.d
    if (face < layout.depth - 0.6) continue
    const a = Math.max(g.x, drive.x)
    const b = Math.min(g.x + g.w, drive.x + drive.w)
    if (b - a < 2) continue
    const w = Math.min(4.9, g.w - 1.0)
    if (w < 2.2) continue
    const c = Math.min(g.x + g.w - 0.5 - w / 2, Math.max(g.x + 0.5 + w / 2, (a + b) / 2))
    const wall = layout.walls.find(
      (wl) => wl.exterior && wallLevel(wl) === 0 && Math.abs(wl.from[1] - wl.to[1]) < 1e-3 && Math.abs(wl.from[1] - face) < 0.4,
    )
    const y = wall ? wall.from[1] : face + WALL_DEFAULTS.thickness / 2
    return { kind: 'garageDoor', x: r2(c), y: r2(y), rot: 0, w: r2(w) }
  }
  return null
}

/* ---------- courts: open-air ground inside the footprint (types.ts ZoneKind) ---------- */

/** what a host reads for a zone: its name, else its id de-hyphenated ("back lawn") */
export const zoneName = (z: SiteZone) => z.name ?? z.id.replace(/-/g, ' ')

/** room names that are only an adjective ("Dining"): said after "the", they need "room" */
const BARE_ROOM = new Set(['dining', 'living', 'family', 'sitting', 'drawing', 'utility', 'games', 'media', 'rec', 'tv'])

/** a room's name as it reads after "the" in a sentence: lower case, with "room" after a bare "Dining" ("the dining room") */
export const roomPhrase = (name: string) => {
  const n = name.trim().toLowerCase()
  return BARE_ROOM.has(n) ? `${n} room` : n
}

/** the courts a site lists (only a hand-authored site has any; the default site never makes one) */
export const courtsOf = (site: Site): SiteZone[] => site.zones.filter((z) => z.kind === 'court')

/** the court a plan point stands in, or null. Reads the authored site only, so it allocates nothing (hot paths call it). */
export const courtAt = (layout: Layout, x: number, y: number): SiteZone | null => {
  const zones = layout.site?.zones
  if (!zones) return null
  for (const z of zones) if (z.kind === 'court' && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d) return z
  return null
}

/** inside the house proper: on the footprint and not out in a court */
export const inHouse = (layout: Layout, x: number, y: number) => x >= 0 && x <= layout.width && y >= 0 && y <= layout.depth && !courtAt(layout, x, y)

/** a court's open side, where it steps down to the yard: the span along the footprint's back or front edge */
export interface CourtSteps {
  x0: number
  x1: number
  side: 'back' | 'front'
}
const NO_STEPS: CourtSteps[] = []
const stepsMemo = new WeakMap<Layout, CourtSteps[]>()
/** every court's open side (a court reaching the footprint's back or front edge), cached per layout */
export const courtStepsOf = (layout: Layout): CourtSteps[] => {
  if (!layout.site) return NO_STEPS
  let out = stepsMemo.get(layout)
  if (!out) {
    out = []
    for (const z of courtsOf(layout.site)) {
      const x0 = z.x + 0.05
      const x1 = z.x + z.w - 0.05
      if (z.y <= 0.3) out.push({ x0, x1, side: 'back' })
      if (z.y + z.d >= layout.depth - 0.3) out.push({ x0, x1, side: 'front' })
    }
    stepsMemo.set(layout, out)
  }
  return out
}

/** a patio big enough to be the owner's covered one; the defaults' 5 m patio stays open to the sky */
export const isCoveredPatio = (z: SiteZone) => z.kind === 'patio' && z.w >= 6 && z.d >= 2.4
