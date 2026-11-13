// What an action card shows, built from the app's own numbers (never the model's words), and whether an action can
// apply to the night as it stands.
import { dollars } from '../shop/catalog'
import { formatClock } from '../sim/clock'
import { MAX_FOODS, MAX_SPEAKERS } from '../sim/tuning'
import { EVENT_PRESETS, PRESET_IDS, type PresetId } from '../sim/types'
import type { ActionCard, CardRow, CohostAction, CohostInputs } from './types'

/** party minutes -> "9:30 pm" */
export const clockAt = (i: Pick<CohostInputs, 'startMin'>, minute: number) => formatClock(i.startMin + minute)

/** the presets Jack may put on the night (a custom game has no rules to run) */
export const JACK_PRESETS: readonly PresetId[] = PRESET_IDS.filter((p) => p !== 'custom')

/** at most this many events in one action */
export const EVENTS_MAX = 6

const FIX_ART: Record<string, string> = { pathlights: 'pathlights', 'move-speaker': 'speaker', 'cozy-room': 'candles', 'move-food': 'apples', 'add-food': 'apples' }
const LOOK_ART: Record<string, string> = { 'pumpkin-patch': 'pumpkin', graveyard: 'tombstones', 'full-haunt': 'ghost' }
const EVENT_ART: Partial<Record<string, string>> = {
  cup: 'cups',
  wrap: 'toiletpaper',
  pumpkin: 'carvingkit',
  apple: 'apples',
  music: 'speaker',
  mic: 'mic',
  map: 'trails',
  camera: 'camera',
  cauldron: 'apples',
  mask: 'backdrop',
  glasses: 'drinks',
  film: 'moon',
  disc: 'speaker',
  bell: 'drinks',
  ghost: 'animatronic',
}

/** how far an asked-for event may slide to clear the timeline (minutes) */
const SLIDE_MAX = 90
const overlaps = (list: { at: number; duration: number }[], at: number, duration: number) => list.some((e) => at < e.at + e.duration && e.at < at + duration)

/**
 * The events that fit the night as asked: a known preset, inside the night, clear of the timeline and of each
 * other (so the store keeps each at the time the card shows). Times round to 5 minutes. An event that lands on
 * another slides to the nearest free slot within SLIDE_MAX minutes, later first; only then is it dropped.
 */
export function fitEvents(want: { preset: PresetId; at: number }[], i: CohostInputs): { preset: PresetId; at: number }[] {
  const taken = i.events.map((e) => ({ at: e.at, duration: e.duration }))
  const out: { preset: PresetId; at: number }[] = []
  for (const w of want) {
    if (out.length >= EVENTS_MAX) break
    if (!JACK_PRESETS.includes(w.preset) || !Number.isFinite(w.at)) continue
    const asked = Math.round(w.at / 5) * 5
    const duration = EVENT_PRESETS[w.preset].duration
    const free = (t: number) => t >= 0 && t + duration <= i.lengthMin && !overlaps(taken, t, duration)
    let at = NaN
    for (let d = 0; d <= SLIDE_MAX && Number.isNaN(at); d += 5) at = free(asked + d) ? asked + d : free(asked - d) ? asked - d : NaN
    if (Number.isNaN(at)) continue
    taken.push({ at, duration })
    out.push({ preset: w.preset, at })
  }
  return out
}

export function canApply(a: CohostAction, i: CohostInputs): boolean {
  switch (a.id) {
    case 'fix':
      return !!i.insight.fix && !!i.insight.place && !i.insight.replaying
    case 'add-bar':
      return i.yard.bar === 0
    case 'add-food':
      return i.yard.food < MAX_FOODS
    case 'add-speaker':
      return i.yard.speaker < MAX_SPEAKERS
    case 'apply-look':
      return a.look !== i.lookId && i.looks.some((l) => l.id === a.look)
    case 'add-events':
      return a.events.length > 0 && a.events.length <= EVENTS_MAX && fitEvents(a.events, i).length === a.events.length
    default: {
      const unhandled: never = a
      return unhandled
    }
  }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function cardOf(a: CohostAction, i: CohostInputs): ActionCard | null {
  if (!canApply(a, i)) return null
  switch (a.id) {
    case 'fix': {
      const f = i.insight.fix
      if (!f || !i.insight.place) return null
      return { rows: [{ art: FIX_ART[f.id] ?? 'trails', name: cap(f.label), sub: `at ${i.insight.place}` }], button: f.button ?? `Put out ${f.label}`, undoable: false }
    }
    case 'add-bar':
      return { rows: [{ art: 'drinks', name: 'Second drinks table', sub: 'across the back lawn' }], button: 'Add the drinks table', undoable: true }
    case 'add-food':
      return { rows: [{ art: 'apples', name: 'Second food table', sub: 'on the back lawn' }], button: 'Add the food table', undoable: true }
    case 'add-speaker':
      return { rows: [{ art: 'speaker', name: i.yard.speaker ? 'Another speaker' : 'Speaker', sub: 'on the back lawn' }], button: 'Put out the speaker', undoable: true }
    case 'apply-look': {
      const l = i.looks.find((x) => x.id === a.look)
      if (!l) return null
      const left = i.budget - l.totalAfter
      const rows: CardRow[] = [
        { art: LOOK_ART[l.id] ?? 'pumpkin', name: l.name, sub: l.line, amount: dollars(l.price) },
        { art: 'bag', name: left >= 0 ? 'Budget left after it' : 'Over budget by', amount: dollars(Math.abs(left)) },
      ]
      return { rows, button: `Dress it: ${l.name}`, undoable: true }
    }
    case 'add-events': {
      const rows = a.events.map((e): CardRow => {
        const p = EVENT_PRESETS[e.preset]
        return { art: EVENT_ART[p.icon] ?? 'ticket', name: p.label, sub: `${p.duration} min`, when: clockAt(i, e.at) }
      })
      return { rows, button: a.events.length === 1 ? 'Add it to the night' : `Add all ${a.events.length} to the night`, undoable: true }
    }
    default: {
      const unhandled: never = a
      return unhandled
    }
  }
}
