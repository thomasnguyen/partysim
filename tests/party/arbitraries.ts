// Generators for the contest tests: entries, votes, devices and the crown setting, all invented.
import * as fc from 'fast-check'
import type { ContestVote, Entry } from '../../src/party/contest'

const NAMES = ['Mabel', 'Ozzie', 'Juniper', 'Rufus', 'Petra', 'Wendell', 'Clementine', 'Basil'] as const
const COSTUMES = ['Haunted lighthouse', 'A very tired vampire', 'The Moth Queen', 'Swamp thing, formal', 'The last pumpkin'] as const

/** a tiny stand-in for a contest photo; the contest only ever passes it along */
const PHOTO = 'data:image/png;base64,iVBORw0KGgo='

/** the entries a contest can hold: a few, each by a different guest, so a leader's name names one entry */
export const contestEntries: fc.Arbitrary<Entry[]> = fc
  .uniqueArray(fc.constantFrom(...NAMES), { minLength: 0, maxLength: 6 })
  .chain((names) =>
    fc.tuple(...names.map(() => fc.record({ costume: fc.constantFrom(...COSTUMES), photo: fc.option(fc.constant(PHOTO), { nil: undefined }) }))).map((rest) =>
      names.map((by, i): Entry => {
        const { costume, photo } = rest[i]
        return { id: `entry-${i}`, at: `2026-10-31T20:0${i}:00.000Z`, by, costume, device: `device-${i}`, ...(photo ? { photo } : {}) }
      }),
    ),
  )

/** a poll's vote: it shares the `votes` collection with the contest's, and never has a `kind` */
export type PollVote = { by: string; pollId: string; option: number; device: string }

/** how many votes land on each entry slot, and how many land on an entry that is not there (a withdrawn one) */
export interface VotePlan {
  /** entry slot, wrapped; the vote names `entry-<slot % entries>`, or a ghost when there are no entries */
  onEntry: number[]
  /** votes for entry ids nobody entered */
  onGhost: number
  /** poll votes in the same collection: a `pollId`, no `kind` */
  polls: number
}

export const votePlan: fc.Arbitrary<VotePlan> = fc.record({
  onEntry: fc.array(fc.integer({ min: 0, max: 99 }), { minLength: 0, maxLength: 24 }),
  onGhost: fc.integer({ min: 0, max: 4 }),
  polls: fc.integer({ min: 0, max: 4 }),
})

/** the contest votes and the poll votes a plan draws, in that order, as the `votes` collection holds them */
export function votesOf(entries: readonly Entry[], plan: VotePlan): { contest: ContestVote[]; polls: PollVote[] } {
  const contest: ContestVote[] = []
  let n = 0
  const cast = (entryId: string) => {
    contest.push({ id: `vote-${n}`, at: '2026-10-31T21:00:00.000Z', by: NAMES[n % NAMES.length], kind: 'contest', entryId, device: `voter-${n}` })
    n++
  }
  if (entries.length) for (const slot of plan.onEntry) cast(entries[slot % entries.length].id)
  for (let i = 0; i < plan.onGhost; i++) cast(`ghost-${i}`)
  const polls: PollVote[] = []
  for (let i = 0; i < plan.polls; i++) polls.push({ by: NAMES[i % NAMES.length], pollId: `poll-${i}`, option: i % 2, device: 'voter-0' })
  return { contest, polls }
}
/** the crown switch's stored value: never set, on, off, or something else (anything but '0' is on) */
export const crownPref: fc.Arbitrary<string | undefined> = fc.constantFrom<string | undefined>(undefined, '1', '0', 'yes')

/** one `vote` call: which entry, as a small id pool, and the voter's name */
export const voteCall = fc.record({ entryId: fc.constantFrom('entry-0', 'entry-1', 'entry-2', 'entry-3'), by: fc.constantFrom(...NAMES, '') })

/** a call from one of three devices */
export const deviceCall = fc.record({ device: fc.constantFrom('device-a', 'device-b', 'device-c'), entryId: fc.constantFrom('entry-0', 'entry-1', 'entry-2', 'entry-3'), by: fc.constantFrom(...NAMES) })
