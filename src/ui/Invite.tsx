/**
 * Stage 3, "The invite", and the guest page it sends. The host sees the guest page inside a phone; the link opens
 * the same page full screen over the live house at night (`?invite=1`), with no HUD and no account. The night
 * itself rides in the link (inviteLink.ts: date, start, the two headline events, the guest's first name) so a second
 * phone shows the same party. Replies, potluck, polls and the wall live in the party record (`partyDb`, localStorage today).
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useTrailer } from '../trailer/store'
import { dateLine, eventsLine } from '../trailer/timeline'
import { nightsAway, parseDate } from '../sim/clock'
import { PARTY_LENGTH_MIN } from '../sim/types'
import { icsFor } from '../party/ics'
import { Cinematic } from './Cinematic'
import { Calendar, Play } from './icons'
import markPng from '../assets/brand/mark.png'
import { HOSTED, partyDb, useCollection } from '../party/db'
import { ensureSeed, type ReplyDoc } from '../party/seed'
import { GuestSections, JumpStrip, WhoChip, WhoList } from './GuestSheet'
import { firstOf, myVariant, nameFrom, sameName, useWho, type Who } from './guestKit'
import { recordOpen } from '../party/opens'
import { allInviteLinks, copyText, inviteLink, isGuestBoot, inviteMessage, readLink, useAddressee, useInvite } from './inviteLink'
import { cssVars } from './cssVars'
import { REDUCED, matches } from './media'
import { hasRestoredNight } from '../state/partySync'
import { Pulse } from './GuestHost'
import { InviteNumbers } from './InviteNumbers'
import { RecapCopy } from './RecapCopy'
import { DoorLayer } from './DoorLayer'
import { HauntSomeone } from './HauntSomeone'
import { GuestPoster } from './PosterButton'
import { useDoor } from '../state/door'
import './invite.css'

/* ---------- replies: the party record (src/party/db.ts) ---------- */

type Answer = ReplyDoc['answer']

/** when this page first rendered; a name typed later is still opened at this time */
const firstLoadAt = new Date().toISOString()

/** the guest's reply, read live from the party; the costume comes from their contest entry (one costume per guest) */
function useReply(w: Who) {
  const replies = useCollection<ReplyDoc>('replies')
  const mine = replies.find((r) => sameName(r.by, w.who)) ?? null
  const answer = (a: Answer) =>
    w.need('rsvp', (by) => {
      const cur = partyDb.list<ReplyDoc>('replies').find((r) => sameName(r.by, by))
      const entered = partyDb.list('contest').find((e) => sameName(e.by, by))
      const costume = cur?.costume || (typeof entered?.costume === 'string' ? entered.costume : '')
      // the look this phone picked rides along, so the figure that walks up the host's path wears it
      const look = sameName(by, partyDb.me()) ? myVariant() : null
      const picked = look !== null && Number.isInteger(look) ? { look } : {}
      if (cur) {
        // the first-answer time is `at`, never sent here; a different answer counts as a change
        if (cur.answer === a) {
          if (picked.look === undefined || picked.look === cur.look) return
          partyDb.update<ReplyDoc>('replies', cur.id, { costume, ...picked })
          return
        }
        partyDb.update<ReplyDoc>('replies', cur.id, { answer: a, costume, ...picked, changes: (Number.isFinite(cur.changes) ? (cur.changes ?? 0) : 0) + 1, changedAt: new Date().toISOString() })
      }
      else partyDb.add<ReplyDoc>('replies', { by, answer: a, costume, ...picked })
    })
  return { answer: mine?.answer ?? null, setAnswer: answer }
}

/* ---------- the guest card: the same page in the host's phone frame and on the guest's phone ---------- */

const ANSWERS: { id: Answer; label: string }[] = [
  { id: 'going', label: 'Going' },
  { id: 'maybe', label: 'Maybe' },
  { id: 'cant', label: "Can't" },
]

/** "SATURDAY NOV 14." */
const shoutDate = (iso: string) => {
  const d = parseDate(iso)
  return `${d.toLocaleDateString('en-US', { weekday: 'long' })} ${d.toLocaleDateString('en-US', { month: 'short' })} ${d.getDate()}.`.toUpperCase()
}

function GuestCard({ to, date, startMin, events, cover, live, where }: { to: string; date: string; startMin: number; events: string | null; cover?: string | null; live?: boolean; where?: string }) {
  const w = useWho(to)
  const reply = useReply(w)
  // only the guest's own page (live) records an open; the host's phone frame never does
  useEffect(() => {
    if (live && isGuestBoot() && w.who) recordOpen(w.who, firstLoadAt)
  }, [live, w.who])
  const card = useRef<HTMLElement>(null)
  const stick = useRef<HTMLDivElement>(null)
  const [whoOpen, setWhoOpen] = useState(false)
  // the RSVP row is sticky; a 1 px pin just above it says when it has left the top, so the row takes a backing
  const pin = useRef<HTMLSpanElement>(null)
  const [stuck, setStuck] = useState(false)
  useEffect(() => {
    const el = pin.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < window.innerHeight / 2))
    io.observe(el)
    return () => io.disconnect()
  }, [])
  // the trailer has just ended on the guest's own page and they have not answered: bring the RSVP row to the middle and
  // ring it once. Only the live page; the host's phone preview never plays the trailer into itself
  const cinematic = useToy((s) => s.cinematic)
  const wasCinematic = useRef(cinematic)
  const [asking, setAsking] = useState(false)
  const answered = reply.answer !== null
  useEffect(() => {
    const was = wasCinematic.current
    wasCinematic.current = cinematic
    if (!live || !was || cinematic || answered) return
    pin.current?.scrollIntoView({ block: 'center', behavior: matches(REDUCED) ? 'auto' : 'smooth' })
    setAsking(true)
    const t = window.setTimeout(() => setAsking(false), 2400)
    return () => window.clearTimeout(t)
  }, [cinematic, live, answered])
  // with a name: the name in cream, the date in hot orange under it; without one the date alone takes the cream line.
  // --chars lets the CSS shrink a long name to the line rather than clip it
  const name = to ? `${to.toUpperCase()}.` : shoutDate(date)
  // how close the night is, read before anything else; the date itself is the line under the name
  const away = nightsAway(date)
  const kicker = away > 1 ? `You're invited · ${away} nights away` : away === 1 ? "You're invited · tomorrow night" : away === 0 ? "Tonight. You're invited" : 'You were invited'
  // the night is over: the card says so and drops the calendar pill and the RSVP ask; the party record below stays
  const past = away < 0
  // the night into the guest's calendar: a .ics made on the phone, with a reminder the day before and no address
  const saveToCalendar = () => {
    const ics = icsFor({
      date,
      startMin,
      lengthMin: PARTY_LENGTH_MIN,
      title: 'Halloween party',
      description: [events, inviteLink(to)].filter(Boolean).join('\n'),
      uid: `${date}-${startMin}@hauntplan`,
    })
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
    const a = document.createElement('a')
    a.href = url
    a.download = 'halloween-party.ics'
    document.body.append(a)
    a.click()
    a.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <article ref={card} className={`gcard${live ? ' gcard--live' : ''}${past ? ' is-past' : ''}`} data-testid="guest-card">
      <div className="gcard__cover">
        {!live && (cover ? <img src={cover} alt="The house at night" draggable={false} /> : <span className="gcard__shimmer" aria-hidden="true" />)}
        {/* the title lines keep a compositor layer only while they blur in (invite.css); after that it goes */}
        <div className="gcard__title" onAnimationEnd={(e) => ((e.target as HTMLElement).style.willChange = 'auto')}>
          <p className="gcard__kicker" data-testid="guest-kicker">{kicker}</p>
          <h1 className={`gcard__head${to ? '' : ' is-dateonly'}`} style={to ? cssVars({ '--chars': name.length }) : undefined}>
            <span key={name} className="gcard__name">{name}</span>
            {to && <span className="gcard__date">{shoutDate(date)}</span>}
            <i className="gcard__rule" aria-hidden="true" />
          </h1>
        </div>
        <button className="gcard__play" onClick={() => useTrailer.getState().play(false)} data-testid="guest-trailer">
          <span className="gcard__playdot">
            <Play />
          </span>
          Watch the trailer
        </button>
      </div>
      <div className="gcard__body">
        <h2 style={cssVars({ '--i': 0 })} data-testid="guest-headline">
          {past ? 'This party has happened.' : 'Coming to your house.'}
        </h2>
        <p className="gcard__when" style={cssVars({ '--i': 1 })}>
          {dateLine(date, startMin)}
        </p>
        <button type="button" className="gcard__cal" onClick={saveToCalendar} data-testid="guest-calendar" style={cssVars({ '--i': 1 })}>
          <Calendar /> Add to calendar
        </button>
        {where && (
          <p className="gcard__where" style={cssVars({ '--i': 2 })} data-testid="guest-where">
            {/* non-breaking spaces: "· Map" wraps together with the address's last word, never alone at a line start */}
            {where}
            {'\u00a0·\u00a0'}
            <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`} target="_blank" rel="noopener noreferrer" data-testid="guest-map">
              Map
            </a>
          </p>
        )}
        {events && (
          <p className="gcard__events" style={cssVars({ '--i': 2 })}>
            {events}
          </p>
        )}
        <span ref={pin} className="gsec__pin" aria-hidden="true" />
        <div ref={stick} className={`gstick${stuck ? ' is-stuck' : ''}`} style={cssVars({ '--i': 3 })} data-testid="guest-rsvp">
          {!answered && (
            <p className="gcard__ask" data-testid="rsvp-ask">
              Are you coming?
            </p>
          )}
          <div className="gstick__row">
            <div className={`gcard__rsvp${asking && !answered ? ' is-asking' : ''}`} role="radiogroup" aria-label="Are you coming?">
              {ANSWERS.map((a) => (
                <button key={a.id} role="radio" aria-checked={reply.answer === a.id} className={reply.answer === a.id ? 'on' : ''} onClick={() => reply.setAnswer(a.id)} data-testid={`rsvp-${a.id}`}>
                  {a.label}
                </button>
              ))}
            </div>
            <WhoChip open={whoOpen} onToggle={() => setWhoOpen((o) => !o)} />
          </div>
          <JumpStrip card={card} stick={stick} named={!!w.who} />
        </div>
        {w.asking === 'rsvp' && w.ask}
        {whoOpen && <WhoList me={w.who} />}
        {live && !past && <HauntSomeone />}
        <GuestSections w={w} startMin={startMin} />
        <GuestPoster name={to} />
        {/* the open is recorded in the same party record as the replies, so the host sees it only when the replies reach them */}
        <p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap, and when you open this.' : 'No account. Your replies stay on this device for now.'}</p>
        {live && (
          <p className="gcard__brand">
            <img src={markPng} alt="" draggable={false} /> Made with PartySim
          </p>
        )}
      </div>
    </article>
  )
}

/* ---------- stage 3: the host's preview ---------- */

/** the WebGL canvas (preserveDrawingBuffer) scaled into a JPEG: the poster costs one drawImage */
const grabPoster = (): string | null => {
  const c = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!c || !c.width) return null
  const w = Math.min(900, c.width)
  const o = document.createElement('canvas')
  o.width = w
  o.height = Math.round((c.height * w) / c.width)
  o.getContext('2d')?.drawImage(c, 0, 0, o.width, o.height)
  try {
    return o.toDataURL('image/jpeg', 0.86)
  } catch {
    return null
  }
}

export function InviteStage() {
  const party = useToy((s) => s.party)
  const names = party.guestNames
  const to = useAddressee()
  const pick = useInvite((s) => s.to)
  const setTo = useInvite((s) => s.setTo)
  const poster = useInvite((s) => s.poster)
  const copied = useInvite((s) => s.copied)
  const where = useInvite((s) => s.where)
  const setWhere = useInvite((s) => s.setWhere)
  useState(() => ensureSeed(partyDb))
  const events = useMemo(() => eventsLine(party.events, party.startMin), [party.events, party.startMin])

  // grab the poster once the house has gone dark (and any fast-forward has landed)
  useEffect(() => {
    let timer = 0
    const tryGrab = () => {
      if (useToy.getState().party.seeking) {
        timer = window.setTimeout(tryGrab, 200)
        return
      }
      const p = grabPoster()
      if (p) useInvite.setState({ poster: p })
    }
    timer = window.setTimeout(tryGrab, 1400)
    return () => window.clearTimeout(timer)
  }, [])

  // the two quiet copies under the link: each says "Copied" only when the browser took it
  const [sent, setSent] = useState<{ what: 'message' | 'all'; ok: boolean } | null>(null)
  const copyOut = async (what: 'message' | 'all') => {
    const ok = await copyText(what === 'message' ? inviteMessage(to) : allInviteLinks())
    setSent({ what, ok })
    window.setTimeout(() => setSent((s) => (s?.what === what ? null : s)), 2600)
  }
  const says = (what: 'message' | 'all', idle: string) => (sent?.what === what ? (sent.ok ? 'Copied' : 'Could not copy') : idle)

  const chips = names.slice(0, 5).map(firstOf)
  return (
    <div className="stage-screen invite" data-testid="invite-screen">
      <div className="stage-scrim" aria-hidden="true" />
      <div className="hero stage-hero">
        <h1>Send it.</h1>
        <p>This is the page your guests open. No app, no account.</p>
      </div>
      <div className="inv">
        <div className={`inv__phone${poster ? ' has-poster' : ''}`}>
          <span className="inv__island" aria-hidden="true" />
          <div className="inv__screen">
            <GuestCard to={to} date={party.date} startMin={party.startMin} events={events} cover={poster} where={where} />
          </div>
          <span className="inv__glass" aria-hidden="true" />
        </div>
        <aside className="inv__side">
          <p className="scard__kicker">For</p>
          <div className="inv__chips" role="radiogroup" aria-label="Whose invite">
            {chips.map((n, i) => (
              <button key={`${n}-${i}`} role="radio" aria-checked={to === n} className={`scard__sample${to === n ? ' on' : ''}`} onClick={() => setTo(n)} data-testid={`invite-for-${n.toLowerCase()}`}>
                {n}
              </button>
            ))}
            <button role="radio" aria-checked={pick === '' || (!chips.length && !to)} className={`scard__sample${to === '' ? ' on' : ''}`} onClick={() => setTo('')} data-testid="invite-for-anyone">
              Anyone
            </button>
          </div>
          <label className="scard__kicker" htmlFor="invite-where">
            Where
          </label>
          <input
            id="invite-where"
            className="inv__where"
            defaultValue={where}
            placeholder="13 Hollow Lane, ring twice"
            maxLength={80}
            autoComplete="off"
            onBlur={(e) => setWhere(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') setWhere(e.currentTarget.value)
            }}
            data-testid="invite-where"
          />
          <p className="inv__note">Only on the guest page, never in the trailer or the poster. Anyone with the link can see it.</p>
          <p className="inv__link" data-testid="invite-link" title={inviteLink(to)}>
            {copied && <b>Copied · </b>}
            {inviteLink(to).replace(/^https?:\/\//, '')}
          </p>
          {names.length > 5 && (
            <p className="inv__more" data-testid="invite-more">
              +{names.length - 5} more on the list
            </p>
          )}
          <div className="inv__send">
            <button type="button" className="inv__ghost" onClick={() => void copyOut('message')} data-testid="invite-copy-message" data-sfx="copy" aria-live="polite">
              {says('message', 'Copy message')}
            </button>
            {names.length > 0 && (
              <button type="button" className="inv__ghost" onClick={() => void copyOut('all')} data-testid="invite-copy-all" data-sfx="copy" aria-live="polite">
                {says('all', `Copy all ${names.length} links`)}
              </button>
            )}
          </div>
        </aside>
        <div className="inv__left">
          <Pulse />
          <InviteNumbers />
          <RecapCopy />
        </div>
      </div>
    </div>
  )
}

/* ---------- the guest page: ?invite=1 ---------- */

/** a guest's phone (the house behind, the card over it) or laptop (a glass invite pane on the left, the house framed into the rest); the trailer one tap away */
export function GuestPage() {
  useState(() => ensureSeed(partyDb))
  const cinematic = useToy((s) => s.cinematic)
  const party = useToy((s) => s.party)
  const link = useMemo(() => readLink(), [])
  const date = link.date ?? party.date
  const startMin = link.startMin ?? party.startMin
  const events = link.events ?? eventsLine(party.events, startMin)
  const doorPhase = useDoor((s) => s.phase)
  // the guest's name: the link's, or (a link sent with no name) what they type on the door
  const [to, setTo] = useState(link.to)
  // one name everywhere: the page, the device's "me" (the trailer card, the RSVP and potluck asks) and the URL's `to`,
  // so a reload or a copied link keeps it
  const claimName = (typed: string) => {
    const name = nameFrom(typed)
    if (!name) return
    partyDb.setMe(name)
    const url = new URL(location.href)
    url.searchParams.set('to', name)
    history.replaceState(history.state, '', url)
    setTo(name)
  }

  // the camera holds the front door while this page is up (the host's own views never set it)
  useEffect(() => {
    useToy.getState().setDoorShot(true)
    return () => useToy.getState().setDoorShot(false)
  }, [])

  // the tab names the guest, so the phone's tab list and a bookmark say whose invite it is; the host's title comes back on leave
  useEffect(() => {
    const was = document.title
    document.title = to ? `${to}, you're invited · PartySim` : "You're invited · PartySim"
    return () => {
      document.title = was
    }
  }, [to])

  // the house at night with the party going, the camera holding still
  useEffect(() => {
    const s = useToy.getState()
    s.setHaunt(1)
    s.setFollow(false)
    // a saved party's real night already won at boot (restorePartyNight); the link's own params are only the fallback
    if (!hasRestoredNight()) {
      if (link.date) s.setPartyDate(link.date)
      if (link.startMin !== undefined) s.setStartMin(link.startMin)
    }
    let timer = 0
    const go = () => {
      timer = window.setTimeout(() => useToy.getState().seekParty(150), 2200)
    }
    if (window.__sceneReady) go()
    else window.addEventListener('hauntplan:scene-ready', go, { once: true })
    return () => {
      window.removeEventListener('hauntplan:scene-ready', go)
      window.clearTimeout(timer)
    }
  }, [link])

  return (
    <>
      <div className="stage-fx" aria-hidden="true" />
      <DoorLayer name={to} onName={link.to ? undefined : claimName} />
      <div className={`guest${cinematic || doorPhase !== 'open' ? ' is-hidden' : ''}`} data-testid="guest-page" aria-hidden={cinematic || doorPhase !== 'open'}>
        <GuestCard to={to} date={date} startMin={startMin} events={events} where={link.where} live />
      </div>
      <Cinematic />
    </>
  )
}
