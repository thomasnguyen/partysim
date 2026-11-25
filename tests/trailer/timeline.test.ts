// buildCards, activeCards and TRAILER_TOTAL: the trailer's schedule.
import { describe, expect, it } from 'vitest'
import { TRAILER_TOTAL } from '../../src/trailer/timeline'

describe('TRAILER_TOTAL', () => {
  it('is 22 seconds', () => {
    expect(TRAILER_TOTAL).toBe(22)
  })
})
