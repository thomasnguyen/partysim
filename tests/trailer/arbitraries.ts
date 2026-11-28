// The generators for the trailer tests: what buildCards is given, the names a guest may be invited under, and a Card.
// They stay in this folder (Requirement 16.2). All content is invented.
import * as fc from 'fast-check'
import type { Card, CardKind, CardSource, LineRole } from '../../src/trailer/timeline'
import type { EventKind, EventStyle, IconId, PartyEvent, PlaceId } from '../../src/sim/types'

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** a party date as the app stores it, or none, or text that is not a date at all; days past the month's end roll over */
const date = fc.oneof(
  { weight: 6, arbitrary: fc.tuple(fc.integer({ min: 2000, max: 2100 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 31 })).map(([y, m, d]) => `${y}-${pad2(m)}-${pad2(d)}`) },
  { weight: 1, arbitrary: fc.constantFrom<string | undefined>(undefined, '', 'Halloween', '2026-10', '10/31/2026') },
)

/** a start minute of the day, or none (then the default of 8 pm stands) */
const startMin = fc.option(fc.integer({ min: 0, max: 1800 }), { nil: undefined })

const EVENT_KINDS: EventKind[] = ['costume', 'game', 'toast', 'scare', 'last-call']
const STYLES: EventStyle[] = ['stage', 'table', 'bar', 'reaper', 'circle', 'dj', 'none']
const PLACE_IDS: PlaceId[] = ['auto', 'patio', 'tables', 'bar', 'living', 'kitchen', 'front', 'back', 'reaper', 'pin']
const ICON_IDS: IconId[] = ['mask', 'cup', 'ghost', 'bell', 'pumpkin', 'music', 'camera']

/** labels that are empty, blank, name their own time, or are plain words */
const label = fc.oneof(
  fc.constantFrom('', '   ', 'Midnight toast', 'Toast at 12', 'Costume contest', 'Beer pong', 'Reaper wakes', 'Last call'),
  fc.string({ maxLength: 18 }),
)

const event: fc.Arbitrary<PartyEvent> = fc.record({
  id: fc.string({ minLength: 1, maxLength: 6 }),
  kind: fc.constantFrom(...EVENT_KINDS),
  label,
  icon: fc.constantFrom(...ICON_IDS),
  at: fc.integer({ min: 0, max: 360 }),
  duration: fc.integer({ min: 5, max: 90 }),
  style: fc.constantFrom(...STYLES),
  share: fc.constantFrom(0.25, 0.5, 1),
  fun: fc.constantFrom(0, 1, 2),
  place: fc.constantFrom(...PLACE_IDS),
})

const events = fc.array(event, { maxLength: 8 })

/** a string that is missing, empty, only whitespace of every kind, or anything else a host might type as a name */
const WHITESPACE = [' ', '  ', '\t', '\n', '\u00a0', '\u2003', ' \t \n']
const anyTo = fc.oneof(
  fc.constantFrom<string | undefined>(undefined, '', ...WHITESPACE),
  fc.array(fc.constantFrom(...WHITESPACE), { minLength: 1, maxLength: 6 }).map((parts) => parts.join('')),
  fc.string({ maxLength: 24 }),
  fc.tuple(fc.constantFrom(...WHITESPACE, ''), fc.stringMatching(/^[A-Za-z]{1,10}$/), fc.constantFrom(...WHITESPACE, ''), fc.string({ maxLength: 8 })).map((t) => t.join('')),
)

/** everything buildCards reads; `to` is any of the above */
export const cardSource: fc.Arbitrary<CardSource> = fc.record({ date, startMin, events, to: anyTo })

/** a party date for the properties that build a name card by hand */
export const dateArb = date

const ASCII = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.split('')
const MARKS = ['-', "'"]
const DIACRITICS = 'éèêëáàâäãåíìîïóòôöõúùûüñçøæœßğşıłžčřýÿÅÉÖÜ'.split('')
// a sample of non-Latin scripts: Cyrillic, Greek, Hebrew, Arabic, Devanagari, Thai, Hangul, Hiragana, CJK
const NON_LATIN = 'МирабельΑλέξιοςΩמיכלנועהمريمنورकविताअनिलสมชายจิตรมินジュン桜花山川'.split('')

const letter = fc.oneof(
  { weight: 8, arbitrary: fc.constantFrom(...ASCII) },
  { weight: 2, arbitrary: fc.constantFrom(...MARKS) },
  { weight: 2, arbitrary: fc.constantFrom(...DIACRITICS) },
  { weight: 2, arbitrary: fc.constantFrom(...NON_LATIN) },
)

/**
 * The Name_Generator: 1 to 40 characters with at least one that is not a space, from ASCII letters, spaces, hyphens,
 * apostrophes, diacritics and a sample of non-Latin scripts. Half the draws have no space, so a long single word (the
 * one the name card is built from) is common.
 */
export const nameArb: fc.Arbitrary<string> = fc
  .oneof(
    fc.array(fc.oneof({ weight: 9, arbitrary: letter }, { weight: 1, arbitrary: fc.constant(' ') }), { minLength: 1, maxLength: 40 }),
    fc.array(letter, { minLength: 1, maxLength: 40 }),
    // fast-check draws short strings first; this keeps long single words (the ones that shrink and hyphenate) common
    fc.array(letter, { minLength: 22, maxLength: 40 }),
  )
  .map((cs) => cs.join(''))
  .filter((s) => s.trim() !== '')

const KINDS: CardKind[] = ['big', 'hot', 'info', 'last']
const ROLES: LineRole[] = ['eyebrow', 'main', 'sub']

/** any Card: any kind, with or without explicit lines (and roles, one per line) and a size, any text */
export const cardArb: fc.Arbitrary<Card> = fc
  .record({
    id: fc.string({ minLength: 1, maxLength: 6 }),
    kind: fc.constantFrom(...KINDS),
    text: fc.string({ maxLength: 40 }),
    at: fc.integer({ min: 0, max: 20 }),
    dur: fc.integer({ min: 1, max: 5 }),
    y: fc.constantFrom(0.235, 0.365, 0.5, 0.71),
    lines: fc.option(fc.array(fc.string({ maxLength: 30 }), { minLength: 1, maxLength: 4 }), { nil: undefined }),
    rolePick: fc.array(fc.constantFrom(...ROLES), { minLength: 4, maxLength: 4 }),
    withRoles: fc.boolean(),
    size: fc.option(fc.constantFrom(0.5, 0.82, 1, 1.2), { nil: undefined }),
  })
  .map(({ rolePick, withRoles, lines, ...rest }): Card => ({ ...rest, ...(lines ? { lines } : {}), ...(lines && withRoles ? { roles: rolePick.slice(0, lines.length) } : {}) }))
