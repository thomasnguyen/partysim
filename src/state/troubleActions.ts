// Trouble pins: the host drops a bad moment on the night (the ice runs out, the power trips, a neighbour complains,
// rain, gatecrashers) to rehearse it. A trouble is a cue at the playhead with a length; the world plays it from then on,
// the same on every replay. Optional: nothing is scored and nothing fails. The die picks one from the party's seed.
import { create } from 'zustand'
import { clockLabel } from '../sim/clock'
import { simFrame } from '../sim/host'
import { mulberry32 } from '../sim/rng'
import { MAX_GUESTS, PARTY_LENGTH_MIN, TROUBLE_KINDS, type TroubleKind } from '../sim/types'
import { TROUBLE_CRASH_MIN, TROUBLE_CRASH_N, TROUBLE_ICE_MIN, TROUBLE_POWER_MIN, TROUBLE_RAIN_MIN, TROUBLE_ROLL_FROM, TROUBLE_ROLL_TO } from '../sim/tuning'
import { useToy } from './store'

export const TROUBLE_NAME: Record<TroubleKind, string> = {
  ice: 'The ice runs out',
  power: 'The power trips',
  neighbour: 'A neighbour complains',
  rain: 'Rain',
  gatecrash: 'Gatecrashers',
}

/** what each one does to the night, in the tray: only what the sim plays */
export const TROUBLE_SAYS: Record<TroubleKind, string> = {
  ice: 'Drinks pour slower; the line grows',
  power: 'Every room goes dark, then back',
  neighbour: 'The speaker goes quiet for good',
  rain: 'The yards empty; everyone piles in',
  gatecrash: `${TROUBLE_CRASH_N} more walk in together`,
}

/** how long each lasts from its minute (party minutes); the neighbour runs to the end of the night */
const troubleLength = (kind: TroubleKind, at: number) =>
  kind === 'ice' ? TROUBLE_ICE_MIN : kind === 'power' ? TROUBLE_POWER_MIN : kind === 'rain' ? TROUBLE_RAIN_MIN : kind === 'gatecrash' ? TROUBLE_CRASH_MIN : Math.max(0, PARTY_LENGTH_MIN - at)

/** the tray's length label */
export const TROUBLE_LEN: Record<TroubleKind, string> = {
  ice: `${TROUBLE_ICE_MIN} min`,
  power: `${TROUBLE_POWER_MIN} min`,
  neighbour: 'all night',
  rain: `${TROUBLE_RAIN_MIN} min`,
  gatecrash: `+${TROUBLE_CRASH_N}`,
}

interface TroubleNote {
  ok: boolean
  text: string
  /** worth reading before the tray closes (fewer gatecrashers fit than asked) */
  keep: boolean
  /** bumps on every note, so the same text twice still replays its entrance */
  n: number
}
export const useTroubleNote = create<{ note: TroubleNote | null }>(() => ({ note: null }))
let notes = 0
const say = (ok: boolean, text: string, keep = !ok) => useTroubleNote.setState({ note: { ok, text, keep, n: ++notes } })

/** how many gatecrashers still fit on top of the guests invited (MAX_GUESTS in all) */
const crashRoom = () => {
  const { party } = useToy.getState()
  let taken = party.target
  for (const c of party.cues) if (c.kind === 'trouble' && c.trouble === 'gatecrash') taken += c.count
  return Math.max(0, Math.min(TROUBLE_CRASH_N, MAX_GUESTS - taken))
}

/** the cue lands this far past the world's minute, so it is never read as already past (as scareActions.ts) */
const CUE_LEAD = 0.01

/** put trouble `kind` on the night at `at` (default: the playhead); returns the cue id, or '' with the hint saying why */
export function dropTrouble(kind: TroubleKind, at?: number): string {
  const s = useToy.getState()
  if (s.cinematic) return ''
  const minute = at ?? (simFrame.world?.minute ?? s.party.minute) + CUE_LEAD
  const count = kind === 'gatecrash' ? crashRoom() : 0
  if (kind === 'gatecrash' && !count) {
    say(false, `The night is full at ${MAX_GUESTS} guests; nobody else fits`)
    return ''
  }
  const id = s.addCue({ kind: 'trouble', trouble: kind, at: minute, dur: troubleLength(kind, minute), count })
  if (!id) {
    say(false, "That's a lot of pins; remove one from the timeline")
    return ''
  }
  const when = clockLabel(minute, s.party.startMin)
  const few = kind === 'gatecrash' && count < TROUBLE_CRASH_N
  say(true, few ? `Only ${count} more fit (${MAX_GUESTS} at most) · ${when}` : `${TROUBLE_NAME[kind]} at ${when}`, few)
  return id
}

/**
 * Roll trouble: the party's seed picks the kind and the minute, the k-th roll the same every time for the same seed
 * (k = the troubles already on the timeline). When the minute is behind the playhead, the night replays to here on the
 * same seed so it plays.
 */
export function rollTrouble() {
  const s = useToy.getState()
  if (s.cinematic) return
  const k = s.party.cues.filter((c) => c.kind === 'trouble').length
  const rnd = mulberry32((Math.imul(s.party.seed, 0x2f6b4a1d) ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0)
  const kinds = crashRoom() > 0 ? TROUBLE_KINDS : TROUBLE_KINDS.filter((t) => t !== 'gatecrash')
  const kind = kinds[Math.floor(rnd() * kinds.length)]
  const at = Math.round(TROUBLE_ROLL_FROM + rnd() * (TROUBLE_ROLL_TO - TROUBLE_ROLL_FROM))
  const now = simFrame.world?.minute ?? s.party.minute
  if (!dropTrouble(kind, at)) return
  if (at > now) return
  // the minute is behind us: same seed, new generation, back to where the host was
  const resume = s.party.playing
  s.restartParty()
  if (!resume) useToy.getState().pauseParty()
  useToy.getState().seekParty(now)
}
