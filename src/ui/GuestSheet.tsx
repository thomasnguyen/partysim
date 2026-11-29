// The guest page's spine below the hero: who's coming, the jump strip, and the five
// sections (Bring · Tonight · Vote · Contest · Wall). Everything reads and writes the one party record (`partyDb`), so the
// host's stage 3 Pulse sees it live. Tonight reads the night's events from the store (partySync restores the host's night
// on a hosted link; the defaults otherwise): the schedule, each event's sheet, and "I'm in" on the games.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode, type RefObject } from 'react'
import { partyDb, useCollection } from '../party/db'
import type { CommentDoc, PollDoc, ReplyDoc, SignupDoc, SlotDoc, VoteDoc } from '../party/seed'
import { rulesOf, twistOf } from '../sim/games'
import { formatClock } from '../sim/clock'
import { detailOf, tonightOf, whereWord } from '../sim/runOfShow'
import type { PartyEvent } from '../sim/types'
import { useToy } from '../state/store'
import { ContestEntry } from './Contest'
import { EventGlyph, eventTone } from './EventChip'
import { Disc, countVotes, sameName, timeAgo, useEnter, useFresh, useSignups, whoKey, type Who } from './guestKit'
import { ChevronDown, TWIST_FX_SAYS, TwistFxGlyph } from './icons'
import { REDUCED, matches } from './media'
import { DUR_STAGE, EASE_GLIDE } from './motion'
import { cssVars } from './cssVars'
import './guest.css'


/** the sections, in page order; the jump strip's chips are these labels. Tonight only exists while the night has something on it. */
const JUMPS_ALL = [
  { id: 'potluck', label: 'Bring' },
  { id: 'tonight', label: 'Tonight' },
  { id: 'polls', label: 'Vote' },
  { id: 'contest', label: 'Contest' },
  { id: 'wall', label: 'Wall' },
] as const
/** Bring only exists once the page knows who is reading: Potluck renders nothing without a name */
const useJumps = (named: boolean) => {
  const hasTonight = useToy((s) => tonightOf(s.party.events).length > 0)
  return useMemo(() => JUMPS_ALL.filter((j) => (j.id !== 'tonight' || hasTonight) && (j.id !== 'potluck' || named)), [hasTonight, named])
}

/** one 12 px caps label with its status on the right, one help line, the content; nothing else. Enters on scroll. */
function Section({ id, label, status, help, children }: { id: string; label: string; status?: ReactNode; help?: ReactNode; children: ReactNode }) {
  const { ref, cls } = useEnter<HTMLElement>()
  return (
    <section ref={ref} className={`gsec${cls}`} data-testid={`guest-${id}`} data-section={id}>
      <p className="gsec__label">
        {label}
        {status !== undefined && <small>{status}</small>}
      </p>
      {help && <p className="gsec__help">{help}</p>}
      {children}
    </section>
  )
}

const scrollParent = (el: HTMLElement | null): HTMLElement | null => {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY
    if (o === 'auto' || o === 'scroll') return p
  }
  return null
}

/**
 * "Bring · Vote · Contest · Wall": a tap scrolls to the section, and the section under the sticky row lights its
 * chip. One ring slides between the chips (--ease-glide), it never jumps.
 */
export function JumpStrip({ card, stick, named }: { card: RefObject<HTMLElement | null>; stick: RefObject<HTMLElement | null>; named: boolean }) {
  const JUMPS = useJumps(named)
  const [active, setActive] = useState(-1)
  const lock = useRef(0)
  useEffect(() => {
    let raf = 0
    let later = 0
    const measure = () => {
      raf = 0
      const c = card.current
      const s = stick.current
      if (!c || !s) return
      // find which section is most visible: its top is closest to the sticky bar's bottom
      const stickyBottom = s.getBoundingClientRect().bottom
      let k = -1
      let closestDistance = Infinity
      JUMPS.forEach((j, i) => {
        const el = c.querySelector(`[data-section="${j.id}"]`)
        if (el) {
          const elTop = el.getBoundingClientRect().top
          const distance = Math.abs(elTop - stickyBottom)
          if (distance < closestDistance) {
            closestDistance = distance
            k = i
          }
        }
      })
      // only update state after the scroll settles
      if (performance.now() >= lock.current) setActive(k)
    }
    const frame = () => {
      if (!raf) raf = requestAnimationFrame(measure)
    }
    // once more after the scroll settles
    const on = () => {
      frame()
      window.clearTimeout(later)
      later = window.setTimeout(frame, 100)
    }
    document.addEventListener('scroll', on, { capture: true, passive: true })
    window.addEventListener('resize', on)
    // a post or an entry changes the page's length without a scroll
    const ro = new ResizeObserver(frame)
    if (card.current) ro.observe(card.current)
    measure()
    return () => {
      ro.disconnect()
      document.removeEventListener('scroll', on, { capture: true })
      window.removeEventListener('resize', on)
      cancelAnimationFrame(raf)
      window.clearTimeout(later)
    }
  }, [card, stick, JUMPS])

  const go = (i: number) => {
    const el = card.current?.querySelector<HTMLElement>(`[data-section="${JUMPS[i].id}"]`)
    if (!el) return
    setActive(i)
    lock.current = performance.now() + 500
    el.scrollIntoView({ behavior: matches(REDUCED) ? 'auto' : 'smooth', block: 'start' })
    // measure once scroll settles (scrollend event when available, else fallback)
    const measureAfterScroll = () => {
      if (card.current && stick.current) {
        const stickyBottom = stick.current.getBoundingClientRect().bottom
        let k = -1
        let closestDistance = Infinity
        JUMPS.forEach((j, idx) => {
          const section = card.current?.querySelector(`[data-section="${j.id}"]`)
          if (section) {
            const sectionTop = section.getBoundingClientRect().top
            const distance = Math.abs(sectionTop - stickyBottom)
            if (distance < closestDistance) {
              closestDistance = distance
              k = idx
            }
          }
        })
        setActive(k)
      }
      scroller?.removeEventListener('scrollend', measureAfterScroll)
    }
    const scroller = scrollParent(card.current)
    if (scroller?.addEventListener) {
      scroller.addEventListener('scrollend', measureAfterScroll, { once: true })
    }
    // also measure after a timeout in case scrollend doesn't fire
    window.setTimeout(measureAfterScroll, 1500)
  }
  return (
    <nav className={`jump${active >= 0 ? ' has-active' : ''}`} style={cssVars({ '--k': Math.max(0, active), '--n': JUMPS.length })} aria-label="Jump to" data-testid="jump-strip">
      <span className="jump__ring" aria-hidden="true" />
      {JUMPS.map((j, i) => (
        <button key={j.id} className={i === active ? 'on' : ''} aria-current={i === active ? 'true' : undefined} onClick={() => go(i)} data-testid={`jump-${j.id}`}>
          {j.label}
        </button>
      ))}
    </nav>
  )
}

/* ---------- who's coming: four discs and "6 going" on the RSVP row's right; a tap opens the names below ---------- */

export function WhoChip({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const replies = useCollection<ReplyDoc>('replies')
  const going = replies.filter((r) => r.answer === 'going')
  const fresh = useFresh(replies.map((r) => `${r.id}:${r.answer}`))
  // the count pops when a reply changes after the list first showed, never on first paint or hydration
  const bumped = going.some((r) => fresh(`${r.id}:going`))
  if (!going.length) return null
  const shown = going.slice(-4)
  return (
    <button className={`who${open ? ' is-open' : ''}`} onClick={onToggle} aria-expanded={open} data-testid="who-toggle">
      <span className="who__discs">
        {shown.map((r, i) => (
          <Disc key={r.id} name={r.by} i={i} fresh={fresh(`${r.id}:going`)} />
        ))}
      </span>
      <span key={going.length} className={`who__count${bumped ? ' is-bumped' : ''}`}>
        {going.length} going
      </span>
    </button>
  )
}

export function WhoList({ me }: { me: string }) {
  const replies = useCollection<ReplyDoc>('replies')
  const going = replies.filter((r) => r.answer === 'going')
  const maybe = replies.filter((r) => r.answer === 'maybe')
  return (
    <ul className="who__list" data-testid="who-list">
      {[...going, ...maybe].map((r, i) => (
        <li key={r.id} style={cssVars({ '--i': i })}>
          <Disc name={r.by} />
          <b>{sameName(r.by, me) ? `${r.by} (you)` : r.by}</b>
          <span>{r.answer === 'maybe' ? 'maybe' : r.costume || 'costume tbd'}</span>
        </li>
      ))}
    </ul>
  )
}

/* ---------- Bring ---------- */

function Potluck({ w }: { w: Who }) {
  const slots = useCollection<SlotDoc>('potluck')
  const [v, setV] = useState('')
  const fresh = useFresh(slots.map((s) => `${s.id}:${s.claimedBy ?? ''}`))
  const claimed = slots.filter((s) => s.claimedBy).length
  if (!w.who) return null
  const add = (e: FormEvent) => {
    e.preventDefault()
    const item = v.trim().replace(/^i'?m bringing\s+/i, '').slice(0, 48)
    if (!item) return
    w.need('potluck', (by) => {
      partyDb.add<SlotDoc>('potluck', { by, item: item.charAt(0).toUpperCase() + item.slice(1), claimedBy: by })
      setV('')
    })
  }
  return (
    <Section id="potluck" label="Bring" status={slots.length ? `${claimed} of ${slots.length}` : undefined} help="Claim a slot, or add what you're bringing.">
      <ul className="pot">
        {slots.map((s, i) => {
          const mine = sameName(s.claimedBy, w.who)
          return (
            <li key={s.id} className={`pot__row${s.claimedBy ? ' has' : ''}${fresh(`${s.id}:${s.claimedBy ?? ''}`) ? ' is-fresh' : ''}`} style={cssVars({ '--i': i })}>
              <span className="pot__item">{s.item}</span>
              {s.claimedBy ? (
                mine ? (
                  <button className="pot__mine" onClick={() => partyDb.update<SlotDoc>('potluck', s.id, { claimedBy: null })} data-testid={`potluck-undo-${i}`}>
                    <Disc name={s.claimedBy} /> You <i>undo</i>
                  </button>
                ) : (
                  <span className="pot__by">
                    <Disc name={s.claimedBy} /> {s.claimedBy}
                  </span>
                )
              ) : (
                <button className="pot__claim" onClick={() => w.need('potluck', (by) => partyDb.update<SlotDoc>('potluck', s.id, { claimedBy: by }))} data-testid={`potluck-claim-${i}`}>
                  I'll bring it
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {w.asking === 'potluck' && w.ask}
      <form className="gadd" onSubmit={add}>
        <input value={v} maxLength={60} placeholder="Deviled eyeballs" onChange={(e) => setV(e.target.value)} data-testid="potluck-input" />
        <button type="submit" disabled={!v.trim()} data-testid="potluck-add">
          Add
        </button>
      </form>
    </Section>
  )
}

/* ---------- Tonight: the night as a schedule, each event's sheet, and "I'm in" on the games ---------- */

/** the gutter clock, stacked: "10:30" over "pm", so a long time never crowds the toy beside it */
const Gutter = ({ min }: { min: number }) => {
  const m = ((min % 1440) + 1440) % 1440
  return (
    <time className="tn__time">
      <b>{formatClock(min, { minutes: 'nonzero', suffix: false })}</b>
      <small>{m >= 720 ? 'pm' : 'am'}</small>
    </time>
  )
}

/** scroll to another section of the page (the contest, the potluck) from a row that points at it */
const goTo = (el: HTMLElement | null, id: string) => {
  const target = el?.closest('.gcard')?.querySelector<HTMLElement>(`[data-section="${id}"]`)
  target?.scrollIntoView({ behavior: matches(REDUCED) ? 'auto' : 'smooth', block: 'start' })
}

/**
 * One row of the night: the time in the gutter, the toy on the rail, then what happens, where, who runs it, what to
 * bring and the prize; a game adds the twist, "I'm in" with who is in, and the three steps behind "How to play".
 */
function TonightRow({ ev, i, startMin, w, ins, fresh }: { ev: PartyEvent; i: number; startMin: number; w: Who; ins: SignupDoc[]; fresh: (k: string) => boolean }) {
  const rules = rulesOf(ev)
  const det = detailOf(ev)
  const twist = twistOf(ev)
  // a game is anything a guest can join: a preset with rules, or a game of the host's own with a how-to
  const game = !!rules || (ev.kind === 'game' && !!ev.notes?.trim())
  const [open, setOpen] = useState(false)
  const mine = ins.find((s) => sameName(s.by, w.who))
  const li = useRef<HTMLLIElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  // where the guest's disc takes off from on "I'm in": their own disc in the going stack if it is there, else the button under their thumb
  const from = useRef<DOMRect | null>(null)
  const toggle = () =>
    w.need(`play:${ev.id}`, (by) => {
      const cur = partyDb.list<SignupDoc>('signups').find((s) => s.event === ev.id && sameName(s.by, by))
      if (cur) {
        partyDb.remove('signups', cur.id)
        return
      }
      const own = document.querySelector<HTMLElement>(`.who__discs .disc[data-who="${whoKey(by)}"]`)
      from.current = (own ?? btn.current)?.getBoundingClientRect() ?? null
      partyDb.add<SignupDoc>('signups', { by, event: ev.id })
    })
  // the disc flies that distance (FLIP) and lands in the game's stack with a squash, on the one snap this page has
  useLayoutEffect(() => {
    const start = from.current
    if (!start || !mine || !li.current) return
    from.current = null
    if (matches(REDUCED)) return
    const disc = li.current.querySelector<HTMLElement>(`.game__discs .disc[data-who="${whoKey(mine.by)}"]`)
    if (!disc) return
    const end = disc.getBoundingClientRect()
    const dx = start.left + start.width / 2 - (end.left + end.width / 2)
    const dy = start.top + start.height / 2 - (end.top + end.height / 2)
    const snap = getComputedStyle(document.documentElement).getPropertyValue('--ease-snap').trim() || EASE_GLIDE
    disc.animate(
      [
        { transform: `translate(${dx}px, ${dy}px) scale(.7)`, opacity: 0.5 },
        { transform: 'translate(0, 0) scale(1.12, .88)', opacity: 1, offset: 0.78 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: DUR_STAGE, easing: snap, fill: 'both' },
    )
  }, [mine])
  // six discs fit beside the count at 390, so the demo's sixth guest joins without pushing the first one out
  const shown = ins.slice(-6)
  const more = rules || ev.notes
  return (
    <li ref={li} className={`game tn${open ? ' is-open' : ''}${mine ? ' is-mine' : ''}${game ? ' tn--game' : ''}`} style={cssVars({ '--i': i })} data-testid={game ? `game-${ev.id}` : `tonight-${ev.id}`}>
      <Gutter min={startMin + ev.at} />
      <span className={`game__glyph tn__glyph ${eventTone(ev.kind)}`} aria-hidden="true">
        <EventGlyph icon={ev.icon} size={18} />
      </span>
      <div className="tn__body">
        <div className="game__head tn__head">
          <span className="game__title">
            <b>{ev.label}</b>
            <small>{det.pitch || rules?.players || `${ev.duration} minutes ${whereWord(ev)}`}</small>
          </span>
        </div>
        {/* the sheet: where, who runs it, what to bring (lit, it is the one thing asked of you), the prize */}
        <p className="tn__meta">
          <span className="tn__where">{[whereWord(ev), det.runBy && `${det.runBy} runs it`].filter(Boolean).join(' · ')}</span>
          {det.bring && <span className="tn__bring">Bring {det.bring.charAt(0).toLowerCase() + det.bring.slice(1)}</span>}
        </p>
        {det.prize && (
          <p className="tn__prize">
            <span>Prize</span> {det.prize}
          </p>
        )}
        {det.categories.length > 0 && (
          <p className="tn__cats" data-testid={`categories-${ev.id}`}>
            {det.categories.map((c) => (
              <span key={c}>{c}</span>
            ))}
            <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'contest')} data-testid={`tonight-enter-${ev.id}`}>
              Enter below
            </button>
          </p>
        )}
        {ev.preset === 'food' && (
          <p className="tn__cats">
            <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'potluck')} data-testid={`tonight-bring-${ev.id}`}>
              Claim a dish under Bring
            </button>
          </p>
        )}
        {twist && (
          <p className="game__twist">
            <span className="game__chip">
              {twist.name}
              {twist.fx && <TwistFxGlyph className="game__chip-fx" />}
            </span>
            <span className="game__rule">{twist.text}</span>
            {/* a twist with fx: what the house will do, so a guest knows the room itself is in on it */}
            {twist.fx && (
              <span className="game__fx">
                <TwistFxGlyph />
                {TWIST_FX_SAYS[twist.fx]}
              </span>
            )}
          </p>
        )}
        {game && (
          <div className="game__foot">
            <button
              ref={btn}
              key={mine ? 'in' : 'out'}
              className={`game__in${mine ? ' on' : ''}`}
              aria-pressed={!!mine}
              onClick={toggle}
              data-testid={`signup-${ev.id}`}
            >
              {mine ? "You're in" : "I'm in"}
              {mine && <i>undo</i>}
            </button>
            {ins.length > 0 && (
              <span className="game__who" data-testid={`signups-${ev.id}`}>
                <span className="game__discs">
                  {shown.map((s, k) => (
                    <Disc key={s.id} name={s.by} i={k} fresh={fresh(s.id)} />
                  ))}
                </span>
                <span key={ins.length} className={`game__count${ins.some((s) => fresh(s.id)) ? ' is-bumped' : ''}`}>
                  {ins.length} in
                </span>
              </span>
            )}
            {more && (
              <button className="game__how" onClick={() => setOpen((o) => !o)} aria-expanded={open} data-testid={`howto-${ev.id}`}>
                How to play
                <ChevronDown size={12} strokeWidth={2} />
              </button>
            )}
          </div>
        )}
        {w.asking === `play:${ev.id}` && w.ask}
        {game && more && (
          <div className="game__more" aria-hidden={!open} inert={!open}>
            <div className="game__morein">
              {rules ? (
                <>
                  <p className="game__setup">{rules.setup}</p>
                  <ol className="game__steps">
                    {rules.steps.map((st, k) => (
                      <li key={k} style={cssVars({ '--i': k })}>
                        {st}
                      </li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="game__setup">{ev.notes}</p>
              )}
            </div>
          </div>
        )}
      </div>
    </li>
  )
}

function Tonight({ w, startMin }: { w: Who; startMin: number }) {
  const events = useToy((s) => s.party.events)
  const rows = useMemo(() => tonightOf(events), [events])
  const { all, forEvent } = useSignups()
  const fresh = useFresh(all.map((s) => s.id))
  if (!rows.length) return null
  const games = rows.filter((ev) => rulesOf(ev) || (ev.kind === 'game' && ev.notes?.trim())).length
  const last = rows[rows.length - 1]
  // "8 to 11 pm" only when both ends share am/pm; a night that runs past midnight reads "8 pm to 1:50 am"
  const from = formatClock(startMin, { minutes: 'nonzero' })
  const until = formatClock(startMin + last.at + last.duration, { minutes: 'nonzero' })
  const span = `${from.slice(-2) === until.slice(-2) ? from.slice(0, -3) : from} to ${until}`
  return (
    <Section id="tonight" label="Tonight" status={span} help={games ? "What happens, where, and what to bring. Say you're in on a game." : 'What happens, where, and what to bring.'}>
      <ol className="games tnl" data-testid="tonight-list">
        <li className="tn tn--doors" style={cssVars({ '--i': 0 })}>
          <Gutter min={startMin} />
          <span className="tn__dot" aria-hidden="true" />
          <div className="tn__body">
            <b>Doors open</b>
            <small>In costume. The drinks are out back.</small>
          </div>
        </li>
        {rows.map((ev, i) => (
          <TonightRow key={ev.id} ev={ev} i={i + 1} startMin={startMin} w={w} ins={forEvent(ev.id)} fresh={fresh} />
        ))}
      </ol>
    </Section>
  )
}

/* ---------- Vote ---------- */

function Polls({ w }: { w: Who }) {
  const polls = useCollection<PollDoc>('polls')
  const votes = useCollection<VoteDoc>('votes')
  const device = useMemo(() => partyDb.deviceId(), [])
  // the bars grow only for a vote cast on this visit, never on mount
  const [justVoted, setJustVoted] = useState<string[]>([])
  if (!polls.length) return null
  const ids = new Set(polls.map((p) => p.id))
  const total = votes.filter((v) => ids.has(v.pollId)).length
  return (
    <Section id="polls" label="Vote" status={`${total} ${total === 1 ? 'vote' : 'votes'}`} help="Pick one. The results show once you have; tap another to change it.">
      {polls.map((p, pi) => {
        const mine = votes.find((v) => v.pollId === p.id && (w.who ? sameName(v.by, w.who) : v.device === device))
        const n = countVotes(p, votes)
        const sum = n.reduce((a, b) => a + b, 0)
        const top = Math.max(...n)
        return (
          <div key={p.id} className="poll" style={cssVars({ '--i': pi })} data-testid={`poll-${pi}`}>
            <p className="poll__q">{p.q}</p>
            {mine ? (
              <ul className={`poll__bars${justVoted.includes(p.id) ? ' is-new' : ''}`}>
                {p.options.map((o, oi) => (
                  <li key={o} className={`poll__bar${n[oi] === top ? ' lead' : ''}${mine.option === oi ? ' mine' : ''}`} style={cssVars({ '--v': sum ? n[oi] / sum : 0, '--i': oi })}>
                    <span className="poll__fill" aria-hidden="true" />
                    <span className="poll__label">{o}</span>
                    <b>{sum ? Math.round((n[oi] / sum) * 100) : 0}%</b>
                    {/* the whole bar moves the vote: one update, so the poll's total never changes */}
                    <button
                      type="button"
                      className="poll__pick"
                      aria-label={`Vote for ${o}`}
                      aria-pressed={mine.option === oi}
                      onClick={() => {
                        if (oi !== mine.option) partyDb.update<VoteDoc>('votes', mine.id, { option: oi })
                      }}
                      data-testid={`poll-${pi}-bar-${oi}`}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <div className="poll__opts">
                {p.options.map((o, oi) => (
                  <button
                    key={o}
                    className="poll__opt"
                    onClick={() => {
                      setJustVoted((j) => [...j, p.id])
                      partyDb.add<VoteDoc>('votes', { by: w.who || 'guest', pollId: p.id, option: oi, device })
                    }}
                    data-testid={`poll-${pi}-opt-${oi}`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
    </Section>
  )
}

/* ---------- Wall ---------- */

function Wall({ w }: { w: Who }) {
  const comments = useCollection<CommentDoc>('comments')
  const [v, setV] = useState('')
  const fresh = useFresh(comments.map((c) => c.id))
  const list = useMemo(() => [...comments].sort((a, b) => a.at.localeCompare(b.at)).slice(-30), [comments])
  const listRef = useRef<HTMLOListElement>(null)
  
  // scroll the newest post into view when it's added
  useEffect(() => {
    const newestItem = listRef.current?.querySelector('.wall__item.is-fresh:last-child')
    if (newestItem) {
      newestItem.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [list])
  
  const post = (e: FormEvent) => {
    e.preventDefault()
    const text = v.trim().slice(0, 160)
    if (!text) return
    w.need('wall', (by) => {
      partyDb.add<CommentDoc>('comments', { by, text })
      setV('')
    })
  }
  return (
    <Section id="wall" label="Wall" status={comments.length ? `${comments.length}` : undefined} help="Everyone going reads this.">
      <ol ref={listRef} className="wall" data-testid="wall-list">
        {list.map((c, i) => (
          <li key={c.id} className={`wall__item${fresh(c.id) ? ' is-fresh' : ''}`} style={cssVars({ '--i': i })}>
            <Disc name={c.by} />
            <div>
              <p className="wall__meta">
                <b>{c.by}</b> <time dateTime={c.at}>{timeAgo(c.at)}</time>
              </p>
              <p className="wall__text">{c.text}</p>
            </div>
          </li>
        ))}
      </ol>
      {w.asking === 'wall' && w.ask}
      <form className="gadd" onSubmit={post}>
        <input value={v} maxLength={160} placeholder="Say something…" onChange={(e) => setV(e.target.value)} data-testid="comment-input" />
        <button type="submit" disabled={!v.trim()} data-testid="comment-post">
          Post
        </button>
      </form>
    </Section>
  )
}

/* ---------- Your night: what this guest said yes to, first under the RSVP row ---------- */

/** going: what they bring, play and wear, each empty row a link to where it is chosen; maybe and can't: one line */
function Mine({ w, startMin }: { w: Who; startMin: number }) {
  const replies = useCollection<ReplyDoc>('replies')
  const slots = useCollection<SlotDoc>('potluck')
  const { all } = useSignups()
  const events = useToy((s) => s.party.events)
  const reply = replies.find((r) => sameName(r.by, w.who))
  if (!reply) return null
  if (reply.answer === 'maybe')
    return (
      <Section id="mine" label="Your reply">
        <p className="gsec__help" data-testid="mine-maybe">
          Maybe is fine. The host sees it.
        </p>
      </Section>
    )
  if (reply.answer === 'cant')
    return (
      <Section id="mine" label="Your reply">
        <p className="gsec__help" data-testid="mine-cant">
          We'll miss you. Leave the host a line on the wall.{' '}
          <button
            type="button"
            className="tn__link"
            onClick={(e) => {
              goTo(e.currentTarget, 'wall')
              e.currentTarget.closest('.gcard')?.querySelector<HTMLInputElement>('[data-testid="comment-input"]')?.focus({ preventScroll: true })
            }}
            data-testid="mine-cant-wall"
          >
            Write on the wall
          </button>
        </p>
      </Section>
    )
  const bring = slots.filter((s) => sameName(s.claimedBy, w.who)).map((s) => s.item)
  const play = all
    .filter((s) => sameName(s.by, w.who))
    .flatMap((s) => {
      const ev = events.find((e) => e.id === s.event)
      return ev ? [`${ev.label} · ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}`] : []
    })
  return (
    <Section id="mine" label="Your night" help="What you said yes to.">
      <ul className="pot">
        <li className="pot__row" data-testid="mine-bring">
          <span className="mine__k">Bring</span>
          {bring.length ? (
            <span className="pot__item">{bring.join(', ')}</span>
          ) : (
            <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'potluck')}>
              Pick a dish
            </button>
          )}
        </li>
        <li className="pot__row" data-testid="mine-play">
          <span className="mine__k">Play</span>
          {play.length ? (
            <span className="pot__item">{play.join(', ')}</span>
          ) : (
            <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'tonight')}>
              Say you're in on a game
            </button>
          )}
        </li>
        <li className="pot__row" data-testid="mine-costume">
          <span className="mine__k">Costume</span>
          {reply.costume ? (
            <span className="pot__item">{reply.costume}</span>
          ) : (
            <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'contest')}>
              Enter the contest
            </button>
          )}
        </li>
      </ul>
    </Section>
  )
}

/** the sections, in the jump strip's order; `startMin` is the night's start (the link's, else the store's), for the games' clock */
export function GuestSections({ w, startMin }: { w: Who; startMin?: number }) {
  const storeStart = useToy((s) => s.party.startMin)
  const start = startMin ?? storeStart
  return (
    <>
      <Mine w={w} startMin={start} />
      <Potluck w={w} />
      <Tonight w={w} startMin={start} />
      <Polls w={w} />
      <ContestEntry w={w} />
      <Wall w={w} />
    </>
  )
}
