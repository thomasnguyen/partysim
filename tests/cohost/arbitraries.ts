// Raw replies for Jack's checker: arbitrary JSON, replies shaped like a model's answer, and a fixed set of invented nights.
// Every name and sentence here is invented.
import * as fc from 'fast-check'
import type { CohostInputs } from '../../src/cohost/types'
import { LOOKS } from '../../src/shop/looks'
import { EVENT_PRESETS, PRESET_IDS } from '../../src/sim/types'

/** bits of text a model leaves in a string: words, tags, markdown, line breaks, an unclosed `<` */
const WORDS = ['the', 'drinks', 'line', 'runs', 'long', 'around', 'back', 'lawn', 'Marlow', 'lantern', 'porch', 'cellar', 'again', '9:30', 'pm', '11pm', '10:15 pm']
const MARKUP = ['<b>', '</b>', '<i>', '<script>alert(1)</script>', '<br/>', '<a href="x">', '</a>', '<', '>', '<<b>b>', '<b', '*', '**', '_', '__', '`', '```', '#', '## ']
const SPACES = [' ', '  ', '\n', '\t', '\r\n']

/** a string with markup and markdown in it, from empty to well past 60 words */
export const markupText: fc.Arbitrary<string> = fc
  .array(fc.oneof({ weight: 6, arbitrary: fc.constantFrom(...WORDS) }, { weight: 3, arbitrary: fc.constantFrom(...MARKUP) }, { weight: 3, arbitrary: fc.constantFrom(...SPACES) }), { maxLength: 130 })
  .map((parts) => parts.join(''))

/** a long run of plain words, so the 60-word cut is reached often */
export const longText: fc.Arbitrary<string> = fc.array(fc.constantFrom(...WORDS, 'Ozzie.', 'Where?', 'Fine!'), { minLength: 55, maxLength: 130 }).map((w) => w.join(' '))

const anyString = fc.oneof(markupText, fc.string({ maxLength: 20 }), fc.constantFrom('', ' ', '<>', '*', '__proto__', 'constructor'))

/** any JSON value, nested, with markup in the strings */
export const jsonValue: fc.Arbitrary<unknown> = fc.letrec<{ value: unknown }>((tie) => ({
  value: fc.oneof(
    { weight: 2, arbitrary: fc.constant(null) },
    { weight: 2, arbitrary: fc.boolean() },
    { weight: 2, arbitrary: fc.double({ noNaN: true, noDefaultInfinity: true }) },
    { weight: 4, arbitrary: anyString },
    { weight: 2, arbitrary: fc.array(tie('value'), { maxLength: 4 }) },
    { weight: 3, arbitrary: fc.dictionary(fc.constantFrom('say', 'action', 'id', 'look', 'events', 'preset', 'at', 'x', '__proto__'), tie('value'), { maxKeys: 5 }) },
  ),
})).value

/** an `at` as the model writes it: a number, a clock, minutes after the start, or nonsense */
const rawAt: fc.Arbitrary<unknown> = fc.oneof(
  fc.integer({ min: -60, max: 500 }),
  fc.double({ noNaN: true, noDefaultInfinity: true }),
  fc.constantFrom('9:30 pm', '9 pm', '21:30', '11pm', '12 am', '12:00 am', '+90', '45', '10:15 PM', '25:00', '9:75 pm', 'soon', '', ' 8:05 pm '),
  jsonValue,
)

const rawPreset: fc.Arbitrary<unknown> = fc.oneof({ weight: 6, arbitrary: fc.constantFrom(...PRESET_IDS) }, { weight: 2, arbitrary: fc.constantFrom('', 'Karaoke', 'nope', '__proto__', 'toString') }, { weight: 1, arbitrary: jsonValue })

const rawEvent: fc.Arbitrary<unknown> = fc.oneof({ weight: 6, arbitrary: fc.record({ preset: rawPreset, at: rawAt }) }, { weight: 1, arbitrary: jsonValue })

/** the six ids the checker accepts, in the cases and padding it forgives */
const SIX = ['fix', 'add-bar', 'add-food', 'add-speaker', 'apply-look', 'add-events'] as const
const sixId = fc.tuple(fc.constantFrom(...SIX), fc.constantFrom('', ' '), fc.boolean()).map(([id, pad, upper]) => `${pad}${upper ? id.toUpperCase() : id}${pad}`)

/** ids that are none of the six however they are trimmed and cased */
const otherId: fc.Arbitrary<string> = fc.oneof(fc.constantFrom('', 'delete-house', 'add-bars', 'apply_look', 'addevents', 'fix it', 'toString', '__proto__', 'move-speaker'), fc.string({ maxLength: 12 })).filter((s) => !(SIX as readonly string[]).includes(s.trim().toLowerCase()))

const rawLook: fc.Arbitrary<unknown> = fc.oneof(fc.constantFrom(...LOOKS.map((l) => l.id)), fc.constantFrom('', 'haunted-mansion', 'toString'), jsonValue)

/** a raw `action`: one of the six with a good or bad payload, another id, a bare id string, or any JSON */
const rawAction: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 5, arbitrary: fc.record({ id: sixId, look: rawLook, events: fc.oneof(fc.array(rawEvent, { maxLength: 9 }), jsonValue) }, { requiredKeys: ['id'] }) },
  { weight: 2, arbitrary: fc.record({ id: otherId, look: rawLook, events: fc.array(rawEvent, { maxLength: 3 }) }, { requiredKeys: ['id'] }) },
  { weight: 1, arbitrary: sixId },
  { weight: 1, arbitrary: otherId },
  { weight: 2, arbitrary: jsonValue },
)

/** a reply as the backend sends it: `say` and `action`, either of them possibly missing or the wrong type */
export const rawReply: fc.Arbitrary<unknown> = fc.oneof(
  { weight: 6, arbitrary: fc.record({ say: fc.oneof(markupText, longText, jsonValue), action: rawAction }, { requiredKeys: [] }) },
  { weight: 1, arbitrary: jsonValue },
)

/**
 * sentences that offer nothing: none holds a word the checker reads as an offer, and none is a refusal. The last five
 * still name what an offer would (a speaker, a second bar, a second food table, a preset with a time), so only the
 * offer-word gate in `inferAction` keeps them from becoming a button.
 */
const quietSay: fc.Arbitrary<string> = fc.constantFrom(
  'The drinks line runs long around 9:30 pm.',
  'The cellar stairs stay quiet all night.',
  'Guests gather in the lantern hall after dark.',
  'The porch is the loudest spot at 10 pm.',
  '<b>The back lawn is wide open.</b>',
  'Marlow says **hello** from the sewing room.',
  'The speaker is loud at 9:30 pm.',
  'The second bar is busy.',
  'The second food table is nearly empty.',
  'Karaoke is on at 9:30 pm.',
  'The drinks table is where the line starts.',
)

/** an unknown id with a payload that would otherwise pass, beside a sentence that offers nothing */
export const noActionReply: fc.Arbitrary<{ say: string; action: unknown }> = fc.record({
  say: quietSay,
  action: fc.oneof(otherId, fc.record({ id: otherId, look: fc.constantFrom(...LOOKS.map((l) => l.id)), events: fc.array(fc.record({ preset: fc.constantFrom(...PRESET_IDS), at: rawAt }), { maxLength: 3 }) }, { requiredKeys: ['id'] }), fc.constantFrom(null, 42, true, [], {})),
})

/** sentences that offer something and name a time, so the checker may build an action and move the time; some run to the 60-word cut */
const offerSay: fc.Arbitrary<string> = fc
  .tuple(
    fc.constantFrom('Let me put', "I'll add", 'How about', 'Try', 'I can set up'),
    fc.constantFrom(...PRESET_IDS.filter((p) => p !== 'custom').map((p) => EVENT_PRESETS[p].label)),
    fc.constantFrom('at 9:30 pm', 'at 11pm', 'at 11:00 pm', 'at 8 pm', 'at 1 am', 'at 12 am', 'at 10:07 pm'),
    fc.constantFrom('', ' and the line shrinks', ' right after the second drinks table'),
    fc.oneof(fc.constant(0), fc.integer({ min: 40, max: 66 })),
  )
  .map(([lead, label, when, tail, filler]) => `${lead} ${label.toLowerCase()} ${when}${tail}.${' lantern'.repeat(filler)}`)

/** a reply written the way the model writes it: an offer in its words, with or without an action */
export const offerReply: fc.Arbitrary<unknown> = fc.record({ say: offerSay, action: fc.oneof(rawAction, fc.constant(null)) }, { requiredKeys: ['say'] })

const baseInput: CohostInputs = {
  rooms: ['Living room', 'Kitchen', 'Lantern hall'],
  target: 30,
  startMin: 20 * 60,
  lengthMin: 360,
  minute: 90,
  events: [],
  summary: null,
  insight: { kind: 'jam', sentence: 'The drinks line runs long around 9:30 pm.', place: 'the drinks table', minute: 90, fix: { id: 'pathlights', label: 'path lights' }, replaying: false },
  yard: { speaker: 0, bar: 0, food: 0, pathlights: 0, fogmachine: 0 },
  lookId: null,
  budget: 400,
  shopTotal: 120,
  looks: LOOKS.map((l, n) => ({ id: l.id, name: l.name, line: l.line, price: 60 + n * 90, totalAfter: 180 + n * 90 })),
}

/** a fixed set of invented nights: an open one, one with everything already out, a full timeline, a bare one, and one with an event on each hour so asked-for times slide */
export const NIGHTS: readonly CohostInputs[] = [
  baseInput,
  {
    ...baseInput,
    startMin: 18 * 60,
    yard: { speaker: 4, bar: 1, food: 2, pathlights: 1, fogmachine: 1 },
    lookId: 'graveyard',
    events: [{ at: 60, duration: 30, label: 'Karaoke', preset: 'karaoke' }],
    insight: { ...baseInput.insight, replaying: true },
  },
  { ...baseInput, startMin: 21 * 60, lengthMin: 240, events: [{ at: 0, duration: 240, label: 'Scary movie', preset: 'movie' }] },
  { ...baseInput, rooms: [], target: 0, startMin: 0, lengthMin: 60, minute: 0, looks: [], insight: { ...baseInput.insight, place: null, fix: null } },
  {
    ...baseInput,
    events: [0, 90, 180, 240, 300].map((at) => ({ at, duration: 30, label: 'Scary movie', preset: 'movie' as const })),
  },
]
