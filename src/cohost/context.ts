// Jack's view of the night as text: the house, the timeline, the rehearsal, the Flow insight and the budget, sent with
// every question. Room names, counts, clock times, catalog names and prices only: no address, photo or guest name.
import { dollars } from '../shop/catalog'
import { EVENT_PRESETS } from '../sim/types'
import { canApply, clockAt, JACK_PRESETS } from './cards'
import type { CohostAction, CohostInputs } from './types'

/** the backend refuses anything longer */
export const CONTEXT_MAX = 6000

const GRIPE_WORDS: Record<string, string> = { thirsty: 'thirsty', crowded: 'crowded', bored: 'bored', loud: "can't hear", hungry: 'hungry' }

function rehearsal(i: CohostInputs): string {
  const s = i.summary
  if (!s) return 'REHEARSAL: not started yet.'
  const parts = [
    `guests here ${s.total} of ${i.target}`,
    `vibe ${Math.round(s.vibe * 100)}%`,
    `happy ${s.moods.happy}, okay ${s.moods.okay}, grumpy ${s.moods.grumpy}`,
    `top gripe ${s.topGripe ? GRIPE_WORDS[s.topGripe] : 'none'}`,
    `longest drinks line ${s.barLine}`,
    `average drink wait ${s.served ? Math.round(s.waited / s.served) : 0} min`,
    `longest food line ${s.foodLine}`,
    `plates served so far ${s.fed}`,
    `dancing now ${s.dancing}, danced so far ${s.danced}`,
    `talking now ${s.talking} in ${s.circles} circles`,
    `drowned out by music so far ${s.drowned}`,
    `left early ${s.leftEarly}`,
  ]
  return `REHEARSAL at ${clockAt(i, s.minute)} (illustrative, the same seed each time): ${parts.join('; ')}.`
}

const ALL_ACTIONS: CohostAction[] = [{ id: 'fix' }, { id: 'add-bar' }, { id: 'add-food' }, { id: 'add-speaker' }]

export function nightContext(i: CohostInputs): string {
  const left = i.budget - i.shopTotal
  const yard = i.yard
  const lines = [
    `HOUSE: ${i.rooms.length} rooms on the ground floor: ${i.rooms.join(', ')}.`,
    `NIGHT: ${clockAt(i, 0)} to ${clockAt(i, i.lengthMin)}, expecting ${i.target} guests.`,
    `TIMELINE: ${i.events.length ? i.events.map((e) => `${clockAt(i, e.at)} ${e.label} (${e.duration} min)`).join('; ') : 'nothing planned'}.`,
    rehearsal(i),
    `FLOW: ${i.insight.sentence}${i.insight.fix ? ` One-tap fix available: ${i.insight.fix.label}.` : ' No one-tap fix.'}`,
    `YARD: speakers ${yard.speaker}, second drinks table ${yard.bar ? 'yes' : 'no'}, food tables placed ${yard.food}, path light runs ${yard.pathlights}, fog machines ${yard.fogmachine}.`,
    `DECOR: look applied: ${i.looks.find((l) => l.id === i.lookId)?.name ?? 'none'}.`,
    `BUDGET: ${dollars(i.budget)}; shopping list now ${dollars(i.shopTotal)}; ${left >= 0 ? `${dollars(left)} left` : `${dollars(-left)} over`}.`,
    `LOOKS (id: name, what it is, price, list total after it): ${i.looks.map((l) => `${l.id}: ${l.name}, ${l.line.toLowerCase()}, ${dollars(l.price)}, ${dollars(l.totalAfter)}${l.id === i.lookId ? ' (applied)' : ''}`).join('; ')}.`,
    `PRESETS (id: name, minutes): ${JACK_PRESETS.map((p) => `${p}: ${EVENT_PRESETS[p].label}, ${EVENT_PRESETS[p].duration}`).join('; ')}.`,
    `ACTIONS YOU CAN OFFER NOW: ${[...ALL_ACTIONS.filter((a) => canApply(a, i)).map((a) => a.id), 'apply-look', 'add-events', 'none'].join(', ')}.`,
  ]
  const text = lines.join('\n')
  return text.length > CONTEXT_MAX ? text.slice(0, CONTEXT_MAX) : text
}
