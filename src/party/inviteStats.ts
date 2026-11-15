// What the invite did, worked out from the party record's docs alone. Pure: no clock, no store, no React.
import type { Doc } from './db'
import type { CommentDoc, ReplyDoc, SlotDoc, VoteDoc } from './seed'

export interface InviteSummary {
  guests: number
  opened: number
  /** names on the host's list, or null when the list is empty */
  invited: number | null
  answered: number
  going: number
  maybe: number
  cant: number
  changed: number
  /** null when nobody has both an open and an answer */
  medianMs: number | null
  medianOver: number
  potluckClaimed: number
  potluckSlots: number
  pollVotes: number
  wallPosts: number
}

// the same key as whoKey in ui/guestKit.tsx (a first name, lower-cased); this layer may not import it
const keyOf = (by: string) => by.trim().split(/\s+/)[0]?.toLowerCase() ?? ''
const real = <T extends Doc>(docs: readonly T[]) => docs.filter((d) => d.seed !== true && typeof d.at === 'string' && typeof d.by === 'string')
const time = (iso: string) => Date.parse(iso)

export function inviteSummary(input: {
  opens: Doc[]
  replies: ReplyDoc[]
  potluck: SlotDoc[]
  votes: VoteDoc[]
  comments: CommentDoc[]
  invitedNames: readonly string[]
}): InviteSummary | null {
  const opens = real(input.opens)
  const replies = real(input.replies)
  const slots = real(input.potluck)
  const votes = real(input.votes).filter((v) => v.kind !== 'contest' && typeof v.pollId === 'string')
  const comments = real(input.comments).filter((c) => c.by !== 'host')
  const claimed = slots.filter((s) => s.claimedBy !== null && s.claimedBy !== undefined)
  if (!opens.length && !replies.length && !comments.length && !claimed.length && !votes.length) return null

  const openAt = new Map<string, number>()
  for (const o of opens) {
    const t = time(o.at)
    if (Number.isNaN(t)) continue
    const k = keyOf(o.by)
    const prev = openAt.get(k)
    if (prev === undefined || t < prev) openAt.set(k, t)
  }
  // one reply per guest; the earlier `at` wins
  const mine = new Map<string, ReplyDoc>()
  for (const r of replies) {
    const k = keyOf(r.by)
    const prev = mine.get(k)
    if (!prev || time(r.at) < time(prev.at)) mine.set(k, r)
  }
  let going = 0
  let maybe = 0
  let cant = 0
  let changed = 0
  const deltas: number[] = []
  for (const [k, r] of mine) {
    if (r.answer === 'going') going++
    else if (r.answer === 'maybe') maybe++
    else if (r.answer === 'cant') cant++
    if (Number.isFinite(r.changes) && (r.changes ?? 0) > 0) changed++
    const o = openAt.get(k)
    const t = time(r.at)
    if (o !== undefined && !Number.isNaN(t)) deltas.push(Math.max(0, t - o))
  }
  deltas.sort((a, b) => a - b)
  const mid = deltas.length >> 1
  const medianMs = deltas.length === 0 ? null : deltas.length % 2 ? deltas[mid] : (deltas[mid - 1] + deltas[mid]) / 2
  const keys = new Set([...openAt.keys(), ...mine.keys()])
  return {
    guests: keys.size,
    opened: openAt.size,
    invited: input.invitedNames.length ? input.invitedNames.length : null,
    answered: mine.size,
    going,
    maybe,
    cant,
    changed,
    medianMs,
    medianOver: deltas.length,
    potluckClaimed: claimed.length,
    potluckSlots: slots.length,
    pollVotes: votes.length,
    wallPosts: comments.length,
  }
}

// A median of one answer is that guest's own time, so it is not "half of them".
export function oneAnswerLine(ms: number): string {
  return ms < 60_000 ? 'They answered in under a minute.' : `They answered within ${formatSpan(ms)} of opening it.`
}

export function formatSpan(ms: number): string {
  const min = ms / 60_000
  if (ms < 60_000) return 'under a minute'
  if (min < 90) return `${Math.round(min)} min`
  const h = min / 60
  if (h >= 48) return `${Math.floor(h / 24)} days`
  const whole = Math.floor(min / 60)
  return `${whole} h ${Math.round(min - whole * 60)} min`
}
