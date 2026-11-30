// scriptedReply and nudgeOf: Jack's fallback words, said from the night's own numbers.
import { describe, expect, it } from 'vitest'
import { nudgeOf, scriptedReply } from '../../src/cohost/scripted'
import { roughTime } from '../../src/insight/analyze'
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

describe('the nudge', () => {
  const at = (minute: number): CohostInputs => ({
    ...drinks,
    insight: { ...drinks.insight, minute, sentence: `The drinks line runs long around ${roughTime(minute, drinks.startMin)}; set out a second drinks table.` },
  })
  /** the time a line names, with its non-breaking space made plain */
  const timeIn = (s: string) => /around (\d{1,2}(?::\d\d)? [ap]m)/.exec(s.replace(/\u00a0/g, ' '))?.[1]

  it('names the same time as the Flow sentence, rounded the same way', () => {
    for (const minute of [49, 51, 55, 59, 60, 74, 88, 90, 97, 135, 223]) {
      const i = at(minute)
      const n = nudgeOf(i)
      expect(n).not.toBeNull()
      expect(timeIn(n?.text ?? '')).toBe(timeIn(i.insight.sentence))
    }
  })

  it('rounds 8:49 pm to 8:45 pm and 8:55 pm to 9 pm, as the sentence does, instead of saying the raw minute', () => {
    expect(nudgeOf(at(49))?.text).toBe('Psst. The drinks line jams around 8:45\u00a0pm.')
    expect(nudgeOf(at(55))?.text).toBe('Psst. The drinks line jams around 9\u00a0pm.')
  })
})
