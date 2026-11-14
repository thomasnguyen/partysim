// The shopping list: every placeable in the toy maps to one real product with a real link and the price seen on
// its page. Prices were read off each retailer's product page on 2026-11-07 (Home Depot and Lowe's show a local
// store's price; ours came from the San Francisco Bay Area). They change: the sheet always says "about".
// No invented products: anything we could not open and price was left out. The game supplies were read on 2026-11-08
// (Target shows a local store's price, ours from the San Francisco Bay Area).
import type { Layout, PlacedProp, PlacedYardProp } from '../layout/types'
import type { Cue, IconId, PartyEvent } from '../sim/types'
import { rulesOf, type SupplyId } from '../sim/games'
import { planDecor, type DecorPlan } from './decorPlan'
import type { LookId } from './looks'

export type MapsTo =
  | 'prop:pumpkin'
  | 'prop:candle'
  | 'prop:ghost'
  | 'prop:fog'
  | 'yard:pathlights'
  | 'yard:fogmachine'
  | 'reaper'
  | 'decor:tombstones'
  | 'decor:stringlights'
  | 'decor:cobwebs'
  | 'decor:hay'
  | 'decor:lanterns'
  | 'decor:firepit'
  /** a consumable: fog fluid for every fog machine on the list */
  | 'supply:fogfluid'
  /** what a game on the night needs (sim/games.ts) */
  | `supply:${SupplyId}`

export type Group = 'Inside' | 'Yard' | 'Scares' | 'Games'

export interface Product {
  id: string
  /** the product's name, shortened from the retailer's listing */
  name: string
  retailer: string
  url: string
  /** dollars, as shown on the page */
  price: number
  /** the day the price was read */
  checked: string
  /** what one purchase is, e.g. "6-pack" */
  unit: string
  /** how many placed items one purchase covers */
  qtyPer: number
  mapsTo: MapsTo
  group: Group
  /** how a placed count reads: [one, many] */
  noun: readonly [string, string]
  /** a game supply: how many of `noun` one game uses when its rules don't say it in those words (default 1) */
  perGame?: number
}

const CHECKED = '2026-11-07'
const CHECKED_GAMES = '2026-11-08'

export const CATALOG = [
  // ---- inside ----
  {
    id: 'jack-o-lanterns', name: "LED jack-o'-lanterns, set of 3", retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/Northlight-LED-Lighted-Jack-O-Lantern-Outdoor-Halloween-Decorations-Set-of-3-35681652/330880111',
    price: 94.98, checked: CHECKED, unit: 'set of 3', qtyPer: 3, mapsTo: 'prop:pumpkin', group: 'Inside', noun: ['pumpkin', 'pumpkins'],
  },
  {
    id: 'led-tapers', name: 'LED taper candles, 4-pack', retailer: 'Target',
    url: 'https://www.target.com/p/4pk-led-taper-candle-set-cream-threshold-8482/-/A-91271800',
    price: 20.0, checked: CHECKED, unit: '4 candles', qtyPer: 1, mapsTo: 'prop:candle', group: 'Inside', noun: ['candle cluster', 'candle clusters'],
  },
  {
    id: 'flying-ghost', name: 'Small flying ghost', retailer: 'Spirit Halloween',
    url: 'https://www.spirithalloween.com/product/small-flying-ghost-decorations/55717.uts',
    price: 19.99, checked: CHECKED, unit: 'each', qtyPer: 1, mapsTo: 'prop:ghost', group: 'Inside', noun: ['ghost', 'ghosts'],
  },
  {
    id: 'fog-400', name: '400-watt fog machine', retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/Eliminator-Lighting-VF400EP-400-Watt-Fog-Machine-with-Remote-VF400EP/330335507',
    price: 72.99, checked: CHECKED, unit: 'one per foggy room', qtyPer: 1, mapsTo: 'prop:fog', group: 'Inside', noun: ['foggy room', 'foggy rooms'],
  },
  // ---- yard ----
  {
    id: 'path-lights', name: 'Solar path lights, 8-pack', retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/GIGALUMI-Solar-Black-integrated-LED-Path-Light-with-Waterproof-8-Pack-P-L-YD-WH1/316609782',
    price: 27.85, checked: CHECKED, unit: '8-pack', qtyPer: 8, mapsTo: 'yard:pathlights', group: 'Yard', noun: ['stake light', 'stake lights'],
  },
  {
    id: 'string-lights', name: 'Edison string lights, 48 ft', retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/Westinghouse-24-Bulbs-48-ft-Indoor-Outdoor-Plug-in-Color-Changing-LED-Edison-String-Light-RMTHDSL009601HR/336065177',
    price: 59.98, checked: CHECKED, unit: '48 ft strand', qtyPer: 48, mapsTo: 'decor:stringlights', group: 'Yard', noun: ['ft', 'ft'],
  },
  {
    id: 'solar-lanterns', name: 'Black solar lanterns, 4-pack', retailer: 'Target',
    url: 'https://www.target.com/p/c-cattleya-4-pack-matte-black-outdoor-lantern-with-integrated-led-and-clip-for-landscape-pathway/-/A-1010416241',
    price: 58.49, checked: CHECKED, unit: '4-pack', qtyPer: 4, mapsTo: 'decor:lanterns', group: 'Yard', noun: ['lantern', 'lanterns'],
  },
  {
    id: 'tombstones', name: 'Foam tombstones, 6-pack', retailer: 'Amazon',
    url: 'https://www.amazon.com/dp/B0B593ZPZS',
    price: 29.97, checked: CHECKED, unit: '6-pack', qtyPer: 6, mapsTo: 'decor:tombstones', group: 'Yard', noun: ['tombstone', 'tombstones'],
  },
  {
    id: 'webbing', name: 'Stretch spider webbing', retailer: 'Spirit Halloween',
    url: 'https://www.spirithalloween.com/product/wicked-webbing/285558.uts',
    price: 21.99, checked: CHECKED, unit: '300 sq ft', qtyPer: 8, mapsTo: 'decor:cobwebs', group: 'Yard', noun: ['web', 'webs'],
  },
  {
    id: 'straw-bale', name: 'Decorative straw bale', retailer: "Lowe's",
    url: 'https://www.lowes.com/pd/EZ-Straw-Decorative-Straw-Bale-Lightweight-No-Mess-Hay-Bale-for-Fall-Halloween-Decor/9035721',
    price: 24.33, checked: CHECKED, unit: 'each', qtyPer: 1, mapsTo: 'decor:hay', group: 'Yard', noun: ['bale', 'bales'],
  },
  {
    id: 'fire-pit', name: 'Steel wood-burning fire pit', retailer: "Lowe's",
    url: 'https://www.lowes.com/pd/allen-roth-Aspen-32-In-Deep-Bowl-Fire-Pit/5005330887',
    price: 129.0, checked: CHECKED, unit: '31.5 in', qtyPer: 1, mapsTo: 'decor:firepit', group: 'Yard', noun: ['fire pit', 'fire pits'],
  },
  // ---- scares ----
  {
    id: 'reaper', name: '7 ft animated grim reaper', retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/Joyfy-7-ft-Grim-Reaper-Skeleton-Halloween-Decoration-w-Scythe-Light-and-IR-Sensor-Animatronic-Indoor-Covered-Outdoor-Prop-16557/335367412',
    price: 249.99, checked: CHECKED, unit: 'each', qtyPer: 1, mapsTo: 'reaper', group: 'Scares', noun: ['reaper', 'reapers'],
  },
  {
    id: 'fog-1200', name: '1200-watt yard fog machine', retailer: 'Home Depot',
    url: 'https://www.homedepot.com/p/Justincity-1200-Watt-Fog-Machine-with-1-Gallon-Tank-and-Remote-Control-for-Halloween-Party-and-Stage-Decor-025SA1128D/337827779',
    price: 199.0, checked: CHECKED, unit: 'each', qtyPer: 1, mapsTo: 'yard:fogmachine', group: 'Scares', noun: ['fog machine', 'fog machines'],
  },
  {
    id: 'fog-fluid', name: 'Fog machine fluid, gallon', retailer: 'Spirit Halloween',
    url: 'https://www.spirithalloween.com/product/fog-machine-fluid-gallon/3739.uts',
    // counted in quarts: a 400 W machine burns about a quart over the six-hour night, a big yard machine a gallon
    price: 26.99, checked: CHECKED, unit: 'gallon', qtyPer: 4, mapsTo: 'supply:fogfluid', group: 'Scares', noun: ['quart', 'quarts'],
  },
  // ---- games: one line per supply the night's games list (sim/games.ts); counted per game, in the rules' own numbers ----
  {
    id: 'party-cups', name: 'Party cups, 18 oz', retailer: 'Target',
    url: 'https://www.target.com/p/disposable-red-plastic-cups-18oz-up-up/-/A-79620967',
    price: 5.89, checked: CHECKED_GAMES, unit: '72 cups', qtyPer: 72, mapsTo: 'supply:cups', group: 'Games', noun: ['cup', 'cups'],
  },
  {
    id: 'pong-balls', name: 'Ping pong balls, 12-pack', retailer: 'Target',
    url: 'https://www.target.com/p/franklin-sports-40mm-table-tennis-balls-12ct/-/A-52846381',
    price: 5.99, checked: CHECKED_GAMES, unit: '12 balls', qtyPer: 12, mapsTo: 'supply:pingpong', group: 'Games', noun: ['ball', 'balls'],
  },
  {
    id: 'glow-balls', name: 'Glow pong balls, 6-pack', retailer: 'Amazon',
    url: 'https://www.amazon.com/dp/B00V57KP1G',
    price: 9.99, checked: CHECKED_GAMES, unit: '6 balls', qtyPer: 6, mapsTo: 'supply:glowballs', group: 'Games', noun: ['ball', 'balls'],
  },
  {
    id: 'toilet-paper', name: 'Toilet paper, 12 rolls', retailer: 'Target',
    url: 'https://www.target.com/p/soft-strong-toilet-paper-up-up/-/A-54278969?preselect=1007821193',
    // the rules say two rolls a team and as many teams as the room holds: a pack per game is six teams
    price: 9.99, checked: CHECKED_GAMES, unit: '12 rolls', qtyPer: 12, perGame: 12, mapsTo: 'supply:toiletpaper', group: 'Games', noun: ['roll', 'rolls'],
  },
  {
    id: 'carving-kit', name: 'Pumpkin carving kit', retailer: 'Amazon',
    url: 'https://www.amazon.com/dp/B075D21BC2',
    // the rules say a kit per two seats and up to eight pumpkins at the table: a full table is four
    price: 13.99, checked: CHECKED_GAMES, unit: 'each', qtyPer: 1, perGame: 4, mapsTo: 'supply:carvingkit', group: 'Games', noun: ['kit', 'kits'],
  },
  {
    id: 'apples', name: 'Gala apples', retailer: 'Target',
    url: 'https://www.target.com/p/gala-apple-each/-/A-15014055',
    price: 0.59, checked: CHECKED_GAMES, unit: 'each', qtyPer: 1, mapsTo: 'supply:apples', group: 'Games', noun: ['apple', 'apples'],
  },
  {
    id: 'bobbing-tub', name: 'Clear 4-gallon tub', retailer: 'Target',
    url: 'https://www.target.com/p/4gal-plastic-beverage-tub-room-essentials-8482/-/A-82325948',
    price: 10.0, checked: CHECKED_GAMES, unit: 'each', qtyPer: 1, mapsTo: 'supply:tub', group: 'Games', noun: ['tub', 'tubs'],
  },
  {
    id: 'karaoke-mic', name: 'Bluetooth karaoke mic', retailer: 'Amazon',
    url: 'https://www.amazon.com/dp/B071SGMQ7V',
    price: 19.99, checked: CHECKED_GAMES, unit: 'each', qtyPer: 1, mapsTo: 'supply:mic', group: 'Games', noun: ['mic', 'mics'],
  },
  {
    id: 'photo-backdrop', name: 'Castle photo backdrop', retailer: 'Amazon',
    url: 'https://www.amazon.com/dp/B0H2911FLL',
    price: 6.99, checked: CHECKED_GAMES, unit: 'each', qtyPer: 1, mapsTo: 'supply:backdrop', group: 'Games', noun: ['backdrop', 'backdrops'],
  },
  {
    id: 'glow-sticks', name: 'Glow sticks, 200-pack', retailer: 'Target',
    url: 'https://www.target.com/p/200ct-party-favor-glow-sticks-39-pack-spritz-8482/-/A-81838452',
    // the rules ask for a tube of 50 a game: one pack covers four
    price: 14.0, checked: CHECKED_GAMES, unit: '200 sticks', qtyPer: 200, perGame: 50, mapsTo: 'supply:glowsticks', group: 'Games', noun: ['glow stick', 'glow sticks'],
  },
  {
    id: 'markers', name: 'Sharpie markers, 5-pack', retailer: 'Target',
    url: 'https://www.target.com/p/sharpie-5pk-permanent-markers-fine-tip-multicolored/-/A-78025450',
    price: 4.89, checked: CHECKED_GAMES, unit: '5 markers', qtyPer: 1, mapsTo: 'supply:markers', group: 'Games', noun: ['pack', 'packs'],
  },
] as const satisfies readonly Product[]

export type ProductId = (typeof CATALOG)[number]['id']

export const PRICES_CHECKED = 'Nov 7–8, 2026'

// ---- what is on screen now ----

type DecorFamily = 'tombstones' | 'stringlights' | 'cobwebs' | 'hay' | 'lanterns' | 'firepit' | 'gatepumpkins'

/**
 * Which yard decor a look puts on the shopping list. With no look applied, the yard's set dressing is the toy's
 * scenery and stays off the list; a look is a plan to buy, so its decor counts. When `planDecor` learns to thin
 * the decor by look, pass the look to it in `decorFor` and these lists can open up to everything.
 */
export const LOOK_DECOR: Record<LookId, DecorFamily[]> = {
  'pumpkin-patch': ['gatepumpkins', 'hay', 'stringlights'],
  graveyard: ['tombstones', 'cobwebs'],
  'full-haunt': ['tombstones', 'stringlights', 'cobwebs', 'hay', 'lanterns', 'firepit', 'gatepumpkins'],
}

let decorMemo: { layout: Layout; plan: DecorPlan } | null = null
export const decorFor = (layout: Layout): DecorPlan => {
  if (decorMemo?.layout !== layout) decorMemo = { layout, plan: planDecor(layout) }
  return decorMemo.plan
}

const swagFeet = (d: DecorPlan) => {
  let m = 0
  for (const s of d.swags) m += Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]) + s.sag
  return Math.round(m * 3.281)
}

/** stakes along a path-light run: about one every 1.5 m, both ends lit */
export const stakes = (p: PlacedYardProp) => Math.max(4, Math.ceil((p.length ?? 6) / 1.5) + 1)

export interface ShopState {
  props: PlacedProp[]
  yardProps: PlacedYardProp[]
  layout: Layout
  lookId: LookId | null
  /** the night's events: each game adds its supplies. Left out (a look's price), the list is decor only. */
  events?: readonly PartyEvent[]
  /** the host's cues: a fog roll needs a fog machine where none stands. Flicker and Door slam have no product yet. */
  cues?: readonly Cue[]
}

/**
 * What the host's fog rolls add: a room fogged by a roll and by no fog toy is one more foggy room; a yard side (front
 * or back, as shop/places.ts files the yard) with a roll and no fog machine is one more yard machine, at its first roll.
 */
export function fogRollNeeds(s: ShopState): { rooms: { roomId: string; x: number; y: number }[]; yards: { x: number; y: number }[] } {
  const rooms: { roomId: string; x: number; y: number }[] = []
  const yards: { x: number; y: number }[] = []
  if (!s.cues?.length) return { rooms, yards }
  const side = (y: number) => (y > s.layout.depth / 2 ? 'front' : 'back')
  const fogged = new Set(s.props.filter((p) => p.kind === 'fog').map((p) => p.roomId))
  const machined = new Set(s.yardProps.filter((p) => p.kind === 'fogmachine').map((p) => side(p.y)))
  for (const c of s.cues) {
    if (c.kind !== 'scare' || c.scare !== 'fog') continue
    if (c.roomId !== null) {
      if (fogged.has(c.roomId)) continue
      fogged.add(c.roomId)
      rooms.push({ roomId: c.roomId, x: c.x, y: c.y })
    } else {
      if (machined.has(side(c.y))) continue
      machined.add(side(c.y))
      yards.push({ x: c.x, y: c.y })
    }
  }
  return { rooms, yards }
}

export interface Line {
  /** stable key for animation (the product id) */
  key: string
  group: Group
  item: Product
  /** placed items this line covers, in the product's noun */
  qty: number
  /** purchases needed */
  packs: number
  cost: number
  /** a game supply: the games it serves, as a caption ("for Beer pong twice"), the first game's glyph, and their event ids */
  serves?: { text: string; icon: IconId; events: string[] }
}

/** placed counts per placeable for the current state */
export function countsFor(s: ShopState): Partial<Record<MapsTo, number>> {
  const c: Partial<Record<MapsTo, number>> = {}
  const add = (k: MapsTo, n: number) => {
    if (n > 0) c[k] = (c[k] ?? 0) + n
  }
  const fogRooms = new Set<string>()
  for (const p of s.props) {
    if (p.kind === 'fog') fogRooms.add(p.roomId)
    else add(`prop:${p.kind}` as MapsTo, 1)
  }
  add('prop:fog', fogRooms.size)
  for (const y of s.yardProps) {
    if (y.kind === 'pathlights') add('yard:pathlights', stakes(y))
    else if (y.kind === 'fogmachine') add('yard:fogmachine', 1)
    // a speaker has no catalog row yet (no product was opened and priced for it) and a second drinks table is a
    // table the host already has, so the list leaves both off
  }
  const rolls = fogRollNeeds(s)
  add('prop:fog', rolls.rooms.length)
  add('yard:fogmachine', rolls.yards.length)
  add('reaper', 1)
  const shown = s.lookId ? LOOK_DECOR[s.lookId] : []
  if (shown.length) {
    const d = decorFor(s.layout)
    if (shown.includes('tombstones')) add('decor:tombstones', d.tombstones.length)
    if (shown.includes('stringlights')) add('decor:stringlights', swagFeet(d))
    if (shown.includes('cobwebs')) add('decor:cobwebs', d.cobwebs.length)
    if (shown.includes('hay')) add('decor:hay', d.hay.length)
    if (shown.includes('lanterns')) add('decor:lanterns', d.lanterns.length + d.tableLanterns.length)
    if (shown.includes('firepit')) add('decor:firepit', d.firePit ? 1 : 0)
    if (shown.includes('gatepumpkins')) add('prop:pumpkin', d.gatePumpkins.length)
  }
  // fluid in quarts: a quart per 400 W machine, a gallon per yard machine
  add('supply:fogfluid', (c['prop:fog'] ?? 0) + (c['yard:fogmachine'] ?? 0) * 4)
  return c
}

const GROUPS: Group[] = ['Inside', 'Yard', 'Scares', 'Games']

interface Use {
  label: string
  icon: IconId
  /** the PartyEvent this use belongs to */
  event: string
  /** the rules' own words for one game's need: "40 cups", "6 balls, for Blackout" */
  qty: string
}

/**
 * Which game events need each supply. A supply the rules tie to a twist (`Supply.twist`) counts only when
 * the host picked that twist, so choosing Blackout is what puts glow balls on the list.
 */
function usesOf(events: readonly PartyEvent[]): Map<MapsTo, Use[]> {
  const out = new Map<MapsTo, Use[]>()
  for (const e of events) {
    const rules = rulesOf(e)
    if (!rules) continue
    for (const sup of rules.supplies) {
      if (sup.twist && sup.twist !== e.twist) continue
      const twist = sup.twist ? rules.twists.find((t) => t.id === sup.twist) : undefined
      const key: MapsTo = `supply:${sup.id}`
      // a twist reads as the game's name: "Blackout beer pong", so the caption stays one line
      const label = twist ? `${twist.name} ${e.label.toLowerCase()}` : e.label
      out.set(key, [...(out.get(key) ?? []), { label, icon: e.icon, event: e.id, qty: sup.qty }])
    }
  }
  return out
}

/** one game's need in the product's noun: the rules' number when they say it in those words ("40 cups"), else `perGame` */
const perGame = (item: Product, qty: string) => {
  const m = /^(\d+) ([^,]+)/.exec(qty)
  return m && (m[2] === item.noun[0] || m[2] === item.noun[1]) ? Number(m[1]) : (item.perGame ?? 1)
}

const TIMES = ['', '', 'twice', 'three times']
/** "for Beer pong", "for Beer pong twice", "for Beer pong, Flip cup" */
function servesText(uses: Use[]): string {
  const n = new Map<string, number>()
  for (const u of uses) n.set(u.label, (n.get(u.label) ?? 0) + 1)
  const parts = [...n].map(([label, k]) => (k > 1 ? `${label} ${TIMES[k] ?? `${k} times`}` : label))
  return `for ${parts.join(', ')}`
}

/** the shopping list, in group order, one line per product */
export function linesFor(s: ShopState): Line[] {
  const counts = countsFor(s)
  const uses = usesOf(s.events ?? [])
  const out: Line[] = []
  for (const g of GROUPS) {
    for (const item of CATALOG) {
      if (item.group !== g) continue
      const us = g === 'Games' ? uses.get(item.mapsTo) : undefined
      const qty = us ? us.reduce((a, u) => a + perGame(item, u.qty), 0) : (counts[item.mapsTo] ?? 0)
      if (!qty) continue
      const packs = Math.ceil(qty / item.qtyPer)
      const serves = us?.[0] ? { text: servesText(us), icon: us[0].icon, events: us.map((u) => u.event) } : undefined
      out.push({ key: item.id, group: g, item, qty, packs, cost: Math.round(packs * item.price * 100) / 100, serves })
    }
  }
  return out
}

export const totalFor = (s: ShopState) => linesFor(s).reduce((a, l) => a + l.cost, 0)

/** "about $24": whole dollars, rounded */
export const about = (dollars: number) => `about $${Math.round(dollars).toLocaleString('en-US')}`
export const dollars = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

/** a line's caption: "6 tombstones · 1 × 6-pack" */
export function lineDetail(l: Line): string {
  const { item, qty, packs } = l
  if (item.mapsTo === 'supply:fogfluid') return `${packs} ${packs === 1 ? 'gallon' : 'gallons'} for the night`
  // a game supply: "4 kits", "72 cups" for one pack, "2 × 72 cups" for more
  if (l.serves) return (item.unit === 'each' ? `${qty} ${qty === 1 ? item.noun[0] : item.noun[1]}` : packs === 1 ? item.unit : `${packs} × ${item.unit}`).replace(/ /g, '\u00a0')
  if (item.mapsTo === 'decor:stringlights') return `${qty} ft of lights · ${packs} ${packs === 1 ? 'strand' : 'strands'}`
  const noun = qty === 1 ? item.noun[0] : item.noun[1]
  if (item.qtyPer === 1) return `${qty} ${noun}`
  return `${qty} ${noun} · ${packs} × ${item.unit}`
}
