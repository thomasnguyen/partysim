// fitCard with no canvas to measure on: this file installs nothing, so the fallback branch runs.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { cardFontPx, fitCard } from '../../src/trailer/timeline'
import { property } from '../shared/fcConfig'
import { cardArb } from './arbitraries'

describe('fitCard with no document', () => {
  it('has no document in this file', () => {
    expect(typeof document).toBe('undefined')
  })

  property(
    'property: fitCard — with no document it returns at least one line and the kind\'s normal px',
    fc.property(cardArb, fc.integer({ min: 200, max: 3000 }), (card, vw) => {
      const { lines, px } = fitCard(card, vw)
      expect(lines.length, `lines for ${card.kind} at ${vw}`).toBeGreaterThanOrEqual(1)
      expect(px, `px for ${card.kind} at ${vw}`).toBe(cardFontPx(card.kind, vw))
    }),
  )
})
