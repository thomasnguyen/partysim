// The trailer's own state, kept out of the main store: its clock, record mode, and what it must put back.
// Imported for its side effect: at load it subscribes to the main store, so the cinematic flag begins and ends the session.
import { create } from 'zustand'
import { useToy } from '../state/store'
import { fromPreset, type PartyEvent } from '../sim/types'
import { TRAILER_TOTAL } from './timeline'
import { audio, play } from '../audio/party'
import { lowHit, riser } from '../audio/cues'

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

const saved = {
  haunt: 0,
  minute: 0,
  playing: true,
  /** the party clock was moved (or advanced while paused): seek back on exit */
  restoreMinute: false,
}

/** schedule the trailer's audio cues on the audio context's timeline */
const scheduleCues = () => {
  if (!audio.enabled || audio.muted) return
  // immediate scheduling using the play helper which handles context state
  // low hit at 4.6 s (date card appears)
  play('trailer-lowHit', (eng) => {
    const t = eng.ctx.currentTime + 4.6
    lowHit(eng, t)
  })
  // riser at 15.0 s (scare beat starts)
  play('trailer-riser', (eng) => {
    const t = eng.ctx.currentTime + 15.0
    riser(eng, t)
  })
}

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
    if (m < SHOW_FROM || m > SHOW_UNTIL) {
      s.seekParty(SHOW_MIN)
      saved.restoreMinute = true
    }
    // schedule trailer audio cues: low hit at date card, riser at scare beat
    scheduleCues()
  },
  restart() {
    const s = useToy.getState()
    s.setEvents(s.party.events.filter((e) => e.id !== SCARE_ID))
    // reschedule cues for the new take
    scheduleCues()
  },
  end() {
    const s = useToy.getState()
    const events = s.party.events.filter((e) => e.id !== SCARE_ID)
    if (events.length !== s.party.events.length) s.setEvents(events)
    if (saved.restoreMinute) s.seekParty(saved.minute)
    if (!saved.playing) s.pauseParty()
    s.setHaunt(saved.haunt)
    useTrailer.setState({ startedAt: 0, record: false })
  },
}

/**
 * Fire the reaper through the timeline's own path: a one-off scare event a breath ahead of the party clock.
 * The world fires it as the clock crosses it, exactly like the 'Reaper wakes' chip; it is removed on exit.
 */
export function fireTrailerScare(worldMinute: number) {
  const s = useToy.getState()
  const ev: PartyEvent = { ...fromPreset('scare', SCARE_ID, worldMinute + 0.02) }
  s.setEvents([...s.party.events.filter((e) => e.id !== SCARE_ID), ev].sort((a, b) => a.at - b.at))
}

if (typeof window !== 'undefined') {
  useToy.subscribe((s, prev) => {
    if (s.cinematic === prev.cinematic) return
    if (s.cinematic) session.begin()
    else session.end()
  })
}

export { TRAILER_TOTAL }
