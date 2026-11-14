// The trailer's own state, kept out of the main store: its clock, record mode, and what it must put back.
// Imported for its side effect: at load it subscribes to the main store, so the cinematic flag begins and ends the session.
import { create } from 'zustand'
import { useToy } from '../state/store'
import { fromPreset, MINUTES_PER_SECOND, type Cue, type PartyEvent, type ScareCue } from '../sim/types'
import { simFrame } from '../sim/host'
import { SCARE_FIRE_AT, TRAILER_TOTAL, djTakeMinute, headlineSet } from './timeline'
import { exposeDev } from '../dev'

export const recordSupported =
  typeof window !== 'undefined' &&
  typeof window.MediaRecorder !== 'undefined' &&
  typeof HTMLCanvasElement !== 'undefined' &&
  typeof HTMLCanvasElement.prototype.captureStream === 'function'

export interface TrailerState {
  /** performance.now() when the running take started; 0 when idle */
  startedAt: number
  /** bumps every take, so a restart (record from the preview) replays from the top */
  take: number
  /** this take is being recorded */
  record: boolean
  /** the recorder is live (chip on screen) */
  recording: boolean
  /** a finished export's file name, shown briefly */
  saved: string | null
  /** begin a take: from the HUD (record) or the preview button (restart in record mode) */
  play: (record: boolean) => void
}

export const useTrailer = create<TrailerState>((set, get) => ({
  startedAt: 0,
  take: 0,
  record: false,
  recording: false,
  saved: null,
  play: (record) => {
    const toy = useToy.getState()
    if (toy.cinematic) {
      // already running: restart the take from the top (the camera and cards key on `take`)
      set({ record, startedAt: performance.now(), take: get().take + 1, saved: null })
      session.restart()
      return
    }
    set({ record, saved: null })
    toy.setCinematic(true)
  },
}))

exposeDev('__trailer', useTrailer)

/** seconds into the current take */
export const trailerTime = () => {
  const s = useTrailer.getState().startedAt
  return s ? (performance.now() - s) / 1000 : 0
}

/* ---------- the session: what the trailer borrows from the party, and gives back ---------- */

/** the backyard is busiest from here; an early (or finished) party is fast-forwarded for the take */
const SHOW_MIN = 68
const SHOW_FROM = 50
const SHOW_UNTIL = 320
const SCARE_ID = 'trailer-scare'
const LAST_CALL_ID = 'trailer-last-call'
/** the take's own events, removed when it ends or restarts */
const takeEvent = (e: PartyEvent) => e.id === SCARE_ID || e.id === LAST_CALL_ID

const saved = {
  haunt: 0,
  minute: 0,
  playing: true,
  /** the party clock was moved (or advanced while paused): seek back on exit */
  restoreMinute: false,
  /** the party minute the take started from, and whether this take sent the guests home (so a restart rewinds) */
  takeMinute: 0,
  sentHome: false,
  /** the host's scare the scare beat plays instead of the reaper, picked as the session begins; null: the reaper */
  scare: null as ScareCue | null,
}

/**
 * The cues the take's world carries while a host's scare is picked: the host's cues without it until the beat, then with
 * it re-timed to the beat. Lives on the world only (TrailerSim keeps it there; SimDriver leaves the world's cues alone
 * while it is set), so the party record never sees it. null: the world carries party.cues, as always.
 */
export const takeCues = { list: null as readonly Cue[] | null }

/** the picked cue lands this far (minutes) past the world's minute, so it fires on the next step (as state/scareActions.ts) */
const CUE_LEAD = 0.01

/** the scare cue that startled the most guests this run (ties: the one that fired first); null when none startled anyone */
function bestScare(): ScareCue | null {
  const w = simFrame.world
  if (!w) return null
  const log = w.cueLog
  const cues = useToy.getState().party.cues
  let best: ScareCue | null = null
  let hits = 0
  let at = Infinity
  for (let k = 0; k < log.n; k++) {
    const h = log.hits[k]
    const f = log.firedAt[k]
    if (f < 0 || h <= 0 || h < hits || (h === hits && f >= at)) continue
    const c = cues.find((q) => q.id === log.ids[k])
    if (c?.kind !== 'scare') continue
    best = c
    hits = h
    at = f
  }
  return best
}

/** the take starts here so the beat lands on the rehearsal's own crowd round the scare */
const scareTakeMinute = (c: ScareCue) => Math.max(0, c.at - SCARE_FIRE_AT * MINUTES_PER_SECOND)
const withoutScare = (c: ScareCue) => useToy.getState().party.cues.filter((q) => q.id !== c.id)

const session = {
  begin() {
    const s = useToy.getState()
    saved.haunt = s.haunt
    saved.minute = s.party.minute
    saved.playing = s.party.playing
    saved.restoreMinute = !s.party.playing
    useTrailer.setState((t) => ({ startedAt: performance.now(), take: t.take + 1 }))
    s.setHaunt(1)
    const m = s.party.minute
    saved.takeMinute = m
    saved.sentHome = false
    saved.scare = bestScare()
    takeCues.list = saved.scare ? withoutScare(saved.scare) : null
    const set = headlineSet(s.party.events)
    if (set) {
      // a DJ set on the night: the take plays inside it, so the party beat finds the floor packed
      const at = djTakeMinute(set)
      s.seekParty(at)
      saved.restoreMinute = true
      saved.takeMinute = at
    } else if (saved.scare) {
      const at = scareTakeMinute(saved.scare)
      s.seekParty(at)
      saved.restoreMinute = true
      saved.takeMinute = at
    } else if (m < SHOW_FROM || m > SHOW_UNTIL) {
      s.seekParty(SHOW_MIN)
      saved.restoreMinute = true
      saved.takeMinute = SHOW_MIN
    }
  },
  restart() {
    const s = useToy.getState()
    s.setEvents(s.party.events.filter((e) => !takeEvent(e)))
    if (saved.scare) takeCues.list = withoutScare(saved.scare)
    const set = headlineSet(s.party.events)
    if (set) {
      // a save pressed mid-take: rewind into the set, so the recorded party beat still finds the floor packed
      saved.takeMinute = djTakeMinute(set)
      saved.restoreMinute = true
      s.seekParty(saved.takeMinute)
    } else if (saved.scare || saved.sentHome) s.seekParty(saved.takeMinute) // the same crowd round the scare, or the last take emptied the house
    saved.sentHome = false
  },
  end() {
    const s = useToy.getState()
    const events = s.party.events.filter((e) => !takeEvent(e))
    if (events.length !== s.party.events.length) s.setEvents(events)
    saved.scare = null
    takeCues.list = null
    if (saved.restoreMinute) s.seekParty(saved.minute)
    if (!saved.playing) s.pauseParty()
    s.setHaunt(saved.haunt)
    useTrailer.setState({ startedAt: 0, record: false })
  },
}

/** the host's scare the scare beat flies to and plays, or null for the reaper; read when the camera plans a take */
export const trailerScare = () => saved.scare

// evidence scripts: which scare the take picked, the world's cue log (ids, fired minute, hits), and the take's start minute
exposeDev('__takeScare', () => {
  const log = simFrame.world?.cueLog
  const cues = log ? log.ids.map((id, k) => ({ id, firedAt: log.firedAt[k], hits: log.hits[k] })) : []
  return { scare: saved.scare, takeMinute: saved.takeMinute, list: takeCues.list?.map((c) => ({ id: c.id, at: c.at })) ?? null, cues, minute: simFrame.world?.minute ?? -1 }
})

/**
 * The scare beat. With a host's scare picked, the take's world gets that cue back, re-timed a breath ahead of its clock,
 * so it fires on the next step and the scene plays it there. Otherwise the reaper, through the timeline's own path: a
 * one-off scare event a breath ahead of the party clock. The world fires it as the clock crosses it, exactly like the
 * 'Reaper wakes' chip; it is removed on exit.
 */
export function fireTrailerScare(worldMinute: number) {
  const c = saved.scare
  if (c) {
    // TrailerSim puts it on the world before the next step
    takeCues.list = [...withoutScare(c), { ...c, at: worldMinute + CUE_LEAD }]
    return
  }
  const s = useToy.getState()
  const ev: PartyEvent = { ...fromPreset('scare', SCARE_ID, worldMinute + 0.02) }
  s.setEvents([...s.party.events.filter((e) => e.id !== SCARE_ID), ev].sort((a, b) => a.at - b.at))
}

/**
 * Send the guests home for the ending: a last call that has just finished, so the world winds the party down through
 * its own leaving path (one guest at a time heads for the street). The party is put back when the take ends.
 */
export function fireTrailerLastCall(worldMinute: number) {
  const s = useToy.getState()
  const base = fromPreset('last-call', LAST_CALL_ID, 0)
  const ev: PartyEvent = { ...base, at: worldMinute - base.duration - 0.02 }
  s.setEvents([...s.party.events.filter((e) => e.id !== LAST_CALL_ID), ev].sort((a, b) => a.at - b.at))
  saved.sentHome = true
  saved.restoreMinute = true
}

if (typeof window !== 'undefined') {
  useToy.subscribe((s, prev) => {
    if (s.cinematic === prev.cinematic) return
    if (s.cinematic) session.begin()
    else session.end()
  })
}

export { TRAILER_TOTAL }
