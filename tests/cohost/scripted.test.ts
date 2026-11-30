// scriptedReply and nudgeOf: Jack's fallback words, said from the night's own numbers.
import { describe, expect, it } from 'vitest'
import { scriptedReply } from '../../src/cohost/scripted'
import type { CohostInputs } from '../../src/cohost/types'
import { NIGHTS } from './arbitraries'

/** the drinks line on the default house: the Flow sentence names the fix, and the fix is a second drinks table */
const drinks: CohostInputs = {
  ...NIGHTS[0],
  insight: {
    ...NIGHTS[0].insight,
    sentence: 'The drinks line runs long around 9:30 pm; set out a second drinks table.',
    place: 'the drinks line',
    minute: 90,
    fix: { id: 'add-bar', label: 'a second drinks table' },
  },
}

describe("What's wrong with my night?", () => {
  it('offers the fix once, not once in the sentence and again in the offer', () => {
    const r = scriptedReply("What's wrong with my night?", drinks)
    expect(r.action).toEqual({ id: 'fix' })
    expect(r.say.match(/second drinks table/g)).toHaveLength(1)
    expect(r.say).toMatch(/^The drinks line runs long around 9:30 pm\. I can put out a second drinks table/)
  })

  it('keeps a sentence with no advice whole', () => {
    const r = scriptedReply("What's wrong with my night?", NIGHTS[0])
    expect(r.say.startsWith('The drinks line runs long around 9:30 pm. I can put out path lights')).toBe(true)
  })
})
