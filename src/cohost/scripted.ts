// Jack without a model: the three starters answered from the night's own numbers, with the same actions the model
// may offer, and the nudge he shows beside his tile. What the host gets whenever the backend is off, busy or slow.
import { dollars } from '../shop/catalog'
import { EVENT_PRESETS, type PresetId } from '../sim/types'
import { canApply, cardOf, clockAt, fitEvents } from './cards'
import type { CohostAction, CohostInputs, CohostNudge, CohostReply } from './types'
import { cleanSay } from './validate'
import { roughTime } from '../insight/analyze'

export const STARTERS = ["What's wrong with my night?", 'What can I buy with what is left?', 'Plan the night for me'] as const

/** a line long enough to read as a problem worth a table */
const LINE_WORTH = 4

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const reply = (say: string, action: CohostAction | null, i: CohostInputs): CohostReply => ({
  say: cleanSay(say),
  action: action && cardOf(action, i) ? action : null,
  source: 'scripted',
})

function whatsWrong(i: CohostInputs): CohostReply {
  const s = i.summary
  const fix = i.insight.fix
  if (fix && canApply({ id: 'fix' }, i)) {
    // a fix with its own button words ("Move the speaker", "Make it cozy") is said as that verb, never "put out the speaker moved"
    const doIt = fix.button ? fix.button.charAt(0).toLowerCase() + fix.button.slice(1) : `put out ${fix.label}`
    // the sentence reads "<problem>; <advice>." and the advice is this fix: said once, as his offer, never twice
    const at = i.insight.sentence.indexOf(';')
    const problem = at < 0 ? i.insight.sentence : `${i.insight.sentence.slice(0, at).trim()}.`
    return reply(`${problem} I can ${doIt} and replay the same night so you can compare. It's a rehearsal, not a crystal ball.`, { id: 'fix' }, i)
  }
  if (s && s.barLine >= LINE_WORTH && canApply({ id: 'add-bar' }, i)) {
    return reply(`The drinks line reaches ${s.barLine} guests by ${clockAt(i, s.minute)} in the rehearsal. A second table across the back lawn splits it; I'll replay the same night to show you the wait before and after.`, { id: 'add-bar' }, i)
  }
  if (s && s.foodLine >= LINE_WORTH && canApply({ id: 'add-food' }, i)) {
    return reply(`The food line reaches ${s.foodLine} guests by ${clockAt(i, s.minute)} in the rehearsal. A second table on the back lawn shares the load; I'll replay the same night to count the plates.`, { id: 'add-food' }, i)
  }
  if (i.yard.speaker === 0 && canApply({ id: 'add-speaker' }, i)) {
    // "Flow looks fine" only when the Flow card names no problem (place is null); otherwise it contradicts the card on screen
    const opener = i.insight.place ? 'Nobody' : 'Flow looks fine, but nobody'
    return reply(`${opener} has a dance floor yet. A speaker on the back lawn gives them one. Gourd vibes only.`, { id: 'add-speaker' }, i)
  }
  if (canApply({ id: 'add-bar' }, i)) {
    return reply(`${i.insight.sentence} If the drinks line grows later, a second table splits it. Want it out now?`, { id: 'add-bar' }, i)
  }
  return reply(`${i.insight.sentence} Nothing I can fix in one tap right now. Let the rehearsal run on and ask me again.`, null, i)
}

function whatToBuy(i: CohostInputs): CohostReply {
  const left = i.budget - i.shopTotal
  if (left < 0) return reply(`Your list is already ${dollars(-left)} over your ${dollars(i.budget)} budget. Trim a look or raise the budget before buying more.`, null, i)
  const open = i.looks.filter((l) => l.id !== i.lookId).sort((a, b) => b.price - a.price)
  const fits = open.find((l) => l.totalAfter <= i.budget)
  if (fits) {
    return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}. ${fits.name} costs about ${dollars(fits.price)} on this house and still leaves ${dollars(i.budget - fits.totalAfter)}.`, { id: 'apply-look', look: fits.id }, i)
  }
  const cheapest = open.at(-1)
  if (!cheapest) return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}, and the look is already on.`, null, i)
  // numbers are honest: no card for a look the money left cannot pay for, only the plain sum
  return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}. The smallest look, ${cheapest.name}, is about ${dollars(cheapest.price)} and would put the list ${dollars(cheapest.totalAfter - i.budget)} over, so I won't add one. Raise the budget in the shop and ask me again.`, null, i)
}

/** what a fuller night adds, in the order Jack offers it */
const PLAN_PRESETS: PresetId[] = ['dj', 'mummy-wrap', 'karaoke', 'photo-booth', 'apple-bobbing', 'dance-off', 'scavenger-hunt', 'movie']
/** where the gaps are worth filling: early, mid-evening, late (party minutes) */
const PLAN_AT = [60, 120, 195, 270]

function planNight(i: CohostInputs): CohostReply {
  const have = new Set(i.events.map((e) => e.preset))
  const pool = PLAN_PRESETS.filter((p) => !have.has(p))
  const picked: { preset: PresetId; at: number }[] = []
  for (const target of PLAN_AT) {
    if (picked.length >= 3) break
    for (const preset of pool) {
      if (picked.some((e) => e.preset === preset)) continue
      // the nearest free 5-minute mark within an hour after the target
      let at = -1
      for (let t = target; t <= target + 60 && at < 0; t += 5) if (fitEvents([...picked, { preset, at: t }], i).length === picked.length + 1) at = t
      if (at >= 0) {
        picked.push({ preset, at })
        break
      }
    }
  }
  if (!picked.length) return reply(`Your timeline has no gaps left worth filling. A full night is a good haunt.`, null, i)
  const list = picked.map((e) => `${EVENT_PRESETS[e.preset].label} at ${clockAt(i, e.at)}`)
  const said = list.length > 1 ? `${list.slice(0, -1).join(', ')} and ${list.at(-1)}` : list[0]
  return reply(`Here's a fuller night: ${said}. Each sits in a gap on your timeline, so nothing you planned moves.`, { id: 'add-events', events: picked }, i)
}

/** which starter a question means, or -1 */
function starterOf(question: string): number {
  const q = question.toLowerCase().replace(/[’']/g, "'")
  const exact = STARTERS.findIndex((s) => s.toLowerCase() === q.trim())
  if (exact >= 0) return exact
  if (/\b(wrong|fix|problem|jam|issue|stuck|line|queue)\b/.test(q)) return 0
  if (/\b(buy|left|budget|spend|shop|afford|money|cost)\b/.test(q)) return 1
  if (/\b(plan|schedule|events?|timeline|games?|activities)\b/.test(q)) return 2
  return -1
}

/** Jack's own questions (the three starters, the nudge's): the script answers these best, at once and off the quota */
export const byHeart = (question: string, nudge: CohostNudge | null): boolean => {
  const q = question.trim().toLowerCase().replace(/[’']/g, "'")
  return STARTERS.some((s) => s.toLowerCase() === q) || (!!nudge && nudge.question.toLowerCase() === q)
}

export function scriptedReply(question: string, i: CohostInputs): CohostReply {
  switch (starterOf(question)) {
    case 0:
      return whatsWrong(i)
    case 1:
      return whatToBuy(i)
    case 2:
      return planNight(i)
    default:
      return reply(`My crystal ball is offline for open questions right now. Try one of mine: ${STARTERS.join(' ')}`, null, i)
  }
}

/** the one line beside Jack's tile: the Flow insight's place when it has a one-tap fix, else nothing */
export function nudgeOf(i: CohostInputs): CohostNudge | null {
  const place = i.insight.place
  if (!i.insight.fix || !place || !canApply({ id: 'fix' }, i)) return null
  const text =
    i.insight.kind === 'loud'
      ? `Psst. The music drowns out the talk by ${place}.`
      : i.insight.kind === 'dark'
        ? `Psst. Nobody talks in ${place}.`
        : // the Flow sentence's own rounded time ("around 9:30 pm"), so the two never name different minutes; a
          // non-breaking space keeps "10:30 pm" together, so "pm." never wraps onto a line of its own
          `Psst. ${cap(place)} jams${i.insight.minute !== null ? ` around ${roughTime(i.insight.minute, i.startMin).replace(' ', '\u00a0')}` : ''}.`
  return { text, ask: 'Want the fix?', question: `How do I fix ${place}?` }
}
