// buildCards, activeCards and TRAILER_TOTAL: the trailer's schedule.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { TRAILER_TOTAL, buildCards, type Card, type CardSource } from '../../src/trailer/timeline'
import { knownBug, property } from '../shared/fcConfig'
import { cardSource } from './arbitraries'

const hasName = (s: CardSource): boolean => (s.to ?? '').trim() !== ''
const end = (c: Card): number => c.at + c.dur
/** two cards overlap when each starts before the other ends; touching is not overlapping */
const overlap = (a: Card, b: Card): boolean => a.at < end(b) && b.at < end(a)

describe('TRAILER_TOTAL', () => {
  it('is 22 seconds', () => {
    expect(TRAILER_TOTAL).toBe(22)
  })
})

describe('buildCards: the schedule', () => {
  property(
    'property: buildCards — every card starts at or after 0 and ends by TRAILER_TOTAL, a held card at TRAILER_TOTAL + 1',
    fc.property(cardSource, (src) => {
      for (const c of buildCards(src)) {
        expect(c.at, `${c.id} starts`).toBeGreaterThanOrEqual(0)
        if (c.hold) expect(end(c), `${c.id} is held to the end`).toBeCloseTo(TRAILER_TOTAL + 1, 9)
        else expect(end(c), `${c.id} ends`).toBeLessThanOrEqual(TRAILER_TOTAL)
      }
    }),
  )

  property(
    'property: buildCards — cards at the same height never overlap, and the only cards that overlap are tag and rsvp',
    fc.property(cardSource, (src) => {
      const cards = buildCards(src)
      for (let i = 0; i < cards.length; i++) {
        for (let j = i + 1; j < cards.length; j++) {
          const [a, b] = [cards[i], cards[j]]
          if (!overlap(a, b)) continue
          const pair = [a.id, b.id].sort().join('+')
          expect(pair, `${a.id} (${a.at}-${end(a)}) and ${b.id} (${b.at}-${end(b)}) overlap in time`).toBe('rsvp+tag')
          expect(a.hold && b.hold, 'both overlapping cards are held').toBe(true)
          expect(a.y, `${a.id} and ${b.id} overlap at the same height`).not.toBe(b.y)
        }
      }
    }),
  )
})

describe('buildCards: the name card', () => {
  property(
    'property: buildCards — a real name gets one hot name card that opens with its first word, after the events card',
    fc.property(cardSource.filter(hasName), (src) => {
      const to = src.to ?? ''
      const names = buildCards(src).filter((c) => c.id === 'name')
      expect(names.length, 'name cards').toBe(1)
      const [name] = names
      expect(name.kind).toBe('hot')
      const word = to.trim().split(/\s+/)[0]
      expect(name.text.startsWith(`${word.toLocaleUpperCase()}.`), `"${name.text}" opens with "${word.toLocaleUpperCase()}."`).toBe(true)
      const events = buildCards(src).find((c) => c.id === 'events')
      if (events) expect(end(events), 'the events card ends before the name card starts').toBeLessThanOrEqual(name.at)
    }),
  )

  const BLANK_BUG = 'a blank "to" built a name card'
  const noNameCard = (src: CardSource): void => {
    const cards = buildCards(src)
    expect(
      cards.some((c) => c.id === 'name'),
      `${BLANK_BUG}: to=${JSON.stringify(src.to)} gave "${cards.find((c) => c.id === 'name')?.text}"`,
    ).toBe(false)
    expect(cards, `to=${JSON.stringify(src.to)} should give the same cards as no to`).toEqual(buildCards({ ...src, to: undefined }))
  }

  knownBug(
    'task 7.1',
    BLANK_BUG,
    'property: buildCards — a missing, empty or blank to builds no name card and the same cards as no to',
    fc.property(cardSource.filter((s) => !hasName(s)), noNameCard),
  )

  knownBug('task 7.1', BLANK_BUG, 'a single space as to builds no name card (named example)', fc.property(fc.constant({ date: '2026-10-31', startMin: 1200, to: ' ' }), noNameCard), 1)
})
