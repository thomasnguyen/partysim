// Stage 3's "The invite" card: how the invite did, in captions, from the party record alone.
import { useMemo } from 'react'
import { useToy } from '../state/store'
import { nightsAway } from '../sim/clock'
import { useCollection } from '../party/db'
import type { CommentDoc, OpenDoc, ReplyDoc, SlotDoc, VoteDoc } from '../party/seed'
import { formatSpan, inviteSummary, oneAnswerLine } from '../party/inviteStats'
import './invitenumbers.css'

export function InviteNumbers() {
  const opens = useCollection<OpenDoc>('opens')
  const replies = useCollection<ReplyDoc>('replies')
  const potluck = useCollection<SlotDoc>('potluck')
  const votes = useCollection<VoteDoc>('votes')
  const comments = useCollection<CommentDoc>('comments')
  const names = useToy((s) => s.party.guestNames)
  const date = useToy((s) => s.party.date)
  const s = useMemo(() => inviteSummary({ opens, replies, potluck, votes, comments, invitedNames: names }), [opens, replies, potluck, votes, comments, names])
  if (!s) return null
  const so = nightsAway(date) >= 0
  const answers = [s.going && `${s.going} going`, s.maybe && `${s.maybe} maybe`, s.cant && `${s.cant} can't`].filter(Boolean).join(', ')
  return (
    <section className="invnum" data-testid="invite-numbers">
      <p className="invnum__head">{so ? 'The invite, so far' : 'The invite'}</p>
      <p data-testid="invite-numbers-opened">
        {s.opened === 0 ? 'Opens: not recorded.' : s.invited ? `${s.opened} of ${s.invited} opened the invite.` : `${s.opened} opened the invite.`}
      </p>
      <p data-testid="invite-numbers-answered">
        {s.answered} answered{answers ? `: ${answers}` : ''}.{s.changed > 0 && ` ${s.changed} changed their answer.`}
      </p>
      <p data-testid="invite-numbers-median">
        {s.medianMs === null ? 'Opening to answering: not recorded.' : s.medianOver === 1 ? oneAnswerLine(s.medianMs) : `Half of them answered within ${formatSpan(s.medianMs)} of opening it (over ${s.medianOver} ${s.medianOver === 1 ? 'guest' : 'guests'}).`}
      </p>
      <p data-testid="invite-numbers-activity">
        {s.potluckSlots > 0 && `${s.potluckClaimed} of ${s.potluckSlots} potluck slots claimed · `}{s.pollVotes} poll {s.pollVotes === 1 ? 'vote' : 'votes'} · {s.wallPosts} wall {s.wallPosts === 1 ? 'post' : 'posts'}.
      </p>
      <p className="invnum__fine">Times come from the guests' own phones, so they are approximate.</p>
    </section>
  )
}
