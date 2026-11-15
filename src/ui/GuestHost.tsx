// Stage 3's "Pulse" beside the phone: the same party record the guest page writes,
// read live (a second tab on this browser updates it through the db's storage events). Closed, it is one line per
// feature and fits at 1440x900; "See all" opens the detail in place.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { HOSTED, partyDb, useCollection, type Collection, type Doc } from '../party/db'
import type { CommentDoc, PollDoc, ReplyDoc, SlotDoc, VoteDoc } from '../party/seed'
import { useToy } from '../state/store'
import { ContestTop3, CrownSwitch, useContestBoard } from './Contest'
import { Disc, countVotes, firstOf, gamesOf, sameName, timeAgo, useFresh, useReady, useSignups } from './guestKit'
import { cssVars } from './cssVars'
import { DoorList } from './DoorList'
import { X } from './icons'
import { inviteLink } from './inviteLink'
import { dateLabel, formatClock } from '../sim/clock'
import './guest.css'

const KINDS = [
  { id: 'going', label: 'Going' },
  { id: 'maybe', label: 'Maybe' },
  { id: 'cant', label: "Can't" },
] as const

/** "Scary movie at 11?" reads as "Movie", "Theme?" as "Theme" */
const shortQ = (q: string) => {
  const s = q.replace(/[?!.]+$/, '').trim()
  if (/movie|film/i.test(s)) return 'Movie'
  if (/music|song|playlist/i.test(s)) return 'Music'
  const w = s.split(/\s+/)[0] ?? s
  return w.charAt(0).toUpperCase() + w.slice(1)
}

interface Line {
  id: string
  label: string
  value: ReactNode
  /** the meter, 0..1; null for none */
  v: number | null
  /** changes whenever the line has news: a new signature rings the line gold once */
  sig: string
  extra?: ReactNode
}

/** "Witches, Ghosts, Anything" as a poll's answers: trimmed, no blanks or repeats, at most four, each at most 24 characters */
const optionsOf = (s: string) => [...new Set(s.split(',').map((o) => o.trim().slice(0, 24).trim()).filter(Boolean))].slice(0, 4)

/** the host's own questions in See all: each poll with a remove (its votes go with it), then a question to ask */
function AskPolls({ polls }: { polls: PollDoc[] }) {
  const [q, setQ] = useState('')
  const [opts, setOpts] = useState('')
  const options = optionsOf(opts)
  const ready = q.trim().length > 0 && options.length >= 2
  const ask = () => {
    if (!ready) return
    partyDb.add<PollDoc>('polls', { by: 'host', q: q.trim(), options })
    setQ('')
    setOpts('')
  }
  const drop = (poll: PollDoc) => {
    for (const vote of partyDb.list<VoteDoc>('votes')) {
      if (vote.pollId === poll.id) partyDb.remove('votes', vote.id)
    }
    partyDb.remove('polls', poll.id)
  }
  return (
    <div className="pulse__block" data-testid="pulse-polls-edit">
      <p className="pulse__label">Ask the guests</p>
      {polls.length > 0 && (
        <ul className="pulse__ask">
          {polls.map((p, i) => (
            <li key={p.id} className="pulse__askrow">
              <span>{p.q}</span>
              <button type="button" className="pulse__askx" data-testid={`pulse-poll-remove-${i}`} aria-label={`Remove ${p.q}`} onClick={() => drop(p)}>
                <X />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form
        className="pulse__askform"
        onSubmit={(e) => {
          e.preventDefault()
          ask()
        }}
      >
        <input className="pulse__askin" data-testid="pulse-poll-q" placeholder="Costume theme?" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Question" />
        <input className="pulse__askin" data-testid="pulse-poll-options" placeholder="Witches, Ghosts, Anything" value={opts} onChange={(e) => setOpts(e.target.value)} aria-label="Answers, split by commas" />
        <button type="submit" className="pulse__askgo" data-testid="pulse-poll-add" disabled={!ready}>
          Ask
        </button>
      </form>
    </div>
  )
}

/** every collection the seed fills; `opens` is the invite's own record, never seeded */
const SEEDED: Collection[] = ['replies', 'comments', 'potluck', 'polls', 'votes', 'signups', 'contest']
const isSeed = (d: Doc) => d.seed === true

/** the invented demo guests, one tap to remove; a doc without the flag is the host's or a real guest's and stays */
function ClearDemo() {
  const lists = [
    useCollection('replies'),
    useCollection('comments'),
    useCollection('potluck'),
    useCollection('polls'),
    useCollection('votes'),
    useCollection('signups'),
    useCollection('contest'),
  ]
  const flagged = SEEDED.flatMap((c, i) => lists[i].filter(isSeed).map((d) => ({ c, id: d.id })))
  const [armed, setArmed] = useState(false)
  useEffect(() => {
    if (!armed) return
    const t = window.setTimeout(() => setArmed(false), 4000)
    return () => window.clearTimeout(t)
  }, [armed])
  if (!flagged.length) return null
  const tap = () => {
    if (!armed) return setArmed(true)
    for (const f of flagged) partyDb.remove(f.c, f.id)
    setArmed(false)
  }
  return (
    <button type="button" className={`pulse__clear${armed ? ' is-armed' : ''}`} onClick={tap} data-testid="invite-clear-demo">
      {armed ? 'Remove the demo guests, slots, polls and posts? Tap again' : 'Clear the demo guests'}
    </button>
  )
}

export function Pulse() {
  const replies = useCollection<ReplyDoc>('replies')
  const slots = useCollection<SlotDoc>('potluck')
  const polls = useCollection<PollDoc>('polls')
  const votes = useCollection<VoteDoc>('votes')
  const comments = useCollection<CommentDoc>('comments')
  const events = useToy((s) => s.party.events)
  const games = gamesOf(events)
  const signups = useSignups()
  const board = useContestBoard()
  const [open, setOpen] = useState(false)
  // the host's own potluck: a slot they ask for lands unclaimed under Bring on every guest's page
  const [slot, setSlot] = useState('')
  const addSlot = (e: FormEvent) => {
    e.preventDefault()
    const item = slot.trim().slice(0, 60)
    if (!item) return
    partyDb.add<SlotDoc>('potluck', { by: 'host', item, claimedBy: null })
    setSlot('')
  }
  const going = replies.filter((r) => r.answer === 'going').length

  // who on the host's list has not answered, and who said maybe: the two a reminder is for
  const names = useToy((s) => s.party.guestNames).map(firstOf)
  const date = useToy((s) => s.party.date)
  const startMin = useToy((s) => s.party.startMin)
  const [nudged, setNudged] = useState<{ who: string; ok: boolean } | null>(null)
  // both sides as first names: a reply saved as "Mabel Hollow" still answers for "Mabel" on the list
  const waiting = names.filter((n) => n && !replies.some((r) => sameName(firstOf(r.by), n)))
  const maybes = replies.filter((r) => r.answer === 'maybe').map((r) => firstOf(r.by))
  const nudgeRows = [...waiting.map((who) => ({ who, why: 'no reply' })), ...maybes.map((who) => ({ who, why: 'maybe' }))]
  // clipboard only: nothing is sent anywhere. "Copied" only when the write really landed
  const nudge = async (who: string) => {
    const text = `${who}, the house gets haunted ${dateLabel(date)} from ${formatClock(startMin, { minutes: 'nonzero' })}. Are you in? ${inviteLink(who)}`
    let ok = true
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      ok = false
    }
    setNudged({ who, ok })
    window.setTimeout(() => setNudged((c) => (c?.who === who ? null : c)), 2600)
  }

  const wall = [...comments].sort((a, b) => a.at.localeCompare(b.at))
  const last = wall[wall.length - 1]
  const claimed = slots.filter((s) => s.claimedBy)

  const lines: Line[] = []
  if (slots.length)
    lines.push({ id: 'potluck', label: 'Potluck', value: `${claimed.length} of ${slots.length}`, v: claimed.length / slots.length, sig: `p:${claimed.map((s) => s.id + s.claimedBy).join()}:${slots.length}` })
  // one line per game with sign-ups; the meter is the sign-ups against those going, so "8 in" of 6 going fills it
  for (const g of games) {
    const ins = signups.forEvent(g.ev.id)
    if (!ins.length) continue
    lines.push({ id: `game-${g.ev.id}`, label: g.ev.label, value: `${ins.length} in`, v: Math.min(1, ins.length / Math.max(1, going)), sig: `g:${g.ev.id}:${ins.map((s) => s.id).join()}` })
  }
  for (const p of polls) {
    const n = countVotes(p, votes)
    const total = n.reduce((a, b) => a + b, 0)
    const top = n.indexOf(Math.max(...n))
    const tied = n.filter((x) => x === n[top]).length > 1
    lines.push({
      id: `poll-${p.id}`,
      label: shortQ(p.q),
      value: !total ? 'No votes yet' : tied ? `Tied · ${total} votes` : `${p.options[top]} leads`,
      v: total ? n[top] / total : 0,
      sig: `v:${p.id}:${total}`,
    })
  }
  lines.push({
    id: 'contest',
    label: 'Contest',
    value: board.lead ? `${board.lead.entry.by} leads · ${board.votes} ${board.votes === 1 ? 'vote' : 'votes'}` : board.rows.length ? `${board.rows.length} entered` : 'No entries yet',
    v: board.lead ? board.lead.votes / Math.max(1, board.votes) : 0,
    sig: `c:${board.votes}:${board.rows.length}`,
    extra: <CrownSwitch crown={board.crown} toggle={board.toggle} />,
  })
  lines.push({ id: 'wall', label: 'Wall', value: last ? `${comments.length} · last: ${last.by}` : 'Nothing yet', v: null, sig: `w:${comments.length}` })

  // the card's counts and lines enter once the record has arrived (hosted, it hydrates a moment after mount), and only
  // what changes after that is news: hydration itself never rings
  const ready = useReady(replies.length + slots.length + polls.length + votes.length + comments.length + signups.all.length > 0)
  const fresh = useFresh([...lines.map((l) => l.sig), ...replies.map((r) => `${r.id}:${r.answer}`)], ready)
  const freshComment = useFresh(comments.map((c) => c.id), ready)

  return (
    <aside className={`pulse${open ? ' is-open' : ''}${ready ? ' is-ready' : ''}`} data-testid="pulse">
      <p className="pulse__head">
        <span>
          <i className="pulse__live" aria-hidden="true" /> Pulse
        </span>
        <small>{replies.length} answered</small>
      </p>
      <ClearDemo />

      <div className="pulse__counts">
        {KINDS.map((k, i) => {
          const who = replies.filter((r) => r.answer === k.id)
          const ring = who.some((r) => fresh(`${r.id}:${r.answer}`))
          return (
            <div key={k.id} className={`pulse__count pulse__count--${k.id}`} style={cssVars({ '--i': i })} title={who.map((r) => r.by).join(', ')} data-testid={`replies-${k.id}`}>
              <b key={who.length} className={ring ? 'is-bumped' : ''}>
                {who.length}
              </b>
              <span>{k.label}</span>
              {ring && <i key={`r${who.length}`} className="pulse__ring" aria-hidden="true" />}
            </div>
          )
        })}
      </div>

      {names.length > 0 && (
        <p className="pulse__fine" data-testid="pulse-waiting">
          {waiting.length ? `Waiting on ${waiting.length} · ${waiting.slice(0, 3).join(', ')}` : 'Everyone on the list has answered'}
        </p>
      )}

      <DoorList replies={replies} names={names} />

      <ul className="pulse__lines">
        {lines.map((l, i) => (
          <li key={l.id} className={`pulse__line${l.extra ? ' has-extra' : ''}`} style={cssVars({ '--i': i })} data-testid={`pulse-${l.id}`}>
            <span className="pulse__text">
              <span>{l.label}</span> · <b>{l.value}</b>
            </span>
            {l.extra}
            {l.v !== null && (
              <span className="pulse__meter" aria-hidden="true">
                <i style={{ transform: `scaleX(${l.v})` }} />
              </span>
            )}
            {fresh(l.sig) && <i key={l.sig} className="pulse__ring" aria-hidden="true" />}
          </li>
        ))}
      </ul>

      <button className="pulse__all" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid="pulse-see-all">
        {open ? 'Less' : 'See all'}
        <span className="pulse__chev" aria-hidden="true" />
      </button>

      <div className="pulse__more" aria-hidden={!open} inert={!open}>
        <div className="pulse__morein">
          <div className="pulse__block">
            <p className="pulse__label">Who</p>
            {KINDS.map((k) => {
              const who = replies.filter((r) => r.answer === k.id)
              if (!who.length) return null
              return (
                <p key={k.id} className="pulse__who">
                  <small>{k.label}</small>
                  {who.map((r) => (
                    <span key={r.id} title={r.costume || undefined}>
                      <Disc name={r.by} /> {r.by}
                    </span>
                  ))}
                </p>
              )
            })}
          </div>

          {(nudgeRows.length > 0 || names.length === 0) && (
            <div className="pulse__block" data-testid="pulse-nudge">
              <p className="pulse__label">Still to hear from</p>
              {nudgeRows.map((row, i) => (
                <p key={`${row.why}-${row.who}-${i}`} className="pulse__nudgerow">
                  <Disc name={row.who} />
                  <b>{row.who}</b>
                  <small>{row.why}</small>
                  <button type="button" className="pulse__nudge" data-testid={`nudge-copy-${row.who.toLowerCase()}`} data-sfx="copy" onClick={() => void nudge(row.who)}>
                    {nudged?.who === row.who ? (nudged.ok ? 'Copied' : 'Could not copy') : 'Copy nudge'}
                  </button>
                </p>
              ))}
              {names.length === 0 && <p className="pulse__hint">Add your guest list in stage 1 to see who hasn't answered.</p>}
            </div>
          )}

          {slots.length > 0 && (
            <div className="pulse__block">
              <p className="pulse__label">Potluck</p>
              <p className="pulse__line2">
                {claimed.length ? claimed.map((s) => `${s.item}: ${s.claimedBy}`).join(' · ') : 'Nothing claimed yet'}
              </p>
              {slots.length > claimed.length && (
                <p className="pulse__fine">
                  Open: {slots.filter((s) => !s.claimedBy).map((s) => s.item).join(', ')}
                </p>
              )}
            </div>
          )}

          <div className="pulse__block" data-testid="pulse-potluck-edit">
            <p className="pulse__label">Your potluck</p>
            {slots.length > 0 && (
              <ul className="pulse__rows">
                {slots.map((s, i) => (
                  <li key={s.id} className="pulse__row">
                    <span className="pulse__item">{s.item}</span>
                    {s.claimedBy && (
                      <small className="pulse__by">
                        <Disc name={s.claimedBy} /> {s.claimedBy}
                      </small>
                    )}
                    <button type="button" className="pulse__x" onClick={() => partyDb.remove('potluck', s.id)} aria-label={`Remove ${s.item}`} data-testid={`pulse-slot-remove-${i}`} data-sfx="remove">
                      <X />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form className="gadd pulse__add" onSubmit={addSlot}>
              <input value={slot} maxLength={60} placeholder="Pumpkin bread" aria-label="A dish to ask for" onChange={(e) => setSlot(e.target.value)} data-testid="pulse-slot-input" />
              <button type="submit" disabled={!slot.trim()} data-testid="pulse-slot-add">
                Add
              </button>
            </form>
          </div>

          {games.some((g) => signups.forEvent(g.ev.id).length > 0) && (
            <div className="pulse__block" data-testid="pulse-play">
              <p className="pulse__label">Play</p>
              {games.map((g) => {
                const ins = signups.forEvent(g.ev.id)
                if (!ins.length) return null
                return (
                  <p key={g.ev.id} className="pulse__who">
                    <small>{g.ev.label}</small>
                    {ins.map((s) => (
                      <span key={s.id}>
                        <Disc name={s.by} /> {s.by}
                      </span>
                    ))}
                  </p>
                )
              })}
            </div>
          )}

          <AskPolls polls={polls} />

          {polls.length > 0 && (
            <div className="pulse__block">
              <p className="pulse__label">Polls</p>
              {polls.map((p) => {
                const n = countVotes(p, votes)
                return (
                  <p key={p.id} className="pulse__line2">
                    <span>{p.q}</span> {p.options.map((o, i) => `${o} ${n[i]}`).join(' · ')}
                  </p>
                )
              })}
            </div>
          )}

          <div className="pulse__block">
            <p className="pulse__label">Contest</p>
            <ContestTop3 rows={board.rows} lead={board.lead} />
            <p className="pulse__fine">{board.caption}</p>
          </div>

          {wall.length > 0 && (
            <div className="pulse__block" data-testid="replies-comments">
              <p className="pulse__label">Wall</p>
              <ol className="pulse__wall">
                {wall.slice(-3).map((c) => (
                  <li key={c.id} className={freshComment(c.id) ? 'is-fresh' : ''}>
                    <Disc name={c.by} />
                    <p>
                      <b>{c.by}</b> <time dateTime={c.at}>{timeAgo(c.at)}</time>
                      <span>{c.text}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </div>
          )}

          <p className="pulse__fine">{HOSTED ? 'Live. Replies land here as guests tap.' : 'Live from this browser. Replies from other phones arrive once there is a backend.'}</p>
        </div>
      </div>
    </aside>
  )
}
