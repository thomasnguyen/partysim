// The model's answer checked against the night: its words trimmed to plain text of 60 words at most, and its action
// kept only when it is one of the six, names a known look or preset at a time inside the night, and can apply now.
// Never throws: anything it cannot read becomes null (no reply) or a reply without an action.
import { LOOKS, type LookId } from '../shop/looks'
import { EVENT_PRESETS, type PresetId } from '../sim/types'
import { canApply, clockAt, fitEvents, EVENTS_MAX, JACK_PRESETS } from './cards'
import type { CohostAction, CohostInputs, CohostReply } from './types'

const SAY_WORDS_MAX = 60

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** plain text: no tags, no markdown emphasis, one line, at most SAY_WORDS_MAX words */
export function cleanSay(v: unknown): string {
  if (typeof v !== 'string') return ''
  const plain = v
    .replace(/<[^>]*>/g, ' ')
    .replace(/[*_`#]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  const words = plain.split(' ').filter(Boolean)
  // a sentence, however the model left it: a capital to start, a stop to end
  if (words.length) words[0] = words[0].charAt(0).toUpperCase() + words[0].slice(1)
  if (words.length && !/[.!?…"]$/.test(words[words.length - 1])) words[words.length - 1] += '.'
  if (words.length <= SAY_WORDS_MAX) return words.join(' ')
  const cut = words.slice(0, SAY_WORDS_MAX).join(' ')
  // end on the last full sentence inside the limit when there is one
  const stop = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '))
  return stop > 20 ? cut.slice(0, stop + 1) : `${cut.replace(/[,;:]$/, '')}…`
}

/** "9:30 pm", "21:30", "12 am", a number of party minutes, or "+90" -> party minutes; NaN when unreadable */
function minuteOf(v: unknown, i: Pick<CohostInputs, 'startMin'>): number {
  if (typeof v === 'number') return v
  if (typeof v !== 'string') return NaN
  const s = v.trim().toLowerCase()
  if (/^\+?\d+(\.\d+)?$/.test(s)) return Number(s.replace('+', ''))
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)?$/.exec(s)
  if (!m) return NaN
  let h = Number(m[1])
  const mm = Number(m[2] ?? 0)
  if (h > 23 || mm > 59) return NaN
  const half = m[3]?.[0]
  if (half === 'p' && h < 12) h += 12
  if (half === 'a' && h === 12) h = 0
  // minutes of day -> minutes after the start, past midnight wrapping onto the next day
  return (((h * 60 + mm - i.startMin) % 1440) + 1440) % 1440
}

const LOOK_IDS = new Set<string>(LOOKS.map((l) => l.id))
const isPreset = (p: unknown): p is PresetId => typeof p === 'string' && Object.hasOwn(EVENT_PRESETS, p)

/** a clock time the model wrote and the one the card will show, when fitting the timeline moved it */
type Moved = { from: string; to: string }[]

const TIME = /\b(\d{1,2}(?::\d{2})?\s*(?:am|pm))\b/i
const REFUSAL = /\b(cannot|can't|can not|couldn't) (tell|answer|help|say)\b/i
const OFFERING = /\b(add|adding|put|set up|try|let me|let's|i'll|i can|could|would|might|consider|how about)\b/i

/**
 * The action Jack's own words promise when the model named none: "let me put karaoke on at 11 pm" with no action
 * would leave the host without the button. Only what the sentence plainly offers, and only what can apply now.
 */
function inferAction(say: string, i: CohostInputs, moved: Moved): CohostAction | null {
  const s = say.toLowerCase()
  if (!OFFERING.test(s)) return null
  const pick = (a: CohostAction) => (canApply(a, i) ? a : null)
  const time = TIME.exec(s)
  const preset = JACK_PRESETS.find((p) => s.includes(EVENT_PRESETS[p].label.toLowerCase()))
  if (preset && time) {
    const at = minuteOf(time[1], i)
    const events = fitEvents([{ preset, at }], i)
    if (events.length) {
      if (events[0].at !== Math.round(at / 5) * 5) moved.push({ from: time[1], to: clockAt(i, events[0].at) })
      return pick({ id: 'add-events', events })
    }
  }
  if (/\b(second|another|extra) (drinks?|bar)\b|\bdrinks table\b|\bsecond bar\b/.test(s)) return pick({ id: 'add-bar' })
  if (/\b(second|another|extra) food table\b/.test(s)) return pick({ id: 'add-food' })
  if (/\bspeaker\b/.test(s)) return pick({ id: 'add-speaker' })
  return null
}

function actionOf(raw: unknown, i: CohostInputs, moved: Moved): CohostAction | null {
  // the backend's shape is { id, look, events }; a bare id string is forgiven
  const a = typeof raw === 'string' ? { id: raw } : isRecord(raw) ? raw : null
  if (!a || typeof a.id !== 'string') return null
  const id = a.id.trim().toLowerCase()
  let action: CohostAction | null = null
  switch (id) {
    case 'fix':
    case 'add-bar':
    case 'add-food':
    case 'add-speaker':
      action = { id }
      break
    case 'apply-look':
      if (typeof a.look === 'string' && LOOK_IDS.has(a.look)) action = { id, look: a.look as LookId }
      break
    case 'add-events': {
      if (!Array.isArray(a.events)) break
      const want = a.events
        .slice(0, EVENTS_MAX * 2)
        .filter(isRecord)
        .filter((e) => isPreset(e.preset))
        .map((e) => ({ preset: e.preset as PresetId, at: minuteOf(e.at, i), said: typeof e.at === 'string' ? e.at.trim() : '' }))
      const events = fitEvents(want, i)
      // a time that slid off another event: Jack's sentence is corrected to the time the card shows
      for (const e of events) {
        const w = want.find((x) => x.preset === e.preset)
        if (w?.said && Number.isFinite(w.at) && Math.round(w.at / 5) * 5 !== e.at) moved.push({ from: w.said, to: clockAt(i, e.at) })
      }
      if (events.length) action = { id, events }
      break
    }
    default:
      break
  }
  return action && canApply(action, i) ? action : null
}

export function parseReply(raw: unknown, i: CohostInputs): CohostReply | null {
  try {
    if (!isRecord(raw)) return null
    let say = cleanSay(raw.say)
    if (!say) return null
    const moved: Moved = []
    // a refusal carries no offer: "the rehearsal cannot tell me that" with a button under it reads as a non sequitur
    const action = REFUSAL.test(say) ? null : (actionOf(raw.action, i, moved) ?? inferAction(say, i, moved))
    // any way the model wrote a moved time ("11 pm", "11:00 pm") becomes the time the card shows
    for (const m of moved) {
      const asked = Math.round(minuteOf(m.from, i) / 5) * 5
      say = say.replace(new RegExp(TIME.source, 'gi'), (t) => (Math.round(minuteOf(t, i) / 5) * 5 === asked ? m.to : t))
    }
    // "7:15pm" becomes "7:30 pm", one word longer: cut to the limit again
    return { say: cleanSay(say), action, source: 'model' }
  } catch {
    return null
  }
}
