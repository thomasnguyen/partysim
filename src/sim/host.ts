// One world per (layout, seed, generation) behind a stable handle, and the frame values the renderers read.
// Pure: the host's inputs arrive through `read`, so the React driver (src/scene/SimDriver.tsx) owns the store.
import type { Layout, PlacedYardProp, RoomLight } from '../layout/types'
import { createWorld } from './world'
import { resolveEvents } from './places'
import type { Cue, PartyEvent, World } from './types'

/** What the renderer reads each frame. `alpha` interpolates guests between px/py and x/y. */
export const simFrame = {
  world: null as World | null,
  alpha: 1,
  /** render-time clock in seconds, advances only while playing */
  clock: 0,
  /** milliseconds spent in world.step() during the last frame (perf probe) */
  simMs: 0,
  /** wall-clock milliseconds the last completed seek took (evidence) */
  lastSeekMs: 0,
}

/** the slot guest `id` (their stable spawn id) is in now, or -1 when there is no such guest at this point in the night */
export const slotOf = (world: World | null, id: number | null): number => {
  if (id === null || !world) return -1
  const g = world.guests
  for (let i = 0; i < g.count; i++) if (g.id[i] === id) return i
  return -1
}

/** what the host plans that the world needs: read at build time and whenever one changes */
export interface HostInputs {
  target: number
  events: readonly PartyEvent[]
  attraction: { x: number; y: number; yaw: number }
  guestNames: readonly string[]
  yardProps: readonly PlacedYardProp[]
  /** the costume contest's vote leader, or null */
  leader: string | null
  /** each room's light by room id (a room not named is bright) */
  roomLights: Readonly<Record<string, { light: RoomLight }>>
  /** where the yard decor's fire pit stands (shop/decorPlan.ts firePitOf), or null */
  firePit: { x: number; y: number } | null
  /** the host's cues (party.cues) */
  cues: readonly Cue[]
}

/**
 * A stable World whose insides can be rebuilt (seeking backwards replays from the start). The renderers key
 * their per-guest state on the world's identity, so a seek must not swap the object they hold.
 */
export interface WorldHandle extends World {
  rebuild(): void
  appliedEvents: readonly PartyEvent[]
  /** the attraction the applied events' named places were resolved against ('reaper' follows it) */
  resolvedFor: HostInputs['attraction'] | null
  appliedNames: readonly string[]
  appliedYard: readonly PlacedYardProp[]
  appliedLeader: string | null
  appliedRooms: HostInputs['roomLights']
  appliedPit: HostInputs['firePit']
  appliedCues: readonly Cue[]
}

export function makeHandle(layout: Layout, seed: number, read: () => HostInputs): WorldHandle {
  const build = () => {
    const s = read()
    const w = createWorld(layout, seed, s.target, resolveEvents(s.events, layout, s.attraction, s.yardProps), s.guestNames, s.yardProps, s.roomLights, s.firePit)
    w.setAttraction(s.attraction.x, s.attraction.y, s.attraction.yaw)
    w.setCues(s.cues)
    h.appliedCues = s.cues
    h.appliedLeader = s.leader
    w.setContestLeader(h.appliedLeader)
    h.appliedEvents = s.events
    h.resolvedFor = s.attraction
    h.appliedNames = s.guestNames
    h.appliedYard = s.yardProps
    h.appliedRooms = s.roomLights
    h.appliedPit = s.firePit
    return w
  }
  let inner: World
  const h: WorldHandle = {
    appliedEvents: [],
    resolvedFor: null,
    appliedNames: [],
    appliedYard: [],
    appliedLeader: null,
    appliedRooms: {},
    appliedPit: null,
    appliedCues: [],
    get layout() {
      return inner.layout
    },
    get seed() {
      return inner.seed
    },
    get guests() {
      return inner.guests
    },
    get attraction() {
      return inner.attraction
    },
    get drinks() {
      return inner.drinks
    },
    get foodTables() {
      return inner.foodTables
    },
    get grid() {
      return inner.grid
    },
    get time() {
      return inner.time
    },
    set time(v: number) {
      inner.time = v
    },
    get minute() {
      return inner.minute
    },
    get events() {
      return inner.events
    },
    setEvents: (ev) => {
      h.appliedEvents = ev
      h.resolvedFor = read().attraction
      inner.setEvents(resolveEvents(ev, layout, h.resolvedFor, h.appliedYard))
    },
    step: () => inner.step(),
    setTarget: (n) => inner.setTarget(n),
    setAttraction: (x, y, yaw) => inner.setAttraction(x, y, yaw),
    canPlaceAttraction: (x, y) => inner.canPlaceAttraction(x, y),
    summary: () => inner.summary(),
    get story() {
      return inner.story
    },
    storyLabel: (k) => inner.storyLabel(k),
    inspect: (i, out) => inner.inspect(i, out),
    nameOfId: (id) => inner.nameOfId(id),
    cameWith: (i) => inner.cameWith(i),
    setGuestNames: (names) => {
      h.appliedNames = names
      inner.setGuestNames(names)
    },
    guestName: (i) => inner.guestName(i),
    get yardProps() {
      return inner.yardProps
    },
    setYardProps: (props) => {
      h.appliedYard = props
      inner.setYardProps(props)
      // a DJ set stands at the speaker: put out, moved or taken away, the booth and its floor follow it
      if (h.appliedEvents.some((e) => e.style === 'dj')) inner.setEvents(resolveEvents(h.appliedEvents, layout, h.resolvedFor ?? undefined, props))
    },
    winner: () => inner.winner(),
    setContestLeader: (name) => {
      h.appliedLeader = name
      inner.setContestLeader(name)
    },
    get roomLights() {
      return inner.roomLights
    },
    talkedIn: (id) => inner.talkedIn(id),
    talkedInAny: (ids) => inner.talkedInAny(ids),
    setRoomLights: (lights) => {
      h.appliedRooms = lights
      inner.setRoomLights(lights)
    },
    setFirePit: (at) => {
      h.appliedPit = at
      inner.setFirePit(at)
    },
    setCues: (cues) => {
      h.appliedCues = cues
      inner.setCues(cues)
    },
    get cueLog() {
      return inner.cueLog
    },
    get trouble() {
      return inner.trouble
    },
    standable: (x, y) => inner.standable(x, y),
    rebuild: () => {
      inner = build()
    },
  }
  inner = build()
  return h
}
