// The app's zustand store: the house and its plan, room settings, props, the party, the stage, the contest leader.
// Imported for its side effect: creating the store seeds the party record's contest (bootLeader writes partyDb) and
// reads its leader; in dev it exposes window.__toyStore.
import { create } from 'zustand'
import { exposeDev } from '../dev'
import type { Layout, PlacedProp, PlacedYardProp, PropKind, RoomLight, RoomSettings, YardPropKind } from '../layout/types'
import type { HousePlan } from '../layout/plan'
import type { LookId } from '../shop/looks'
import { layouts, defaultLayoutId } from '../layout/samples'
import { levelOf, siteOf } from '../layout/derive'
import { compilePlan } from '../editor/compile'
import { HOME_PLAN } from '../layout/homePlan'
import { clearSavedHouse, fetchLocalPlan, loadSavedDraft, loadSavedPlan, saveDraft, savePlan } from '../local/houseStorage'
import { nextSaturday } from '../sim/clock'
import { partyDb } from '../party/db'
import { currentLeader, ensureContestSeed, type Leader } from '../party/contest'
import { MAX_GUESTS, PARTY_IDLE_MIN, PARTY_LENGTH_MIN, PARTY_START_MIN, defaultEvents, fromPreset, type PartyEvent, type PartySummary, type PresetId } from '../sim/types'
import { NOTES_MAX } from '../sim/games'
import { MAX_CUES, type Cue, type CueDraft } from '../sim/types'
import { simFrame } from '../sim/host'
import type { Arrangement } from '../layout/types'
import { arrange, carryArrangement, isEmptyArrangement } from '../layout/arrange'

/** what partySync.ts saves and restores: the house, the night and the decor. See shared-party-record design.md. */
export interface PartySnapshot {
  house: { sample: string } | { plan: HousePlan }
  night: { date: string; startMin: number; target: number; events: PartyEvent[]; attraction: { x: number; y: number; yaw: number }; cues?: Cue[] }
  /** `roomSettings`: each room's light by room id (absent in snapshots saved before rooms had lights) */
  decor: { lookId: LookId | null; decorLevel: 0 | 1 | 2 | 3; props: PlacedProp[]; yardProps: PlacedYardProp[]; budget: number; roomSettings?: Record<string, RoomSettings>; arrangement?: Arrangement }
}

type Phase = 'intro' | 'live'
/** the event page's three stages: set the house up, plan the night, send the invite */
export type Stage = 'setup' | 'plan' | 'invite'
const STAGE_IDS: readonly Stage[] = ['setup', 'plan', 'invite']
/** the night (the toy) is home; `?stage=setup` opens another stage for a demo take */
const bootStage = (): Stage => {
  if (typeof location === 'undefined') return 'plan'
  const want = new URLSearchParams(location.search).get('stage')
  return STAGE_IDS.includes(want as Stage) ? (want as Stage) : 'plan'
}

export interface PartyState {
  playing: boolean
  seed: number
  /** bumps on restart so the host rebuilds the world with the same seed */
  generation: number
  target: number
  summary: PartySummary | null
  attraction: { x: number; y: number; yaw: number }
  attractionSelected: boolean
  /** true while the animatronic is being dragged; the sim pauses and replans on drop */
  dragging: boolean
  /** the party timeline; survives restart, new guests and house changes */
  events: PartyEvent[]
  /** party minutes since the start (startMin), mirrored from the world with the summary (every 0.25 s) */
  minute: number
  /** a seek is replaying the night; the timeline shimmers the playhead */
  seeking: boolean
  /** where the running seek is headed (party minutes); the host consumes it */
  seekTo: number | null
  /** the event chip whose editor is open */
  selectedEventId: string | null
  /** the event the camera is framing (a punch-in); null = home view */
  focusEventId: string | null
  /** the camera leans in to events as they start (a wheel or drag always wins) */
  follow: boolean
  /** the party's date, ISO "2026-10-31"; defaults to the next Saturday */
  date: string
  /** when it starts, minutes of the day (20*60 = 8 pm); the track spans startMin .. startMin + 6 h */
  startMin: number
  /** the guest list, in arrival order; empty = invented names */
  guestNames: string[]
  /** the costume contest's vote leader, crowned in the party when the contest ends; null = the night picks */
  contestLeader: Leader | null
  /** the host's cues (scares at a minute); survive restart and reseed, cleared by a house change */
  cues: Cue[]
  /** the cue pin whose Remove is showing */
  selectedCueId: string | null
}

export interface ToyState {
  party: PartyState
  playParty: () => void
  pauseParty: () => void
  restartParty: () => void
  reseedParty: () => void
  setGuestTarget: (n: number) => void
  setAttraction: (x: number, y: number, yaw: number) => void
  rotateAttraction: (delta: number) => void
  selectAttraction: (on: boolean) => void
  setAttractionDragging: (on: boolean) => void
  setPartySummary: (s: PartySummary) => void
  setEvents: (events: PartyEvent[]) => void
  /** add a preset at `at` (moved to the next free 10-minute slot if taken); selects it and returns its id */
  addEvent: (preset: PresetId, at: number) => string
  moveEvent: (id: string, at: number) => void
  updateEvent: (id: string, patch: Partial<Omit<PartyEvent, 'id'>>) => void
  /** frame an event with the camera (null = back to the home view) */
  focusEvent: (id: string | null) => void
  setFollow: (on: boolean) => void
  removeEvent: (id: string) => void
  /** a copy of an event in the next free slot after it; selects and returns the copy's id (null if not found) */
  duplicateEvent: (id: string) => string | null
  selectEvent: (id: string | null) => void
  /** jump the party to a minute: replays from the start when going back, fast-forwards when going ahead */
  seekParty: (minute: number) => void
  setMinute: (minute: number) => void
  /** the host finished a seek */
  endSeek: (s: PartySummary) => void
  setPartyDate: (iso: string) => void
  setStartMin: (min: number) => void
  /** a typed guest list: up to MAX_GUESTS names, and the guest count follows it (an empty list keeps the count) */
  setGuestNames: (names: string[]) => void
  setContestLeader: (leader: Leader | null) => void
  /** add a cue (its minute clamped to the night); returns its id, or '' when the night already holds MAX_CUES */
  addCue: (c: CueDraft) => string
  /** delete a cue and replay the night to this minute on the same seed without it */
  removeCue: (id: string) => void
  selectCue: (id: string | null) => void

  /**
   * The storey the scene renders and guests walk: levelOf(house, 0). Everything that existed before
   * the editor reads this and needs no change.
   */
  layout: Layout
  /** the host's rearrangement of the house (doors, push-back, moved tables), folded into `layout`; `{}` = as built */
  arrangement: Arrangement
  /** the whole house, every storey; the editor and the plan views read this */
  house: Layout
  /** the user's own editable plan when one is loaded (local only); null while on a bundled sample */
  plan: HousePlan | null
  /** the plan as first imported, for "Reset to draft" */
  draft: HousePlan | null
  /** the correction editor is open: HUD trims to the essentials, the party pauses */
  editing: boolean
  /** 0 = full sun / daytime, 1 = moon / fully haunted */
  haunt: number
  /**
   * the sky the host flipped to (0 day, 1 night), held over the party clock until a seek, restart, reseed, house
   * change or stage change; null = the clock's own sky
   */
  skyHold: 0 | 1 | null
  selectedRoomId: string | null
  /** the room the camera is framed on (the close-up); null = the orbit */
  closeUpRoomId: string | null
  /** the toy currently picked up from the shelf, waiting for a room click */
  activeProp: PropKind | null
  props: PlacedProp[]
  /** bought things in the yard the sim reacts to */
  yardProps: PlacedYardProp[]
  /** the host's budget in dollars for the shopping list */
  budget: number
  /** the decor look last applied ('pumpkin-patch' | 'graveyard' | 'full-haunt'), null when hand-placed */
  lookId: LookId | null
  /** how dressed the yard is (planDecor level): 0 bare, 1 warm, 2 the default night, 3 everything */
  decorLevel: 0 | 1 | 2 | 3
  /** the shopping sheet ("What to buy") is open */
  shopOpen: boolean
  roomSettings: Record<string, RoomSettings>
  /** intro = walls rising / camera arriving. Scene flips it to 'live' when done. */
  phase: Phase
  /** generation counter: bumps on every layout change so the scene replays the arrival */
  arrival: number
  /** local cinematic preview (the "invite" payoff). Scene does the camera move; UI does title cards. */
  cinematic: boolean
  reducedMotion: boolean
  /** the guest's front door is the screen: the camera holds the door shot (set by the guest page only) */
  doorShot: boolean
  setDoorShot: (on: boolean) => void
  /** the last placed prop id, for a brief landing highlight in UI/scene */
  lastPlacedId: string | null
  /** the product id whose props are highlighted (shop line hover); null when none */
  highlightProductId: string | null
  /** the product id to scroll to when the sheet opens (prop click); null when none */
  focusProductId: string | null

  setHaunt: (v: number) => void
  /** rearrange the house: `layout` becomes the arranged storey and the world rebuilds on it (replaySameSeed seeks back) */
  setArrangement: (next: Arrangement) => void
  /** one tap on the sky: night if the house is on the day side of 0.5, day otherwise; the party carries on */
  flipSky: () => void
  addYardProp: (kind: YardPropKind, x: number, y: number, yaw?: number, length?: number) => string
  moveYardProp: (id: string, x: number, y: number, yaw?: number) => void
  removeYardProp: (id: string) => void
  setYardProps: (props: PlacedYardProp[]) => void
  /** when a fog machine's fog rolls up the front path (party minutes), or null for no roll */
  setFogCue: (id: string, minute: number | null) => void
  setBudget: (dollars: number) => void
  setLookId: (id: LookId | null) => void
  setDecorLevel: (level: 0 | 1 | 2 | 3) => void
  setShopOpen: (on: boolean) => void
  selectRoom: (id: string | null) => void
  /** frame a room close up (it is selected with it); null = back to the view before */
  closeUpRoom: (id: string | null) => void
  setActiveProp: (kind: PropKind | null) => void
  placeProp: (roomId: string, x: number, y: number) => void
  removeProp: (id: string) => void
  /** carry a placed toy to a spot in a room (a drag); props have no sim effect, so nothing replays and the look stays */
  moveProp: (id: string, roomId: string, x: number, y: number) => void
  clearRoom: (roomId: string) => void
  /** a room's light: bright, cozy or dark (state/roomLightBeat.ts replays the night with it) */
  setRoomLight: (roomId: string, light: RoomLight) => void
  setLayout: (id: string) => void
  setPhase: (p: Phase) => void
  setCinematic: (on: boolean) => void
  setHighlightProduct: (id: string | null) => void
  setFocusProduct: (id: string | null) => void

  /** import a plan: becomes the draft AND the current plan, compiled and applied, persisted locally */
  loadPlan: (plan: HousePlan) => { ok: true } | { ok: false; problems: string[] }
  /** editor live preview: swap the house quietly (no arrival replay, no party rebuild) */
  previewHouse: (house: Layout) => void
  /** commit an edited plan: compile, apply with the arrival beat, rebuild the party, persist */
  applyPlan: (plan: HousePlan) => { ok: true } | { ok: false; problems: string[] }
  /** forget the local house and return to the bundled samples */
  clearHouse: () => void
  setEditing: (on: boolean) => void
  /** boot/live restore of a saved party snapshot (party/partySync.ts): the house (plan or sample), the night, the decor */
  /** `keepHouse`: a snapshot naming a sample does not replace the owner's house that just booted */
  restoreNight: (snapshot: PartySnapshot, keepHouse?: boolean) => void

  /** which stage of the event page is showing; the 3D house stays mounted behind all three */
  stage: Stage
  /** move between stages: puts down whatever the night's chrome was holding (a room, a toy, a sheet) */
  setStage: (stage: Stage) => void
}

const prefersReduced =
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

let propCounter = 0
const newId = () => `p${Date.now().toString(36)}${(propCounter++).toString(36)}`

/** Rooms that open cool and unlit, so one room reads lavender at night like the reference. */
const COOL_KINDS = new Set(['study', 'bedroom', 'bath'])
const defaultRoomSettings = (layout: Layout): Record<string, RoomSettings> => {
  const out: Record<string, RoomSettings> = {}
  const cool = layout.rooms.find((r) => COOL_KINDS.has(r.kind))
  if (cool) out[cool.id] = { light: 'dark' }
  // the garage is closed up for the party: dark, with only the slab's faint cool fill
  for (const r of layout.rooms) if (r.kind === 'garage') out[r.id] = { light: 'dark' }
  return out
}

/** The house opens lived-in: candles in the living room, a ghost in the entry or hall. */
const seedProps = (layout: Layout): PlacedProp[] => {
  const seeds: PlacedProp[] = []
  const living = layout.rooms.find((r) => r.kind === 'living')
  if (living) seeds.push({ id: newId(), kind: 'candle', roomId: living.id, x: living.x + living.w * 0.62, y: living.y + living.d * 0.38, seed: 0.42 })
  const haunt = layout.rooms.find((r) => r.kind === 'hall') ?? layout.rooms.find((r) => r.kind === 'entry')
  if (haunt) seeds.push({ id: newId(), kind: 'ghost', roomId: haunt.id, x: haunt.x + haunt.w * 0.45, y: haunt.y + haunt.d * 0.4, seed: 0.77 })
  return seeds
}

const sampleLayout = layouts.find((l) => l.id === defaultLayoutId) ?? layouts[0]

/** boot: the user's saved plan when it compiles cleanly, else the first sample */
const boot = (() => {
  const plan = typeof window !== 'undefined' ? loadSavedPlan() : null
  if (plan) {
    const c = compilePlan(plan)
    if (!c.problems.some((p) => p.fatal)) return { house: c.layout, plan, draft: loadSavedDraft() ?? plan }
  }
  // a saved draft that never compiled still shows up as "My house" so it can be fixed in the editor
  const draft = typeof window !== 'undefined' ? loadSavedDraft() : null
  return { house: sampleLayout, plan: draft, draft }
})()
/** the house as built: one object, so an empty arrangement never reads as a change */
const NO_ARRANGEMENT: Arrangement = {}
const arrangedMemo = new WeakMap<Layout, { a: Arrangement; layout: Layout }>()
/** each house's ground storey, once: its `rooms` and `walls` keep their identity across arrangement changes, so what
    memoises on them (the furniture, the house shell) does not rebuild when only a yard table moves */
const groundMemo = new WeakMap<Layout, Layout>()
const groundOf = (house: Layout): Layout => {
  let g = groundMemo.get(house)
  if (!g) groundMemo.set(house, (g = levelOf(house, 0)))
  return g
}
/**
 * The storey guests walk with the host's arrangement folded in (entries the house lacks dropped). The same object for
 * the same house and arrangement, since the world rebuilds whenever the layout object changes (scene/SimDriver.tsx).
 */
const arrangedLayout = (house: Layout, a: Arrangement): Layout => {
  const hit = arrangedMemo.get(house)
  if (hit && hit.a === a) return hit.layout
  const base = groundOf(house)
  const layout = arrange(base, carryArrangement(a, base))
  arrangedMemo.set(house, { a, layout })
  return layout
}
/** `a` kept to what `house` still has; the shared empty arrangement when nothing is left */
const carryTo = (a: Arrangement | undefined, house: Layout): Arrangement => {
  const kept = a ? carryArrangement(a, levelOf(house, 0)) : NO_ARRANGEMENT
  return isEmptyArrangement(kept) ? NO_ARRANGEMENT : kept
}
const initialLayout = arrangedLayout(boot.house, NO_ARRANGEMENT)

/** keep props whose room survived an edit; re-seed when the house is a different one */
const carryProps = (props: PlacedProp[], layout: Layout) => {
  const ids = new Set(layout.rooms.map((r) => r.id))
  return props.filter((p) => ids.has(p.roomId))
}

const initialParty = (layout: Layout, seed: number, events: PartyEvent[] = defaultEvents()): PartyState => ({
  playing: true,
  seed,
  generation: 0,
  target: MAX_GUESTS,
  summary: null,
  attraction: { ...siteOf(layout).attraction },
  attractionSelected: false,
  dragging: false,
  events,
  minute: 0,
  seeking: false,
  seekTo: null,
  selectedEventId: null,
  focusEventId: null,
  follow: true,
  date: nextSaturday(),
  startMin: PARTY_START_MIN,
  guestNames: [],
  contestLeader: null,
  cues: [],
  selectedCueId: null,
})

/** what the host planned survives a house change */
const keepPlan = (p: PartyState) => ({ date: p.date, startMin: p.startMin, guestNames: p.guestNames, follow: p.follow, contestLeader: p.contestLeader })
/**
 * What swapping the house resets, as one partial for a single `set`: the storey guests walk, the arrival beat,
 * and a fresh party that keeps the host's plan. `keepProps` (an edited plan) keeps the toys whose rooms survived
 * and leaves the yard, look and lights alone; a different house starts dressed fresh.
 */
const houseReset = (s: ToyState, house: Layout, { keepProps = false } = {}): Partial<ToyState> => {
  // an edited plan keeps the arrangement's doors, rooms and tables that survived; a different house starts as built
  const arrangement = keepProps ? carryTo(s.arrangement, house) : NO_ARRANGEMENT
  const layout = arrangedLayout(house, arrangement)
  return {
    house,
    layout,
    arrangement,
    ...(keepProps
      ? { props: carryProps(s.props, layout) }
      : { props: seedProps(layout), yardProps: [], lookId: null, decorLevel: 2, roomSettings: defaultRoomSettings(layout) }),
    selectedRoomId: null,
    closeUpRoomId: null,
    activeProp: null,
    // a new house restarts the night at its first minute, so the clock takes the sky back
    skyHold: null,
    phase: 'intro',
    arrival: s.arrival + 1,
    party: { ...initialParty(layout, s.party.seed, s.party.events), ...keepPlan(s.party), target: s.party.target, generation: s.party.generation + 1 },
  }
}

/** the contest's leader at boot, so the party crowns them before anyone opens the standings */
const bootLeader = () => {
  try {
    ensureContestSeed(partyDb)
    return currentLeader(partyDb)
  } catch {
    return null
  }
}

const clampAt = (at: number, duration: number) => Math.max(0, Math.min(PARTY_LENGTH_MIN - Math.min(duration, 60), Math.round(at)))
const clampDuration = (d: number) => Math.max(1, Math.min(120, Math.round(d)))
let eventCounter = 0
const newEventId = () => `ev-${Date.now().toString(36)}${(eventCounter++).toString(36)}`
const overlaps = (events: PartyEvent[], at: number, duration: number) =>
  events.some((e) => at < e.at + e.duration && e.at < at + duration)
/** `at` when it is free, else the next 10-minute mark that is; wraps to the start of the night if the rest is full */
const freeAt = (events: PartyEvent[], at: number, duration: number) => {
  const want = clampAt(at, duration)
  if (!overlaps(events, want, duration)) return want
  for (let t = Math.ceil((want + 1) / 10) * 10; t <= PARTY_LENGTH_MIN - duration; t += 10) if (!overlaps(events, t, duration)) return t
  for (let t = 0; t < want; t += 10) if (!overlaps(events, t, duration)) return t
  return want
}
const patchEvent = (events: PartyEvent[], id: string, f: (e: PartyEvent) => PartyEvent) => events.map((e) => (e.id === id ? f(e) : e))

let cueCounter = 0
const newCueId = () => `cue-${Date.now().toString(36)}${(cueCounter++).toString(36)}`
export const useToy = create<ToyState>((set, get) => ({
  party: { ...initialParty(initialLayout, 1031), contestLeader: bootLeader() },
  playParty: () => set((s) => ({ party: { ...s.party, playing: true } })),
  pauseParty: () => set((s) => ({ party: { ...s.party, playing: false } })),
  restartParty: () =>
    set((s) => ({ skyHold: null, party: { ...s.party, generation: s.party.generation + 1, playing: true, summary: null, minute: 0, seeking: false, seekTo: null } })),
  reseedParty: () =>
    set((s) => ({
      skyHold: null,
      party: { ...s.party, seed: (s.party.seed * 7919 + 17) % 100000, generation: s.party.generation + 1, playing: true, summary: null, minute: 0, seeking: false, seekTo: null },
    })),
  setGuestTarget: (n) => set((s) => ({ party: { ...s.party, target: Math.max(0, Math.min(MAX_GUESTS, Math.round(n))) } })),
  setAttraction: (x, y, yaw) => set((s) => ({ party: { ...s.party, attraction: { x, y, yaw } } })),
  rotateAttraction: (delta) => set((s) => ({ party: { ...s.party, attraction: { ...s.party.attraction, yaw: s.party.attraction.yaw + delta } } })),
  selectAttraction: (on) =>
    set((s) => ({ party: { ...s.party, attractionSelected: on }, selectedRoomId: on ? null : s.selectedRoomId, closeUpRoomId: on ? null : s.closeUpRoomId })),
  setAttractionDragging: (on) => set((s) => ({ party: { ...s.party, dragging: on } })),
  setPartySummary: (summary) => set((s) => ({ party: { ...s.party, summary, minute: summary.minute } })),
  setEvents: (events) => set((s) => ({ party: { ...s.party, events } })),
  addEvent: (preset, at) => {
    const id = newEventId()
    set((s) => {
      const base = fromPreset(preset, id, 0)
      const ev: PartyEvent = { ...base, at: freeAt(s.party.events, at, base.duration) }
      const events = [...s.party.events, ev].sort((a, b) => a.at - b.at)
      return { party: { ...s.party, events, selectedEventId: id } }
    })
    return id
  },
  moveEvent: (id, at) =>
    set((s) => ({
      party: { ...s.party, events: patchEvent(s.party.events, id, (e) => ({ ...e, at: clampAt(at, e.duration) })).sort((a, b) => a.at - b.at) },
    })),
  updateEvent: (id, patch) =>
    set((s) => ({
      party: {
        ...s.party,
        events: patchEvent(s.party.events, id, (e) => {
          const duration = patch.duration !== undefined ? clampDuration(patch.duration) : e.duration
          const notes = patch.notes !== undefined ? patch.notes.slice(0, NOTES_MAX) : e.notes
          return { ...e, ...patch, duration, notes, at: clampAt(patch.at ?? e.at, duration) }
        }).sort((a, b) => a.at - b.at),
      },
    })),
  removeEvent: (id) =>
    set((s) => ({
      party: { ...s.party, events: s.party.events.filter((e) => e.id !== id), selectedEventId: s.party.selectedEventId === id ? null : s.party.selectedEventId, focusEventId: s.party.focusEventId === id ? null : s.party.focusEventId },
    })),
  duplicateEvent: (id) => {
    const src = get().party.events.find((e) => e.id === id)
    if (!src) return null
    const copy: PartyEvent = { ...src, id: newEventId() }
    set((s) => {
      copy.at = freeAt(s.party.events, src.at + src.duration, src.duration)
      return { party: { ...s.party, events: [...s.party.events, copy].sort((a, b) => a.at - b.at), selectedEventId: copy.id } }
    })
    return copy.id
  },
  selectEvent: (id) => set((s) => ({ party: { ...s.party, selectedEventId: id } })),
  focusEvent: (id) => set((s) => ({ party: { ...s.party, focusEventId: id }, closeUpRoomId: id ? null : s.closeUpRoomId })),
  setFollow: (on) => set((s) => ({ party: { ...s.party, follow: on, focusEventId: on ? s.party.focusEventId : null } })),
  seekParty: (minute) => {
    const m = Math.max(0, Math.min(PARTY_IDLE_MIN, minute))
    set((s) => ({ skyHold: null, party: { ...s.party, seekTo: m, seeking: true, minute: m } }))
  },
  setMinute: (minute) => set((s) => ({ party: { ...s.party, minute } })),
  setPartyDate: (iso) => /^\d{4}-\d{2}-\d{2}$/.test(iso) && set((s) => ({ party: { ...s.party, date: iso } })),
  setStartMin: (min) => set((s) => ({ party: { ...s.party, startMin: Math.max(0, Math.min(23 * 60 + 30, Math.round(min / 30) * 30)) } })),
  setGuestNames: (names) => {
    const list = names.map((n) => n.trim()).filter(Boolean).slice(0, MAX_GUESTS)
    set((s) => ({ party: { ...s.party, guestNames: list, target: list.length ? list.length : s.party.target } }))
  },
  setContestLeader: (leader) => set((s) => ({ party: { ...s.party, contestLeader: leader } })),
  endSeek: (summary) => set((s) => ({ party: { ...s.party, summary, minute: summary.minute, seeking: false, seekTo: null } })),
  addCue: (c) => {
    if (get().party.cues.length >= MAX_CUES) return ''
    const cue: Cue = { ...c, id: newCueId(), at: Math.max(0, Math.min(PARTY_LENGTH_MIN, c.at)) }
    set((s) => ({ party: { ...s.party, cues: [...s.party.cues, cue] } }))
    return cue.id
  },
  removeCue: (id) => {
    const s0 = get()
    if (!s0.party.cues.some((c) => c.id === id)) return
    const minute = simFrame.world ? simFrame.world.minute : s0.party.minute
    const resume = s0.party.playing
    set((s) => ({ party: { ...s.party, cues: s.party.cues.filter((c) => c.id !== id), selectedCueId: s.party.selectedCueId === id ? null : s.party.selectedCueId } }))
    // same seed, new generation: the night rebuilds without the cue and replays back to where the host was
    get().restartParty()
    if (!resume) get().pauseParty()
    get().seekParty(minute)
  },
  selectCue: (id) => set((s) => ({ party: { ...s.party, selectedCueId: id } })),

  layout: initialLayout,
  arrangement: NO_ARRANGEMENT,
  setArrangement: (next) =>
    set((s) => {
      const arrangement = carryTo(next, s.house)
      return { arrangement, layout: arrangedLayout(s.house, arrangement) }
    }),
  house: boot.house,
  plan: boot.plan,
  draft: boot.draft,
  editing: false,
  haunt: 0.35,
  skyHold: null,
  selectedRoomId: null,
  closeUpRoomId: null,
  activeProp: null,
  props: seedProps(initialLayout),
  yardProps: [],
  budget: 400,
  lookId: null,
  decorLevel: 2,
  shopOpen: false,
  roomSettings: defaultRoomSettings(initialLayout),
  phase: 'intro',
  arrival: 0,
  cinematic: false,
  reducedMotion: !!prefersReduced,
  doorShot: false,
  setDoorShot: (on) => set({ doorShot: on }),
  lastPlacedId: null,
  highlightProductId: null,
  focusProductId: null,

  setHaunt: (v) => set({ haunt: Math.min(1, Math.max(0, v)) }),
  // decided by the held sky when there is one, so a second tap always undoes the first even before the clock's
  // read-out has written the hold into haunt
  flipSky: () => set((s) => ({ skyHold: (s.skyHold ?? s.haunt) < 0.5 ? 1 : 0 })),
  addYardProp: (kind, x, y, yaw = 0, length) => {
    const id = newId()
    set((s) => ({ yardProps: [...s.yardProps, { id, kind, x, y, yaw, length, seed: Math.random() }], lookId: null }))
    return id
  },
  moveYardProp: (id, x, y, yaw) => set((s) => ({ yardProps: s.yardProps.map((p) => (p.id === id ? { ...p, x, y, yaw: yaw ?? p.yaw } : p)) })),
  removeYardProp: (id) => set((s) => ({ yardProps: s.yardProps.filter((p) => p.id !== id), lookId: null })),
  setYardProps: (yardProps) => set({ yardProps }),
  setFogCue: (id, minute) =>
    set((s) => ({
      yardProps: s.yardProps.map((p) => (p.id === id && p.kind === 'fogmachine' ? { ...p, cue: minute === null ? undefined : Math.max(0, Math.min(PARTY_LENGTH_MIN, minute)) } : p)),
    })),
  setBudget: (dollars) => set({ budget: Math.max(0, Math.round(dollars)) }),
  setLookId: (lookId) => set({ lookId }),
  setDecorLevel: (decorLevel) => set({ decorLevel }),
  setShopOpen: (shopOpen) => set({ shopOpen }),
  // in a close-up, picking another room glides there; letting go of the selection (a guest picked) keeps the shot
  selectRoom: (id) =>
    set((s) => ({ selectedRoomId: id, closeUpRoomId: id && s.closeUpRoomId ? id : s.closeUpRoomId, party: id ? { ...s.party, attractionSelected: false } : s.party })),
  closeUpRoom: (id) =>
    set((s) =>
      id
        ? { closeUpRoomId: id, selectedRoomId: id, party: { ...s.party, attractionSelected: false, focusEventId: null } }
        : { closeUpRoomId: null, selectedRoomId: s.selectedRoomId === s.closeUpRoomId ? null : s.selectedRoomId },
    ),
  setActiveProp: (kind) => set({ activeProp: kind }),
  placeProp: (roomId, x, y) => {
    const kind = get().activeProp
    if (!kind) return
    const prop: PlacedProp = { id: newId(), kind, roomId, x, y, seed: Math.random() }
    set((s) => ({ props: [...s.props, prop], lastPlacedId: prop.id, selectedRoomId: roomId, closeUpRoomId: s.closeUpRoomId && roomId, lookId: null }))
  },
  removeProp: (id) => set((s) => ({ props: s.props.filter((p) => p.id !== id), lookId: null })),
  moveProp: (id, roomId, x, y) => set((s) => ({ props: s.props.map((p) => (p.id === id ? { ...p, roomId, x, y } : p)) })),
  clearRoom: (roomId) => set((s) => ({ props: s.props.filter((p) => p.roomId !== roomId), lookId: null })),
  setRoomLight: (roomId, light) =>
    set((s) => (roomLight(s, roomId) === light ? {} : { roomSettings: { ...s.roomSettings, [roomId]: { light } } })),
  setLayout: (id) => {
    const layout = layouts.find((l) => l.id === id)
    if (!layout || layout.id === get().layout.id) return
    set((s) => ({ ...houseReset(s, layout), plan: null }))
  },
  setPhase: (p) => set({ phase: p }),
  setCinematic: (on) => set({ cinematic: on, selectedRoomId: on ? null : get().selectedRoomId, closeUpRoomId: on ? null : get().closeUpRoomId }),
  setHighlightProduct: (id) => set({ highlightProductId: id }),
  setFocusProduct: (id) => set({ focusProductId: id }),

  loadPlan: (plan) => {
    const c = compilePlan(plan)
    const fatal = c.problems.filter((p) => p.fatal)
    // an import that cannot be walked still becomes the draft, so the editor can open it for fixing
    saveDraft(plan)
    if (fatal.length) {
      set({ plan, draft: plan, editing: true })
      return { ok: false, problems: fatal.map((p) => p.message) }
    }
    savePlan(plan)
    set((s) => ({ ...houseReset(s, c.layout), plan, draft: plan }))
    return { ok: true }
  },
  previewHouse: (house) =>
    set((s) => {
      const layout = arrangedLayout(house, s.arrangement)
      return {
        house,
        layout,
        props: carryProps(s.props, layout),
        selectedRoomId: s.selectedRoomId && layout.rooms.some((r) => r.id === s.selectedRoomId) ? s.selectedRoomId : null,
        closeUpRoomId: null,
      }
    }),
  applyPlan: (plan) => {
    const c = compilePlan(plan)
    const fatal = c.problems.filter((p) => p.fatal)
    if (fatal.length) return { ok: false, problems: fatal.map((p) => p.message) }
    savePlan(plan)
    set((s) => ({ ...houseReset(s, c.layout, { keepProps: true }), plan, draft: s.draft ?? plan }))
    return { ok: true }
  },
  clearHouse: () => {
    clearSavedHouse()
    // same path as picking a sample, including the arrival beat, in one set so house and layout never disagree
    set((s) => ({ ...houseReset(s, sampleLayout), plan: null, draft: null, editing: false }))
  },
  restoreNight: (snapshot, keepHouse = false) => {
    const house = snapshot.house
    let houseFields: Partial<ToyState> = {}
    if (keepHouse && 'sample' in house) {
      // saved while the sample stood in for the owner's house: its props, yard props, reaper spot and events were
      // placed in the sample's rooms, so only the date, the time, the guest count and the budget carry over
      const { date, startMin, target } = snapshot.night
      set((s) => ({ party: { ...s.party, date, startMin, target }, budget: snapshot.decor.budget }))
      return
    }
    if ('plan' in house) {
      const c = compilePlan(house.plan)
      if (!c.problems.some((p) => p.fatal)) houseFields = { house: c.layout, plan: house.plan, draft: house.plan }
    } else {
      const layout = layouts.find((l) => l.id === house.sample) ?? sampleLayout
      houseFields = { house: layout, plan: null, draft: null }
    }
    set((s) => {
      // the arrangement as the host left it, kept to what the restored house still has
      const restoredHouse = houseFields.house ?? s.house
      const arrangement = carryTo(snapshot.decor.arrangement, restoredHouse)
      const layout = arrangedLayout(restoredHouse, arrangement)
      return {
        ...houseFields,
        layout,
        arrangement,
        party: { ...s.party, ...snapshot.night },
        lookId: snapshot.decor.lookId,
        decorLevel: snapshot.decor.decorLevel,
        props: snapshot.decor.props,
        yardProps: snapshot.decor.yardProps,
        budget: snapshot.decor.budget,
        // the rooms' lights as the host left them (a snapshot from before rooms had lights: the house's defaults)
        roomSettings: snapshot.decor.roomSettings ?? defaultRoomSettings(layout),
      }
    })
  },
  stage: bootStage(),
  setStage: (stage) =>
    set((s) => ({
      stage,
      // a real stage change hands the sky back; pressing the pill already on keeps the flip
      skyHold: stage === s.stage ? s.skyHold : null,
      selectedRoomId: null,
      closeUpRoomId: null,
      activeProp: null,
      shopOpen: false,
      party: { ...s.party, selectedEventId: null, attractionSelected: false },
    })),
  setEditing: (on) =>
    set((s) => ({
      editing: on,
      selectedRoomId: null,
      closeUpRoomId: null,
      activeProp: null,
      party: { ...s.party, playing: on ? false : s.party.playing, attractionSelected: false },
    })),
}))

/** Room light resolved with its default (bright) */
export const roomLight = (s: ToyState, roomId: string): RoomLight => s.roomSettings[roomId]?.light ?? 'bright'

/** the snapshot partySync.ts saves: the house (the user's own plan, else which sample), the night, the decor */
export const snapshotOf = (s: ToyState): PartySnapshot => ({
  house: s.plan ? { plan: s.plan } : { sample: s.house.id },
  night: { date: s.party.date, startMin: s.party.startMin, target: s.party.target, events: s.party.events, attraction: s.party.attraction, ...(s.party.cues.length ? { cues: s.party.cues } : {}) },
  decor: { lookId: s.lookId, decorLevel: s.decorLevel, props: s.props, yardProps: s.yardProps, budget: s.budget, roomSettings: s.roomSettings, ...(isEmptyArrangement(s.arrangement) ? {} : { arrangement: s.arrangement }) },
})

/**
 * The default house: a plan the dev server is pointed at (LOCAL_HOUSE_PLAN, vite.config.ts), else the bundled invented
 * Juniper House (layout/homePlan.ts). First visit: it becomes the house. Later visits: the saved, corrected plan wins, but a newer draft refreshes what
 * "Reset to draft" returns to. Returns true when it became the house on this boot.
 */
export const bootLocalPlan = async (): Promise<boolean> => {
  const file = (await fetchLocalPlan()) ?? HOME_PLAN
  const s = useToy.getState()
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
  if (!s.plan || same(s.draft, file)) {
    if (s.plan) return false
    return s.loadPlan(file).ok
  }
  // the draft file changed since this browser saved it: if the owner never edited (plan still equals
  // the old draft) the new draft simply takes over; otherwise keep their edits and refresh the draft
  if (same(s.plan, s.draft)) return s.loadPlan(file).ok
  saveDraft(file)
  useToy.setState({ draft: file })
  return false
}

exposeDev('__toyStore', useToy)
