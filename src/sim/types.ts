/**
 * Party simulation contract. Pure data and typed arrays: no React, no three.js.
 * Plan space everywhere (x right, y down/south), metres. See src/layout/types.ts.
 * Facing: yaw in radians, 0 faces +y (south); facing vector = (sin yaw, cos yaw).
 */
import type { Layout, PlacedYardProp, RoomLight } from '../layout/types'

export const MAX_GUESTS = 80

/* ---------- the party timeline ---------- */
/** party clock: minutes since the party started; one simulated second = MINUTES_PER_SECOND party minutes */
/** the default start (8:00 pm); the party's own start lives in the store (party.startMin) */
export const PARTY_START_MIN = 20 * 60
export const PARTY_END_MIN = 26 * 60 // 2:00 am
export const PARTY_LENGTH_MIN = PARTY_END_MIN - PARTY_START_MIN
/** the clock runs on past 2 am while everyone leaves: it stops once the house is empty, or here at the latest; seeks and events stay inside it */
export const PARTY_IDLE_MIN = PARTY_LENGTH_MIN + 45
export const MINUTES_PER_SECOND = 1

/**
 * The behaviour key. 'costume' crowns a winner, 'scare' fires the reaper, 'toast' gathers at the bar,
 * 'last-call' sends everyone home, 'game' is any gathering with no special rule. The *shape* of a gathering
 * is the style, which any kind may override.
 */
export type EventKind = 'costume' | 'game' | 'toast' | 'scare' | 'last-call'
/** how guests gather: rows round a stage, along the long table, round the bar, at the reaper, a loose circle, a dance
 *  floor round the DJ booth (at the speaker), or not at all */
export type EventStyle = 'stage' | 'table' | 'bar' | 'reaper' | 'circle' | 'dj' | 'none'
/** a named place in the site; resolved to a plan point by src/sim/places.ts. 'auto' = the style's natural spot, 'pin' = ev.spot */
export type PlaceId = 'auto' | 'patio' | 'tables' | 'bar' | 'living' | 'kitchen' | 'front' | 'back' | 'reaper' | 'pin'
export const PLACES: { id: PlaceId; label: string }[] = [
  { id: 'auto', label: 'Where it fits' },
  { id: 'patio', label: 'Patio' },
  { id: 'tables', label: 'Back lawn tables' },
  { id: 'bar', label: 'The bar' },
  { id: 'back', label: 'Backyard' },
  { id: 'front', label: 'Front yard' },
  { id: 'living', label: 'Living room' },
  { id: 'kitchen', label: 'Kitchen' },
  { id: 'reaper', label: 'By the reaper' },
  { id: 'pin', label: 'Pinned on the map' },
]
/** glyph ids drawn by EventGlyph (src/ui/EventChip.tsx) */
export type IconId = 'mask' | 'cup' | 'glasses' | 'ghost' | 'bell' | 'pumpkin' | 'mic' | 'film' | 'music' | 'disc' | 'camera' | 'map' | 'wrap' | 'apple' | 'star' | 'dice' | 'cauldron'
export const ICONS: IconId[] = ['mask', 'cup', 'glasses', 'ghost', 'bell', 'pumpkin', 'mic', 'film', 'music', 'disc', 'camera', 'map', 'wrap', 'apple', 'star', 'dice', 'cauldron']

/** the lights cue a host calls when an event starts */
export type LightsCue = 'as-is' | 'down' | 'off' | 'up'
/**
 * The run-of-show detail behind an event: what a host writes on the night's sheet and what a guest reads on the invite.
 * Every preset ships a full default (src/sim/runOfShow.ts); `PartyEvent.detail` holds only what the host changed.
 */
export interface EventDetail {
  /** one line guests read under the name */
  pitch: string
  /** who runs it: '' is the host, else a friend's first name */
  runBy: string
  /** what guests bring or wear for it; '' for nothing */
  bring: string
  /** what the winner gets; '' for none */
  prize: string
  /** the music cue, a playlist or a song; '' for whatever is on */
  music: string
  lights: LightsCue
  /** contest categories (the costume contest); empty for anything else */
  categories: string[]
  /** kept off the invite: a scare is a surprise */
  secret: boolean
}

export interface PartyEvent {
  id: string
  kind: EventKind
  label: string
  icon: IconId
  /** minutes after the party starts */
  at: number
  /** minutes it lasts */
  duration: number
  /** the gathering's shape; defaults to the preset's */
  style: EventStyle
  /** share of guests who join, 0..1 */
  share: number
  /** mood boost while attending, 0 (a chore) .. 2 (the night's highlight); 1 = normal */
  fun: number
  /** where it happens; 'auto' lets the style pick, 'pin' uses `spot` */
  place: PlaceId
  /** plan-space point, set when place = 'pin' (and by places.ts when the host resolves a named place) */
  spot?: { x: number; y: number }
  /** the library row it came from; a game's rules hang off it (src/sim/games.ts) */
  preset?: PresetId
  /** the Halloween twist the host picked, a `Twist` id from the preset's rules */
  twist?: string
  /** a custom game's own how-to, free text up to NOTES_MAX (src/sim/games.ts) */
  notes?: string
  /** the host's changes to the preset's run-of-show detail; `detailOf` (src/sim/runOfShow.ts) fills the rest */
  detail?: Partial<EventDetail>
}

export type PresetGroup = 'games' | 'moments' | 'scares'
export interface EventPreset {
  kind: EventKind
  label: string
  icon: IconId
  duration: number
  style: EventStyle
  share: number
  fun: number
  group: PresetGroup
  /** one line for the library */
  blurb: string
}
/** the library: everything the host can drop on the night. Custom games start from 'custom'. */
export const EVENT_PRESETS = {
  'beer-pong': { kind: 'game', label: 'Beer pong', icon: 'cup', duration: 30, style: 'table', share: 0.4, fun: 1.2, group: 'games', blurb: 'Cups on the long table' },
  'flip-cup': { kind: 'game', label: 'Flip cup', icon: 'cup', duration: 20, style: 'table', share: 0.45, fun: 1.2, group: 'games', blurb: 'Two teams, one table' },
  'mummy-wrap': { kind: 'game', label: 'Mummy wrap', icon: 'wrap', duration: 15, style: 'circle', share: 0.5, fun: 1.3, group: 'games', blurb: 'Toilet paper, teams of two' },
  'pumpkin-carving': { kind: 'game', label: 'Pumpkin carving', icon: 'pumpkin', duration: 40, style: 'table', share: 0.35, fun: 1, group: 'games', blurb: 'Knives and newspaper on the table' },
  'apple-bobbing': { kind: 'game', label: 'Apple bobbing', icon: 'apple', duration: 15, style: 'circle', share: 0.3, fun: 1.1, group: 'games', blurb: 'A tub, wet faces' },
  'dance-off': { kind: 'game', label: 'Dance-off', icon: 'music', duration: 20, style: 'circle', share: 0.6, fun: 1.4, group: 'games', blurb: 'A circle opens up' },
  karaoke: { kind: 'game', label: 'Karaoke', icon: 'mic', duration: 30, style: 'stage', share: 0.55, fun: 1.2, group: 'games', blurb: 'One mic, a brave crowd' },
  'scavenger-hunt': { kind: 'game', label: 'Scavenger hunt', icon: 'map', duration: 25, style: 'none', share: 0.5, fun: 1.1, group: 'games', blurb: 'Clues all over the house' },
  'photo-booth': { kind: 'game', label: 'Photo booth', icon: 'camera', duration: 30, style: 'circle', share: 0.25, fun: 1, group: 'games', blurb: 'A backdrop and a queue of poses' },
  custom: { kind: 'game', label: 'New game', icon: 'dice', duration: 20, style: 'circle', share: 0.4, fun: 1, group: 'games', blurb: 'Name it, place it' },
  food: { kind: 'game', label: "Food's out", icon: 'cauldron', duration: 30, style: 'table', share: 0.7, fun: 1.1, group: 'moments', blurb: 'The potluck lands on the long table' },
  costume: { kind: 'costume', label: 'Costume contest', icon: 'mask', duration: 25, style: 'stage', share: 0.75, fun: 1.5, group: 'moments', blurb: 'Crowns a winner at the end' },
  toast: { kind: 'toast', label: 'Toast', icon: 'glasses', duration: 8, style: 'bar', share: 0.9, fun: 1.3, group: 'moments', blurb: 'Everyone round the bar' },
  movie: { kind: 'game', label: 'Scary movie', icon: 'film', duration: 45, style: 'circle', share: 0.4, fun: 0.9, group: 'moments', blurb: 'Lights down in the living room' },
  dj: { kind: 'game', label: 'DJ set', icon: 'disc', duration: 40, style: 'dj', share: 0.6, fun: 1.3, group: 'moments', blurb: 'A booth at the speaker, a floor round it' },
  'last-call': { kind: 'last-call', label: 'Last call', icon: 'bell', duration: 20, style: 'bar', share: 0.6, fun: 0.8, group: 'moments', blurb: 'One more, then home' },
  scare: { kind: 'scare', label: 'Reaper wakes', icon: 'ghost', duration: 3, style: 'reaper', share: 0, fun: 1, group: 'scares', blurb: 'The reaper fires on cue' },
} as const satisfies Record<string, EventPreset>
export type PresetId = keyof typeof EVENT_PRESETS
export const PRESET_IDS = Object.keys(EVENT_PRESETS) as PresetId[]

/** a fresh event from a preset (id and time filled by the store) */
export const fromPreset = (id: PresetId, evId: string, at: number): PartyEvent => {
  const p: EventPreset = EVENT_PRESETS[id]
  return { id: evId, kind: p.kind, label: p.label, icon: p.icon, at, duration: p.duration, style: p.style, share: p.share, fun: p.fun, place: 'auto', preset: id }
}

export const defaultEvents = (): PartyEvent[] => [
  { ...fromPreset('food', 'ev-food', 30) },
  { ...fromPreset('beer-pong', 'ev-game', 75), twist: 'blackout' },
  { ...fromPreset('costume', 'ev-costume', 150) },
  { ...fromPreset('scare', 'ev-scare', 200) },
  { ...fromPreset('toast', 'ev-toast', 240), label: 'Midnight toast' },
  { ...fromPreset('last-call', 'ev-last', 330) },
]
/** a costume's extra part, drawn by src/scene/Crowd.tsx */
type AccentPart = 'hat' | 'stem' | 'vampire' | 'ribs' | 'ears'
export interface Costume {
  name: string
  body: string
  head: string
  eye: string
  accent: AccentPart | null
  accentColor: string | null
  /** text drawn on a disc of the body colour (the guest-side name discs) */
  ink: string
}
/** the guest costumes, indexed by the variant byte; the party, the contest and the guest discs all wear these */
export const COSTUMES: readonly Costume[] = [
  { name: 'witch', body: '#7d57ad', head: '#a9c47a', eye: '#20142a', accent: 'hat', accentColor: '#3a2a54', ink: '#fff3ea' },
  { name: 'pumpkin', body: '#ee7f2c', head: '#f6983e', eye: '#3a1608', accent: 'stem', accentColor: '#5f6a2c', ink: '#2a1526' },
  { name: 'ghost sheet', body: '#f4efe9', head: '#f1ebe3', eye: '#20142a', accent: null, accentColor: null, ink: '#2a1526' },
  { name: 'vampire', body: '#a93a62', head: '#f6d3b8', eye: '#2a1030', accent: 'vampire', accentColor: '#2a1026', ink: '#fff3ea' },
  { name: 'skeleton', body: '#2e2640', head: '#efe3c8', eye: '#20142a', accent: 'ribs', accentColor: '#efe3c8', ink: '#fff3ea' },
  { name: 'cat', body: '#46395a', head: '#46395a', eye: '#ffc53d', accent: 'ears', accentColor: '#46395a', ink: '#ffc93f' },
]
export const VARIANTS = COSTUMES.length

/** table tops in plan metres, blocked by the walk grid and drawn by the scene: the long table and the drinks table share one 1.8 x 0.8 top */
export const LONG_HALF_ALONG = 0.9
export const LONG_HALF_ACROSS = 0.4
export const ROUND_R = 0.55
/** fixed simulation step */
export const STEP_DT = 1 / 30

/** the state byte; each value is its key's index, so GUEST_STATES[byte] names it */
export const S = {
  arriving: 0,
  walking: 1,
  queuing: 2,
  drinking: 3,
  socializing: 4,
  wandering: 5,
  startled: 6,
  eating: 7,
} as const
export type GuestStateName = keyof typeof S
export const GUEST_STATES = Object.keys(S) as GuestStateName[]

/** Struct-of-arrays, capacity MAX_GUESTS. Indices 0..count-1 are live. */
export interface GuestBuffers {
  count: number
  /** current position (after the latest step) */
  x: Float32Array
  y: Float32Array
  /** position at the previous step, for render interpolation */
  px: Float32Array
  py: Float32Array
  yaw: Float32Array
  state: Uint8Array
  /** costume variant 0..VARIANTS-1 */
  variant: Uint8Array
  /** current speed m/s (0 while standing) drives the walk cycle */
  speed: Float32Array
  /** startle reaction: seconds remaining, 0 when calm */
  react: Float32Array
  /** 1 = holding a drink */
  cup: Uint8Array
  /** stable guest id (spawn order); survives the slot shuffle when someone goes home */
  id: Int32Array
  /** how the night is going for them, 0 (miserable) .. 1 (best night ever); arrives at ~0.7 */
  mood: Float32Array
  /** why they are unhappy right now: see GRIPE */
  gripe: Uint8Array
  /** an emote the renderer should show: see EMOTE; seconds remaining, 0 = none */
  emote: Uint8Array
  emoteFor: Float32Array
  /** 1 = dancing: standing in a speaker's reach ring, or at the DJ set; the renderer bobs them on the beat */
  dance: Uint8Array
  /** 1 = talking: standing in a conversation circle with at least one other guest there (never while dancing) */
  talk: Uint8Array
  /** 1 = carrying a plate from the food table, eating as they go */
  plate: Uint8Array
}

/** the gripe byte; each value is its key's index, so GRIPES[byte] names it */
export const GRIPE = { none: 0, thirsty: 1, crowded: 2, bored: 3, loud: 4, hungry: 5 } as const
export type GripeName = keyof typeof GRIPE
export const GRIPES = Object.keys(GRIPE) as GripeName[]
/** the emote byte: what floats over a guest's head; EMOTES[byte] names it */
export const EMOTE = { none: 0, love: 1, thirsty: 2, squeezed: 3, bored: 4, thrilled: 5, cheer: 6, talk: 7, loud: 8, hungry: 9 } as const
export type EmoteName = keyof typeof EMOTE
export const EMOTES = Object.keys(EMOTE) as EmoteName[]
/** mood bands */
export const MOOD_HAPPY = 0.66
export const MOOD_GRUMPY = 0.4

/* ---------- a guest's night, told: the story log and the readout the guest card shows ---------- */
/**
 * A beat in one guest's night, as a byte. `arg` by kind: drink = party minutes waited in the line,
 * joined = an index into World.storyLabel, startled = 1 when the fright turned into a thrill, gripe and early = a GRIPE byte,
 * met = the other guest's stable id + MET_IDS * (a World.storyLabel index naming where: "in the kitchen"),
 * ate = party minutes waited in the food line, carried = a World.storyLabel index naming where the host set them down.
 */
export const STORY = { arrived: 0, drink: 1, joined: 2, startled: 3, gripe: 4, happy: 5, grumpy: 6, won: 7, early: 8, home: 9, fog: 10, danced: 11, met: 12, ate: 13, carried: 14, trouble: 15 } as const
/** a 'met' beat names guests with stable ids below this (a night spawns well under it) */
export const MET_IDS = 256
/** what a guest is up to right now (the guest card's thought), as a byte. `arg`: inLine = place in the line, toEvent / atEvent / hunting = a storyLabel index, givingUp = a GRIPE byte, foodLine = place in the food line */
export const DOING = { arriving: 0, toBar: 1, inLine: 2, drinking: 3, toEvent: 4, atEvent: 5, hunting: 6, chatting: 7, wandering: 8, startled: 9, leaving: 10, givingUp: 11, dancing: 12, toFood: 13, foodLine: 14, eating: 15 } as const

/** every guest's beats in one ring buffer, oldest overwritten first; entry k lives at k % cap. Written in step(), read by the HUD at a low rate. */
export interface StoryLog {
  readonly cap: number
  /** beats written since the world was built (the newest is written - 1) */
  written: number
  /** party minute of the beat */
  readonly t: Float32Array
  /** the guest's stable id */
  readonly id: Int32Array
  readonly kind: Uint8Array
  readonly arg: Int16Array
}

/** one guest's needs, read off the same numbers the mood model drains from. 1 = fine; below 0.5 that drain is on. */
export interface GuestReadout {
  mood: number
  drink: number
  room: number
  fun: number
  doing: number
  arg: number
  gripe: number
  food: number
}
export const makeReadout = (): GuestReadout => ({ mood: 0, drink: 1, room: 1, fun: 1, doing: 0, arg: 0, gripe: 0, food: 1 })

export interface CostumeWinner {
  /** current slot in GuestBuffers */
  index: number
  id: number
  name: string
  variant: number
}

export interface AttractionState {
  x: number
  y: number
  yaw: number
  /** footprint radius (blocked for walking) */
  radius: number
  /** trigger circle: centre sits `triggerOffset` metres in front, radius `triggerRadius` */
  triggerOffset: number
  triggerRadius: number
  /** seconds of activation remaining; 0 = idle */
  active: number
  /** seconds until it may fire again */
  cooldown: number
  /** total activations this run */
  scares: number
}

/** the walk grid over the site (built by ./grid.ts). Cells are `cell` metres; index = row * cols + col. */
export interface SimGrid {
  cell: number
  /** plan-space origin of cell (0,0) */
  x0: number
  y0: number
  cols: number
  rows: number
  /** 1 = blocked: the static layer plus the attraction and blocking yard props */
  blocked: Uint8Array
  /** 1 = blocked by the layout alone (walls, plinth, furniture, trees, beds, tables, the street fence) */
  blockedStatic: Uint8Array
  isBlocked(x: number, y: number): boolean
  cellIndex(col: number, row: number): number
  /** the column / row a plan point falls in (may be out of bounds); allocation-free, for hot loops */
  colOf(x: number): number
  rowOf(y: number): number
  worldOf(col: number, row: number): [number, number]
  inBounds(col: number, row: number): boolean
  /** find the nearest unblocked cell centre to a point, spiralling outward */
  nearestFree(x: number, y: number): [number, number]
  /** does a circle at (x,y) r hit anything in the static layer (walls/furniture/plinth/trees/drinks)? */
  circleHitsStatic(x: number, y: number, r: number): boolean
  /** rebuild the one dynamic obstacle (the animatronic's footprint) */
  setAttractionFootprint(x: number, y: number, r: number): void
  /** small yard props that block walking (a fog machine's box); replaces the previous set */
  setPropFootprints(circles: readonly { x: number; y: number; r: number }[]): void
  /** 1 = an outdoor cell a path-light run lights */
  lit: Uint8Array
  /** A* cost multiplier for entering each cell (LIT_COST on lit cells, else 1) */
  cost: Float32Array
  /** the cheapest cost multiplier on the grid: A* scales its heuristic by it so it stays admissible */
  minCost: number
  /** light the outdoor cells within LIT_HALF of each run (start, facing yaw, length); returns how many cells are lit */
  setLit(runs: readonly { x: number; y: number; yaw: number; length: number }[]): number
}

export interface PartySummary {
  total: number
  target: number
  byState: Record<GuestStateName, number>
  scares: number
  time: number
  /** party minutes since the party's start (time * MINUTES_PER_SECOND) */
  minute: number
  /** the event under the playhead (latest-starting when several overlap), or null */
  activeEvent: string | null
  /** guests walking out to the street after last call / 2 am */
  leaving: number
  /** guests who have already gone home */
  left: number
  /** the costume contest winner, for WINNER_MINUTES after the contest ends */
  costumeWinner: CostumeWinner | null
  /** the night's mood: mean guest mood 0..1 */
  vibe: number
  /** guests per band */
  moods: { happy: number; okay: number; grumpy: number }
  /** guests per gripe (none excluded) */
  gripes: Record<Exclude<GripeName, 'none'>, number>
  /** the most common gripe right now, or null when the crowd is content */
  topGripe: Exclude<GripeName, 'none'> | null
  /** guests who gave up on the night and went home before last call */
  leftEarly: number
  /** guests currently attending the active event */
  attending: number
  /** guests on a speaker's dance floor right now */
  dancing: number
  /** guests who have danced at least once tonight (a running count, so a replay compares like with like) */
  danced: number
  /** the longest drinks line right now (guests waiting, the one being served not counted) */
  barLine: number
  /** drinks served tonight, and the party minutes their guests waited in line in all */
  served: number
  waited: number
  /** guests talking in a conversation circle right now (guests.talk) */
  talking: number
  /** conversation circles with two or more guests standing in them right now */
  circles: number
  /** guests who have met someone from outside the group they came with tonight (a running count) */
  metNew: number
  /** guests who have been drowned out by a speaker at least once tonight (a running count; `gripes.loud` is right now) */
  drowned: number
  /** guests at a food table filling a plate or walking about with one */
  eating: number
  /** the longest food line right now (the one filling a plate not counted) */
  foodLine: number
  /** plates served tonight, and the party minutes their guests waited in a food line in all */
  fed: number
  foodWaited: number
}

/** a table on the plan: centre, and the side guests are served from (yaw 0 faces +y) */
export interface TableSpot {
  x: number
  y: number
  yaw: number
}

/** how long the winner moment lasts, party minutes */
export const WINNER_MINUTES = 3

/** moved to ./clock with formatClock; src/ui still imports it from here */

export interface World {
  readonly layout: Layout
  readonly seed: number
  readonly guests: GuestBuffers
  readonly attraction: AttractionState
  readonly drinks: { x: number; y: number; yaw: number }
  /** the food tables in effect: the house's default one, or the ones the host placed (yard props of kind 'food') */
  readonly foodTables: readonly TableSpot[]
  readonly grid: SimGrid
  /** simulated seconds */
  time: number
  /** party minutes since the start: time * MINUTES_PER_SECOND */
  readonly minute: number
  /** the timeline; replace with setEvents */
  readonly events: readonly PartyEvent[]
  /** swap the timeline; re-evaluates the active event at once (guests re-gather or disperse) */
  setEvents(events: readonly PartyEvent[]): void
  /** advance exactly one STEP_DT. The host handles accumulation and catch-up. */
  step(): void
  /** desired live guest count (0..MAX_GUESTS); guests arrive over time, never pop in */
  setTarget(n: number): void
  /** move/rotate the animatronic; returns false (and leaves it) if the spot is not allowed. Replans affected guests. */
  setAttraction(x: number, y: number, yaw: number): boolean
  /** true if the animatronic could stand here */
  canPlaceAttraction(x: number, y: number): boolean
  /** the guest list: the k-th guest to arrive gets names[k]; invented names fill the rest. Sets costumes too. */
  setGuestNames(names: readonly string[]): void
  /** the name of the guest in slot i */
  guestName(i: number): string
  /** the costume winner while their moment lasts (index is the current slot) */
  winner(): CostumeWinner | null
  /** the costume contest's leader from the guests' votes (a name), or null to let the night pick; read when the contest ends */
  setContestLeader(name: string | null): void
  /** swap the yard props (path lights, fog machines, speakers); replans arriving and walking guests */
  setYardProps(props: readonly PlacedYardProp[]): void
  /** the yard props in effect */
  readonly yardProps: readonly PlacedYardProp[]
  summary(): PartySummary
  /** every guest's night so far, beat by beat; deterministic, so a seek replays the same story */
  readonly story: StoryLog
  /** the event a 'joined' beat or an event doing names (its label when it started) */
  storyLabel(k: number): string
  /** guest i's needs and what they are doing, into `out` (no allocation) */
  inspect(i: number, out: GuestReadout): void
  /** the name of the guest with stable id `id` (here, gone home or not arrived yet) */
  nameOfId(id: number): string
  /** the stable ids of the rest of the group guest i arrived with (empty for someone who came alone). Allocates: UI only */
  cameWith(i: number): number[]
  /** swap the rooms' lights (by room id; a room not named is bright). Bright suits queues, cozy suits talk, dark is passed through */
  setRoomLights(lights: Readonly<Record<string, { light: RoomLight }>>): void
  /** each room's light in effect, by room id (rooms not named are bright) */
  readonly roomLights: Readonly<Record<string, { light: RoomLight }>>
  /** guests who have talked in a circle in room `roomId` tonight (a running count; UI and insight reads, not the step) */
  talkedIn(roomId: string): number
  /** guests who have talked in a circle in any of these rooms tonight, each counted once (UI reads, not the step) */
  talkedInAny(roomIds: readonly string[]): number
  /** where the fire pit stands (null: none); its ring blocks walking and no circle forms on it */
  setFirePit(at: { x: number; y: number } | null): void
  /** the host's cues: copies into preallocated arrays, sorted by `at`; a cue already in this run's past never fires now */
  setCues(cues: readonly Cue[]): void
  /** which cues fired this run, when, and how many guests each startled */
  readonly cueLog: CueLog
  /** a guest could stand at plan point (x, y): not blocked, and reachable on foot from the street (a drop's test) */
  standable(x: number, y: number): boolean
  /** the troubles on now (trouble cues) */
  readonly trouble: TroubleState
}

export const makeGuestBuffers = (): GuestBuffers => ({
  count: 0,
  x: new Float32Array(MAX_GUESTS),
  y: new Float32Array(MAX_GUESTS),
  px: new Float32Array(MAX_GUESTS),
  py: new Float32Array(MAX_GUESTS),
  yaw: new Float32Array(MAX_GUESTS),
  state: new Uint8Array(MAX_GUESTS),
  variant: new Uint8Array(MAX_GUESTS),
  speed: new Float32Array(MAX_GUESTS),
  react: new Float32Array(MAX_GUESTS),
  cup: new Uint8Array(MAX_GUESTS),
  id: new Int32Array(MAX_GUESTS).fill(-1),
  mood: new Float32Array(MAX_GUESTS).fill(0.7),
  gripe: new Uint8Array(MAX_GUESTS),
  emote: new Uint8Array(MAX_GUESTS),
  emoteFor: new Float32Array(MAX_GUESTS),
  dance: new Uint8Array(MAX_GUESTS),
  talk: new Uint8Array(MAX_GUESTS),
  plate: new Uint8Array(MAX_GUESTS),
})

/* ---------- host cues ---------- */
/** the cue kind byte; each value is its key's index. Phase 2 appends rows (door, drop, track, trouble). */
export const CUE = { scare: 0, drop: 1, trouble: 2 } as const
export type CueKind = keyof typeof CUE
export const MAX_CUES = 64

interface CueBase {
  id: string
  kind: CueKind
  /** party minute it fires: on the first step whose minute passes it */
  at: number
}
export type ScareKind = 'flicker' | 'slam' | 'fog'
export interface ScareCue extends CueBase {
  kind: 'scare'
  scare: ScareKind
  /** plan point: the tap (flicker, fog) or the door's centre (slam) */
  x: number
  y: number
  /** the room tapped, or null in the yard */
  roomId: string | null
  /** slam only: the Door_Key */
  door: string | null
}
/** the host lifted a guest and set them down: the world puts them at (x, y) at the minute, startles them, and they carry on */
interface DropCue extends CueBase {
  kind: 'drop'
  /** the guest's stable id (GuestBuffers.id) */
  guestId: number
  /** plan point they were set down on */
  x: number
  y: number
}
/** every cue; Phase 2 adds | DoorCue | TrackCue */
export type Cue = ScareCue | DropCue | TroubleCue
/** the cue of kind K */
export type CueOf<K extends CueKind> = Extract<Cue, { kind: K }>
/** a cue before the store gives it an id, kept per kind (Omit over the union would keep only the shared keys) */
export type CueDraft = { [K in CueKind]: Omit<CueOf<K>, 'id'> }[CueKind]

/** what the World says about its cues, read by the scene and the trailer (no allocation to read) */
export interface CueLog {
  readonly n: number
  /** the cue ids in fire order (index k below) */
  readonly ids: readonly string[]
  /** world.time when cue k fired this run, or -1 */
  readonly firedAt: Float32Array
  /** guests cue k startled */
  readonly hits: Int16Array
}

/** a trouble the host drops on the night to rehearse a bad moment; optional, never scored */
export type TroubleKind = 'ice' | 'power' | 'neighbour' | 'rain' | 'gatecrash'
/** each trouble's byte (a STORY.trouble beat's arg), in the tray's order */
export const TROUBLE = { ice: 0, power: 1, neighbour: 2, rain: 3, gatecrash: 4 } as const satisfies Record<TroubleKind, number>
export const TROUBLE_KINDS = Object.keys(TROUBLE) as TroubleKind[]
export interface TroubleCue extends CueBase {
  kind: 'trouble'
  trouble: TroubleKind
  /** party minutes it lasts from `at`: ice, power, rain; the neighbour to the end of the night; gatecrashers their walk in */
  dur: number
  /** gatecrashers only: how many come (the store keeps them within MAX_GUESTS); 0 for the rest */
  count: number
}
/** the troubles on now, written by the world as they start and end (no allocation to read) */
interface TroubleState {
  readonly ice: boolean
  readonly power: boolean
  readonly rain: boolean
  /** a neighbour complained: the speakers are off for the rest of the night */
  readonly hushed: boolean
  /** gatecrashers who have walked in so far */
  readonly crashers: number
}
