// formatClock: the one clock formatter.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { formatClock } from '../../src/sim/clock'
import { assertProperty } from '../shared/fcConfig'

const CLOCK_TEXT = /^(\d{1,2}):(\d{2}) (am|pm)$/

/** "H:MM am" -> minute of day, or null when the text is not of that form */
const readClock = (text: string): number | null => {
  const m = CLOCK_TEXT.exec(text)
  if (!m) return null
  const h = Number(m[1])
  if (h < 1 || h > 12) return null
  return ((h % 12) + (m[3] === 'pm' ? 12 : 0)) * 60 + Number(m[2])
}

describe('formatClock', () => {
  it('writes midnight as 12:00 am', () => {
    expect(formatClock(0)).toBe('12:00 am')
  })

  it('writes noon as 12:00 pm', () => {
    expect(formatClock(720)).toBe('12:00 pm')
  })

  it('property: formatClock round-trips a minute of day', () => {
    assertProperty(
      'property: formatClock round-trips a minute of day',
      fc.property(fc.integer({ min: 0, max: 1439 }), (minute) => {
        expect(readClock(formatClock(minute))).toBe(minute)
      }),
    )
  })
})
