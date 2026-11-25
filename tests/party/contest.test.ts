// standings, vote and currentLeader: the contest's counting, over an in-memory party record.
import * as fc from 'fast-check'
import { describe, expect, it, vi } from 'vitest'

// contest.ts imports db.ts, which builds the app's one `partyDb` when it loads. With a Convex URL in .env.local that
// would open a network connection from a test, so the URL is blanked before the import and the hosted adapter is
// replaced by one that throws if anything reaches for it.
vi.hoisted(() => {
  vi.stubEnv('VITE_CONVEX_URL', '')
})
vi.mock('../../src/party/convexDb', () => ({
  createConvexDb: () => {
    throw new Error('the contest tests must never reach the hosted adapter')
  },
}))

import { currentLeader, setCrown, standings, vote, type ContestVote, type Entry } from '../../src/party/contest'
import { property } from '../shared/fcConfig'
import { contestEntries, crownPref, deviceCall, junkOf, junkPlan, voteCall, votePlan, votesOf } from './arbitraries'
import { makeMemoryDb } from './fixtures'

/** the contest votes a party record holds, as `vote` and `currentLeader` read them */
const contestVotesIn = (db: ReturnType<typeof makeMemoryDb>) => db.list<ContestVote>('votes').filter((v) => v.kind === 'contest')

/** a party record holding the entries and the votes, with the crown switch as the host left it */
function partyWith(entries: readonly Entry[], votes: readonly ContestVote[], crown?: string) {
  const db = makeMemoryDb('host-device')
  for (const e of entries) db.add<Entry>('contest', e)
  for (const v of votes) db.add<ContestVote>('votes', v)
  if (crown !== undefined) db.setPref('crown', crown)
  return db
}

/** the `kind` of a vote that is not a contest vote */
const foreignKind = fc.constantFrom('poll', 'rsvp', 'Contest', '')

const entry = (id: string, by: string, costume = 'The Moth Queen'): Entry => ({ id, at: '2026-10-31T20:00:00.000Z', by, costume })
const ballot = (id: string, entryId: string, device = id): ContestVote => ({ id, at: '2026-10-31T21:00:00.000Z', by: 'Rufus', kind: 'contest', entryId, device })

describe('standings', () => {
  it('is empty with no entries, and counts none of the votes for entries that are not there', () => {
    expect(standings([], [ballot('v1', 'ghost-0')])).toEqual([])
  })

  it('keeps entry order when nobody has voted', () => {
    const all = [entry('a', 'Mabel'), entry('b', 'Ozzie')]
    expect(standings(all, []).map((s) => [s.entry.id, s.votes])).toEqual([['a', 0], ['b', 0]])
  })

  it('puts the entry with more votes first and ignores a vote for an entry nobody entered', () => {
    const all = [entry('a', 'Mabel'), entry('b', 'Ozzie')]
    const votes = [ballot('v1', 'b'), ballot('v2', 'b'), ballot('v3', 'a'), ballot('v4', 'ghost-0'), ballot('v5', 'ghost-0'), ballot('v6', 'ghost-0')]
    expect(standings(all, votes).map((s) => [s.entry.id, s.votes])).toEqual([['b', 2], ['a', 1]])
  })

  property(
    'property: standings orders entries by votes, counting only matching ones',
    fc.property(contestEntries, votePlan, (entries, plan) => {
      const { contest } = votesOf(entries, plan)
      const out = standings(entries, contest)

      // one standing per entry, each entry once
      expect(out.map((s) => s.entry.id).sort()).toEqual(entries.map((e) => e.id).sort())
      // a count is exactly the votes whose entryId is that entry's id
      for (const s of out) expect(s.votes, `${s.entry.id}`).toBe(contest.filter((v) => v.entryId === s.entry.id).length)
      // most votes first, a tie in entry order
      const at = new Map(entries.map((e, i) => [e.id, i]))
      for (let i = 1; i < out.length; i++) {
        const a = out[i - 1]
        const b = out[i]
        const inOrder = a.votes > b.votes || (a.votes === b.votes && at.get(a.entry.id)! < at.get(b.entry.id)!)
        expect(inOrder, `${a.entry.id}:${a.votes} before ${b.entry.id}:${b.votes}`).toBe(true)
      }
      // the first has the largest count, and the counts add up to the votes that name an entry
      if (out.length) expect(out[0].votes).toBe(Math.max(...out.map((s) => s.votes)))
      expect(out.reduce((n, s) => n + s.votes, 0)).toBe(contest.filter((v) => at.has(v.entryId)).length)
    }),
  )
})

describe('vote', () => {
  it('moves the one vote of a device when it taps a second entry, and keeps it when it taps the same one', () => {
    const db = makeMemoryDb('device-a')
    vote(db, 'entry-0', 'Mabel')
    vote(db, 'entry-0', 'Mabel')
    expect(contestVotesIn(db).map((v) => v.entryId)).toEqual(['entry-0'])
    vote(db, 'entry-1', 'Mabel')
    expect(contestVotesIn(db).map((v) => v.entryId)).toEqual(['entry-1'])
  })

  it('names a voter with no name "guest", and keeps a given name', () => {
    const db = makeMemoryDb('device-a')
    vote(db, 'entry-0', '')
    expect(contestVotesIn(db).map((v) => v.by)).toEqual(['guest'])
    const other = makeMemoryDb('device-b')
    vote(other, 'entry-0', 'Mabel')
    expect(contestVotesIn(other).map((v) => v.by)).toEqual(['Mabel'])
  })

  it('does not take a vote of another kind for the device\'s contest vote', () => {
    const db = makeMemoryDb('device-a')
    db.add('votes', { by: 'Mabel', kind: 'rsvp', entryId: 'entry-0', device: 'device-a' })
    vote(db, 'entry-1', 'Mabel')
    expect(contestVotesIn(db).map((v) => v.entryId)).toEqual(['entry-1'])
    expect(db.list('votes')).toHaveLength(2)
  })

  property(
    'property: vote leaves one device exactly one vote, for its latest call',
    fc.property(fc.array(voteCall, { minLength: 1, maxLength: 12 }), fc.integer({ min: 0, max: 4 }), fc.array(foreignKind, { maxLength: 3 }), (calls, polls, foreign) => {
      const db = makeMemoryDb('device-a')
      // poll votes share the collection, carry the same device and no `kind`: they are not this device's contest vote
      for (let i = 0; i < polls; i++) db.add('votes', { by: 'Mabel', pollId: `poll-${i}`, option: 0, device: 'device-a' })
      // a vote of another kind from this device that names an entry: only its `kind` says it is not a contest vote
      for (const kind of foreign) db.add('votes', { by: 'Mabel', kind, entryId: 'entry-0', device: 'device-a' })
      for (const c of calls) vote(db, c.entryId, c.by)

      const mine = contestVotesIn(db)
      expect(mine.length, JSON.stringify(calls)).toBe(1)
      expect(mine[0].device).toBe('device-a')
      expect(mine[0].entryId, JSON.stringify(calls)).toBe(calls[calls.length - 1].entryId)
      // the vote is stored under the first call's name, and a blank name is "guest"
      expect(mine[0].by, JSON.stringify(calls)).toBe(calls[0].by || 'guest')
      expect(db.list('votes').length, 'the polls and the other kinds are untouched').toBe(1 + polls + foreign.length)
    }),
  )

  property(
    'property: vote holds one vote per device across several devices',
    fc.property(fc.array(deviceCall, { minLength: 1, maxLength: 16 }), (calls) => {
      const party = makeMemoryDb('host-device')
      const last = new Map<string, string>()
      const first = new Map<string, string>()
      for (const c of calls) {
        vote(party.as(c.device), c.entryId, c.by)
        last.set(c.device, c.entryId)
        if (!first.has(c.device)) first.set(c.device, c.by)
      }

      const votes = contestVotesIn(party)
      expect(votes.length, JSON.stringify(calls)).toBe(last.size)
      for (const [device, entryId] of last) {
        const own = votes.filter((v) => v.device === device)
        expect(own.length, device).toBe(1)
        expect(own[0].entryId, device).toBe(entryId)
        expect(own[0].by, device).toBe(first.get(device))
      }
    }),
  )
})

describe('currentLeader', () => {
  it('is null when nobody has voted, even with entries and the crown on', () => {
    expect(currentLeader(partyWith([entry('a', 'Mabel')], []))).toBeNull()
  })

  it('is null when every vote is for an entry nobody entered', () => {
    expect(currentLeader(partyWith([entry('a', 'Mabel')], [ballot('v1', 'ghost-0')]))).toBeNull()
  })

  it('is null with the crown off, and back when the host turns it on', () => {
    const db = partyWith([entry('a', 'Mabel')], [ballot('v1', 'a')])
    setCrown(db, false)
    expect(currentLeader(db)).toBeNull()
    setCrown(db, true)
    expect(currentLeader(db)).toEqual({ name: 'Mabel', costume: 'The Moth Queen' })
  })

  it('gives a tie to whoever entered first', () => {
    const db = partyWith([entry('a', 'Mabel'), entry('b', 'Ozzie')], [ballot('v1', 'b'), ballot('v2', 'a')])
    expect(currentLeader(db)?.name).toBe('Mabel')
  })

  property(
    'property: currentLeader names an entry with the most votes, or none',
    fc.property(contestEntries, votePlan, crownPref, (entries, plan, crown) => {
      const { contest, polls } = votesOf(entries, plan)
      const db = partyWith(entries, contest, crown)
      for (const p of polls) db.add('votes', p)

      const counts = entries.map((e) => contest.filter((v) => v.entryId === e.id).length)
      const best = Math.max(0, ...counts)
      const crownOn = crown !== '0'
      const leader = currentLeader(db)

      if (!crownOn || best === 0) {
        expect(leader, `crown ${String(crown)}, best ${best}`).toBeNull()
        return
      }
      expect(leader, `crown ${String(crown)}, best ${best}`).not.toBeNull()
      // names are unique among the entries, so the name finds the entry
      const i = entries.findIndex((e) => e.by === leader!.name)
      expect(i, `no entry by ${leader!.name}`).toBeGreaterThanOrEqual(0)
      expect(counts[i], `${leader!.name} has ${counts[i]}, the most is ${best}`).toBe(best)
      expect(leader!.costume).toBe(entries[i].costume)
      expect(leader!.photo).toBe(entries[i].photo)
    }),
  )
})

describe('currentLeader reading a party record with junk in it', () => {
  it('skips an entry with no name or a costume that is not text, and a vote of another kind', () => {
    const noName = { id: 'x', at: '2026-10-31T19:00:00.000Z', costume: 'The Moth Queen' } as unknown as Entry
    const noCostume = { id: 'y', at: '2026-10-31T19:00:00.000Z', by: 'Hortense', costume: 7 } as unknown as Entry
    const db = partyWith([noName, noCostume, entry('a', 'Mabel')], [ballot('v1', 'x'), ballot('v2', 'y'), ballot('v3', 'y'), ballot('v4', 'a')])
    db.add('votes', { by: 'Rufus', kind: 'rsvp', entryId: 'a', device: 'rsvp-1' })
    db.add('votes', { by: 'Rufus', kind: 'rsvp', entryId: 'a', device: 'rsvp-2' })
    expect(currentLeader(db)).toEqual({ name: 'Mabel', costume: 'The Moth Queen' })
  })

  property(
    'property: currentLeader — entries with no name or a non-text costume, and votes of another kind, count for nothing',
    fc.property(contestEntries, votePlan, junkPlan, crownPref, (entries, plan, junk, crown) => {
      const { contest } = votesOf(entries, plan)
      const bad = junkOf(entries, junk)
      // the same party twice: once as it is, once with the junk added ahead of the real rows
      const clean = partyWith(entries, contest, crown)
      const messy = partyWith([...bad.entries, ...entries], [...bad.contestVotes, ...contest], crown)
      for (const f of bad.foreignVotes) messy.add('votes', f)

      expect(currentLeader(messy), `junk: ${JSON.stringify(junk)}`).toEqual(currentLeader(clean))
    }),
  )
})
