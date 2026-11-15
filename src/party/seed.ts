// The shapes the guest side writes into `partyDb`, and an invented
// first night of replies so a demo never opens on an empty party. Every name is from src/sim/names.ts (fictional).
import { newDocId, type Collection, type Doc, type PartyDb } from './db'
import { INVENTED_NAMES } from '../sim/names'
import { buildContestSeedDocs } from './contest'

export type Answer = 'going' | 'maybe' | 'cant'
/** `replies`: one per guest (`by`), updated in place */
export interface ReplyDoc extends Doc {
  answer: Answer
  costume: string
  /** the look the guest picked on this device (a COSTUMES index), when they picked one; else a name wears its hashed look */
  look?: number
  /** later taps that set a different answer; absent in records saved before this field */
  changes?: number
  /** ISO time of the latest change */
  changedAt?: string
}
/** `opens`: a guest's first load of their invite on one device; `by` is the name, `at` the load time. Nothing else is stored */
export type OpenDoc = Doc
/** `potluck`: a slot the host (by 'host') or a guest added; `claimedBy` is a first name or null */
export interface SlotDoc extends Doc {
  item: string
  claimedBy: string | null
}
/** `signups`: a guest's "I'm in" on a game; one per (event, by), tapping again removes it. `event` is a PartyEvent id */
export interface SignupDoc extends Doc {
  event: string
}
/** `polls`: the host's questions */
export interface PollDoc extends Doc {
  q: string
  options: string[]
}
/** `votes`: one per voter per poll; `option` indexes the poll's options; `device` keeps a nameless phone to one vote */
export interface VoteDoc extends Doc {
  pollId: string
  option: number
  device: string
}
/** `comments`: the wall */
export interface CommentDoc extends Doc {
  text: string
}

const first = (i: number) => INVENTED_NAMES[i].split(' ')[0]
// Mabel, Ozzie, Juniper, Rufus, Petra, Wendell, Clementine, Basil, Tilda
const [MABEL, OZZIE, JUNIPER, RUFUS, PETRA, WENDELL, CLEMENTINE, BASIL, TILDA] = Array.from({ length: 9 }, (_, i) => first(i))

const ago = (hours: number) => new Date(Date.now() - hours * 3600_000).toISOString()

/** every doc the first load of a party seeds, built declaratively so a hosted party can write them all in one `seedOnce` */
export const buildSeedDocs = (): { collection: Collection; doc: Doc }[] => {
  const docs: { collection: Collection; doc: Doc }[] = []
  /** every doc gets its id here, so a poll's votes can reference it before either is written anywhere */
  const push = <T extends Doc>(collection: Collection, doc: Omit<T, 'id'>): string => {
    const id = newDocId()
    docs.push({ collection, doc: { id, seed: true, ...doc } as unknown as Doc })
    return id
  }

  const replies: [string, Answer, string, number][] = [
    [OZZIE, 'going', 'Swamp thing, with real moss', 52],
    [MABEL, 'going', 'The Moth Queen', 47],
    [JUNIPER, 'going', 'Haunted houseplant', 40],
    [RUFUS, 'going', "Frankenstein's intern", 31],
    [PETRA, 'going', 'Victorian ghost bride', 22],
    [CLEMENTINE, 'maybe', 'Bat, probably', 18],
    [WENDELL, 'going', 'Skeleton in a cardigan', 12],
    [TILDA, 'cant', '', 9],
    [BASIL, 'maybe', '', 4],
  ]
  for (const [by, answer, costume, h] of replies) push<ReplyDoc>('replies', { by, answer, costume, at: ago(h) })

  const slots: [string, string | null][] = [
    ['Ice', OZZIE],
    ['Mixers', JUNIPER],
    ['A scary snack', null],
    ['Dessert', PETRA],
    ['Cups and plates', null],
    ['Playlist', null],
  ]
  slots.forEach(([item, claimedBy], i) => push<SlotDoc>('potluck', { by: 'host', item, claimedBy, at: ago(60 - i) }))

  // five "I'm in" on the default beer pong event (defaultEvents in src/sim/types.ts); not Mabel, the demo invite's guest, so her tap joins
  ;[OZZIE, RUFUS, PETRA, WENDELL, JUNIPER].forEach((by, i) => push<SignupDoc>('signups', { by, event: 'ev-game', at: ago(44 - i * 6) }))

  const movieId = push<PollDoc>('polls', { by: 'host', q: 'Scary movie at 11?', options: ['Hereditary', 'Scream', 'The Thing'], at: ago(60) })
  const themeId = push<PollDoc>('polls', { by: 'host', q: 'Theme?', options: ['Haunted hotel', 'Cursed carnival'], at: ago(60) })
  const cast = (pollId: string, picks: [string, number][]) =>
    picks.forEach(([by, option], i) => push<VoteDoc>('votes', { by, pollId, option, device: `seed-${by.toLowerCase()}`, at: ago(50 - i * 4) }))
  cast(movieId, [[OZZIE, 0], [MABEL, 1], [JUNIPER, 0], [RUFUS, 2], [PETRA, 0], [WENDELL, 2], [CLEMENTINE, 0]])
  cast(themeId, [[OZZIE, 1], [MABEL, 0], [JUNIPER, 0], [RUFUS, 0], [PETRA, 1], [WENDELL, 0]])

  const comments: [string, string, number][] = [
    [RUFUS, 'Bringing my fog machine 👻 it is louder than you think', 30],
    [MABEL, 'Is the backyard open? Asking for my cape.', 26],
    [WENDELL, 'Last year’s punch still haunts me. In a good way.', 11],
    [CLEMENTINE, 'Might be late, coming straight from a wedding. Still in costume 🦇', 3],
  ]
  for (const [by, text, h] of comments) push<CommentDoc>('comments', { by, text, at: ago(h) })

  return docs
}

/** first load of a party with no replies: seed nine invented guests, the host's potluck and polls, five game sign-ups, four comments, and the contest */
export function ensureSeed(db: PartyDb) {
  if (db.seedOnce) {
    // hosted: every device that opens a brand-new party races here, so the server (not this pref) decides "once"
    db.seedOnce([...buildSeedDocs(), ...buildContestSeedDocs()])
    return
  }
  if (db.pref('seeded') || db.list('replies').length) return
  db.setPref('seeded', new Date().toISOString())
  for (const { collection, doc } of buildSeedDocs()) db.add(collection, doc)
}
