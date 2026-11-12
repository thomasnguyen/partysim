// The model's answer checked against the night: its words trimmed to plain text of 60 words at most, and its action
// kept only when it is one of the six, names a known look or preset at a time inside the night, and can apply now.
// Never throws: anything it cannot read becomes null (no reply) or a reply without an action.
import { LOOKS, type LookId } from '../shop/looks'
import { EVENT_PRESETS, type PresetId } from '../sim/types'
import { canApply, fitEvents, EVENTS_MAX } from './cards'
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

function actionOf(raw: unknown, i: CohostInputs): CohostAction | null {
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
        .map((e) => ({ preset: e.preset as PresetId, at: minuteOf(e.at, i) }))
      const events = fitEvents(want, i)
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
    const say = cleanSay(raw.say)
    if (!say) return null
    return { say, action: actionOf(raw.action, i), source: 'model' }
  } catch {
    return null
  }
}
