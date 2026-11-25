// formatClock: the one clock formatter.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { formatClock } from '../../src/sim/clock'
import { property } from '../shared/fcConfig'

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

  property(
    'property: formatClock round-trips a minute of day',
    fc.property(fc.integer({ min: 0, max: 1439 }), (minute) => {
      expect(readClock(formatClock(minute))).toBe(minute)
    }),
  )

  property(
    'property: formatClock is periodic in whole days',
    // quarter minutes keep n + 1440 * days exact in a double, so a failure is the clock's and not float addition's
    fc.property(fc.integer({ min: -4_000_000, max: 4_000_000 }), fc.integer({ min: -1000, max: 1000 }), (quarters, days) => {
      const n = quarters / 4
      expect(formatClock(n + 1440 * days), `${n} + ${days} days`).toBe(formatClock(n))
    }),
  )

  it('is periodic for a minute that is not a quarter too (the property draws quarters only)', () => {
    expect(formatClock(0.3 + 1440)).toBe(formatClock(0.3))
    expect(formatClock(0.3 - 1440 * 7)).toBe(formatClock(0.3))
    expect(formatClock(1439.6 + 1440 * 3)).toBe(formatClock(1439.6))
  })

  property(
    'property: formatClock drops the minutes and the suffix exactly when asked',
    fc.property(
      fc.integer({ min: 0, max: 1439 }),
      fc.constantFrom('always', 'nonzero', undefined),
      fc.constantFrom(true, false, undefined),
      (minute, minutes, suffix) => {
        // the default text is "H:MM am"; the options may only take parts off it, and independently of each other
        const [time, ampm] = formatClock(minute).split(' ')
        const [h, mm] = time.split(':')
        const hasMinutes = !(minutes === 'nonzero' && mm === '00')
        const hasSuffix = suffix !== false
        expect(formatClock(minute, { minutes, suffix })).toBe((hasMinutes ? `${h}:${mm}` : h) + (hasSuffix ? ` ${ampm}` : ''))
      },
    ),
  )
})
