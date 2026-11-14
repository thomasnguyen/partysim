// The seeded, grid-navigating party world: guest behaviour, moods and the timeline. Pure TypeScript: no React, no
// three.js. src/sim/types.ts is the contract it implements; the numbers are in ./tuning, the walkable site in
// ./siteNav, where an event's crowd stands in ./gathering.
import { doorKey } from '../layout/arrange'
import type { Hangout, Layout, PlacedYardProp, RoomLight } from '../layout/types'
import { alongWall, courtsOf, gatesOf, isCoveredPatio, pointInRoom, roomCenter, roomPhrase, zoneName } from '../layout/derive'
import { makePathFinder } from './astar'
import { planGathering, type Gathering } from './gathering'
import { twistOf } from './games'
import { boothSpotsOf, foodLobes, foodTablesOf, layFoodLine } from './places'
import { mulberry32, range } from './rng'
import { INVENTED_NAMES, variantForName } from './names'
import { siteNav } from './siteNav'
import {
  ACTIVE_TIME,
  ARRIVE_EPS,
  ATTRACTION_RADIUS,
  BAR_BOX_R,
  BAND_SLACK,
  BOOTH_R,
  BORED_AFTER,
  CIRCLE_GAP,
  CIRCLE_JOIN_R,
  CIRCLE_LIFE_MAX,
  CIRCLE_LIFE_MIN,
  CIRCLE_MAX,
  CIRCLE_R,
  CIRCLE_STAY_MAX,
  CIRCLE_STAY_MIN,
  FRIEND_PULL,
  GROUP_GAP_MAX,
  GROUP_GAP_MIN,
  GROUP_SHARE,
  LEAVE_TOGETHER,
  LONER_JOIN,
  LONER_REACH,
  LOUD_DRAIN,
  LOUD_HOLD,
  LOUD_PATIENCE_MAX,
  LOUD_PATIENCE_MIN,
  MAX_CIRCLES,
  MET_BOOST,
  SPEAKER_LOUD,
  TALK_CAP,
  TALK_EVERY_MAX,
  TALK_EVERY_MIN,
  BORED_DRAIN,
  CHEER_CAP,
  COOLDOWN_TIME,
  CROWD_AFTER,
  CROWD_DRAIN,
  CROWD_PUSHERS,
  DANCE_BOOST,
  DANCE_MAX,
  DANCE_MIN,
  DELIGHT_EVERY_MAX,
  DELIGHT_EVERY_MIN,
  DRINK_BOOST,
  EMOTE_CAP,
  EMOTE_CHEER,
  EMOTE_GRIPE,
  EMOTE_SHORT,
  EVENT_BOOST,
  FOG_BOX_R,
  FOG_EMOTE_CHANCE,
  FOG_RADIUS,
  FOG_SLOW,
  FOG_THRILL,
  GIVE_UP_AFTER,
  GIVE_UP_MOOD,
  GRIPE_EVERY_MAX,
  GRIPE_EVERY_MIN,
  GRIPE_VOICED_AFTER,
  HOME_RADIUS,
  HUNT_DWELL_MAX,
  HUNT_DWELL_MIN,
  HUNT_INDOORS,
  HUNT_INSET,
  HUNT_DASH_WINDOW,
  HUNT_SCRAMBLE,
  JOIN_BOOST,
  LEAVE_MAX,
  LEAVE_MIN,
  LIT_QUEUE,
  LIT_SOCIAL,
  MAX_BARS,
  MAX_BOOTHS,
  MAX_FOGS,
  MAX_SPEAKERS,
  MIN_ATTRACTION_CLEARANCE,
  MISERABLE,
  MOOD_ARRIVE,
  MOOD_ARRIVE_SPREAD,
  QUEUE_DRAIN,
  QUEUE_DRAWN,
  QUEUE_LONG,
  QUEUE_SPACING,
  QUEUE_START,
  SEP_DIST,
  SOCIAL_BOOST,
  SPAWN_MAX,
  SPAWN_MIN,
  SPEAKER_BOX_R,
  SPEAKER_HEAR,
  SPEAKER_PULL,
  SPEAKER_REACH,
  STARTLE_DROP,
  STARTLE_RADIUS,
  STORY_CAP,
  STUCK_GIVE_UP,
  STUCK_REPLAN,
  THIRST_AFTER,
  THIRST_DRAIN,
  THRILL,
  THRILL_TIME,
  THROUGH_HOUSE_SHARE,
  THROUGH_HOUSE_SHARE_LIT,
  TOAST_BOOST,
  TRIGGER_OFFSET,
  TRIGGER_RADIUS,
  WINNER_BOOST,
  COZY_LIFE,
  COZY_PULL,
  COZY_TALK,
  DARK_LINGER_MAX,
  DARK_LINGER_MIN,
  DARK_REAPER_R,
  DARK_THRILL,
  FOOD_BOOST,
  FOOD_PATIENCE,
  FOOD_PECKISH,
  FOOD_HALF_W,
  FOOD_LANE_PLACES,
  FOOD_LANE_CLEAR,
  CIRCLE_DOOR_CLEAR,
  CIRCLE_LANE_CLEAR,
  FIRE_PIT_CLEAR,
  FIRE_PIT_R,
  QUEUE_JOIN_R,
  HUNGER_CALL,
  FOOD_QUEUE_CAP,
  FOOD_WAVE,
  HUNGER_AGAIN_MAX,
  HUNGER_AGAIN_MIN,
  HUNGER_DRAIN,
  HUNGER_FIRST_MAX,
  HUNGER_FIRST_MIN,
  HUNGRY_AFTER,
  MAX_FOODS,
  PLATE_MAX,
  PLATE_MIN,
  SERVE_MAX,
  SERVE_MIN,
  PASS_STEP,
  SCARE_SLAM_R,
  DROP_REACT,
  SCARE_FOG_R,
  TROUBLE_ICE_SLOW,
  TROUBLE_CRASH_GAP,
  TROUBLE_POSTS,
  TROUBLE_POST_GAP,
} from './tuning'
import {
  makeGuestBuffers,
  MAX_GUESTS,
  MET_IDS,
  MINUTES_PER_SECOND,
  PARTY_LENGTH_MIN,
  STEP_DT,
  STORY,
  DOING,
  S,
  EMOTE,
  GRIPE,
  MOOD_GRUMPY,
  MOOD_HAPPY,
  VARIANTS,
  GUEST_STATES,
  GRIPES,
  WINNER_MINUTES,
  type AttractionState,
  type CostumeWinner,
  type GripeName,
  type GuestBuffers,
  type GuestReadout,
  type StoryLog,
  type GuestStateName,
  type PartyEvent,
  type PartySummary,
  type TableSpot,
  type World,
  CUE,
  MAX_CUES,
  type Cue,
  type CueKind,
  type CueLog,
  type ScareKind,
  TROUBLE,
  TROUBLE_KINDS,
} from './types'

/** the gripes the summary counts (none excluded), in GRIPES order */
const VOICED_GRIPES = GRIPES.filter((k): k is Exclude<GripeName, 'none'> => k !== 'none')

const PURPOSE = { drinks: 0, hangout: 1, wander: 2, living: 3, event: 4, leave: 5, dance: 6, food: 7 } as const
/** every table with a line: the drinks tables first (0..MAX_BARS-1), then the food tables */
const TABLES = MAX_BARS + MAX_FOODS
/** a cell's light: outdoors, or its room's light (RoomLight) */
const MOOD = { out: 0, bright: 1, cozy: 2, dark: 3 } as const

/* ---------- per-guest state ----------
 * To add a per-guest field, add one row to FIELDS (and name it in the destructuring in createWorld). The row makes
 * the array (MAX_GUESTS long, filled with `spawn`), resets it to `spawn` whenever a guest arrives, and moves it with
 * its guest on swap-remove. `spawn: null` means spawnOne sets it itself (an rng draw, the clock, the first goal);
 * those draws are order-sensitive, so add new ones after the existing ones. A field the renderer reads goes in
 * GuestBuffers (types.ts) instead, with a row in GUEST_SPAWN.
 */
type FieldCtor = Float32ArrayConstructor | Int8ArrayConstructor | Int16ArrayConstructor | Int32ArrayConstructor | Uint8ArrayConstructor
type GuestArray = Float32Array | Int8Array | Int16Array | Int32Array | Uint8Array

const FIELDS = {
  goalX: { ctor: Float32Array, spawn: null },
  goalY: { ctor: Float32Array, spawn: null },
  /** the next waypoint in path[i] */
  pathIdx: { ctor: Int32Array, spawn: 0 },
  walkSpeed: { ctor: Float32Array, spawn: null },
  /** seconds left in the current drink / chat / idle */
  dwell: { ctor: Float32Array, spawn: 0 },
  /** where they are headed: a PURPOSE */
  purpose: { ctor: Uint8Array, spawn: null },
  hangoutIdx: { ctor: Int8Array, spawn: -1 },
  /** seconds left steering clear of the reaper after a fright */
  avoidTimer: { ctor: Float32Array, spawn: 0 },
  queueSlot: { ctor: Int8Array, spawn: -1 },
  nextDrinkAt: { ctor: Float32Array, spawn: Infinity },
  /** traits, 0..1, drawn on arrival */
  sociability: { ctor: Float32Array, spawn: null },
  curious: { ctor: Float32Array, spawn: null },
  timid: { ctor: Float32Array, spawn: null },
  /** seconds a navigating guest has failed to move; past STUCK_REPLAN they re-path, past STUCK_GIVE_UP they pick a new goal */
  stuckFor: { ctor: Float32Array, spawn: 0 },
  /** the timeline: 0 = not part of the current gathering, 1 = heading to / standing at their slot, 2 = will join once free */
  evRole: { ctor: Int8Array, spawn: 0 },
  evSlot: { ctor: Int16Array, spawn: -1 },
  /** reached the street on the way home: removed after this step's moves */
  despawn: { ctor: Uint8Array, spawn: 0 },
  arrivedAt: { ctor: Float32Array, spawn: null },
  /** when their last glass ran dry (or they arrived) */
  lastDrinkAt: { ctor: Float32Array, spawn: null },
  /** neighbours who shoved them this step, and how long they have been squeezed */
  pushers: { ctor: Uint8Array, spawn: 0 },
  crowdedFor: { ctor: Float32Array, spawn: 0 },
  /** seconds of thrill still to pay out after a scare */
  thrillLeft: { ctor: Float32Array, spawn: 0 },
  /** seconds below GIVE_UP_MOOD */
  sulkFor: { ctor: Float32Array, spawn: 0 },
  /** grumpy-band bookkeeping: inside it now, when the next gripe emote is due, the last gripe they had */
  grumpy: { ctor: Uint8Array, spawn: 0 },
  nextGripeAt: { ctor: Float32Array, spawn: 0 },
  lastGripe: { ctor: Uint8Array, spawn: GRIPE.none },
  /** seconds the current gripe has lasted; when a content guest next shows a heart */
  gripeFor: { ctor: Float32Array, spawn: 0 },
  nextDelightAt: { ctor: Float32Array, spawn: null },
  /** an emote waiting to pop (a staggered cheer): kind, seconds until it shows, how long it lasts */
  emotePend: { ctor: Uint8Array, spawn: 0 },
  emoteWait: { ctor: Float32Array, spawn: 0 },
  emotePendFor: { ctor: Float32Array, spawn: 0 },
  /** taking part in the active style-'none' event (a scavenger hunt): boosted, never moved */
  noneRole: { ctor: Uint8Array, spawn: 0 },
  /** a hunter's leg in the current hunt: 0 not yet set off, 1 dashing into the nearest room (lights out), 2 searching */
  huntLegs: { ctor: Uint8Array, spawn: 0 },
  /** gave up and went home early */
  early: { ctor: Uint8Array, spawn: 0 },
  /** standing in a fog machine's patch this step */
  inFog: { ctor: Uint8Array, spawn: 0 },
  /** the speaker they are dancing to (or heading for), -1 for none; danced at all tonight */
  speakerIdx: { ctor: Int8Array, spawn: -1 },
  hasDanced: { ctor: Uint8Array, spawn: 0 },
  /** the drinks table they are heading for or queuing at (0 = the site's own) */
  barIdx: { ctor: Int8Array, spawn: 0 },
  /** the story log's bookkeeping: when they joined the drinks line, their mood band (0 okay, 1 happy, 2 grumpy) and
   *  the last band the story told, the gripe they last told, the gathering they last joined (its serial) */
  queuedAt: { ctor: Float32Array, spawn: 0 },
  band: { ctor: Uint8Array, spawn: 0 },
  toldBand: { ctor: Uint8Array, spawn: 0 },
  toldGripe: { ctor: Uint8Array, spawn: GRIPE.none },
  toldGather: { ctor: Int32Array, spawn: -1 },
  /** the group they arrived with (the stable id of its first guest) and its size; 1 = came alone */
  group: { ctor: Int32Array, spawn: null },
  groupN: { ctor: Uint8Array, spawn: null },
  /** the conversation circle they belong to (-1 none) and where in its ring they stand (radians round its centre) */
  circle: { ctor: Int8Array, spawn: -1 },
  circleAng: { ctor: Float32Array, spawn: 0 },
  /** seconds left of being drowned out by a speaker (the `loud` gripe); met someone new / drowned out at all tonight */
  loudFor: { ctor: Float32Array, spawn: 0 },
  hasMet: { ctor: Uint8Array, spawn: 0 },
  hasLoud: { ctor: Uint8Array, spawn: 0 },
  /** when they next get hungry (an rng draw on arrival, again after each plate), and when the plate in hand is finished */
  hungerAt: { ctor: Float32Array, spawn: null },
  plateUntil: { ctor: Float32Array, spawn: 0 },
} satisfies Record<string, { ctor: FieldCtor; spawn: number | null }>

type Fields = { [K in keyof typeof FIELDS]: InstanceType<(typeof FIELDS)[K]['ctor']> }

/** what a new arrival's public buffers start at; null = spawnOne sets it. Every GuestBuffers array needs a row. */
const GUEST_SPAWN: Record<Exclude<keyof GuestBuffers, 'count'>, number | null> = {
  x: null,
  y: null,
  px: null,
  py: null,
  yaw: Math.PI,
  state: S.arriving,
  variant: null,
  speed: 0,
  react: 0,
  cup: 0,
  id: null,
  mood: null,
  gripe: GRIPE.none,
  emote: EMOTE.none,
  emoteFor: 0,
  dance: 0,
  talk: 0,
  plate: 0,
}

function allocFields(): Fields {
  const out: Record<string, GuestArray> = {}
  for (const [name, row] of Object.entries(FIELDS)) {
    const Ctor: FieldCtor = row.ctor
    out[name] = new Ctor(MAX_GUESTS).fill(row.spawn ?? 0)
  }
  return out as Fields
}

/** guests the separation pass pushes about */
const navigating = (s: number) => s === S.arriving || s === S.walking

/** "Mabel" matches "Mabel Hollow": the same full name, or the same first name, any case */
const firstWord = (s: string) => s.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
const sameGuest = (listed: string, voted: string) => {
  const a = listed.trim().toLowerCase()
  const b = voted.trim().toLowerCase()
  return !!b && (a === b || (!b.includes(' ') && firstWord(a) === b))
}

export function createWorld(
  layout: Layout,
  seed: number,
  target: number,
  initialEvents: readonly PartyEvent[] = [],
  initialNames: readonly string[] = [],
  initialYardProps: readonly PlacedYardProp[] = [],
  initialRoomLights: Readonly<Record<string, { light: RoomLight }>> = {},
  initialFirePit: { x: number; y: number } | null = null,
): World {
  const nav = siteNav(layout)
  const { site, grid, hangouts, reachable } = nav
  const rng = mulberry32(seed)
  // mood draws come from their own seeded stream, so the night's choreography (arrivals, goals, the winner)
  // replays the same as before moods existed until a guest actually gives up and leaves
  const moodRng = mulberry32((seed ^ 0x5bd1e995) >>> 0)
  // friends, circles and the drowned-out draw from a third stream, so who talks to whom never shifts a mood draw
  const socialRng = mulberry32((seed ^ 0x2c1b3c6d) >>> 0)
  // hunger draws from a third seeded stream, so adding food left the rest of the night's draws where they were
  const foodRng = mulberry32((seed ^ 0x27d4eb2f) >>> 0)
  const g = makeGuestBuffers()

  const livingRoom = layout.rooms.find((r) => r.kind === 'living')
  const livingCenter = livingRoom ? roomCenter(livingRoom) : null
  // a second gate in the street fence (a side passage or driveway) besides the front path
  const sideGate = gatesOf(site).length > 1
  const pf = makePathFinder(grid, grid.cols * grid.rows * 4)

  const attraction: AttractionState = {
    ...site.attraction,
    radius: ATTRACTION_RADIUS,
    triggerOffset: TRIGGER_OFFSET,
    triggerRadius: TRIGGER_RADIUS,
    active: 0,
    cooldown: 0,
    scares: 0,
  }
  grid.setAttractionFootprint(attraction.x, attraction.y, attraction.radius)

  const fields = allocFields()
  const {
    goalX, goalY, pathIdx, walkSpeed, dwell, purpose, hangoutIdx, avoidTimer, queueSlot, nextDrinkAt, sociability,
    curious, timid, stuckFor, evRole, evSlot, despawn, arrivedAt, lastDrinkAt, pushers, crowdedFor, thrillLeft,
    sulkFor, grumpy, nextGripeAt, lastGripe, gripeFor, nextDelightAt, emotePend, emoteWait, emotePendFor, noneRole, huntLegs,
    early, inFog, speakerIdx, hasDanced, barIdx, queuedAt, band, toldBand, toldGripe, toldGather,
    group, groupN, circle, circleAng, loudFor, hasMet, hasLoud, hungerAt, plateUntil,
  } = fields
  /** each guest's waypoints; not a typed array, so moved and cleared by hand beside the table */
  const path: ([number, number][] | null)[] = new Array<[number, number][] | null>(MAX_GUESTS).fill(null)
  // every per-guest array (public and private) moves on swap-remove; the ones with a spawn value reset on arrival
  const perGuest: GuestArray[] = []
  const resetArr: GuestArray[] = []
  const resetVal: number[] = []
  for (const [name, v] of Object.entries(GUEST_SPAWN)) {
    const a = g[name as keyof typeof GUEST_SPAWN]
    perGuest.push(a)
    if (v !== null) {
      resetArr.push(a)
      resetVal.push(v)
    }
  }
  for (const [name, row] of Object.entries(FIELDS)) {
    const a = fields[name as keyof Fields]
    perGuest.push(a)
    if (row.spawn !== null) {
      resetArr.push(a)
      resetVal.push(row.spawn)
    }
  }
  /** every field with a spawn value back to it, and no path: a new arrival, or a slot just vacated */
  const clearSlot = (i: number) => {
    for (let k = 0; k < resetArr.length; k++) resetArr[k][i] = resetVal[k]
    path[i] = null
  }

  // scratch, reused every step: desired positions, and the path step before separation pushed it (so a crowd
  // shoving a guest into a wall never freezes them). Overwritten before they are read, so not per-guest state.
  const nx = new Float32Array(MAX_GUESTS)
  const ny = new Float32Array(MAX_GUESTS)
  const ax = new Float32Array(MAX_GUESTS)
  const ay = new Float32Array(MAX_GUESTS)
  // the point queuePoint / ringPoint / randomYardPoint just picked (scalar out-params, so step() never allocates)
  let ptX = 0
  let ptY = 0

  // bought yard props: path-light runs light the grid (cheaper A* cells), fog machines make patches, speakers make
  // dance floors
  let yardProps: readonly PlacedYardProp[] = []
  let lightsOn = false
  const fogX = new Float32Array(MAX_FOGS)
  const fogY = new Float32Array(MAX_FOGS)
  let fogN = 0
  // drinks tables: the site's own first, then a second one if the host put it out; one line each. The food tables
  // follow at MAX_BARS.. (the house's own, or the host's): the same lines, a guest's barIdx says which table
  const barX = new Float32Array(TABLES)
  const barY = new Float32Array(TABLES)
  const barYaw = new Float32Array(TABLES)
  barX[0] = site.drinks.x
  barY[0] = site.drinks.y
  barYaw[0] = site.drinks.yaw
  let barN = 1
  const queues: number[][] = []
  for (let b = 0; b < TABLES; b++) queues.push([])
  let served = 0
  let waited = 0
  let foodN = 0
  let fed = 0
  let foodWaited = 0
  let foodTables: TableSpot[] = []
  /** 1 = a food table whose line's head a guest can walk to from the street */
  const tableReach = new Uint8Array(TABLES).fill(1)
  /** guests a food table serves at once (its first places in line fill plates side by side) */
  const foodSrv = new Uint8Array(MAX_FOODS).fill(1)
  /** places at the head of table b's line that are being served (a drinks table serves one) */
  const servingAt = (b: number) => (b >= MAX_BARS ? foodSrv[b - MAX_BARS] : 1)
  /** the party minute food is first served: the first "Food's out" on the timeline, else from the start */
  let foodFrom = 0
  // a food line's places, worked out once per placement: it folds round walls and furniture inside the table's room
  const foodQX = new Float32Array(MAX_FOODS * FOOD_QUEUE_CAP)
  const foodQY = new Float32Array(MAX_FOODS * FOOD_QUEUE_CAP)
  /** a table that is out: a drinks table below barN, a food table below foodN */
  const tableOn = (b: number) => (b < MAX_BARS ? b < barN : b - MAX_BARS < foodN)
  const spkX = new Float32Array(MAX_SPEAKERS)
  const spkY = new Float32Array(MAX_SPEAKERS)
  let spkN = 0
  let dancingNow = 0
  let dancedTotal = 0
  // what blocks walking besides the layout and the reaper: the yard props' boxes, then a DJ set's booth (only while
  // one is on the timeline, so a night without one blocks exactly what it did)
  let propBoxes: { x: number; y: number; r: number }[] = []
  let boothBoxes: { x: number; y: number; r: number }[] = []
  let firePit: { x: number; y: number } | null = initialFirePit

  // ---- W6c cue state: the host's cues, sorted by minute, in preallocated arrays (setCues fills them) ----
  const cueAt = new Float32Array(MAX_CUES)
  const cueX = new Float32Array(MAX_CUES)
  const cueY = new Float32Array(MAX_CUES)
  const cueKind = new Uint8Array(MAX_CUES)
  /** the kind's own byte: a scare's SCARE_SUB */
  const cueSub = new Uint8Array(MAX_CUES)
  const cueDone = new Uint8Array(MAX_CUES)
  /** index into layout.rooms, or -1 */
  const cueRoom = new Int16Array(MAX_CUES).fill(-1)
  /** index into doorKeys, or -1 */
  const cueDoor = new Int16Array(MAX_CUES).fill(-1)
  const cueHits = new Int16Array(MAX_CUES)
  const cueFiredAt = new Float32Array(MAX_CUES).fill(-1)
  let cueIds: string[] = []
  let cueN = 0
  /** the first cue not yet fired (cues before it are done) */
  let cueNext = 0
  /** every door's Door_Key (`wall.id:at`, as scene/buildHouse.ts ids its doors), built once */
  const doorKeys: string[] = []
  for (const w of layout.walls) for (const o of w.openings ?? []) if (o.kind === 'door') doorKeys.push(doorKey(w, o))
  const cueLog: CueLog = {
    get n() {
      return cueN
    },
    get ids() {
      return cueIds
    },
    firedAt: cueFiredAt,
    hits: cueHits,
  }
  /** a trouble's length (party minutes) and, for gatecrashers, how many */
  const cueDur = new Float32Array(MAX_CUES)
  const cueCount = new Uint8Array(MAX_CUES)
  // the troubles: world-level, never indexed by cue, so a re-sort in setCues keeps a running one
  /** what a trouble draws (who posts, where the rain sends a guest): its own stream, so the others' draws stay put */
  const troubleRng = mulberry32((seed ^ 0x1b873593) >>> 0)
  const trouble = { ice: false, power: false, rain: false, hushed: false, crashers: 0 }
  /** party minute each runs until */
  let iceUntil = 0
  let powerUntil = 0
  let rainUntil = 0
  /** gatecrashers still to come, the gap to the next (seconds), their group's first and how many of it are still out */
  let crashLeft = 0
  let crashTimer = 0
  let crashGroup = -1
  let crashGroupLeft = 0
  let crashSize = 0
  /** feed beats still to post per trouble byte, and the minute the next is due */
  const postsLeft = new Uint8Array(TROUBLE_KINDS.length)
  const postAt = new Float32Array(TROUBLE_KINDS.length)
  /** a trouble is on or still has something to do: stepTrouble runs */
  let troubleLive = false
  /** the covered patios: dry ground outdoors */
  const dryZones = site.zones.filter(isCoveredPatio)
  /** a drop's guest (stable id), or -1 */
  const cueGuest = new Int32Array(MAX_CUES).fill(-1)

  const applyFootprints = () => {
    const boxes = boothBoxes.length ? propBoxes.concat(boothBoxes) : propBoxes
    grid.setPropFootprints(firePit ? boxes.concat({ x: firePit.x, y: firePit.y, r: FIRE_PIT_R }) : boxes)
  }
  /** the booths the timeline's DJ sets stand at; true when they moved, came or went */
  const placeBooths = (evs: readonly PartyEvent[]): boolean => {
    const spots = boothSpotsOf(evs, layout, attraction, yardProps)
    const next = spots.slice(0, MAX_BOOTHS).map((p) => ({ x: p.x, y: p.y, r: BOOTH_R }))
    const same = next.length === boothBoxes.length && next.every((b, k) => b.x === boothBoxes[k].x && b.y === boothBoxes[k].y)
    boothBoxes = next
    return !same
  }
  const applyYardProps = (props: readonly PlacedYardProp[]) => {
    yardProps = props
    const runs: { x: number; y: number; yaw: number; length: number }[] = []
    const boxes: { x: number; y: number; r: number }[] = []
    fogN = 0
    spkN = 0
    barN = 1
    for (const p of props) {
      if (p.kind === 'pathlights') runs.push({ x: p.x, y: p.y, yaw: p.yaw, length: p.length ?? 4 })
      else if (p.kind === 'fogmachine' && fogN < MAX_FOGS) {
        fogX[fogN] = p.x
        fogY[fogN] = p.y
        fogN++
        boxes.push({ x: p.x, y: p.y, r: FOG_BOX_R })
      } else if (p.kind === 'speaker' && spkN < MAX_SPEAKERS) {
        spkX[spkN] = p.x
        spkY[spkN] = p.y
        spkN++
        boxes.push({ x: p.x, y: p.y, r: SPEAKER_BOX_R })
      } else if (p.kind === 'bar' && barN < MAX_BARS) {
        barX[barN] = p.x
        barY[barN] = p.y
        barYaw[barN] = p.yaw
        barN++
        boxes.push({ x: p.x, y: p.y, r: BAR_BOX_R })
      }
    }
    foodTables = foodTablesOf(layout, props, nav)
    foodN = foodTables.length
    for (let f = 0; f < foodN; f++) {
      barX[MAX_BARS + f] = foodTables[f].x
      barY[MAX_BARS + f] = foodTables[f].y
      barYaw[MAX_BARS + f] = foodTables[f].yaw
      foodLobes(foodTables[f], boxes)
    }
    // a neighbour complained: the speakers stay off for the rest of the night
    if (trouble.hushed) spkN = 0
    // a speaker moved or taken away: whoever was heading for its floor finds it where it is now (or not at all)
    for (let i = 0; i < MAX_GUESTS; i++) if (speakerIdx[i] >= spkN) speakerIdx[i] = -1
    if (!spkN) {
      g.dance.fill(0)
      dancingNow = 0
    }
    lightsOn = grid.setLit(runs) > 0
    propBoxes = boxes
    applyFootprints()
    for (let f = 0; f < foodN; f++) foodLine(f)
    markNoCircle()
  }
  // where no conversation circle forms: doorways, path zones, the queues' lanes, the fire pit (one byte per walk-grid cell,
  // redrawn when a table or the fire pit moves)
  const noCircle = new Uint8Array(grid.cols * grid.rows)
  const doorPts: number[] = []
  for (const w of layout.walls) {
    if ((w.level ?? 0) !== 0) continue
    for (const o of w.openings ?? []) {
      if (o.kind === 'window') continue
      const [ox, oy] = alongWall(w, o.at)
      doorPts.push(ox, oy)
    }
  }
  const stamp = (x: number, y: number, r: number) => {
    for (let row = Math.max(0, grid.rowOf(y - r)); row <= Math.min(grid.rows - 1, grid.rowOf(y + r)); row++) {
      for (let col = Math.max(0, grid.colOf(x - r)); col <= Math.min(grid.cols - 1, grid.colOf(x + r)); col++) {
        const [cx, cy] = grid.worldOf(col, row)
        if ((cx - x) ** 2 + (cy - y) ** 2 <= r * r) noCircle[grid.cellIndex(col, row)] = 1
      }
    }
  }
  function markNoCircle() {
    noCircle.fill(0)
    for (let k = 0; k < doorPts.length; k += 2) stamp(doorPts[k], doorPts[k + 1], CIRCLE_DOOR_CLEAR)
    for (const z of site.zones) {
      if (z.kind !== 'path') continue
      for (let y = z.y; y <= z.y + z.d; y += grid.cell) for (let x = z.x; x <= z.x + z.w; x += grid.cell) stamp(x, y, 0.3)
    }
    for (let b = 0; b < barN; b++) {
      const fx = Math.sin(barYaw[b])
      const fy = Math.cos(barYaw[b])
      for (let d = 0; d <= QUEUE_START + (QUEUE_DRAWN + 1) * QUEUE_SPACING; d += 0.3) stamp(barX[b] + fx * d, barY[b] + fy * d, CIRCLE_LANE_CLEAR)
    }
    for (let f = 0; f < foodN; f++) {
      stamp(barX[MAX_BARS + f], barY[MAX_BARS + f], FOOD_HALF_W + CIRCLE_LANE_CLEAR)
      for (let k = 0; k < FOOD_LANE_PLACES; k++) stamp(foodQX[f * FOOD_QUEUE_CAP + k], foodQY[f * FOOD_QUEUE_CAP + k], CIRCLE_LANE_CLEAR)
    }
    if (firePit) stamp(firePit.x, firePit.y, FIRE_PIT_CLEAR)
  }
  const circleBarred = (x: number, y: number) => {
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    return !grid.inBounds(col, row) || noCircle[grid.cellIndex(col, row)] === 1
  }

  /** lay out food table f's line (sim/places.ts layFoodLine) on the live walk grid, round whatever is out now and clear of the reaper's trigger */
  function foodLine(f: number) {
    // the trigger circle in front of the reaper (triggerAvoid is not defined yet when the first lines are laid)
    const cx = attraction.x + Math.sin(attraction.yaw) * attraction.triggerOffset
    const cy = attraction.y + Math.cos(attraction.yaw) * attraction.triggerOffset
    const r2 = attraction.triggerRadius * attraction.triggerRadius
    // ...and off the drinks lines' lanes, so two lines never cross
    const shy = (x: number, y: number) => {
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) return true
      for (let b = 0; b < barN; b++) {
        const fx = Math.sin(barYaw[b])
        const fy = Math.cos(barYaw[b])
        const along = (x - barX[b]) * fx + (y - barY[b]) * fy
        const across = Math.abs((x - barX[b]) * fy - (y - barY[b]) * fx)
        if (along > 0 && along < QUEUE_START + (QUEUE_DRAWN + 1) * QUEUE_SPACING && across < FOOD_LANE_CLEAR) return true
      }
      return false
    }
    const r = layFoodLine(layout, grid, grid.blocked, reachable, foodTables[f], foodQX, foodQY, f * FOOD_QUEUE_CAP, FOOD_QUEUE_CAP, shy)
    tableReach[MAX_BARS + f] = r.reach ? 1 : 0
    foodSrv[f] = r.servers
  }
  applyYardProps(initialYardProps)
  if (placeBooths(initialEvents)) applyFootprints()

  // the rooms' lights: which room each walk-grid cell is in (fixed for the layout), each room's light as a byte, and
  // the cozy rooms a guest may head for to talk
  const cellRoom = new Int16Array(grid.cols * grid.rows).fill(-1)
  for (let k = 0; k < layout.rooms.length; k++) {
    const r = layout.rooms[k]
    for (let row = Math.max(0, grid.rowOf(r.y)); row <= Math.min(grid.rows - 1, grid.rowOf(r.y + r.d)); row++) {
      for (let col = Math.max(0, grid.colOf(r.x)); col <= Math.min(grid.cols - 1, grid.colOf(r.x + r.w)); col++) {
        const [cx, cy] = grid.worldOf(col, row)
        if (pointInRoom(r, cx, cy)) cellRoom[grid.cellIndex(col, row)] = k
      }
    }
  }
  const roomMood = new Uint8Array(layout.rooms.length).fill(MOOD.bright)
  const cozyRooms = new Int16Array(layout.rooms.length)
  let cozyN = 0
  let roomLights: Readonly<Record<string, { light: RoomLight }>> = {}
  const applyRoomLights = (lights: Readonly<Record<string, { light: RoomLight }>>) => {
    roomLights = lights
    cozyN = 0
    for (let k = 0; k < layout.rooms.length; k++) {
      const l = lights[layout.rooms[k].id]?.light ?? 'bright'
      roomMood[k] = MOOD[l]
      if (l === 'cozy') cozyRooms[cozyN++] = k
    }
    // the host changed a light while the power is out: it shows when the power comes back
    if (trouble.power) darkRooms()
  }
  applyRoomLights(initialRoomLights)
  /** the index of the room (x, y) is in, or -1 outdoors */
  const roomIdxAt = (x: number, y: number) => {
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    return grid.inBounds(col, row) ? cellRoom[grid.cellIndex(col, row)] : -1
  }
  /** the light of the room (x, y) is in: MOOD.out outdoors */
  const moodAt = (x: number, y: number) => {
    const k = roomIdxAt(x, y)
    return k < 0 ? MOOD.out : roomMood[k]
  }

  let want = Math.min(MAX_GUESTS, Math.max(0, Math.round(target)))
  let spawnTimer = 0
  let astarFailures = 0
  const failLog: { t: number; i: number; from: number[]; to: number[]; purpose: number; state: number }[] = []
  let events: readonly PartyEvent[] = initialEvents
  let activeEventId: string | null = null
  let gathering: Gathering | null = null
  // the gathering event last seen under the clock and its key (events are immutable, so the key is computed once)
  let keyFor: PartyEvent | null = null
  let keyOf = ''
  let leaveTimer = 0
  let departed = 0
  // early leavers: decided to go, and already gone (the latter keeps the door from replacing them)
  let leftEarly = 0
  let earlyGone = 0
  // the active style-'none' event, and the last time any event was on (boredom counts from it)
  let noneKey = ''
  let noneFun = 1
  /** the hunt under way is a lights-out one (hunters dash into the house as it begins), read from this event object, and when it began */
  let noneDark = false
  let noneEv: PartyEvent | null = null
  let noneAt = 0
  let lastEventAt = 0
  // bubbles showing this step (gripes hold back past EMOTE_CAP)
  let showing = 0
  // stable ids in arrival order; the k-th guest to arrive is names[k]
  let spawned = 0
  let names: readonly string[] = initialNames
  // a voted winner whose name is not on the guest list borrows a guest on the stage, so the tag reads right
  let renamedId = -1
  let renamedTo = ''
  const nameOf = (id: number) => (id === renamedId ? renamedTo : id < names.length ? names[id] : INVENTED_NAMES[id % INVENTED_NAMES.length])
  // the costume contest's winner, by id, until a party minute
  let winnerId = -1
  let winnerUntil = -1
  /** the guests' vote leader (a name), mirrored from the store; null = the seeded pick */
  let contestLeader: string | null = null

  // the story: every guest's beats in one ring (no rng draws, so telling it never changes the night)
  const story: StoryLog = {
    cap: STORY_CAP,
    written: 0,
    t: new Float32Array(STORY_CAP),
    id: new Int32Array(STORY_CAP),
    kind: new Uint8Array(STORY_CAP),
    arg: new Int16Array(STORY_CAP),
  }
  /** event labels the story names, by index; the gathering under way and the hunt under way */
  const labels: string[] = []
  let gatherSerial = -1
  let gatherLabel = -1
  let noneLabel = -1
  const labelOf = (label: string) => {
    const k = labels.indexOf(label)
    if (k >= 0) return k
    labels.push(label)
    return labels.length - 1
  }
  const tell = (i: number, kind: number, arg: number) => {
    const k = story.written % STORY_CAP
    story.t[k] = world.time * MINUTES_PER_SECOND
    story.id[k] = g.id[i]
    story.kind[k] = kind
    story.arg[k] = arg
    story.written++
  }

  /** the centre of the reaper's trigger circle, in front of it */
  const triggerX = () => attraction.x + Math.sin(attraction.yaw) * attraction.triggerOffset
  const triggerY = () => attraction.y + Math.cos(attraction.yaw) * attraction.triggerOffset

  const triggerAvoid = (x: number, y: number) => {
    const dx = x - triggerX()
    const dy = y - triggerY()
    return dx * dx + dy * dy <= attraction.triggerRadius * attraction.triggerRadius
  }

  const fogAvoid = (x: number, y: number) => {
    const r2 = FOG_RADIUS * FOG_RADIUS
    for (let f = 0; f < fogN; f++) {
      const dx = x - fogX[f]
      const dy = y - fogY[f]
      if (dx * dx + dy * dy <= r2) return true
    }
    return false
  }
  const bothAvoid = (x: number, y: number) => triggerAvoid(x, y) || fogAvoid(x, y)

  const requestPath = (i: number, gx: number, gy: number) => {
    // the reaper's trigger after a fright, and (for timid guests) any fog patch: soft preferences, not walls
    const shy = avoidTimer[i] > 0
    const foggy = fogN > 0 && timid[i] > 0.5
    const avoid = shy && foggy ? bothAvoid : shy ? triggerAvoid : foggy ? fogAvoid : undefined
    // snap both ends onto a walkable cell first: goals come from ring/wander/queue math that can
    // land a hair inside a blocked cell, and a guest's own current spot can too after a separation push
    const [sx, sy] = grid.nearestFree(g.x[i], g.y[i])
    const [fx, fy] = grid.nearestFree(gx, gy)
    let pts = pf.findPath(sx, sy, fx, fy, avoid)
    // the avoid circle is a soft preference (timid guests steering clear of the attraction), not a
    // hard constraint: if it walls off the only route, fall back to finding one without it
    if (!pts && avoid) pts = pf.findPath(sx, sy, fx, fy)
    if (!pts) {
      astarFailures++
      if (failLog.length < 20) failLog.push({ t: world.time, i, from: [g.x[i], g.y[i]], to: [gx, gy], purpose: purpose[i], state: g.state[i] })
      path[i] = null
      pathIdx[i] = 0
      g.state[i] = S.wandering
      g.speed[i] = 0
      dwell[i] = 2
      return
    }
    path[i] = pts
    pathIdx[i] = 0
  }

  const litAt = (x: number, y: number) => {
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    return grid.inBounds(col, row) && grid.lit[grid.cellIndex(col, row)] === 1
  }

  const reachableAt = (x: number, y: number) => {
    const col = grid.colOf(x)
    const row = grid.rowOf(y)
    return grid.inBounds(col, row) && reachable[grid.cellIndex(col, row)] === 1
  }

  /** mostly a backyard hangout; draws the same rng as ever */
  const pickHangoutIdx = (): number => {
    const backyard = nav.backyard
    if (backyard.length && rng() < 0.8) return backyard[Math.floor(rng() * backyard.length)]
    return Math.floor(rng() * hangouts.length)
  }

  /** a reachable spot in the ring round a hangout, into ptX / ptY */
  const ringPoint = (h: Hangout) => {
    for (let tries = 0; tries < 10; tries++) {
      const ang = rng() * Math.PI * 2
      const r = h.r * (0.6 + rng() * 0.4)
      const x = h.x + Math.sin(ang) * r
      const y = h.y + Math.cos(ang) * r
      if (!grid.isBlocked(x, y) && reachableAt(x, y)) {
        ptX = x
        ptY = y
        return
      }
    }
    const [x, y] = grid.nearestFree(h.x, h.y)
    ptX = x
    ptY = y
  }

  /** a reachable spot on a lawn, into ptX / ptY */
  const randomYardPoint = () => {
    const lawns = nav.lawns
    for (let tries = 0; tries < 20 && lawns.length; tries++) {
      const z = lawns[Math.floor(rng() * lawns.length)]
      const x = z.x + rng() * z.w
      const y = z.y + rng() * z.d
      if (!grid.isBlocked(x, y) && reachableAt(x, y)) {
        ptX = x
        ptY = y
        return
      }
    }
    const [x, y] = grid.nearestFree(site.arrival.x, site.arrival.y)
    ptX = x
    ptY = y
  }

  /** a reachable spot inside a room (a hunt's next clue), into ptX / ptY; a house with no reachable room falls back to the lawn */
  const huntPoint = () => {
    const rooms = layout.rooms
    // most clues are indoors; a share are hidden in the yard, which keeps a 25-guest hunt from packing a cottage solid
    const indoors = rng() < HUNT_INDOORS
    for (let tries = 0; indoors && tries < 12 && rooms.length; tries++) {
      const r = rooms[Math.floor(rng() * rooms.length)]
      const x = r.x + HUNT_INSET + rng() * Math.max(0, r.w - 2 * HUNT_INSET)
      const y = r.y + HUNT_INSET + rng() * Math.max(0, r.d - 2 * HUNT_INSET)
      if (!grid.isBlocked(x, y) && reachableAt(x, y)) {
        ptX = x
        ptY = y
        return
      }
    }
    randomYardPoint()
  }

  /** a reachable spot anywhere in the room nearest guest i, into ptX / ptY; false when no room is reachable. Spread over the
   *  room, not at its nearest edge, so the first in do not stand in the doorway the rest are coming through */
  const nearestRoomPoint = (i: number): boolean => {
    const rooms = layout.rooms
    let best = -1
    let bestD = Infinity
    for (let k = 0; k < rooms.length; k++) {
      const r = rooms[k]
      const cx = Math.min(Math.max(g.x[i], r.x), r.x + r.w)
      const cy = Math.min(Math.max(g.y[i], r.y), r.y + r.d)
      const d = Math.hypot(cx - g.x[i], cy - g.y[i])
      if (d < bestD) {
        bestD = d
        best = k
      }
    }
    if (best < 0) return false
    const r = rooms[best]
    for (let tries = 0; tries < 12; tries++) {
      const x = r.x + HUNT_INSET + rng() * Math.max(0, r.w - 2 * HUNT_INSET)
      const y = r.y + HUNT_INSET + rng() * Math.max(0, r.d - 2 * HUNT_INSET)
      if (!grid.isBlocked(x, y) && reachableAt(x, y)) {
        ptX = x
        ptY = y
        return true
      }
    }
    return false
  }

  /** a hunter heads for the next room; when the lights go out, the first leg is a dash into the nearest one */
  const goHunt = (i: number) => {
    purpose[i] = PURPOSE.wander
    hangoutIdx[i] = -1
    // only who sets off as the lights go out dashes; a hunter freed from the drinks line later just searches
    const dash = huntLegs[i] === 0 && noneDark && world.time * MINUTES_PER_SECOND - noneAt < HUNT_DASH_WINDOW && nearestRoomPoint(i)
    huntLegs[i] = dash ? 1 : 2
    if (!dash) huntPoint()
    goalX[i] = ptX
    goalY[i] = ptY
    g.state[i] = S.walking
    requestPath(i, ptX, ptY)
  }
  const isHunter = (i: number) => noneRole[i] === 1 && noneKey !== ''
  /** a lights-out hunter still on the dash in (not off to the bar or a game meanwhile): walks fast, files through a door without jostling */
  const scrambling = (i: number) => noneDark && huntLegs[i] === 1 && purpose[i] === PURPOSE.wander && isHunter(i)

  const faceTowards = (i: number, tx: number, ty: number) => {
    const dx = tx - g.x[i]
    const dy = ty - g.y[i]
    if (Math.hypot(dx, dy) > 0.05) g.yaw[i] = Math.atan2(dx, dy)
  }

  /** show an emote now (replaces whatever is up) */
  const emote = (i: number, kind: number, dur: number) => {
    g.emote[i] = kind
    g.emoteFor[i] = dur
    emotePend[i] = 0
  }
  /** show an emote after a beat, so a crowd reacting together ripples instead of popping in one frame */
  const emoteLater = (i: number, kind: number, dur: number, wait: number) => {
    if (wait <= 0) return emote(i, kind, dur)
    emotePend[i] = kind
    emoteWait[i] = wait
    emotePendFor[i] = dur
  }
  const lift = (i: number, by: number) => {
    g.mood[i] = Math.min(1, Math.max(0, g.mood[i] + by))
  }

  /* ---------- friends and conversation circles ---------- */
  // a pool of circles: centre, members assigned (recounted every step), members standing there, when it breaks up
  // (Infinity until two are in it) and when its next speech mark pops
  const cX = new Float32Array(MAX_CIRCLES)
  const cY = new Float32Array(MAX_CIRCLES)
  const cLive = new Uint8Array(MAX_CIRCLES)
  const cN = new Uint8Array(MAX_CIRCLES)
  const cHere = new Uint8Array(MAX_CIRCLES)
  const cUntil = new Float32Array(MAX_CIRCLES)
  const cNextTalk = new Float32Array(MAX_CIRCLES)
  const angScratch = new Float32Array(CIRCLE_MAX + 1)
  let standAng = 0
  let talkingNow = 0
  let circlesNow = 0
  let metTotal = 0
  let drownedTotal = 0
  // every stable id's group (the guest card's "came with"), and who has met whom (a bit per pair of ids)
  const GROUP_IDS = 1024
  const groupOfId = new Int32Array(GROUP_IDS).fill(-1)
  const metBits = new Uint8Array((MET_IDS * MET_IDS) >> 3)
  /** by stable id, a bit for each of the first 32 rooms they have talked in tonight */
  const talkedIn = new Uint32Array(GROUP_IDS)
  // the group stepping out of the car now: its id, its size, and how many of it are still to come
  let groupId = -1
  let groupSize = 1
  let groupLeft = 0
  // where a meeting happened, as story labels: each room, then the yard's parts (made once, so telling allocates nothing)
  const roomLabel = layout.rooms.map((r) => labelOf(`in the ${roomPhrase(r.name)}`))
  const LABEL_BAR = labelOf('by the drinks table')
  const LABEL_BACK = labelOf('in the backyard')
  const LABEL_FRONT = labelOf('in the front yard')
  const LABEL_SIDE = labelOf('by the side of the house')
  // an open-air court inside the footprint (a courtyard house) is a place of its own, not the side of the house
  const courts = layout.site ? courtsOf(layout.site) : []
  const courtLabel = courts.map((z) => labelOf(`in the ${zoneName(z).toLowerCase()}`))
  const whereLabel = (x: number, y: number) => {
    for (let k = 0; k < layout.rooms.length; k++) if (pointInRoom(layout.rooms[k], x, y)) return roomLabel[k]
    for (let k = 0; k < courts.length; k++) {
      const z = courts[k]
      if (x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d) return courtLabel[k]
    }
    for (let b = 0; b < barN; b++) if ((x - barX[b]) ** 2 + (y - barY[b]) ** 2 < 9) return LABEL_BAR
    return y < 0 ? LABEL_BACK : y > layout.depth ? LABEL_FRONT : LABEL_SIDE
  }

  /** 0 quiet, 1 too loud to talk (past a speaker's dance floor, inside SPEAKER_LOUD), 2 on a dance floor */
  const noiseAt = (x: number, y: number) => {
    let n = 0
    for (let k = 0; k < spkN; k++) {
      const d2 = (x - spkX[k]) ** 2 + (y - spkY[k]) ** 2
      if (d2 <= SPEAKER_REACH * SPEAKER_REACH) return 2
      if (d2 <= SPEAKER_LOUD * SPEAKER_LOUD) n = 1
    }
    return n
  }
  /** how good a spot is for a conversation circle: 0 = none forms here, higher is better. The one place a spot is
   *  judged, so anything else that makes a corner nicer to talk in (its light, its quiet) biases it here. */
  const circleSpotScore = (x: number, y: number) => {
    if (noiseAt(x, y) || circleBarred(x, y)) return 0
    const m = moodAt(x, y)
    return m === MOOD.cozy ? COZY_TALK : m === MOOD.dark ? 0 : 1
  }
  /** a circle at (x, y) lasts COZY_LIFE longer in a cozy room */
  const circleLife = (x: number, y: number) => (moodAt(x, y) === MOOD.cozy ? COZY_LIFE : 1)
  const spotOk = (x: number, y: number) => !grid.isBlocked(x, y) && reachableAt(x, y)

  /** standing in a circle they belong to (a chat at a hangout or in the living room) */
  const inCircle = (i: number) => circle[i] >= 0 && (purpose[i] === PURPOSE.hangout || purpose[i] === PURPOSE.living)
  const circleOpen = (c: number) =>
    cLive[c] === 1 && cN[c] < CIRCLE_MAX && cUntil[c] - world.time > 4 / MINUTES_PER_SECOND && circleSpotScore(cX[c], cY[c]) > 0

  /** the spot at `ang` round circle c's centre (turning a little until it is walkable), into ptX / ptY and standAng */
  const standPoint = (c: number, ang: number) => {
    for (let k = 0; k < 7; k++) {
      const a = ang + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.45
      const x = cX[c] + Math.sin(a) * CIRCLE_R
      const y = cY[c] + Math.cos(a) * CIRCLE_R
      if (spotOk(x, y)) {
        ptX = x
        ptY = y
        standAng = a
        return
      }
    }
    const [x, y] = grid.nearestFree(cX[c], cY[c])
    ptX = x
    ptY = y
    standAng = Math.atan2(x - cX[c], y - cY[c])
  }

  /** the middle of the widest gap between circle c's members, so a newcomer stands where there is room */
  const gapAngle = (c: number, self: number) => {
    let n = 0
    for (let j = 0; j < g.count && n < CIRCLE_MAX; j++) {
      if (j === self || circle[j] !== c || !inCircle(j)) continue
      // insertion sort as they come: never more than CIRCLE_MAX
      let k = n++
      const a = ((circleAng[j] % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
      while (k > 0 && angScratch[k - 1] > a) {
        angScratch[k] = angScratch[k - 1]
        k--
      }
      angScratch[k] = a
    }
    if (n === 0) return socialRng() * Math.PI * 2
    let best = angScratch[0] + Math.PI * 2 - angScratch[n - 1]
    let at = angScratch[n - 1] + best / 2
    for (let k = 1; k < n; k++) {
      const gap = angScratch[k] - angScratch[k - 1]
      if (gap > best) {
        best = gap
        at = angScratch[k - 1] + gap / 2
      }
    }
    return at
  }

  const joinCircle = (i: number, c: number) => {
    circle[i] = c
    cN[c]++
    standPoint(c, gapAngle(c, i))
    circleAng[i] = standAng
    goalX[i] = ptX
    goalY[i] = ptY
  }

  /** a new circle round (ax, ay), or a little way off when that is taken, loud or walled in; false when none fits */
  const newCircle = (i: number, ax: number, ay: number): boolean => {
    let c = -1
    for (let k = 0; k < MAX_CIRCLES; k++) {
      if (!cLive[k]) {
        c = k
        break
      }
    }
    if (c < 0) return false
    for (let t = 0; t < 7; t++) {
      let x = ax
      let y = ay
      if (t > 0) {
        const a = socialRng() * Math.PI * 2
        const r = CIRCLE_GAP * (1 + socialRng())
        x = ax + Math.sin(a) * r
        y = ay + Math.cos(a) * r
      }
      if (!spotOk(x, y) || circleSpotScore(x, y) <= 0) continue
      let near = false
      for (let k = 0; k < MAX_CIRCLES && !near; k++) near = cLive[k] === 1 && (cX[k] - x) ** 2 + (cY[k] - y) ** 2 < CIRCLE_GAP * CIRCLE_GAP
      if (near) continue
      cLive[c] = 1
      cN[c] = 0
      cX[c] = x
      cY[c] = y
      cUntil[c] = Infinity
      joinCircle(i, c)
      return true
    }
    return false
  }

  /** the open circle nearest (x, y) within `reach`, or -1 */
  const openCircleNear = (x: number, y: number, reach: number) => {
    let best = -1
    let bestD = reach * reach
    for (let c = 0; c < MAX_CIRCLES; c++) {
      if (!circleOpen(c)) continue
      const d2 = (cX[c] - x) ** 2 + (cY[c] - y) ** 2
      if (d2 > reach * reach) continue
      // a better spot (a cozy room) reads as nearer
      const d = d2 / circleSpotScore(cX[c], cY[c])
      if (d <= bestD) {
        bestD = d
        best = c
      }
    }
    return best
  }

  /** somewhere to talk near (ax, ay): an open circle there, else a new one; else just that spot. Sets the goal. */
  const seekCircle = (i: number, ax: number, ay: number) => {
    circle[i] = -1
    const c = openCircleNear(ax, ay, CIRCLE_JOIN_R)
    if (c >= 0) joinCircle(i, c)
    else if (!newCircle(i, ax, ay)) {
      goalX[i] = ax
      goalY[i] = ay
    }
  }

  /** a friend from their group is in a circle: join it, or start one beside it when it is full. False when no friend is. */
  const joinFriends = (i: number): boolean => {
    for (let j = 0; j < g.count; j++) {
      if (j === i || group[j] !== group[i] || !inCircle(j)) continue
      const c = circle[j]
      if (circleOpen(c)) {
        circle[i] = -1
        joinCircle(i, c)
        return true
      }
      if (newCircle(i, cX[c], cY[c])) return true
    }
    return false
  }

  /** a guest with nothing else in mind: back to their friends, or (on their own) over to an open circle. Sets the goal. */
  const socialCall = (i: number): boolean => {
    let ok = false
    if (groupN[i] > 1) ok = socialRng() < FRIEND_PULL && joinFriends(i)
    else if (socialRng() < LONER_JOIN) {
      const c = openCircleNear(g.x[i], g.y[i], LONER_REACH)
      if (c >= 0) {
        joinCircle(i, c)
        ok = true
      }
    }
    if (!ok) return false
    purpose[i] = PURPOSE.hangout
    hangoutIdx[i] = -1
    g.state[i] = S.walking
    requestPath(i, goalX[i], goalY[i])
    return true
  }

  /** a mostly-backyard hangout spot into ptX / ptY; with a speaker out, a second pick when the first is too loud to talk */
  const hangoutSpot = (i: number) => {
    let h = pickHangoutIdx()
    ringPoint(hangouts[h])
    if (spkN > 0 && circleSpotScore(ptX, ptY) <= 0) {
      h = pickHangoutIdx()
      ringPoint(hangouts[h])
    }
    hangoutIdx[i] = h
  }

  /** with a room lit cozy, a guest now and then heads there to talk: a reachable spot in one, then a circle. Sets the goal. */
  const cozyCall = (i: number): boolean => {
    if (!cozyN || socialRng() >= COZY_PULL) return false
    const r = layout.rooms[cozyRooms[Math.floor(socialRng() * cozyN)]]
    for (let tries = 0; tries < 8; tries++) {
      const x = r.x + HUNT_INSET + socialRng() * Math.max(0, r.w - 2 * HUNT_INSET)
      const y = r.y + HUNT_INSET + socialRng() * Math.max(0, r.d - 2 * HUNT_INSET)
      if (!spotOk(x, y)) continue
      purpose[i] = PURPOSE.hangout
      hangoutIdx[i] = -1
      seekCircle(i, x, y)
      g.state[i] = S.walking
      requestPath(i, goalX[i], goalY[i])
      return true
    }
    return false
  }

  /** two guests talking in one circle, from different groups, for the first time: both are told, both a little happier */
  const meet = (i: number, j: number, where: number) => {
    const a = g.id[i]
    const b = g.id[j]
    if (a >= MET_IDS || b >= MET_IDS || a < 0 || b < 0) return
    const k = a * MET_IDS + b
    if (metBits[k >> 3] & (1 << (k & 7))) return
    metBits[k >> 3] |= 1 << (k & 7)
    const k2 = b * MET_IDS + a
    metBits[k2 >> 3] |= 1 << (k2 & 7)
    const arg = where < 127 ? where * MET_IDS : 0
    tell(i, STORY.met, b + arg)
    tell(j, STORY.met, a + arg)
    lift(i, MET_BOOST)
    lift(j, MET_BOOST)
    if (!hasMet[i]) {
      hasMet[i] = 1
      metTotal++
    }
    if (!hasMet[j]) {
      hasMet[j] = 1
      metTotal++
    }
  }

  /** guest i has just taken their place in their circle: face in, settle in, meet whoever there is new to them */
  const settleInCircle = (i: number) => {
    const c = circle[i]
    faceTowards(i, cX[c], cY[c])
    dwell[i] = (range(socialRng, CIRCLE_STAY_MIN, CIRCLE_STAY_MAX) * circleLife(cX[c], cY[c])) / MINUTES_PER_SECOND
    let where = -1
    for (let j = 0; j < g.count; j++) {
      if (j === i || circle[j] !== c || g.state[j] !== S.socializing || !inCircle(j) || group[j] === group[i]) continue
      if (where < 0) where = whereLabel(cX[c], cY[c])
      meet(i, j, where)
    }
  }

  const breakCircle = (c: number) => {
    cLive[c] = 0
    for (let i = 0; i < g.count; i++) {
      if (circle[i] !== c) continue
      circle[i] = -1
      // they drift off over a few minutes rather than all at once
      if (g.state[i] === S.socializing) dwell[i] = Math.min(dwell[i], range(socialRng, 0.5, 3) / MINUTES_PER_SECOND)
    }
  }

  /** a guest who wants to talk where the music is too loud: the gripe, a bubble, out of their circle, and off soon */
  const drown = (i: number) => {
    if (loudFor[i] <= 0) {
      if (showing < EMOTE_CAP && g.emoteFor[i] <= 0) {
        emote(i, EMOTE.loud, EMOTE_GRIPE)
        showing++
      }
      if (!hasLoud[i]) {
        hasLoud[i] = 1
        drownedTotal++
      }
      dwell[i] = Math.min(dwell[i], range(socialRng, LOUD_PATIENCE_MIN, LOUD_PATIENCE_MAX) / MINUTES_PER_SECOND)
    }
    loudFor[i] = LOUD_HOLD / MINUTES_PER_SECOND
    circle[i] = -1
  }

  /**
   * The circles: who is in which, which break up, who is talking (guests.talk), a speech mark now and then, and who is
   * drowned out by a speaker. Runs after the dance pass (a dancer is never talking). No allocation.
   */
  const stepTalk = () => {
    const now = world.time
    cN.fill(0)
    cHere.fill(0)
    for (let i = 0; i < g.count; i++) {
      g.talk[i] = 0
      const c = circle[i]
      if (c < 0) continue
      if (!inCircle(i) || !cLive[c]) {
        circle[i] = -1
        continue
      }
      cN[c]++
      if (g.state[i] === S.socializing) cHere[c]++
    }
    circlesNow = 0
    for (let c = 0; c < MAX_CIRCLES; c++) {
      if (!cLive[c]) continue
      if (cN[c] === 0) {
        cLive[c] = 0
        continue
      }
      if (cHere[c] >= 2) {
        circlesNow++
        if (cUntil[c] === Infinity) {
          cUntil[c] = now + (range(socialRng, CIRCLE_LIFE_MIN, CIRCLE_LIFE_MAX) * circleLife(cX[c], cY[c])) / MINUTES_PER_SECOND
          cNextTalk[c] = now + range(socialRng, 0.5, TALK_EVERY_MIN) / MINUTES_PER_SECOND
        }
      }
      if (now >= cUntil[c]) breakCircle(c)
    }
    talkingNow = 0
    for (let i = 0; i < g.count; i++) {
      if (loudFor[i] > 0) loudFor[i] = Math.max(0, loudFor[i] - STEP_DT)
      if (g.state[i] !== S.socializing || g.dance[i] || (purpose[i] !== PURPOSE.hangout && purpose[i] !== PURPOSE.living)) continue
      if (spkN > 0 && noiseAt(g.x[i], g.y[i]) === 1) {
        drown(i)
        continue
      }
      const c = circle[i]
      if (c >= 0 && cHere[c] >= 2) {
        g.talk[i] = 1
        talkingNow++
        const k = roomIdxAt(g.x[i], g.y[i])
        if (k >= 0 && k < 32 && g.id[i] >= 0 && g.id[i] < GROUP_IDS) talkedIn[g.id[i]] |= 1 << k
      }
    }
    // a speech mark over one talker per circle, now and then
    for (let c = 0; c < MAX_CIRCLES; c++) {
      if (!cLive[c] || cHere[c] < 2 || now < cNextTalk[c]) continue
      cNextTalk[c] = now + range(socialRng, TALK_EVERY_MIN, TALK_EVERY_MAX) / MINUTES_PER_SECOND
      let k = Math.floor(socialRng() * cHere[c])
      for (let i = 0; i < g.count; i++) {
        if (circle[i] !== c || !g.talk[i] || k-- > 0) continue
        if (showing < TALK_CAP && g.emoteFor[i] <= 0) {
          emote(i, EMOTE.talk, EMOTE_SHORT)
          showing++
        }
        break
      }
    }
  }

  const startSocial = (i: number) => {
    g.state[i] = S.socializing
    dwell[i] = range(rng, 8, 25)
    g.speed[i] = 0
    if (inCircle(i)) settleInCircle(i)
    else if (purpose[i] === PURPOSE.living && livingCenter) faceTowards(i, livingCenter[0], livingCenter[1])
    else if (purpose[i] === PURPOSE.dance && speakerIdx[i] >= 0) {
      faceTowards(i, spkX[speakerIdx[i]], spkY[speakerIdx[i]])
      dwell[i] = range(rng, DANCE_MIN, DANCE_MAX) / MINUTES_PER_SECOND
    } else if (hangoutIdx[i] >= 0) faceTowards(i, hangouts[hangoutIdx[i]].x, hangouts[hangoutIdx[i]].y)
    // a dark room is somewhere to pass through: a look round and on, unless the whole house is dark for a hunt or the
    // reaper is close by, where the dark is half the fun
    if (moodAt(g.x[i], g.y[i]) === MOOD.dark && !noneDark && !nearReaper(i)) {
      dwell[i] = Math.min(dwell[i], range(socialRng, DARK_LINGER_MIN, DARK_LINGER_MAX) / MINUTES_PER_SECOND)
    }
  }
  const nearReaper = (i: number) => (g.x[i] - attraction.x) ** 2 + (g.y[i] - attraction.y) ** 2 < DARK_REAPER_R * DARK_REAPER_R

  const startWander = (i: number) => {
    g.state[i] = S.wandering
    // a hunter only pauses to search a room, then moves on to the next
    dwell[i] = isHunter(i) ? range(rng, HUNT_DWELL_MIN, HUNT_DWELL_MAX) : range(rng, 4, 12)
    g.speed[i] = 0
  }

  /** where place `slot` in drinks table `b`'s line stands, into ptX / ptY; a food table's line was laid out on placement */
  const queuePoint = (b: number, slot: number) => {
    if (b >= MAX_BARS) {
      const k = (b - MAX_BARS) * FOOD_QUEUE_CAP + Math.min(slot, FOOD_QUEUE_CAP - 1)
      ptX = foodQX[k]
      ptY = foodQY[k]
      return
    }
    const fx = Math.sin(barYaw[b])
    const fy = Math.cos(barYaw[b])
    const d = QUEUE_START + slot * QUEUE_SPACING
    ptX = barX[b] + fx * d
    ptY = barY[b] + fy * d
  }

  /** a guest off for a drink heads for the shorter line (the nearer table on a tie); with one table, its own. The food
   *  tables are tables b0.. (n of them) with purpose food; one nobody can walk to is skipped */
  const headForBar = (i: number, b0 = 0, tables = barN, p: number = PURPOSE.drinks) => {
    let best = b0
    if (tables > 1) {
      let bestN = Infinity
      let bestD = Infinity
      for (let b = b0; b < b0 + tables; b++) {
        if (!tableReach[b]) continue
        // a line is everyone in it plus everyone already walking to it, or every guest picks the empty table at once
        let n = queues[b].length
        for (let k = 0; k < g.count; k++) if (k !== i && purpose[k] === p && barIdx[k] === b && queueSlot[k] < 0) n++
        const d = (g.x[i] - barX[b]) ** 2 + (g.y[i] - barY[b]) ** 2
        if (n < bestN || (n === bestN && d < bestD)) {
          best = b
          bestN = n
          bestD = d
        }
      }
    }
    barIdx[i] = best
    purpose[i] = p
    goalX[i] = barX[best]
    goalY[i] = barY[best]
  }

  /** the food table with the shorter line becomes guest i's goal (the back of its line), when one can be walked to */
  const foodGoal = (i: number) => {
    let any = false
    for (let f = 0; f < foodN; f++) if (tableReach[MAX_BARS + f]) any = true
    if (!any) return false
    // out of their circle (stepTalk would drop them anyway once the purpose changes); socialCall finds it after the plate
    hangoutIdx[i] = -1
    circle[i] = -1
    headForBar(i, MAX_BARS, foodN, PURPOSE.food)
    // the back of the line as it stands now, not the table: a crowd all walking at one point never arrives
    queuePoint(barIdx[i], queues[barIdx[i]].length)
    goalX[i] = ptX
    goalY[i] = ptY
    return true
  }

  /** hungry and free: off to the food table with the shorter line, when one can be walked to; false when none can */
  const headForFood = (i: number) => {
    if (!foodGoal(i)) return false
    g.state[i] = S.walking
    requestPath(i, ptX, ptY)
    return true
  }

  /** off for a drink while "Food's out" is on and peckish (hungry within FOOD_PECKISH): the drinks are poured at the
   *  spread, so they take a plate there too (sets the goal); otherwise the drinks table */
  const drinkGoal = (i: number) => {
    if (foodOn && !g.plate[i] && hungerAt[i] - world.time < FOOD_PECKISH / MINUTES_PER_SECOND && foodGoal(i)) {
      hungerAt[i] = Math.min(hungerAt[i], world.time)
      return
    }
    headForBar(i)
  }

  /** everyone in table `b`'s line from place `from` back moves to their place and re-paths */
  const reslot = (b: number, from: number) => {
    const q = queues[b]
    for (let s = from; s < q.length; s++) {
      const gi = q[s]
      queueSlot[gi] = s
      queuePoint(b, s)
      goalX[gi] = ptX
      goalY[gi] = ptY
      // guests mid-approach may still be on the far side of the table from their new slot;
      // always replan properly rather than hopping straight at it
      if (g.state[gi] === S.queuing) requestPath(gi, ptX, ptY)
    }
  }

  const joinQueue = (i: number) => {
    // the table they set out for was taken away on the way: the site's own (or the first food table)
    if (!tableOn(barIdx[i])) barIdx[i] = barIdx[i] >= MAX_BARS ? MAX_BARS : 0
    const b = barIdx[i]
    const queue = queues[b]
    const slot = queue.length
    queue.push(i)
    queueSlot[i] = slot
    queuedAt[i] = world.time
    g.state[i] = S.queuing
    queuePoint(b, slot)
    goalX[i] = ptX
    goalY[i] = ptY
    requestPath(i, ptX, ptY)
  }

  const startDrinking = (i: number) => {
    const wait = (world.time - queuedAt[i]) * MINUTES_PER_SECOND
    tell(i, STORY.drink, Math.min(999, Math.round(wait)))
    served++
    waited += wait
    g.state[i] = S.drinking
    g.speed[i] = 0
    dwell[i] = range(rng, 3, 6)
    // the ice ran out: every pour takes longer, so the line behind grows
    if (trouble.ice) dwell[i] *= TROUBLE_ICE_SLOW
    const fx = Math.sin(barYaw[barIdx[i]])
    const fy = Math.cos(barYaw[barIdx[i]])
    g.yaw[i] = Math.atan2(-fx, -fy)
  }

  /** at the head of a food line: a couple of minutes filling a plate while the line waits */
  const startEating = (i: number) => {
    const wait = (world.time - queuedAt[i]) * MINUTES_PER_SECOND
    tell(i, STORY.ate, Math.min(999, Math.round(wait)))
    fed++
    foodWaited += wait
    g.state[i] = S.eating
    g.speed[i] = 0
    dwell[i] = range(foodRng, SERVE_MIN, SERVE_MAX) / MINUTES_PER_SECOND
    g.yaw[i] = Math.atan2(barX[barIdx[i]] - g.x[i], barY[barIdx[i]] - g.y[i])
  }

  /** everyone in table `b`'s line moves up a place and re-paths (the head just left) */
  const moveUp = (b: number) => {
    const queue = queues[b]
    queue.shift()
    for (let s = 0; s < queue.length; s++) {
      const gi = queue[s]
      queueSlot[gi] = s
      queuePoint(b, s)
      goalX[gi] = ptX
      goalY[gi] = ptY
      g.state[gi] = S.queuing
      requestPath(gi, ptX, ptY)
    }
  }

  /** a full plate: a lift, a heart, and they eat it walking about until plateUntil; hungry again much later */
  const finishEating = (i: number) => {
    g.plate[i] = 1
    plateUntil[i] = world.time + range(foodRng, PLATE_MIN, PLATE_MAX) / MINUTES_PER_SECOND
    hungerAt[i] = world.time + range(foodRng, HUNGER_AGAIN_MIN, HUNGER_AGAIN_MAX) / MINUTES_PER_SECOND
    lift(i, FOOD_BOOST)
    emote(i, EMOTE.love, EMOTE_SHORT)
    // while "Food's out" is on, the spread comes with a drink poured beside it (as a gathering round the table did)
    if (foodOn && g.cup[i] === 0) {
      g.cup[i] = 1
      lastDrinkAt[i] = world.time
      nextDrinkAt[i] = world.time + range(foodRng, 25, 60)
    }
    serveDone(barIdx[i], i)
    pickNextGoal(i)
  }

  /**
   * Guest i is out of table b's line (served, or gone): everyone behind moves up a place. At a food table a guest still
   * filling a plate at the other serving spot keeps it (so the line moves up round them, not through them).
   */
  const serveDone = (b: number, i: number) => {
    const q = queues[b]
    const k = q.indexOf(i)
    queueSlot[i] = -1
    if (k < 0) return
    for (let s = k; s < q.length - 1; s++) q[s] = q[s + 1]
    q.length--
    // the other server slid into this spot: swap them back to theirs, so the first waiter steps into the free one
    if (k < servingAt(b) - 1 && q.length > k + 1) {
      const t = q[k]
      q[k] = q[k + 1]
      q[k + 1] = t
    }
    reslot(b, k)
  }

  /** within earshot of a speaker, a guest deciding what next may head for its dance floor (only drawn while one plays) */
  const danceCall = (i: number): boolean => {
    let best = -1
    let bestD = SPEAKER_HEAR * SPEAKER_HEAR
    for (let k = 0; k < spkN; k++) {
      const dx = g.x[i] - spkX[k]
      const dy = g.y[i] - spkY[k]
      const d = dx * dx + dy * dy
      if (d <= bestD) {
        bestD = d
        best = k
      }
    }
    if (best < 0 || rng() >= SPEAKER_PULL) return false
    // a spot on the floor, clear of the cabinet and reachable
    let found = false
    for (let tries = 0; tries < 8 && !found; tries++) {
      const ang = rng() * Math.PI * 2
      const r = SPEAKER_REACH * (0.35 + rng() * 0.5)
      const x = spkX[best] + Math.sin(ang) * r
      const y = spkY[best] + Math.cos(ang) * r
      if (!grid.isBlocked(x, y) && reachableAt(x, y)) {
        ptX = x
        ptY = y
        found = true
      }
    }
    if (!found) return false
    purpose[i] = PURPOSE.dance
    speakerIdx[i] = best
    hangoutIdx[i] = -1
    goalX[i] = ptX
    goalY[i] = ptY
    g.state[i] = S.walking
    requestPath(i, ptX, ptY)
    return true
  }

  const pickNextGoal = (i: number) => {
    // still holding a place in a line (a path that failed left them standing about): give it up, or the line stalls
    if (queueSlot[i] >= 0) leaveQueue(i)
    if (purpose[i] === PURPOSE.leave) {
      // on the way home: whatever interrupted them, head for the street again
      g.state[i] = S.walking
      requestPath(i, goalX[i], goalY[i])
      return
    }
    if (joinPending(i)) return
    if (isHunter(i)) {
      goHunt(i)
      return
    }
    // raining: somewhere dry first (a hungry guest still goes for a plate when a food table stands in the dry)
    if (trouble.rain && !(world.time >= hungerAt[i] && dryFood()) && takeShelter(i)) return
    if (world.time >= hungerAt[i] && world.time * MINUTES_PER_SECOND >= foodFrom && !g.plate[i] && headForFood(i)) return
    if (spkN > 0 && danceCall(i)) return
    if (socialCall(i)) return
    if (cozyCall(i)) return
    const r = rng()
    if (curious[i] > 0.6 && r < 0.2 && avoidTimer[i] === 0) {
      const fx = Math.sin(attraction.yaw)
      const fy = Math.cos(attraction.yaw)
      const d = range(rng, 2, 3)
      const ang = range(rng, -0.6, 0.6)
      const ca = Math.cos(ang)
      const sa = Math.sin(ang)
      const dirx = fx * ca - fy * sa
      const diry = fx * sa + fy * ca
      purpose[i] = PURPOSE.wander
      goalX[i] = attraction.x + dirx * d
      goalY[i] = attraction.y + diry * d
    } else if (livingCenter && r < 0.1) {
      purpose[i] = PURPOSE.living
      seekCircle(i, livingCenter[0], livingCenter[1])
    } else if (sociability[i] > 0.3 && r < 0.78) {
      purpose[i] = PURPOSE.hangout
      hangoutSpot(i)
      seekCircle(i, ptX, ptY)
    } else {
      purpose[i] = PURPOSE.wander
      randomYardPoint()
      goalX[i] = ptX
      goalY[i] = ptY
    }
    g.state[i] = S.walking
    requestPath(i, goalX[i], goalY[i])
  }

  const finishDwell = (i: number) => {
    if (purpose[i] === PURPOSE.leave || joinPending(i)) {
      if (purpose[i] === PURPOSE.leave) pickNextGoal(i)
      return
    }
    if (g.cup[i] === 1 && world.time >= nextDrinkAt[i] && rng() < 0.6) {
      g.cup[i] = 0
      // thirst counts from the moment the glass is empty
      lastDrinkAt[i] = world.time
      drinkGoal(i)
      // the drinks stand out in the rain: they wait it out somewhere dry instead
      if (trouble.rain && wetAt(goalX[i], goalY[i]) && takeShelter(i)) return
      g.state[i] = S.walking
      requestPath(i, goalX[i], goalY[i])
      return
    }
    pickNextGoal(i)
  }

  const finishDrinking = (i: number) => {
    g.cup[i] = 1
    lastDrinkAt[i] = world.time
    lift(i, DRINK_BOOST)
    emote(i, EMOTE.love, EMOTE_SHORT)
    queueSlot[i] = -1
    nextDrinkAt[i] = world.time + range(rng, 25, 60)
    // guests mid-approach may still be on the far side of the table from their new slot: moveUp replans them properly
    moveUp(barIdx[i])
    pickNextGoal(i)
  }

  const arrive = (i: number) => {
    if (g.state[i] === S.queuing) {
      if (queueSlot[i] < servingAt(barIdx[i])) {
        if (barIdx[i] >= MAX_BARS) startEating(i)
        else startDrinking(i)
      }
      return
    }
    // raining, and they got where they were going on open ground: in out of it
    if (trouble.rain && purpose[i] !== PURPOSE.event && purpose[i] !== PURPOSE.leave && wetAt(g.x[i], g.y[i]) && takeShelter(i)) return
    switch (purpose[i]) {
      case PURPOSE.drinks:
      case PURPOSE.food:
        joinQueue(i)
        break
      case PURPOSE.hangout:
      case PURPOSE.living:
      case PURPOSE.dance:
        startSocial(i)
        break
      case PURPOSE.event:
        startGathered(i)
        break
      case PURPOSE.leave:
        g.speed[i] = 0
        despawn[i] = 1
        break
      default:
        // PURPOSE.wander (purpose is a byte, so the compiler cannot check this switch)
        startWander(i)
        break
    }
  }

  const followPath = (i: number, dt: number) => {
    // off for food and already at the back of the line: take a place in it, rather than everyone pressing for one point
    if (purpose[i] === PURPOSE.food && g.state[i] === S.walking && (goalX[i] - g.x[i]) ** 2 + (goalY[i] - g.y[i]) ** 2 < QUEUE_JOIN_R * QUEUE_JOIN_R) {
      arrive(i)
      return
    }
    const p = path[i]
    if (!p || pathIdx[i] >= p.length) {
      arrive(i)
      return
    }
    let tx = p[pathIdx[i]][0]
    let ty = p[pathIdx[i]][1]
    let dx = tx - g.x[i]
    let dy = ty - g.y[i]
    let d = Math.hypot(dx, dy)
    while (d < ARRIVE_EPS && pathIdx[i] < p.length - 1) {
      pathIdx[i]++
      tx = p[pathIdx[i]][0]
      ty = p[pathIdx[i]][1]
      dx = tx - g.x[i]
      dy = ty - g.y[i]
      d = Math.hypot(dx, dy)
    }
    if (d < ARRIVE_EPS) {
      nx[i] = tx
      ny[i] = ty
      arrive(i)
      return
    }
    // heading to an event they hurry a little, so a gathering forms within a few party minutes; in a fog patch everyone wades
    const speed = walkSpeed[i] * (purpose[i] === PURPOSE.event ? 1.35 : scrambling(i) ? HUNT_SCRAMBLE : 1) * (inFog[i] ? FOG_SLOW : 1)
    const step = Math.min(speed * dt, d)
    nx[i] = g.x[i] + (dx / d) * step
    ny[i] = g.y[i] + (dy / d) * step
    g.yaw[i] = Math.atan2(dx, dy)
    g.speed[i] = speed
  }

  const advance = (i: number, dt: number) => {
    const st = g.state[i]
    if (st === S.startled) {
      g.speed[i] = 0
      g.react[i] -= dt
      if (g.react[i] <= 0) {
        g.react[i] = 0
        // they got over the jump and loved it (the thrill pays out over the next few minutes)
        if (thrillLeft[i] > 0 && showing < CHEER_CAP) {
          emote(i, EMOTE.thrilled, EMOTE_SHORT)
          showing++
        }
        // a guest startled in the drinks line keeps their place in it
        g.state[i] = queueSlot[i] >= 0 ? S.queuing : S.walking
        requestPath(i, goalX[i], goalY[i])
      }
      return
    }
    if (st === S.drinking) {
      g.speed[i] = 0
      dwell[i] -= dt
      if (dwell[i] <= 0) finishDrinking(i)
      return
    }
    if (st === S.eating) {
      g.speed[i] = 0
      dwell[i] -= dt
      if (dwell[i] <= 0) finishEating(i)
      return
    }
    if (st === S.socializing || st === S.wandering) {
      g.speed[i] = 0
      // idling while an event they belong to is on: go now
      if (evRole[i] === 2 && joinPending(i)) return
      // hungry for a while with the food out: they excuse themselves from the chat and go and get a plate
      if (purpose[i] !== PURPOSE.event && purpose[i] !== PURPOSE.leave && !g.plate[i] && g.id[i] !== winnerId && world.time - hungerAt[i] > HUNGER_CALL / MINUTES_PER_SECOND && world.time * MINUTES_PER_SECOND >= foodFrom) dwell[i] = 0
      dwell[i] -= dt
      if (dwell[i] <= 0) finishDwell(i)
      return
    }
    // arriving / walking / queuing: actively navigating
    followPath(i, dt)
    if (avoidTimer[i] > 0) avoidTimer[i] = Math.max(0, avoidTimer[i] - dt)
  }

  const separate = () => {
    for (let i = 0; i < g.count; i++) {
      if (!navigating(g.state[i])) continue
      const homeward = purpose[i] === PURPOSE.leave
      const dashing = scrambling(i)
      for (let j = i + 1; j < g.count; j++) {
        if (!navigating(g.state[j])) continue
        // guests filing out to the street walk as one loose stream (no jostling through the last door); so do hunters
        // dashing into the house as the lights go out
        if (homeward && purpose[j] === PURPOSE.leave) continue
        if (dashing && scrambling(j)) continue
        const dx = nx[j] - nx[i]
        const dy = ny[j] - ny[i]
        const d = Math.hypot(dx, dy)
        if (d > 1e-4 && d < SEP_DIST) {
          // walking the same way (a crowd through a door): the one behind waits a beat instead of both shoving
          // sideways, so a stream files through instead of jamming
          const hix = nx[i] - g.x[i]
          const hiy = ny[i] - g.y[i]
          const hjx = nx[j] - g.x[j]
          const hjy = ny[j] - g.y[j]
          const hi = Math.hypot(hix, hiy)
          const hj = Math.hypot(hjx, hjy)
          if (hi > 1e-5 && hj > 1e-5 && (hix * hjx + hiy * hjy) / (hi * hj) > 0.5) {
            const back = (dx * hix + dy * hiy) / hi > 0 ? i : j
            // friends walking up together keep their spacing without feeling shoved
            if (group[i] !== group[j]) pushers[back]++
            nx[back] = g.x[back] + (nx[back] - g.x[back]) * 0.15
            ny[back] = g.y[back] + (ny[back] - g.y[back]) * 0.15
            continue
          }
          // walking into each other (a doorway both ways): each steps to their own right, so they slide past instead of
          // shoving each other back along the line between them
          if (hi > 1e-5 && hj > 1e-5 && (hix * hjx + hiy * hjy) / (hi * hj) < -0.3) {
            nx[i] -= (hiy / hi) * PASS_STEP
            ny[i] += (hix / hi) * PASS_STEP
            nx[j] -= (hjy / hj) * PASS_STEP
            ny[j] += (hjx / hj) * PASS_STEP
          }
          const push = Math.min(0.05, (SEP_DIST - d) / 2)
          if (group[i] !== group[j]) {
            pushers[i]++
            pushers[j]++
          }
          const ux = dx / d
          const uy = dy / d
          nx[i] -= ux * push
          ny[i] -= uy * push
          nx[j] += ux * push
          ny[j] += uy * push
        }
      }
    }
  }

  /** a friend just out of the car goes where the first of their group is going, at their pace */
  const followLeader = (i: number) => {
    let L = -1
    for (let j = 0; j < g.count; j++) {
      if (g.id[j] === group[i]) {
        L = j
        break
      }
    }
    if (L < 0 || L === i || purpose[L] === PURPOSE.leave) return
    walkSpeed[i] = walkSpeed[L]
    // side by side on the path: the friend steps out beside the first, not on top of them
    const sx = g.x[L] + (socialRng() < 0.5 ? -0.5 : 0.5)
    if (!grid.isBlocked(sx, g.y[i])) g.x[i] = g.px[i] = sx
    circle[i] = -1
    hangoutIdx[i] = hangoutIdx[L]
    if (purpose[L] === PURPOSE.drinks) headForBar(i)
    else if ((purpose[L] === PURPOSE.hangout || purpose[L] === PURPOSE.living) && circle[L] >= 0) {
      purpose[i] = purpose[L]
      if (circleOpen(circle[L])) joinCircle(i, circle[L])
      else seekCircle(i, cX[circle[L]], cY[circle[L]])
    } else {
      purpose[i] = purpose[L]
      goalX[i] = goalX[L] + (socialRng() - 0.5) * 0.8
      goalY[i] = goalY[L] + (socialRng() - 0.5) * 0.8
    }
  }

  const spawnOne = () => {
    const i = g.count++
    // every field with a spawn value first; the rest below, in the order the rng draws them
    clearSlot(i)
    const jitter = (rng() - 0.5) * 0.6
    g.x[i] = g.px[i] = site.arrival.x + jitter
    g.y[i] = g.py[i] = site.arrival.y
    // the draw always happens so a guest list never changes how the night plays out, only who is in it
    const rolled = Math.floor(rng() * VARIANTS)
    g.id[i] = spawned++
    g.variant[i] = g.id[i] < names.length ? variantForName(names[g.id[i]]) : rolled
    walkSpeed[i] = range(rng, 0.9, 1.3)
    sociability[i] = rng()
    curious[i] = rng()
    timid[i] = rng()
    g.mood[i] = MOOD_ARRIVE + (moodRng() * 2 - 1) * MOOD_ARRIVE_SPREAD
    arrivedAt[i] = world.time
    lastDrinkAt[i] = world.time
    nextDelightAt[i] = world.time + range(moodRng, 5, DELIGHT_EVERY_MAX)
    tell(i, STORY.arrived, g.variant[i])
    // the mood they walk in with is not news; the story tells the bands they move into after
    band[i] = toldBand[i] = g.mood[i] >= MOOD_HAPPY ? 1 : g.mood[i] < MOOD_GRUMPY ? 2 : 0
    hungerAt[i] = world.time + range(foodRng, HUNGER_FIRST_MIN, HUNGER_FIRST_MAX) / MINUTES_PER_SECOND

    const r = rng()
    // with a side gate most guests walk round the house to the backyard (A* finds it); this share goes in
    // through the front door first and crosses the house instead
    // the group they step out of the car with: the first of a group draws its size, the rest follow it up the path
    const follower = groupLeft > 0
    if (follower) groupLeft--
    else {
      groupId = g.id[i]
      let pick = socialRng()
      groupSize = GROUP_SHARE.length
      for (let k = 0; k < GROUP_SHARE.length; k++) {
        pick -= GROUP_SHARE[k]
        if (pick < 0) {
          groupSize = k + 1
          break
        }
      }
      groupLeft = groupSize - 1
    }
    group[i] = groupId
    groupN[i] = groupSize
    if (g.id[i] < GROUP_IDS) groupOfId[g.id[i]] = groupId

    if (livingCenter && sideGate && r < (lightsOn ? THROUGH_HOUSE_SHARE_LIT : THROUGH_HOUSE_SHARE)) {
      purpose[i] = PURPOSE.living
      seekCircle(i, livingCenter[0], livingCenter[1])
    } else if (livingCenter && sideGate && lightsOn && r < THROUGH_HOUSE_SHARE) {
      // won over by the lit way round: they head for the backyard crowd instead of the house (not the bar,
      // which would only lengthen its line)
      purpose[i] = PURPOSE.hangout
      hangoutSpot(i)
      seekCircle(i, ptX, ptY)
    } else if (r < 0.7) {
      drinkGoal(i)
    } else if (livingCenter && rng() < 0.08) {
      purpose[i] = PURPOSE.living
      seekCircle(i, livingCenter[0], livingCenter[1])
    } else if (rng() < 0.5) {
      purpose[i] = PURPOSE.hangout
      hangoutSpot(i)
      seekCircle(i, ptX, ptY)
    } else {
      purpose[i] = PURPOSE.wander
      randomYardPoint()
      goalX[i] = ptX
      goalY[i] = ptY
    }
    if (follower) followLeader(i)
    requestPath(i, goalX[i], goalY[i])
    // arriving mid-event: a share of latecomers join once they have done their first thing
    if (gathering && rng() < gathering.share) {
      const k = nextFreeSlot()
      if (k >= 0) {
        gathering.taken[k] = i
        evSlot[i] = k
        evRole[i] = 2
      }
    }
  }

  /* ---------- the timeline: gatherings, the scare beat, going home ---------- */

  const freeSlot = (i: number) => {
    if (gathering && evSlot[i] >= 0 && gathering.taken[evSlot[i]] === i) gathering.taken[evSlot[i]] = -1
    evSlot[i] = -1
  }

  /** the best free slot (lowest index), or -1 */
  const nextFreeSlot = () => {
    if (!gathering) return -1
    for (let k = 0; k < gathering.n; k++) if (gathering.taken[k] < 0) return k
    return -1
  }

  /** step out of the drinks line (not the guest being served); everyone behind moves up */
  const leaveQueue = (i: number) => {
    const b = barIdx[i]
    const queue = queues[b]
    const k = queue ? queue.indexOf(i) : -1
    if (k < 0 || g.state[i] === S.drinking) return
    serveDone(b, i)
  }

  const goGather = (i: number) => {
    const k = evSlot[i]
    if (!gathering || k < 0) return
    evRole[i] = 1
    purpose[i] = PURPOSE.event
    hangoutIdx[i] = -1
    goalX[i] = gathering.sx[k]
    goalY[i] = gathering.sy[k]
    g.state[i] = S.walking
    requestPath(i, goalX[i], goalY[i])
  }

  /** a participant who was busy (queue, bar, startle) when the event began, or who lost their way, (re)joins */
  const joinPending = (i: number) => {
    if (!evRole[i] || !gathering) return false
    goGather(i)
    return true
  }

  const startGathered = (i: number) => {
    g.state[i] = S.socializing
    g.speed[i] = 0
    // stays until the event ends and releases them
    dwell[i] = 1e9
    if (!gathering) return
    if (toldGather[i] !== gatherSerial) {
      toldGather[i] = gatherSerial
      tell(i, STORY.joined, gatherLabel)
    }
    faceTowards(i, gathering.fx, gathering.fy)
    // they made it: a little lift on joining, more for the night's highlight
    lift(i, JOIN_BOOST * gathering.fun)
    if (gathering.fun >= 1 && showing < CHEER_CAP && g.emoteFor[i] <= 0) {
      emote(i, EMOTE.love, EMOTE_SHORT)
      showing++
    }
    if (gathering.style === 'table' || gathering.style === 'bar') {
      g.cup[i] = 1
      nextDrinkAt[i] = world.time + range(rng, 25, 60)
    }
  }

  /** an event starts: plan its standing spots and send a share of the crowd (this allocates; it runs once per event) */
  const enterGathering = (ev: PartyEvent, key: string) => {
    const gt = planGathering(nav, layout, attraction, ev, key)
    gathering = gt
    gatherSerial++
    gatherLabel = labelOf(ev.label)
    // in the rain a game on open ground calls nobody out to it
    const share = ev.style === 'none' || (trouble.rain && wetAt(gt.fx, gt.fy)) ? 0 : ev.share
    const who: number[] = []
    for (let i = 0; i < g.count; i++) {
      if (purpose[i] === PURPOSE.leave) continue
      if (rng() < share) who.push(i)
    }
    // fill the best slots first; each goes to the nearest guest still unplaced
    const n = Math.min(who.length, gt.n)
    const placed = new Uint8Array(who.length)
    for (let k = 0; k < n; k++) {
      let best = -1
      let bestD = Infinity
      for (let w = 0; w < who.length; w++) {
        if (placed[w]) continue
        const i = who[w]
        const d = (g.x[i] - gt.sx[k]) ** 2 + (g.y[i] - gt.sy[k]) ** 2
        if (d < bestD) {
          bestD = d
          best = w
        }
      }
      if (best < 0) break
      placed[best] = 1
      const i = who[best]
      gt.taken[k] = i
      evSlot[i] = k
      const st = g.state[i]
      if (st === S.drinking || st === S.startled || st === S.eating) evRole[i] = 2
      else {
        // the line empties when the game starts
        if (st === S.queuing) leaveQueue(i)
        goGather(i)
      }
    }
  }

  /** the guest the votes crowned: on the stage first, then anywhere at the party; else the first to arrive on the stage takes the name */
  const votedWinner = (stage: number[], leader: string) => {
    for (const k of stage) if (sameGuest(nameOf(g.id[k]), leader)) return k
    for (let i = 0; i < g.count; i++) if (sameGuest(nameOf(g.id[i]), leader) && purpose[i] !== PURPOSE.leave) return i
    let first = stage[0]
    for (const k of stage) if (g.id[k] < g.id[first]) first = k
    renamedId = g.id[first]
    renamedTo = leader.trim()
    return first
  }

  const exitGathering = (now: number) => {
    if (!gathering) return
    const ended = gathering
    gathering = null
    // the contest ran its course: one of the costumes on the stage wins (seeded, so a replay crowns the same guest)
    let winner = -1
    if (ended.kind === 'costume' && now >= ended.end - 1e-6) {
      const stage: number[] = []
      for (let i = 0; i < g.count; i++) if (evRole[i] && purpose[i] === PURPOSE.event && g.state[i] === S.socializing) stage.push(i)
      if (stage.length) {
        // the seeded draw always runs, so a voted winner leaves the rest of the night's randomness untouched
        winner = stage[Math.floor(rng() * stage.length)]
        if (contestLeader) winner = votedWinner(stage, contestLeader)
        winnerId = g.id[winner]
        winnerUntil = ended.end + WINNER_MINUTES
        tell(winner, STORY.won, 0)
        lift(winner, WINNER_BOOST)
        // the crowd round the stage cheers them (some of it: a wall of identical bubbles reads as noise)
        for (const k of stage) if (k !== winner && moodRng() < 0.4) emoteLater(k, EMOTE.cheer, EMOTE_CHEER, 0.15 + moodRng() * 2.4)
      }
    }
    // a toast that ran its course: glasses up, everyone there is a little happier
    if (ended.kind === 'toast' && now >= ended.end - 1e-6) {
      for (let i = 0; i < g.count; i++) {
        if (!evRole[i] || purpose[i] !== PURPOSE.event || g.state[i] !== S.socializing) continue
        lift(i, TOAST_BOOST)
        emoteLater(i, EMOTE.cheer, EMOTE_CHEER, moodRng() * 2.6)
      }
    }
    for (let i = 0; i < g.count; i++) {
      const was = evRole[i]
      evRole[i] = 0
      evSlot[i] = -1
      if (!was || purpose[i] !== PURPOSE.event) continue
      const st = g.state[i]
      if (i === winner) {
        // the winner stays on the spot for their moment
        purpose[i] = PURPOSE.hangout
        dwell[i] = WINNER_MINUTES / MINUTES_PER_SECOND + 0.5
      } else if (st === S.socializing) {
        // drift off over a few seconds rather than all at once (a crowned contest holds them a moment longer)
        purpose[i] = PURPOSE.hangout
        dwell[i] = winner >= 0 ? range(rng, 1.5, 6) : range(rng, 0.4, 5)
      } else if (st === S.startled) {
        purpose[i] = PURPOSE.wander
      } else pickNextGoal(i)
    }
  }

  /** the party winds down at the end of the first last call, else at 2 am */
  const leaveAt = () => {
    let t = Infinity
    for (const ev of events) if (ev.kind === 'last-call') t = Math.min(t, ev.at + ev.duration)
    return Number.isFinite(t) ? t : PARTY_LENGTH_MIN
  }

  const canLeave = (i: number) => {
    if (purpose[i] === PURPOSE.leave) return false
    const st = g.state[i]
    return st === S.arriving || st === S.walking || st === S.socializing || st === S.wandering
  }

  const startLeaving = (i: number) => {
    freeSlot(i)
    evRole[i] = 0
    purpose[i] = PURPOSE.leave
    hangoutIdx[i] = -1
    goalX[i] = site.arrival.x
    goalY[i] = site.arrival.y
    g.state[i] = S.walking
    requestPath(i, goalX[i], goalY[i])
  }

  const pickLeaver = () => {
    let n = 0
    for (let i = 0; i < g.count; i++) if (canLeave(i)) n++
    if (!n) return
    let k = Math.floor(rng() * n)
    for (let i = 0; i < g.count; i++) {
      if (!canLeave(i)) continue
      if (k-- === 0) {
        startLeaving(i)
        tell(i, STORY.home, 0)
        // their friends tend to go with them
        for (let j = 0; j < g.count; j++) {
          if (j === i || group[j] !== group[i] || !canLeave(j) || socialRng() >= LEAVE_TOGETHER) continue
          startLeaving(j)
          tell(j, STORY.home, 0)
        }
        return
      }
    }
  }

  /** swap-remove guest i (they reached the street); the last guest takes their index */
  const removeGuest = (i: number) => {
    freeSlot(i)
    if (early[i]) earlyGone++
    const last = g.count - 1
    if (i !== last) {
      for (let k = 0; k < perGuest.length; k++) perGuest[k][i] = perGuest[k][last]
      path[i] = path[last]
      for (let b = 0; b < TABLES; b++) {
        const queue = queues[b]
        for (let k = 0; k < queue.length; k++) if (queue[k] === last) queue[k] = i
      }
      if (gathering && evSlot[i] >= 0 && gathering.taken[evSlot[i]] === last) gathering.taken[evSlot[i]] = i
    }
    clearSlot(last)
    g.count--
    departed++
  }

  /** the bubble each gripe shows */
  const GRIPE_EMOTE = [EMOTE.none, EMOTE.thirsty, EMOTE.squeezed, EMOTE.bored, EMOTE.loud, EMOTE.hungry]

  /** they have had enough: home before last call, counted, and the camera sees why on the way out */
  const giveUp = (i: number) => {
    if (g.state[i] === S.queuing) leaveQueue(i)
    early[i] = 1
    leftEarly++
    tell(i, STORY.early, lastGripe[i])
    sulkFor[i] = 0
    startLeaving(i)
    const kind = GRIPE_EMOTE[lastGripe[i]]
    if (kind && showing < EMOTE_CAP) {
      emote(i, kind, EMOTE_GRIPE)
      showing++
    }
  }

  /** moods drift from what each guest is doing; gripes, emotes and early exits follow. No allocation. */
  const stepMood = (winding: boolean) => {
    const dt = STEP_DT
    const now = world.time
    const eventOn = activeEventId !== null
    showing = 0
    for (let i = 0; i < g.count; i++) {
      if (g.emoteFor[i] > 0) {
        g.emoteFor[i] -= dt
        if (g.emoteFor[i] <= 0) {
          g.emoteFor[i] = 0
          g.emote[i] = EMOTE.none
        } else showing++
      }
    }
    for (let i = 0; i < g.count; i++) {
      if (!emotePend[i]) continue
      emoteWait[i] -= dt
      if (emoteWait[i] > 0) continue
      // a staggered cheer pops only while the sky is not already full of them (the ripple thins, never floods)
      if (showing < CHEER_CAP) {
        if (g.emoteFor[i] <= 0) showing++
        emote(i, emotePend[i], emotePendFor[i])
      } else emotePend[i] = 0
    }
    for (let i = 0; i < g.count; i++) {
      // on the way home their night is over; the mood (and gripe) they leave with stays
      if (purpose[i] === PURPOSE.leave) continue
      const st = g.state[i]
      let thirst = 0
      let crowd = 0
      let bored = 0
      let hunger = 0
      let up = 0
      const loud = loudFor[i] > 0 ? LOUD_DRAIN : 0
      const onLit = lightsOn && litAt(g.x[i], g.y[i])
      if (st === S.queuing && queueSlot[i] >= 0) {
        const wait = QUEUE_DRAIN * (1 + Math.min(queueSlot[i], QUEUE_LONG) / QUEUE_LONG) * (onLit && queueSlot[i] >= QUEUE_DRAWN ? LIT_QUEUE : 1)
        // the food line wears on them as hunger (once it has dragged on), the drinks line as thirst
        if (barIdx[i] < MAX_BARS) thirst += wait
        else if ((now - queuedAt[i]) * MINUTES_PER_SECOND > FOOD_PATIENCE) hunger += wait
      }
      // hungry: no plate long after hunger set in (the line is long, or there is no table they can get to)
      if (g.plate[i] && now >= plateUntil[i]) g.plate[i] = 0
      // at an event they cannot go and eat: the hunger clock stops until they are free again (paused, not reset, so a
      // crowd leaving an event does not all get hungry at once)
      if (purpose[i] === PURPOSE.event) hungerAt[i] += dt
      // on their way to the food and getting there, the same: a walk round the house is not a wait (a jam on the way is)
      else if (purpose[i] === PURPOSE.food && st === S.walking && stuckFor[i] < STUCK_REPLAN) hungerAt[i] += dt
      // (at an event the game holds them: the hunger waits, unvoiced, until they are free to go and eat)
      if (st !== S.eating && purpose[i] !== PURPOSE.event && (now - hungerAt[i]) * MINUTES_PER_SECOND > HUNGRY_AFTER) hunger += HUNGER_DRAIN
      // thirsty: wants a drink (heading to the bar or in its line) and still has none long after the last one
      if (g.cup[i] === 0 && (st === S.queuing || purpose[i] === PURPOSE.drinks) && (now - lastDrinkAt[i]) * MINUTES_PER_SECOND > THIRST_AFTER) thirst += THIRST_DRAIN
      if (pushers[i] >= CROWD_PUSHERS) crowdedFor[i] += dt
      else crowdedFor[i] = Math.max(0, crowdedFor[i] - 2 * dt)
      if (crowdedFor[i] > CROWD_AFTER) crowd = CROWD_DRAIN
      const attending = gathering !== null && purpose[i] === PURPOSE.event && st === S.socializing
      const hunting = noneRole[i] === 1 && noneKey !== ''
      if (attending) up += EVENT_BOOST * gathering!.fun
      if (hunting) up += EVENT_BOOST * noneFun
      // on a dance floor the music is the company: a little more lift than a chat, and never bored (at the DJ set the
      // event's own lift is the music's)
      const dancing = g.dance[i] === 1
      if (dancing) up += attending ? 0 : DANCE_BOOST
      else if (st === S.socializing && !attending && ((purpose[i] === PURPOSE.hangout && (hangoutIdx[i] >= 0 || circle[i] >= 0)) || purpose[i] === PURPOSE.living)) up += SOCIAL_BOOST * (onLit ? LIT_SOCIAL : 1)
      if ((st === S.socializing || st === S.wandering) && !attending && !hunting && !dancing && !eventOn && (now - Math.max(arrivedAt[i], lastEventAt)) * MINUTES_PER_SECOND > BORED_AFTER) bored = BORED_DRAIN
      if (thrillLeft[i] > 0) {
        up += THRILL / THRILL_TIME
        thrillLeft[i] = Math.max(0, thrillLeft[i] - dt)
      }
      const m = Math.min(1, Math.max(0, g.mood[i] + (up - thirst - crowd - bored - loud - hunger) * dt))
      g.mood[i] = m

      let gripe: number = GRIPE.none
      let worst = 0
      if (thirst > worst) {
        worst = thirst
        gripe = GRIPE.thirsty
      }
      if (crowd > worst) {
        worst = crowd
        gripe = GRIPE.crowded
      }
      if (bored > worst) {
        worst = bored
        gripe = GRIPE.bored
      }
      if (loud > worst) {
        worst = loud
        gripe = GRIPE.loud
      }
      if (hunger > worst) gripe = GRIPE.hungry
      if (gripe && gripe === g.gripe[i]) gripeFor[i] += dt
      else gripeFor[i] = 0
      g.gripe[i] = gripe
      if (gripe) lastGripe[i] = gripe

      // the grumpy band (or a gripe that has dragged on): say so on the way in, then every 20-30 party minutes
      if (m < MOOD_GRUMPY || (m < MOOD_HAPPY && gripeFor[i] * MINUTES_PER_SECOND > GRIPE_VOICED_AFTER)) {
        if (!grumpy[i]) {
          grumpy[i] = 1
          nextGripeAt[i] = now
        }
        if (now >= nextGripeAt[i]) {
          const kind = GRIPE_EMOTE[lastGripe[i]]
          if (kind && showing < EMOTE_CAP && g.emoteFor[i] <= 0) {
            emote(i, kind, EMOTE_GRIPE)
            showing++
            if (toldGripe[i] !== lastGripe[i]) {
              toldGripe[i] = lastGripe[i]
              tell(i, STORY.gripe, lastGripe[i])
            }
            nextGripeAt[i] = now + range(moodRng, GRIPE_EVERY_MIN, GRIPE_EVERY_MAX) / MINUTES_PER_SECOND
          } else nextGripeAt[i] = now + range(moodRng, 1.5, 4) / MINUTES_PER_SECOND
        }
      } else {
        if (m >= MOOD_GRUMPY + 0.04) grumpy[i] = 0
        // a good time, visibly: hearts over happy guests who are with people
        if (m >= MOOD_HAPPY && st === S.socializing && now >= nextDelightAt[i]) {
          if (showing < EMOTE_CAP && g.emoteFor[i] <= 0 && (attending || dancing || purpose[i] === PURPOSE.hangout || purpose[i] === PURPOSE.living)) {
            emote(i, EMOTE.love, EMOTE_SHORT)
            showing++
          }
          nextDelightAt[i] = now + range(moodRng, DELIGHT_EVERY_MIN, DELIGHT_EVERY_MAX) / MINUTES_PER_SECOND
        }
      }

      // the story's mood beats, with a little slack so a guest on the line is not told twice a minute
      const was = band[i]
      const now2 = m >= MOOD_HAPPY || (was === 1 && m >= MOOD_HAPPY - BAND_SLACK) ? 1 : m < MOOD_GRUMPY || (was === 2 && m < MOOD_GRUMPY + BAND_SLACK) ? 2 : 0
      // a band is told once until the other one is told (a dip and back is not news)
      if (now2 !== was) {
        band[i] = now2
        if (now2 === 1 && toldBand[i] !== 1) {
          toldBand[i] = 1
          tell(i, STORY.happy, 0)
          toldGripe[i] = GRIPE.none
        } else if (now2 === 2 && toldBand[i] !== 2) {
          toldBand[i] = 2
          tell(i, STORY.grumpy, lastGripe[i])
        }
      }
      if (m < GIVE_UP_MOOD) sulkFor[i] += dt
      else sulkFor[i] = 0
      if (sulkFor[i] * MINUTES_PER_SECOND > GIVE_UP_AFTER && !winding && g.id[i] !== winnerId && st !== S.drinking && st !== S.startled && st !== S.eating) giveUp(i)
    }
  }

  /** who is in a fog patch; walking in is a small thrill (no startle), sometimes visibly */
  const stepFog = () => {
    const r2 = FOG_RADIUS * FOG_RADIUS
    for (let i = 0; i < g.count; i++) {
      let inside = 0
      for (let f = 0; f < fogN; f++) {
        const dx = g.x[i] - fogX[f]
        const dy = g.y[i] - fogY[f]
        if (dx * dx + dy * dy <= r2) {
          inside = 1
          break
        }
      }
      if (inside && !inFog[i] && purpose[i] !== PURPOSE.leave) {
        lift(i, FOG_THRILL)
        if (moodRng() < FOG_EMOTE_CHANCE && showing < CHEER_CAP && g.emoteFor[i] <= 0) {
          emote(i, EMOTE.thrilled, EMOTE_SHORT)
          showing++
          tell(i, STORY.fog, 0)
        }
      }
      inFog[i] = inside
    }
  }

  /**
   * Who is on a dance floor: standing (not at an event, not leaving) inside a speaker's reach ring, or standing at
   * their spot round the DJ booth while the set is on. No rng draws.
   */
  const stepDance = () => {
    const r2 = SPEAKER_REACH * SPEAKER_REACH
    const djOn = gathering !== null && gathering.style === 'dj'
    dancingNow = 0
    for (let i = 0; i < g.count; i++) {
      let on = 0
      const st = g.state[i]
      if (djOn && st === S.socializing && purpose[i] === PURPOSE.event) on = 1
      else if ((st === S.socializing || st === S.wandering) && purpose[i] !== PURPOSE.leave && purpose[i] !== PURPOSE.event) {
        for (let k = 0; k < spkN; k++) {
          const dx = g.x[i] - spkX[k]
          const dy = g.y[i] - spkY[k]
          if (dx * dx + dy * dy <= r2) {
            on = 1
            break
          }
        }
      }
      g.dance[i] = on
      if (!on) continue
      dancingNow++
      if (!hasDanced[i]) {
        hasDanced[i] = 1
        dancedTotal++
        tell(i, STORY.danced, 0)
      }
    }
  }

  const fireScare = () => {
    if (attraction.active > 0) return
    attraction.cooldown = 0
    fire(triggerX(), triggerY())
  }

  /** the "Food's out" under the clock (its wave is sent once), and whether it is the event shown */
  let foodEv: PartyEvent | null = null
  let foodOn = false
  const setFoodFrom = () => {
    foodFrom = 0
    let first = Infinity
    for (const ev of events) if (ev.preset === 'food') first = Math.min(first, ev.at)
    if (Number.isFinite(first)) foodFrom = first
  }
  setFoodFrom()
  /**
   * The food is out: a share of the crowd (the event's) gets hungry over the first FOOD_WAVE of it, so a wave walks to
   * the table and the line forms; whoever was already hungry goes at once. Draws from the food stream only.
   */
  const serveFood = (ev: PartyEvent, minute: number) => {
    const now = world.time
    const span = (ev.duration * FOOD_WAVE) / MINUTES_PER_SECOND
    const late = Math.max(0, ev.at - minute) / MINUTES_PER_SECOND
    for (let i = 0; i < g.count; i++) {
      if (purpose[i] === PURPOSE.leave || g.plate[i]) continue
      const at = now + late + foodRng() * span
      if (foodRng() >= ev.share) continue
      if (hungerAt[i] > at) hungerAt[i] = at
      // waiting for a drink: the drinks are out at the spread now, so the drinks line empties toward it
      if (g.state[i] === S.queuing && barIdx[i] < MAX_BARS && !late) {
        leaveQueue(i)
        hungerAt[i] = now
        headForFood(i)
      }
    }
  }

  /** which event is under the clock; start / stop gatherings, fire timed scares */
  const evalEvents = (prevMinute: number, minute: number) => {
    let shown: PartyEvent | null = null
    let gather: PartyEvent | null = null
    let none: PartyEvent | null = null
    let food: PartyEvent | null = null
    for (const ev of events) {
      if (ev.kind === 'scare' && prevMinute <= ev.at && ev.at < minute) fireScare()
      if (minute < ev.at || minute >= ev.at + ev.duration) continue
      if (!shown || ev.at >= shown.at) shown = ev
      // "Food's out" gathers nobody: it is the food table opening, and the crowd it calls queues there for plates
      if (ev.preset === 'food') {
        if (!food || ev.at >= food.at) food = ev
        continue
      }
      if (ev.style !== 'none' && ev.share > 0 && (!gather || ev.at >= gather.at)) gather = ev
      if (ev.style === 'none' && ev.share > 0 && (!none || ev.at >= none.at)) none = ev
    }
    activeEventId = shown ? shown.id : null
    foodOn = shown !== null && shown === food
    if (shown) lastEventAt = world.time
    if (food !== foodEv) {
      foodEv = food
      if (food) serveFood(food, minute)
    }
    // the twist can change under a running hunt (the host picks Lights out mid-game): re-read it when the event does
    if (none !== noneEv) {
      noneEv = none
      noneDark = none !== null && twistOf(none)?.fx === 'lights-out'
    }
    // a style-'none' event (a scavenger hunt) moves nobody: a share of the crowd is simply in on it and enjoys it
    const nk = none ? none.id : ''
    if (nk !== noneKey) {
      noneKey = nk
      noneRole.fill(0)
      huntLegs.fill(0)
      if (none) {
        noneFun = none.fun
        noneAt = none.at
        noneLabel = labelOf(none.label)
        for (let i = 0; i < g.count; i++) {
          if (purpose[i] === PURPOSE.leave || moodRng() >= none.share) continue
          noneRole[i] = 1
          lift(i, JOIN_BOOST * none.fun)
          tell(i, STORY.joined, noneLabel)
          // whoever is free sets off through the rooms now; the rest join when their drink or game is done
          const st = g.state[i]
          if (!evRole[i] && (st === S.socializing || st === S.wandering || st === S.walking)) goHunt(i)
          if (none.fun >= 1) emoteLater(i, EMOTE.love, EMOTE_SHORT, moodRng() * 3)
        }
      }
    }
    if (gather !== keyFor) {
      keyFor = gather
      keyOf = gather ? `${gather.id}|${gather.kind}|${gather.spot ? `${gather.spot.x},${gather.spot.y}` : ''}` : ''
    }
    if (keyOf !== (gathering?.key ?? '')) {
      exitGathering(minute)
      if (gather) enterGathering(gather, keyOf)
    }
  }

  const footprintOk = (x: number, y: number): boolean => {
    if (grid.circleHitsStatic(x, y, attraction.radius)) return false
    const inPlaceable = site.zones.some((z) => z.placeable && x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d)
    if (!inPlaceable) return false
    if (Math.hypot(x - site.drinks.x, y - site.drinks.y) < MIN_ATTRACTION_CLEARANCE) return false
    for (const w of layout.walls) {
      for (const o of w.openings ?? []) {
        const [ox, oy] = alongWall(w, o.at)
        if (Math.hypot(x - ox, y - oy) < MIN_ATTRACTION_CLEARANCE) return false
      }
    }
    return true
  }

  /** whoever stands where a box just landed steps to the nearest open cell */
  const nudgeOffBlocked = () => {
    for (let i = 0; i < g.count; i++) {
      if (grid.isBlocked(g.x[i], g.y[i])) {
        const [fx, fy] = grid.nearestFree(g.x[i], g.y[i])
        g.x[i] = g.px[i] = fx
        g.y[i] = g.py[i] = fy
      }
    }
  }

  /** everyone on the move finds a new way round what changed */
  const replanMovers = () => {
    for (let i = 0; i < g.count; i++) {
      const st = g.state[i]
      if (st === S.arriving || st === S.walking) requestPath(i, goalX[i], goalY[i])
    }
  }

  const replanAll = () => {
    for (let i = 0; i < g.count; i++) {
      const st = g.state[i]
      if (st === S.arriving || st === S.walking || st === S.queuing) requestPath(i, goalX[i], goalY[i])
    }
  }

  const stepAttractionTimers = () => {
    if (attraction.active > 0) {
      attraction.active -= STEP_DT
      if (attraction.active <= 0) {
        attraction.active = 0
        attraction.cooldown = COOLDOWN_TIME
      }
    } else if (attraction.cooldown > 0) {
      attraction.cooldown = Math.max(0, attraction.cooldown - STEP_DT)
    }
  }

  const checkTrigger = () => {
    if (attraction.active > 0 || attraction.cooldown > 0) return
    const cx = triggerX()
    const cy = triggerY()
    const r2 = attraction.triggerRadius * attraction.triggerRadius
    for (let i = 0; i < g.count; i++) {
      const dx = g.x[i] - cx
      const dy = g.y[i] - cy
      if (dx * dx + dy * dy <= r2) {
        fire(cx, cy)
        return
      }
    }
  }

  const fire = (cx: number, cy: number) => {
    attraction.active = ACTIVE_TIME
    attraction.scares++
    startleAt(cx, cy, STARTLE_RADIUS * STARTLE_RADIUS, -1, -1, attraction.x, attraction.y)
  }

  // ---- W23c cues ----
  /**
   * Startle everyone not already startled within r2 (squared metres) of (cx, cy), or, when roomIdx >= 0, everyone in
   * that room. They turn to (faceX, faceY). cue < 0 is the reaper (its timid guests avoid it after); cue >= 0 adds the
   * count to cueHits[cue]. The rng draws are the reaper's, in its order. Returns how many it startled.
   */
  const startleAt = (cx: number, cy: number, r2: number, roomIdx: number, cue: number, faceX: number, faceY: number) => {
    let n = 0
    for (let i = 0; i < g.count; i++) {
      if (g.state[i] === S.startled) continue
      if (roomIdx >= 0) {
        if (roomIdxAt(g.x[i], g.y[i]) !== roomIdx) continue
      } else {
        const dx = g.x[i] - cx
        const dy = g.y[i] - cy
        if (dx * dx + dy * dy > r2) continue
      }
      n++
      g.state[i] = S.startled
      g.react[i] = range(rng, 1.4, 2.2)
      g.speed[i] = 0
      g.yaw[i] = Math.atan2(faceX - g.x[i], faceY - g.y[i])
      if (cue < 0 && timid[i] > 0.5) avoidTimer[i] = range(rng, 20, 40)
      // a fright first; unless the night was already miserable, it turns into a thrill
      const before = g.mood[i]
      lift(i, -STARTLE_DROP)
      if (before >= MISERABLE) thrillLeft[i] = Math.min(THRILL_TIME * 2, thrillLeft[i] + THRILL_TIME)
      // a fright in a dark room: a little more of a thrill
      if (before >= MISERABLE && moodAt(g.x[i], g.y[i]) === MOOD.dark) lift(i, DARK_THRILL)
      tell(i, STORY.startled, before >= MISERABLE ? 1 : 0)
    }
    if (cue >= 0) cueHits[cue] += n
    return n
  }

  /** where a dropped guest landed, for the story: by the fire pit, else the usual place words */
  const LABEL_FIRE = labelOf('by the fire pit')
  /**
   * The host set guest cueGuest[k] down at (cueX, cueY): out of any line or circle, onto the spot, a jump of their own,
   * then on with the night. Someone idling joins a circle there; someone who lost a place in a line picks again;
   * anyone else (an event, the dance floor, a table they were walking to) heads back to it once over the jump.
   * Nobody (gone home, not here yet, on the way out) or a spot no one can stand on: nothing happens. No allocation.
   */
  const dropGuest = (k: number) => {
    let i = -1
    for (let j = 0; j < g.count; j++) {
      if (g.id[j] === cueGuest[k]) {
        i = j
        break
      }
    }
    const x = cueX[k]
    const y = cueY[k]
    if (i < 0 || purpose[i] === PURPOSE.leave || grid.isBlocked(x, y) || !reachableAt(x, y)) return
    const st = g.state[i]
    const lined = queueSlot[i] >= 0 || st === S.drinking || st === S.eating
    if (lined) serveDone(barIdx[i], i)
    circle[i] = -1
    g.x[i] = g.px[i] = nx[i] = x
    g.y[i] = g.py[i] = ny[i] = y
    pathIdx[i] = 0
    stuckFor[i] = 0
    const p = purpose[i]
    if (lined) pickNextGoal(i)
    else if ((p === PURPOSE.hangout || p === PURPOSE.living || p === PURPOSE.wander) && evRole[i] !== 1) {
      purpose[i] = PURPOSE.hangout
      hangoutIdx[i] = -1
      seekCircle(i, x, y)
    }
    g.state[i] = S.startled
    g.react[i] = DROP_REACT
    g.speed[i] = 0
    const fire = firePit !== null && (x - firePit.x) ** 2 + (y - firePit.y) ** 2 < 2.5 * 2.5
    tell(i, STORY.carried, fire ? LABEL_FIRE : whereLabel(x, y))
    cueHits[k] = 1
  }

  /** a scare's sub-kind byte */
  const SCARE_SUB = { flicker: 0, slam: 1, fog: 2 } as const satisfies Record<ScareKind, number>
  const SCARE_R2 = [0, SCARE_SLAM_R * SCARE_SLAM_R, SCARE_FOG_R * SCARE_FOG_R]
  /** one handler per cue kind, keyed so a kind without one fails the build */
  const cueHandlerOf = {
    // a flicker startles the whole room (nobody when it was set off outdoors); a slam and a fog roll, a ring round them
    scare: (k: number) => {
      const flicker = cueSub[k] === SCARE_SUB.flicker
      if (flicker && cueRoom[k] < 0) return
      startleAt(cueX[k], cueY[k], SCARE_R2[cueSub[k]], flicker ? cueRoom[k] : -1, k, cueX[k], cueY[k])
    },
    drop: (k: number) => dropGuest(k),
    // a trouble starts at its minute and runs its length (stepTrouble ends it)
    trouble: (k: number) => startTrouble(cueSub[k], cueAt[k], cueDur[k], cueCount[k]),
  } satisfies Record<CueKind, (k: number) => void>
  /** the handlers by kind byte (CUE[kind]) */
  const CUE_HANDLERS: ((k: number) => void)[] = []
  for (const kind of Object.keys(cueHandlerOf) as CueKind[]) CUE_HANDLERS[CUE[kind]] = cueHandlerOf[kind]

  /** fire every cue whose minute this step passed, in order; no allocation */
  const fireCues = (minute: number) => {
    while (cueNext < cueN && cueAt[cueNext] < minute) {
      const k = cueNext++
      if (cueDone[k]) continue
      cueDone[k] = 1
      cueFiredAt[k] = world.time
      CUE_HANDLERS[cueKind[k]](k)
    }
  }

  const setCuesImpl = (cues: readonly Cue[]) => {
    // a cue that already fired this run keeps its log (the scene is still playing it)
    const was = new Map<string, number>()
    for (let k = 0; k < cueN; k++) if (cueFiredAt[k] >= 0) was.set(cueIds[k], k)
    const keepAt = cueFiredAt.slice(0, cueN)
    const keepHits = cueHits.slice(0, cueN)
    const sorted = [...cues].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)).slice(0, MAX_CUES)
    const now = world.time * MINUTES_PER_SECOND
    cueN = sorted.length
    cueIds = sorted.map((c) => c.id)
    cueNext = cueN
    for (let k = 0; k < cueN; k++) {
      const c = sorted[k]
      cueAt[k] = c.at
      cueKind[k] = CUE[c.kind]
      // each kind fills its own fields; the rest read as none
      cueX[k] = 0
      cueY[k] = 0
      cueSub[k] = 0
      cueRoom[k] = -1
      cueDoor[k] = -1
      cueGuest[k] = -1
      if (c.kind === 'scare') {
        cueX[k] = c.x
        cueY[k] = c.y
        cueSub[k] = SCARE_SUB[c.scare]
        cueRoom[k] = c.roomId === null ? -1 : layout.rooms.findIndex((r) => r.id === c.roomId)
        cueDoor[k] = c.door === null ? -1 : doorKeys.indexOf(c.door)
      }
      if (c.kind === 'drop') {
        cueX[k] = c.x
        cueY[k] = c.y
        cueGuest[k] = c.guestId
      }
      if (c.kind === 'trouble') {
        cueSub[k] = TROUBLE[c.trouble]
        cueDur[k] = c.dur
        cueCount[k] = Math.max(0, Math.min(255, c.count))
      }
      // in this run's past: it fires on the next rebuild, never retroactively now
      cueDone[k] = cueAt[k] < now ? 1 : 0
      const old = was.get(c.id)
      cueFiredAt[k] = old === undefined ? -1 : keepAt[old]
      cueHits[k] = old === undefined ? 0 : keepHits[old]
      if (!cueDone[k] && cueNext === cueN) cueNext = k
    }
  }

  /* the troubles: each starts in its handler and ends in stepTrouble; no allocation while they run */

  /** open ground the rain falls on: outside every room and every covered patio */
  const wetAt = (x: number, y: number) => {
    if (roomIdxAt(x, y) >= 0) return false
    for (let z = 0; z < dryZones.length; z++) {
      const d = dryZones[z]
      if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.d) return false
    }
    return true
  }

  /** a food table that can be walked to stands in the dry */
  const dryFood = () => {
    for (let f = 0; f < foodN; f++) if (tableReach[MAX_BARS + f] && !wetAt(barX[MAX_BARS + f], barY[MAX_BARS + f])) return true
    return false
  }

  /** every room reads dark while the power is out (applyRoomLights puts the host's lights back) */
  const darkRooms = () => {
    roomMood.fill(MOOD.dark)
    cozyN = 0
  }

  /** the speakers go quiet for the rest of the night: no dance floor, no pull, no loud band */
  const hush = () => {
    spkN = 0
    for (let i = 0; i < MAX_GUESTS; i++) speakerIdx[i] = -1
    g.dance.fill(0)
    dancingNow = 0
  }

  /**
   * A dry spot for guest i in a room or under a covered patio, into ptX / ptY: weighted by its floor over how far it is,
   * drawn from troubleRng. False when none can be walked to.
   */
  const shelterPoint = (i: number): boolean => {
    const rooms = layout.rooms
    const n = rooms.length + dryZones.length
    let total = 0
    for (let k = 0; k < n; k++) total += shelterWeight(i, k)
    for (let tries = 0; tries < 12 && total > 0; tries++) {
      let pick = troubleRng() * total
      let k = 0
      for (; k < n - 1; k++) {
        pick -= shelterWeight(i, k)
        if (pick < 0) break
      }
      const r = k < rooms.length ? rooms[k] : dryZones[k - rooms.length]
      const inset = Math.min(HUNT_INSET, r.w / 3, r.d / 3)
      const x = r.x + inset + troubleRng() * Math.max(0, r.w - 2 * inset)
      const y = r.y + inset + troubleRng() * Math.max(0, r.d - 2 * inset)
      if (spotOk(x, y) && !wetAt(x, y)) {
        ptX = x
        ptY = y
        return true
      }
    }
    return false
  }
  const shelterWeight = (i: number, k: number) => {
    const rooms = layout.rooms
    const r = k < rooms.length ? rooms[k] : dryZones[k - rooms.length]
    const dx = Math.max(r.x - g.x[i], 0, g.x[i] - r.x - r.w)
    const dy = Math.max(r.y - g.y[i], 0, g.y[i] - r.y - r.d)
    // a dark room is somewhere to pass through, not to wait out the rain
    const dark = k < rooms.length && roomMood[k] === MOOD.dark && !trouble.power ? 0.15 : 1
    return (dark * r.w * r.d) / (3 + Math.hypot(dx, dy))
  }

  /** out of the rain: out of any line, circle or gathering, then a circle somewhere dry. False when nowhere dry is reachable */
  const takeShelter = (i: number): boolean => {
    if (!shelterPoint(i)) return false
    leaveQueue(i)
    if (evRole[i]) {
      freeSlot(i)
      evRole[i] = 0
    }
    hangoutIdx[i] = -1
    purpose[i] = PURPOSE.hangout
    seekCircle(i, ptX, ptY)
    g.state[i] = S.walking
    requestPath(i, goalX[i], goalY[i])
    return true
  }

  /** the rain starts: everyone on open ground (or walking out onto it) heads in, bar who is leaving, arriving or busy */
  const rainIn = () => {
    for (let i = 0; i < g.count; i++) {
      const st = g.state[i]
      if (purpose[i] === PURPOSE.leave || st === S.arriving || st === S.drinking || st === S.eating || st === S.startled) continue
      if (!wetAt(g.x[i], g.y[i]) && !(st === S.walking && wetAt(goalX[i], goalY[i]))) continue
      takeShelter(i)
    }
  }

  /** a gatecrasher at the gate: one group of them, kept apart from the invited guests' own arrival groups */
  const spawnCrasher = () => {
    const keepId = groupId
    const keepSize = groupSize
    const keepLeft = groupLeft
    const first = crashGroup < 0
    if (first) groupLeft = 0
    else {
      groupId = crashGroup
      groupSize = crashSize
      groupLeft = crashGroupLeft
    }
    const i = g.count
    spawnOne()
    if (first) {
      // the first through the gate leads: the rest of them follow it up the path
      crashGroup = group[i]
      crashGroupLeft = crashSize - 1
      groupN[i] = crashSize
    } else crashGroupLeft = groupLeft
    groupId = keepId
    groupSize = keepSize
    groupLeft = keepLeft
    trouble.crashers++
    crashLeft--
  }

  /** a guest posts about trouble t: someone it touches when one is near, else anyone (troubleRng) */
  const troublePost = (t: number) => {
    if (!g.count) return
    let pick = -1
    for (let tries = 0; tries < 8; tries++) {
      const i = Math.floor(troubleRng() * g.count)
      if (purpose[i] === PURPOSE.leave) continue
      pick = i
      const st = g.state[i]
      if (t === TROUBLE.ice ? st === S.queuing && barIdx[i] < MAX_BARS : t === TROUBLE.power ? roomIdxAt(g.x[i], g.y[i]) >= 0 || st === S.walking : t === TROUBLE.gatecrash ? groupN[i] > 1 && group[i] === crashGroup : true) break
    }
    if (pick >= 0) tell(pick, STORY.trouble, t)
  }

  const startTrouble = (t: number, at: number, dur: number, count: number) => {
    const until = at + dur
    if (t === TROUBLE.ice) {
      iceUntil = trouble.ice ? Math.max(iceUntil, until) : until
      trouble.ice = true
    } else if (t === TROUBLE.power) {
      powerUntil = trouble.power ? Math.max(powerUntil, until) : until
      if (!trouble.power) {
        trouble.power = true
        darkRooms()
      }
    } else if (t === TROUBLE.neighbour) {
      trouble.hushed = true
      hush()
    } else if (t === TROUBLE.rain) {
      rainUntil = trouble.rain ? Math.max(rainUntil, until) : until
      if (!trouble.rain) {
        trouble.rain = true
        rainIn()
      }
    } else if (t === TROUBLE.gatecrash) {
      // on top of the target, never past MAX_GUESTS (the invited still to come keep their places)
      const room = MAX_GUESTS - want - trouble.crashers - crashLeft
      const n = Math.max(0, Math.min(count, room))
      if (!n) return
      // a new lot, or more for the lot still coming in
      if (!crashLeft) {
        crashGroup = -1
        crashSize = 0
      } else crashGroupLeft += n
      crashSize += n
      crashLeft += n
      crashTimer = 0
    }
    postsLeft[t] = TROUBLE_POSTS
    postAt[t] = at + TROUBLE_POST_GAP - 1
    troubleLive = true
  }

  /** a trouble's minute by minute: the end of each, the gatecrashers walking in, the feed's beats. No allocation. */
  const stepTrouble = (minute: number) => {
    let live = false
    if (trouble.ice && minute >= iceUntil) trouble.ice = false
    if (trouble.power && minute >= powerUntil) {
      trouble.power = false
      applyRoomLights(roomLights)
    }
    if (trouble.rain && minute >= rainUntil) trouble.rain = false
    if (crashLeft > 0) {
      crashTimer -= STEP_DT
      if (crashTimer <= 0 && g.count < MAX_GUESTS) {
        spawnCrasher()
        crashTimer = TROUBLE_CRASH_GAP / MINUTES_PER_SECOND
      }
      live = true
    }
    for (let t = 0; t < postsLeft.length; t++) {
      if (!postsLeft[t]) continue
      live = true
      if (minute < postAt[t]) continue
      troublePost(t)
      postsLeft[t]--
      postAt[t] += TROUBLE_POST_GAP
    }
    troubleLive = live || trouble.ice || trouble.power || trouble.rain
  }

  const world = {
    layout,
    seed,
    guests: g,
    attraction,
    drinks: { ...site.drinks },
    get foodTables() {
      return foodTables
    },
    grid,
    time: 0,
    get minute() {
      return world.time * MINUTES_PER_SECOND
    },
    get events() {
      return events
    },
    get cueLog() {
      return cueLog
    },
    get trouble() {
      return trouble
    },
    step() {
      const prevMinute = world.time * MINUTES_PER_SECOND
      world.time += STEP_DT
      const minute = world.time * MINUTES_PER_SECOND
      stepAttractionTimers()

      const winding = minute >= leaveAt()
      // an early leaver is not replaced at the door: the night just has one fewer guest
      if (!winding && g.count + earlyGone < want + trouble.crashers) {
        spawnTimer -= STEP_DT
        if (spawnTimer <= 0) {
          spawnOne()
          // friends step out of one car moments apart; the next car comes after a gap the size of this group
          spawnTimer = groupLeft > 0 ? range(socialRng, GROUP_GAP_MIN, GROUP_GAP_MAX) : range(rng, SPAWN_MIN, SPAWN_MAX) * groupSize
        }
      }
      evalEvents(prevMinute, minute)
      if (cueNext < cueN && cueAt[cueNext] < minute) fireCues(minute)
      if (troubleLive) stepTrouble(minute)
      if (winding) {
        leaveTimer -= STEP_DT
        if (leaveTimer <= 0) {
          pickLeaver()
          leaveTimer = range(rng, LEAVE_MIN, LEAVE_MAX)
        }
      }

      if (fogN > 0) stepFog()
      for (let i = 0; i < g.count; i++) {
        g.px[i] = g.x[i]
        g.py[i] = g.y[i]
        nx[i] = g.x[i]
        ny[i] = g.y[i]
        advance(i, STEP_DT)
        ax[i] = nx[i]
        ay[i] = ny[i]
      }
      pushers.fill(0)
      separate()
      for (let i = 0; i < g.count; i++) {
        const st = g.state[i]
        if (st === S.arriving || st === S.walking || st === S.queuing) {
          if (!grid.isBlocked(nx[i], ny[i])) {
            g.x[i] = nx[i]
            g.y[i] = ny[i]
          } else if (!grid.isBlocked(ax[i], ay[i])) {
            // the crowd pushed them into a wall: take the plain path step instead
            g.x[i] = ax[i]
            g.y[i] = ay[i]
          } else if (!grid.isBlocked(nx[i], g.y[i])) {
            // clipping a corner: slide along it on whichever axis is open
            g.x[i] = nx[i]
          } else if (!grid.isBlocked(g.x[i], ny[i])) {
            g.y[i] = ny[i]
          } else {
            g.x[i] = g.px[i]
            g.y[i] = g.py[i]
            g.speed[i] = 0
          }
          const moved = Math.abs(g.x[i] - g.px[i]) + Math.abs(g.y[i] - g.py[i]) > 1e-4
          if (moved || st === S.queuing) stuckFor[i] = 0
          else {
            stuckFor[i] += STEP_DT
            if (stuckFor[i] > STUCK_GIVE_UP) {
              stuckFor[i] = 0
              pickNextGoal(i)
            } else if (stuckFor[i] > STUCK_REPLAN && Math.abs((stuckFor[i] / STEP_DT) % Math.round(STUCK_REPLAN / STEP_DT)) < 0.5) {
              requestPath(i, goalX[i], goalY[i])
            }
          }
        } else stuckFor[i] = 0
      }
      // with no speaker and no DJ set nobody can be dancing, so the pass is skipped (once the last dancer is cleared)
      if (spkN > 0 || dancingNow > 0 || gathering?.style === 'dj') stepDance()
      stepTalk()
      stepMood(winding)
      // home time: whoever reached the street this step goes; highest index first so swaps stay valid
      for (let i = g.count - 1; i >= 0; i--) {
        if (purpose[i] === PURPOSE.leave && Math.hypot(g.x[i] - site.arrival.x, g.y[i] - site.arrival.y) < HOME_RADIUS) despawn[i] = 1
        if (despawn[i]) removeGuest(i)
      }
      checkTrigger()
    },
    setEvents(next: readonly PartyEvent[]) {
      events = next
      setFoodFrom()
      // a DJ set's booth put out, moved or taken away: it blocks (or frees) its spot before anyone gathers round it
      if (placeBooths(next)) {
        applyFootprints()
        nudgeOffBlocked()
        replanMovers()
      }
      const m = world.time * MINUTES_PER_SECOND
      evalEvents(m, m)
    },
    setTarget(n: number) {
      want = Math.min(MAX_GUESTS, Math.max(0, Math.round(n)))
      if (g.count > want) {
        for (let i = want; i < g.count; i++) {
          freeSlot(i)
          clearSlot(i)
        }
        g.count = want
        for (const queue of queues) {
          for (let k = queue.length - 1; k >= 0; k--) if (queue[k] >= want) queue.splice(k, 1)
          for (let s = 0; s < queue.length; s++) queueSlot[queue[s]] = s
        }
      }
    },
    setAttraction(x: number, y: number, yaw: number) {
      if (!footprintOk(x, y)) return false
      attraction.x = x
      attraction.y = y
      attraction.yaw = yaw
      grid.setAttractionFootprint(x, y, attraction.radius)
      // the food lines step round the reaper where it stands now
      for (let f = 0; f < foodN; f++) foodLine(f)
      markNoCircle()
      for (let f = 0; f < foodN; f++) reslot(MAX_BARS + f, 0)
      // a dwelling guest may have been standing where the new footprint lands; nudge them clear
      for (let i = 0; i < g.count; i++) {
        if (grid.isBlocked(g.x[i], g.y[i])) {
          const [fx, fy] = grid.nearestFree(g.x[i], g.y[i])
          g.x[i] = fx
          g.y[i] = fy
          g.px[i] = fx
          g.py[i] = fy
        }
      }
      replanAll()
      return true
    },
    setGuestNames(next: readonly string[]) {
      names = next
      for (let i = 0; i < g.count; i++) if (g.id[i] < names.length) g.variant[i] = variantForName(names[g.id[i]])
    },
    setContestLeader(name: string | null) {
      contestLeader = name && name.trim() ? name.trim() : null
    },
    guestName(i: number) {
      return i >= 0 && i < g.count ? nameOf(g.id[i]) : ''
    },
    winner(): CostumeWinner | null {
      if (winnerId < 0 || world.time * MINUTES_PER_SECOND >= winnerUntil) return null
      for (let i = 0; i < g.count; i++) if (g.id[i] === winnerId) return { index: i, id: winnerId, name: nameOf(winnerId), variant: g.variant[i] }
      return null
    },
    canPlaceAttraction(x: number, y: number) {
      return footprintOk(x, y)
    },
    get yardProps() {
      return yardProps
    },
    setYardProps(props: readonly PlacedYardProp[]) {
      const wasN = barN
      const wasF = foodN
      let sum = 0
      for (let b = 1; b < TABLES; b++) sum += barX[b] * 7.1 + barY[b] * 3.3 + barYaw[b]
      applyYardProps(props)
      // a second table taken away: its line joins the back of the first; one moved: its line follows it
      let now = 0
      for (let b = 1; b < TABLES; b++) now += barX[b] * 7.1 + barY[b] * 3.3 + barYaw[b]
      const moved = barN !== wasN || foodN !== wasF || now !== sum
      for (let b = 1; b < TABLES; b++) {
        if (tableOn(b) || b === MAX_BARS) continue
        const first = b < MAX_BARS ? 0 : MAX_BARS
        const q = queues[b]
        while (q.length) {
          const gi = q.shift()!
          barIdx[gi] = first
          queues[first].push(gi)
          if (g.state[gi] === S.drinking || g.state[gi] === S.eating) g.state[gi] = S.queuing
        }
      }
      if (moved) for (let b = 0; b < TABLES; b++) if (tableOn(b)) reslot(b, 0)
      for (let i = 0; moved && i < g.count; i++) {
        const food = purpose[i] === PURPOSE.food
        if ((purpose[i] !== PURPOSE.drinks && !food) || g.state[i] === S.queuing || g.state[i] === S.drinking || g.state[i] === S.eating) continue
        if (!tableOn(barIdx[i])) barIdx[i] = food ? MAX_BARS : 0
        if (food) queuePoint(barIdx[i], queues[barIdx[i]].length)
        goalX[i] = food ? ptX : barX[barIdx[i]]
        goalY[i] = food ? ptY : barY[barIdx[i]]
      }
      // a fog machine's box may land on someone standing still; nudge them clear
      nudgeOffBlocked()
      // the new costs and patches apply to everyone on the move; who is already inside stays put
      replanMovers()
    },
    standable(x: number, y: number) {
      return !grid.isBlocked(x, y) && reachableAt(x, y)
    },
    setCues(cues: readonly Cue[]) {
      setCuesImpl(cues)
    },
    summary(): PartySummary {
      const byState = {} as Record<GuestStateName, number>
      for (const k of GUEST_STATES) byState[k] = 0
      const moods = { happy: 0, okay: 0, grumpy: 0 }
      const gripes = {} as PartySummary['gripes']
      for (const k of VOICED_GRIPES) gripes[k] = 0
      let leaving = 0
      let moodSum = 0
      let attending = 0
      let eatingNow = 0
      for (let i = 0; i < g.count; i++) {
        byState[GUEST_STATES[g.state[i]]]++
        if (g.plate[i] || g.state[i] === S.eating) eatingNow++
        if (purpose[i] === PURPOSE.leave) leaving++
        const m = g.mood[i]
        moodSum += m
        if (m >= MOOD_HAPPY) moods.happy++
        else if (m < MOOD_GRUMPY) moods.grumpy++
        else moods.okay++
        const gr = GRIPES[g.gripe[i]]
        if (gr !== 'none') gripes[gr]++
        // at the gathering, or in on a style-'none' event (a scavenger hunt has no spot to stand on)
        if ((gathering && purpose[i] === PURPOSE.event && g.state[i] === S.socializing) || (noneKey && noneRole[i] && purpose[i] !== PURPOSE.leave)) attending++
      }
      // more than two guests share it; the first in GRIPES wins a tie
      let topGripe: PartySummary['topGripe'] = null
      let topN = 2
      for (const k of VOICED_GRIPES) {
        if (gripes[k] > topN) {
          topN = gripes[k]
          topGripe = k
        }
      }
      return {
        total: g.count,
        target: want,
        byState,
        scares: attraction.scares,
        time: world.time,
        minute: world.time * MINUTES_PER_SECOND,
        activeEvent: activeEventId,
        leaving,
        left: departed,
        costumeWinner: world.winner(),
        vibe: g.count ? moodSum / g.count : 0.7,
        moods,
        gripes,
        topGripe,
        leftEarly,
        // "Food's out" counts who is eating, the same number the food table's tag shows
        attending: foodOn ? eatingNow : attending,
        dancing: dancingNow,
        danced: dancedTotal,
        barLine: Math.max(0, queues[0].length - 1, barN > 1 ? queues[1].length - 1 : 0),
        served,
        waited,
        talking: talkingNow,
        circles: circlesNow,
        metNew: metTotal,
        drowned: drownedTotal,
        eating: eatingNow,
        foodLine: Math.max(0, queues[MAX_BARS].length - foodSrv[0], foodN > 1 ? queues[MAX_BARS + 1].length - foodSrv[1] : 0),
        fed,
        foodWaited,
      }
    },
    story,
    storyLabel(k: number) {
      return labels[k] ?? ''
    },
    inspect(i: number, out: GuestReadout) {
      const now = world.time
      const st = g.state[i]
      out.mood = g.mood[i]
      out.gripe = g.gripe[i]
      // each need runs down over twice the threshold its mood drain starts at, so the half mark is that threshold
      out.drink = g.cup[i] ? 1 : Math.max(0, 1 - ((now - lastDrinkAt[i]) * MINUTES_PER_SECOND) / (2 * THIRST_AFTER))
      out.room = Math.max(0, 1 - crowdedFor[i] / (2 * CROWD_AFTER))
      out.food = g.plate[i] || st === S.eating ? 1 : Math.max(0, Math.min(1, 1 - ((now - hungerAt[i]) * MINUTES_PER_SECOND) / (2 * HUNGRY_AFTER)))
      const attending = gathering !== null && purpose[i] === PURPOSE.event && st === S.socializing
      const hunting = noneRole[i] === 1 && noneKey !== ''
      out.fun = attending || hunting ? 1 : Math.max(0, 1 - ((now - Math.max(arrivedAt[i], lastEventAt)) * MINUTES_PER_SECOND) / (2 * BORED_AFTER))
      out.arg = 0
      if (st === S.startled) out.doing = DOING.startled
      else if (purpose[i] === PURPOSE.leave) {
        out.doing = early[i] ? DOING.givingUp : DOING.leaving
        out.arg = lastGripe[i]
      } else if (st === S.queuing) {
        out.doing = barIdx[i] >= MAX_BARS ? DOING.foodLine : DOING.inLine
        out.arg = Math.max(1, queueSlot[i] + 2 - servingAt(barIdx[i]))
      } else if (st === S.drinking) out.doing = DOING.drinking
      else if (st === S.eating) out.doing = DOING.eating
      else if (purpose[i] === PURPOSE.event) {
        out.doing = st === S.socializing ? DOING.atEvent : DOING.toEvent
        out.arg = gatherLabel
      } else if (hunting) {
        out.doing = DOING.hunting
        out.arg = noneLabel
      } else if (g.dance[i] || purpose[i] === PURPOSE.dance) {
        out.doing = DOING.dancing
        // 0 = on the floor, 1 = on the way to it
        out.arg = g.dance[i] ? 0 : 1
      } else if (st === S.arriving) out.doing = DOING.arriving
      else if (purpose[i] === PURPOSE.drinks) out.doing = DOING.toBar
      else if (purpose[i] === PURPOSE.food) out.doing = DOING.toFood
      else if (st === S.socializing) out.doing = DOING.chatting
      else out.doing = DOING.wandering
    },
    nameOfId(id: number) {
      return id >= 0 ? nameOf(id) : ''
    },
    get roomLights() {
      return roomLights
    },
    setRoomLights(lights: Readonly<Record<string, { light: RoomLight }>>) {
      applyRoomLights(lights)
    },
    setFirePit(at: { x: number; y: number } | null) {
      if (at?.x === firePit?.x && at?.y === firePit?.y) return
      firePit = at
      applyFootprints()
      markNoCircle()
      nudgeOffBlocked()
      replanMovers()
    },
    talkedIn(roomId: string) {
      const k = layout.rooms.findIndex((r) => r.id === roomId)
      if (k < 0 || k >= 32) return 0
      let n = 0
      for (let id = 0; id < Math.min(spawned, GROUP_IDS); id++) if (talkedIn[id] & (1 << k)) n++
      return n
    },
    talkedInAny(roomIds: readonly string[]) {
      let mask = 0
      for (const id of roomIds) {
        const k = layout.rooms.findIndex((r) => r.id === id)
        if (k >= 0 && k < 32) mask |= 1 << k
      }
      let n = 0
      for (let id = 0; id < Math.min(spawned, GROUP_IDS); id++) if (talkedIn[id] & mask) n++
      return n
    },
    cameWith(i: number) {
      const out: number[] = []
      if (i < 0 || i >= g.count) return out
      for (let k = 0; k < Math.min(spawned, GROUP_IDS); k++) if (k !== g.id[i] && groupOfId[k] === group[i]) out.push(k)
      return out
    },
    __debug: {
      circles: () => {
        const out: { x: number; y: number; n: number; here: number; until: number }[] = []
        for (let c = 0; c < MAX_CIRCLES; c++) if (cLive[c]) out.push({ x: cX[c], y: cY[c], n: cN[c], here: cHere[c], until: cUntil[c] })
        return out
      },
      groups: () => Array.from(group.subarray(0, g.count)),
      astarFailures: () => astarFailures,
      failures: () => failLog,
      gathered: () => {
        let n = 0
        for (let i = 0; i < g.count; i++) if (purpose[i] === PURPOSE.event && g.state[i] === S.socializing) n++
        return n
      },
      gatheringSlots: () => gathering?.n ?? 0,
      /** each room's light in effect as the sim reads it (MOOD bytes): a power trip reads every room dark */
      roomMoods: () => Array.from(roomMood),
      queueLen: () => queues[0].length,
      queueLens: () => queues.map((q) => q.length),
      queue: (b: number) => queues[b].slice(),
      mood: (i: number) => ({ mood: g.mood[i], gripe: g.gripe[i], emote: g.emote[i], emoteFor: g.emoteFor[i], sulk: sulkFor[i], crowded: crowdedFor[i], thrill: thrillLeft[i] }),
      showing: () => showing,
      roles: () => {
        const out: Record<string, number> = {}
        for (let i = 0; i < g.count; i++) {
          if (!evRole[i]) continue
          const k = `${evRole[i]}:${GUEST_STATES[g.state[i]]}${stuckFor[i] > 1 ? ':stuck' : ''}`
          out[k] = (out[k] ?? 0) + 1
        }
        return out
      },
      guestInfo: (i: number) => ({ x: g.x[i], y: g.y[i], gx: goalX[i], gy: goalY[i], state: GUEST_STATES[g.state[i]], role: evRole[i], purpose: purpose[i], stuck: stuckFor[i], pathLen: path[i]?.length ?? 0, pathIdx: pathIdx[i] }),
    },
  }
  return world
}
