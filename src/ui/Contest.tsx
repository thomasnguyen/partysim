// The guest's Contest section (enter, then vote on square tiles) and the host's
// board for Pulse (the leader line, the crown switch, the top 3). Mounted by GuestSheet.tsx and GuestHost.tsx.
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { partyDb, useCollection } from '../party/db'
import {
  crownOn,
  currentLeader,
  discColors,
  ensureContestSeed,
  enter,
  setCrown,
  squarePhoto,
  standings,
  vote,
  type ContestVote,
  type Entry,
  type Standing,
} from '../party/contest'
import type { ReplyDoc } from '../party/seed'
import { useToy } from '../state/store'
import { clockLabel, parseDate } from '../sim/clock'
import { Camera } from './icons'
import { sameName, useEnter, useFresh, type Who } from './guestKit'
import { cssVars } from './cssVars'
import './contest.css'

/* ---------- the leader rides into the party through the store (the host mirrors it into the world) ---------- */

const syncLeader = () => {
  const next = currentLeader(partyDb)
  const cur = useToy.getState().party.contestLeader
  if (next?.name === cur?.name && next?.costume === cur?.costume && next?.photo === cur?.photo) return
  useToy.getState().setContestLeader(next)
}
if (typeof window !== 'undefined') {
  partyDb.subscribe('contest', syncLeader)
  partyDb.subscribe('votes', syncLeader)
}

/** the night's costume contest: when it starts ("10:30 pm"), when it crowns, and whether voting has closed */
const useContestTime = () => {
  const ev = useToy((s) => s.party.events.find((e) => e.kind === 'costume') ?? null)
  const startMin = useToy((s) => s.party.startMin)
  const date = useToy((s) => s.party.date)
  return useMemo(() => {
    if (!ev) return null
    const starts = parseDate(date)
    starts.setMinutes(starts.getMinutes() + startMin + ev.at)
    return { at: clockLabel(ev.at, startMin), crowns: clockLabel(ev.at + ev.duration, startMin), closed: Date.now() >= starts.getTime() }
  }, [ev, startMin, date])
}

const useContest = () => {
  useEffect(() => {
    ensureContestSeed(partyDb)
    syncLeader()
  }, [])
  const raw = useCollection<Entry>('contest')
  const rawVotes = useCollection<ContestVote>('votes')
  const all = useMemo(() => raw.filter((e) => typeof e.costume === 'string' && e.by), [raw])
  const votes = useMemo(() => rawVotes.filter((v) => v.kind === 'contest' && v.entryId), [rawVotes])
  return { all, votes }
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

/** a small crown, the 1.6 stroke family of icons.tsx */
const Crown = ({ size = 12 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
    <path d="M2.5 5.5 5.6 8.4 8 3.8l2.4 4.6 3.1-2.9-1.2 6.9H3.7z" />
  </svg>
)

/** the entry's face: their photo, else a disc in their party costume's colour with their initial */
function Face({ entry, size }: { entry: Entry; size: 'tile' | 'row' }) {
  const c = discColors(entry.by)
  return (
    <span className={`cface cface--${size}`} style={cssVars({ '--c': c.bg })}>
      {entry.photo ? (
        <img src={entry.photo} alt={`${entry.by} as ${entry.costume}`} draggable={false} />
      ) : (
        <span className="cface__disc" style={{ background: c.bg, color: c.fg }} aria-hidden="true">
          {entry.by.slice(0, 1).toUpperCase()}
        </span>
      )}
    </span>
  )
}

/* ---------- the guest: one row to enter, then square tiles to vote on ---------- */

export function ContestEntry({ w }: { w: Who }) {
  const { all, votes } = useContest()
  const time = useContestTime()
  const dev = useMemo(() => partyDb.deviceId(), [])
  const me = w.who.trim()
  const mine = all.find((e) => e.device === dev || sameName(e.by, me)) ?? null
  const myVote = votes.find((v) => v.device === dev) ?? null
  const rows = useMemo(() => standings(all, votes), [all, votes])
  const leadId = rows[0]?.votes ? rows[0].entry.id : null
  const tiles = mine ? [mine, ...all.filter((e) => e !== mine)] : all
  const fresh = useFresh(all.map((e) => e.id))

  // the costume they gave on their reply fills the field until they type their own
  const replyCostume = useCollection<ReplyDoc>('replies').find((r) => sameName(r.by, me))?.costume ?? ''
  const [typed, setTyped] = useState<string | null>(null)
  const costume = typed ?? replyCostume
  const [photo, setPhoto] = useState<string | undefined>(undefined)
  const [photoErr, setPhotoErr] = useState(false)
  const [pulse, setPulse] = useState(0)

  const pick = async (f: File | undefined) => {
    if (!f) return
    try {
      setPhoto(await squarePhoto(f))
      setPhotoErr(false)
    } catch {
      setPhotoErr(true)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const c = costume.trim()
    if (!c) return
    w.need('contest', (by) => {
      // the hosted adapter keeps photos in Convex storage, not as data URLs in the doc (Requirement 6.3)
      void (partyDb.uploadPhoto && photo ? partyDb.uploadPhoto(photo) : Promise.resolve(photo)).then((stored) => {
        enter(partyDb, by, c, stored)
        // the RSVP and the contest share one costume
        const reply = partyDb.list<ReplyDoc>('replies').find((r) => sameName(r.by, by))
        if (reply && reply.costume !== c) partyDb.update<ReplyDoc>('replies', reply.id, { costume: c })
      })
    })
  }
  const cast = (id: string) => {
    if (time?.closed) return
    vote(partyDb, id, me)
    setPulse((p) => p + 1)
  }

  const { ref: secRef, cls: secCls, entered } = useEnter<HTMLElement>()
  const n = votes.length
  const help = time?.closed
    ? 'Voting has closed. The crown goes on at the party.'
    : `${time ? `Judged at ${time.at}. ` : ''}Tap a costume to vote; one vote per phone.`
  return (
    <section ref={secRef} className={`gsec contest${secCls}`} data-testid="contest-entry" data-section="contest">
      <p className="gsec__label">
        Contest
        <small data-testid="contest-votes-in">
          {n} {n === 1 ? 'vote' : 'votes'}
        </small>
      </p>
      <p className="gsec__help">{help}</p>

      {!mine && (
        <form className="center" onSubmit={submit}>
          <input
            value={costume}
            maxLength={40}
            placeholder={photoErr ? 'That file is not a photo' : 'Your costume'}
            aria-label="Your costume"
            onChange={(e) => setTyped(e.target.value)}
            data-testid="contest-costume"
          />
          <label className={`center__photo${photo ? ' has-photo' : ''}`} title={photo ? 'Change the photo' : 'Add a photo (it stays on this phone)'} data-testid="contest-photo">
            <input type="file" accept="image/*" capture="environment" onChange={(e) => void pick(e.target.files?.[0])} />
            {photo ? <img src={photo} alt="Your costume" draggable={false} /> : <Camera size={16} />}
          </label>
          <button type="submit" disabled={!costume.trim()} data-testid="contest-enter">
            Enter
          </button>
        </form>
      )}
      {w.asking === 'contest' && w.ask}

      <div className="ctiles" role="radiogroup" aria-label="Vote for a costume">
        {tiles.map((e, i) => {
          const on = myVote?.entryId === e.id
          return (
            <button
              key={e.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={time?.closed}
              className={`ctile${on ? ' on' : ''}${fresh(e.id) ? ' is-fresh' : ''}`}
              style={cssVars({ '--i': i })}
              onClick={() => cast(e.id)}
              data-testid={`contest-vote-${slug(e.by)}`}
            >
              <span className="ctile__pic">
                <Face entry={e} size="tile" />
                {e.id === leadId && (
                  // keyed so the crown lands again when the lead changes or the section enters
                  <span key={`${leadId}:${entered}`} className="ctile__crown" title="Leading">
                    <Crown size={11} />
                  </span>
                )}
                {e === mine && <span className="ctile__you">You</span>}
                {on && <span key={pulse} className="ctile__ring" aria-hidden="true" />}
              </span>
              <b>{e.by}</b>
              <small>{e.costume}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

/* ---------- the host: what Pulse needs ---------- */

export function useContestBoard() {
  const { all, votes } = useContest()
  const time = useContestTime()
  const [crown, setCrownState] = useState(() => crownOn(partyDb))
  const rows = useMemo(() => standings(all, votes), [all, votes])
  const lead = rows[0]?.votes ? rows[0] : null
  const toggle = () => {
    const on = !crown
    setCrown(partyDb, on)
    setCrownState(on)
    syncLeader()
  }
  const caption = !time
    ? 'Add a costume contest to the night to crown the leader.'
    : !crown
      ? `The party picks its own winner at ${time.crowns}.`
      : lead
        ? `The leader is crowned at ${time.crowns} in the party.`
        : `No votes yet. The party picks at ${time.crowns}.`
  return { rows, votes: votes.length, lead, crown, toggle, caption }
}

/** "Crown the leader in the party": a small switch with the crown on its knob */
export function CrownSwitch({ crown, toggle }: { crown: boolean; toggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={crown} aria-label="Crown the leader in the party" title="Crown the leader in the party" className={`cswitch${crown ? ' on' : ''}`} onClick={toggle} data-testid="contest-crown">
      <span className="cswitch__knob">
        <Crown size={10} />
      </span>
    </button>
  )
}

/** the standings, collapsed to the top 3 */
export function ContestTop3({ rows, lead }: { rows: Standing[]; lead: Standing | null }) {
  const max = Math.max(1, ...rows.map((r) => r.votes))
  const shown = rows.slice(0, 3)
  return (
    <>
      <ol className="cstand" data-testid="contest-host">
        {shown.map((r, i) => (
          <li key={r.entry.id} className={`cstand__row${r === lead ? ' is-lead' : ''}`} data-testid={`contest-standing-${slug(r.entry.by)}`}>
            <span className="cstand__rank">{r === lead ? <Crown size={11} /> : i + 1}</span>
            <Face entry={r.entry} size="row" />
            <span className="cstand__who">
              <b>{r.entry.by}</b>
              <small>{r.entry.costume}</small>
            </span>
            <span className="cstand__n">{r.votes}</span>
            <span className="cstand__bar" aria-hidden="true">
              <i style={{ transform: `scaleX(${r.votes / max})` }} />
            </span>
          </li>
        ))}
      </ol>
      {rows.length > shown.length && <p className="pulse__fine">+ {rows.length - shown.length} more entered</p>}
    </>
  )
}
