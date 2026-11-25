// parseReply and cleanSay: Jack's model reply, checked against the night before a button is shown.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { canApply, EVENTS_MAX } from '../../src/cohost/cards'
import { cleanSay, parseReply } from '../../src/cohost/validate'
import { LOOKS } from '../../src/shop/looks'
import { EVENT_PRESETS } from '../../src/sim/types'
import { knownBug, property } from '../shared/fcConfig'
import { jsonValue, longText, markupText, NIGHTS, noActionReply, offerReply, rawReply } from './arbitraries'

const SIX = ['fix', 'add-bar', 'add-food', 'add-speaker', 'apply-look', 'add-events']
const night = fc.constantFrom(...NIGHTS)
const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length

/** why a string is not plain text of at most 60 words on one line, or null when it is */
function notPlain(s: string): string | null {
  if (/<[^>]*>/.test(s)) return `holds a tag: ${JSON.stringify(s)}`
  if (/[*_`#]/.test(s)) return `holds markdown: ${JSON.stringify(s)}`
  if (/[\n\r\t]|\s\s/.test(s)) return `is not one line of single spaces: ${JSON.stringify(s)}`
  if (wordCount(s) > 60) return `has ${wordCount(s)} words: ${JSON.stringify(s)}`
  return null
}

describe('cleanSay', () => {
  it('strips tags and markdown and ends a sentence', () => {
    expect(cleanSay('<b>the drinks line</b> runs **long** around `9:30 pm`')).toBe('The drinks line runs long around 9:30 pm.')
  })

  it('returns an empty string for anything that is not a string', () => {
    for (const v of [undefined, null, 7, true, [], ['a'], { say: 'hi' }]) expect(cleanSay(v)).toBe('')
  })

  it('keeps exactly 60 words and cuts 61 to 60', () => {
    const words = (n: number) => Array.from({ length: n }, (_, k) => `w${k}`).join(' ')
    expect(wordCount(cleanSay(words(60)))).toBe(60)
    expect(wordCount(cleanSay(words(61)))).toBe(60)
  })

  property(
    'property: cleanSay returns plain text of at most 60 words for any value',
    fc.property(fc.oneof(markupText, longText, jsonValue), (v) => {
      const out = cleanSay(v)
      expect(typeof out).toBe('string')
      expect(notPlain(out) ?? 'plain').toBe('plain')
    }),
  )
})

describe('parseReply', () => {
  const quiet = NIGHTS[0]

  it('reads a model reply with an action', () => {
    const r = parseReply({ say: 'A second drinks table will help.', action: { id: 'add-bar' } }, quiet)
    expect(r).toEqual({ say: 'A second drinks table will help.', action: { id: 'add-bar' }, source: 'model' })
  })

  it('forgives a padded, upper-case id and a bare id string', () => {
    expect(parseReply({ say: 'Here you go.', action: { id: ' ADD-FOOD ' } }, quiet)?.action).toEqual({ id: 'add-food' })
    expect(parseReply({ say: 'Here you go.', action: 'add-speaker' }, quiet)?.action).toEqual({ id: 'add-speaker' })
  })

  it('returns null for a reply that is not an object or has no words', () => {
    for (const raw of [null, undefined, 'say', 3, [], [{ say: 'hi' }], {}, { say: '' }, { say: '<br/>' }, { say: 4 }]) expect(parseReply(raw, quiet)).toBeNull()
  })

  it('drops an action that cannot apply to this night', () => {
    const busy = NIGHTS[1]
    expect(parseReply({ say: 'Fine.', action: { id: 'add-bar' } }, busy)?.action).toBeNull()
    expect(parseReply({ say: 'Fine.', action: { id: 'apply-look', look: 'graveyard' } }, busy)?.action).toBeNull()
    expect(parseReply({ say: 'Fine.', action: { id: 'fix' } }, busy)?.action).toBeNull()
  })

  it('drops an apply-look with an unknown look and an add-events with no known preset', () => {
    expect(parseReply({ say: 'Fine.', action: { id: 'apply-look', look: 'haunted-mansion' } }, quiet)?.action).toBeNull()
    expect(parseReply({ say: 'Fine.', action: { id: 'add-events', events: [{ preset: 'tea-party', at: '9 pm' }, { preset: 'custom', at: '9 pm' }] } }, quiet)?.action).toBeNull()
  })

  it('moves an event to the time the card shows and says so in the sentence', () => {
    const r = parseReply({ say: 'Karaoke at 7:15 pm is next.', action: { id: 'add-events', events: [{ preset: 'karaoke', at: '7:15 pm' }] } }, NIGHTS[1])
    // that night starts at 6 pm with karaoke on from 7 to 7:30 pm, so 7:15 slides to the first free slot
    expect(r?.action).toEqual({ id: 'add-events', events: [{ preset: 'karaoke', at: 90 }] })
    expect(r?.say).toBe('Karaoke at 7:30 pm is next.')
  })

  it('returns null when reading the reply throws', () => {
    // no JSON value can throw here; a getter that does is the only way into the catch
    const hostile = { get say(): string { throw new Error('boom') } }
    expect(parseReply(hostile, quiet)).toBeNull()
  })

  it('offers nothing after a refusal, even with an action', () => {
    expect(parseReply({ say: 'I cannot tell that from the rehearsal.', action: { id: 'add-bar' } }, quiet)?.action).toBeNull()
  })

  property(
    'property: parseReply never throws and returns null or plain text of at most 60 words',
    fc.property(fc.oneof(rawReply, jsonValue), night, (raw, i) => {
      const r = parseReply(raw, i)
      if (r === null) return
      expect(r.source).toBe('model')
      expect(notPlain(r.say) ?? 'plain').toBe('plain')
    }),
  )

  // Rewriting a moved time "7:15pm" as "7:30 pm" turns one word into two after cleanSay has cut at 60 words.
  // There is no fix task in the spec for it yet; the fix is in src/cohost/validate.ts (cut after the rewrite).
  knownBug(
    'a task fixes the moved-time rewrite in src/cohost/validate.ts',
    'has 61 words',
    'property: parseReply keeps an offer with a moved time to at most 60 words',
    fc.property(offerReply, night, (raw, i) => {
      const r = parseReply(raw, i)
      if (r === null) return
      expect(notPlain(r.say) ?? 'plain').toBe('plain')
    }),
    400,
  )

  knownBug(
    'a task fixes the moved-time rewrite in src/cohost/validate.ts',
    'has 61 words',
    'a 60-word say stays 60 words when "7:15pm" is rewritten as "7:30 pm"',
    fc.property(fc.constant(Array.from({ length: 56 }, () => 'word').join(' ')), (filler) => {
      const raw = { say: `Let me put karaoke at 7:15pm ${filler} now.`, action: { id: 'add-events', events: [{ preset: 'karaoke', at: '7:15pm' }] } }
      expect(notPlain(parseReply(raw, NIGHTS[1])?.say ?? '') ?? 'plain').toBe('plain')
    }),
    1,
  )

  property(
    "property: parseReply's action is one of the six, with a known look and known presets",
    fc.property(fc.oneof(rawReply, offerReply), night, (raw, i) => {
      const a = parseReply(raw, i)?.action
      if (!a) return
      expect(SIX).toContain(a.id)
      expect(canApply(a, i)).toBe(true)
      if (a.id === 'apply-look') expect(LOOKS.map((l) => l.id)).toContain(a.look)
      if (a.id === 'add-events') {
        expect(a.events.length).toBeGreaterThan(0)
        expect(a.events.length).toBeLessThanOrEqual(EVENTS_MAX)
        for (const e of a.events) expect(Object.keys(EVENT_PRESETS)).toContain(e.preset)
      }
    }),
  )

  property(
    'property: parseReply returns no action for an unknown id beside a sentence that offers nothing',
    fc.property(noActionReply, night, (raw, i) => {
      const r = parseReply(raw, i)
      expect(r).not.toBeNull()
      expect(r?.action).toBeNull()
    }),
  )
})
