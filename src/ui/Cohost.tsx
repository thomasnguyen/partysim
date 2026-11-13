// Jack the co-host's panel and nudge beside the rail's foot (spec cohost-jack). Everything he says comes from useCohost.
import { Fragment, useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useToy } from '../state/store'
import { useCohost } from '../state/cohost'
import type { ActionCard, CohostMessage } from '../cohost/types'
import { Arrow, Check, X } from './icons'
import { PHONE, REDUCED, matches, useMedia } from './media'
import { DUR_BASE } from './motion'
import { cssVars } from './cssVars'
import jackPng from '../assets/icons/jack.webp'
import './cohost.css'

/** the icon set by file stem: a card row names its art by stem (CardRow.art) */
const ICONS = import.meta.glob<string>('../assets/icons/*.webp', { eager: true, import: 'default' })
const iconOf = (stem: string) => ICONS[`../assets/icons/${stem}.webp`] ?? ICONS['../assets/icons/pumpkin.webp']

/** a starter's glyph, by what it asks (the store owns the words; the art is ours) */
const starterArt = (q: string, i: number) =>
  /wrong|fix|problem/i.test(q) ? 'trails' : /buy|left|budget|spend|\$/i.test(q) ? 'bag' : /plan|night|timeline/i.test(q) ? 'ticket' : (['trails', 'bag', 'ticket'][i % 3] ?? 'trails')

/** a starter's pill once the host has asked something: short enough that all three share one row. The pill still
    asks the whole question (byHeart in cohost/scripted.ts matches it exactly); a starter not listed keeps its words */
const STARTER_PILL: Record<string, string> = {
  "What's wrong with my night?": "What's wrong",
  'What can I buy with what is left?': 'What to buy',
  'Plan the night for me': 'Plan my night',
}

/** a reply's words land one after another, never longer than this in all */
const REVEAL_MS = 1700
const WORD_MS = 36
const revealOf = (words: number) => Math.min(WORD_MS, REVEAL_MS / Math.max(1, words))

/** messages already revealed once: reopening the panel shows them whole */
const revealed = new Set<number>()

/** the log's foot fades only while there is more below it (cohost.css .jack-log.more). A class, not state, so
    scrolling never re-renders the panel; 2 px of slack for fractional scroll positions */
const markMore = (log: HTMLElement) => log.classList.toggle('more', log.scrollHeight - log.scrollTop - log.clientHeight > 2)

/** where the rail's glass ends, from the bottom of the viewport: the panel and the nudge line up with Jack's tile */
function useRailBottom() {
  const [bottom, setBottom] = useState(0)
  useLayoutEffect(() => {
    const tiles = document.querySelector('[data-testid="build-rail"] .rail__tiles')
    if (!tiles) return
    const measure = () => setBottom(Math.max(0, Math.round(window.innerHeight - tiles.getBoundingClientRect().bottom)))
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(tiles)
    window.addEventListener('resize', measure)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [])
  return bottom
}

/** close Jack; if the focus was in his panel (or already dropped to the page), hand it back to his tile in the rail, so
    the keyboard picks up where it opened him instead of at the top of the page. The panel goes inert as it closes */
function closeJack() {
  const focused = document.activeElement
  const panel = document.querySelector('[data-testid="jack-panel"]')
  const inPanel = !focused || focused === document.body || !!panel?.contains(focused)
  useCohost.getState().setOpen(false)
  if (inPanel) document.querySelector<HTMLElement>('[data-testid="rail-jack"]')?.focus({ preventScroll: true })
}

/** Jack's panel and his nudge: stage 2, desktop, never during the trailer */
export function Cohost() {
  const cinematic = useToy((s) => s.cinematic)
  const live = useToy((s) => s.phase === 'live')
  const phone = useMedia(PHONE)
  const open = useCohost((s) => s.open)
  const nudge = useCohost((s) => s.nudge)
  const started = useCohost((s) => s.messages.length > 0)
  const bottom = useRailBottom()

  // Escape closes Jack before anything else hears it (the HUD's Escape then puts a toy down)
  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      closeJack()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [open])

  if (phone || cinematic) return null
  return (
    <div className="jack" style={cssVars({ '--rail-bottom': `${bottom}px` })}>
      {nudge && !open && live && (
        <button
          type="button"
          className="jack-nudge"
          data-testid="jack-nudge"
          data-sfx="open"
          onClick={() => {
            const { question } = nudge
            const c = useCohost.getState()
            c.setOpen(true)
            void c.ask(question)
          }}
        >
          {nudge.text}
          <small>{nudge.ask}</small>
        </button>
      )}
      {/* mounted from the first open on, so closing can glide out and reopening keeps the scroll */}
      {(open || started) && <Panel open={open} />}
    </div>
  )
}

function Panel({ open }: { open: boolean }) {
  const messages = useCohost((s) => s.messages)
  const busy = useCohost((s) => s.busy)
  const starters = useCohost((s) => s.starters)
  const [text, setText] = useState('')
  const [talking, setTalking] = useState(false)
  const talkTimer = useRef(0)
  const logRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const asked = messages.some((m) => m.from === 'host')

  // Jack nods while his words land
  const talk = (ms: number) => {
    window.clearTimeout(talkTimer.current)
    setTalking(true)
    talkTimer.current = window.setTimeout(() => setTalking(false), ms)
  }
  useEffect(() => () => window.clearTimeout(talkTimer.current), [])

  // the newest message is always in view; a Jack line too tall for the log (a long reply, or one with a card) opens at
  // its first line instead of its card's foot. offsetTop, not the bounding box: popin's transform is still running
  const last = messages.at(-1)
  useLayoutEffect(() => {
    const log = logRef.current
    if (!log) return
    log.scrollTop = log.scrollHeight
    const line = Array.from(log.querySelectorAll<HTMLElement>('.jack-msg--jack')).at(-1)
    if (line && line.offsetTop - 8 < log.scrollTop) log.scrollTop = line.offsetTop - 8
  }, [messages.length, last?.text, last?.state, open])

  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true })
  }, [open])

  // after every render (a new line, the starters hiding while Jack types, the panel opening), once the scroll is set
  useLayoutEffect(() => {
    if (logRef.current) markMore(logRef.current)
  })

  const send = (e: FormEvent) => {
    e.preventDefault()
    const q = text.trim()
    if (!q || busy) return
    setText('')
    void useCohost.getState().ask(q)
  }

  return (
    <section className={`jack-panel${open ? ' open' : ''}`} aria-label="Ask Jack" data-testid="jack-panel" inert={!open}>
      <div className={`jack-panel__host${talking ? ' talk' : ''}`} aria-hidden="true">
        <span className="jack-panel__candle" />
        <img src={jackPng} alt="" draggable={false} />
      </div>
      <header className="jack-panel__head">
        <div>
          <b>Jack</b>
          <span>Your co-host</span>
        </div>
        <button type="button" className="jack-panel__close" aria-label="Close Jack" data-testid="jack-close" onClick={closeJack}>
          <X />
        </button>
      </header>
      <div className="jack-log" ref={logRef} aria-live="polite" onScroll={(e) => markMore(e.currentTarget)}>
        {messages.map((m) => (m.from === 'host' ? <p key={m.id} className="jack-msg jack-msg--host">{m.text}</p> : <JackLine key={m.id} m={m} onTalk={talk} />))}
      </div>
      {!busy && starters.length > 0 && (
        <div className={`jack-starters${asked ? ' small' : ''}`}>
          {starters.map((q, i) => (
            <button key={q} type="button" data-testid={`jack-starter-${i}`} style={cssVars({ '--i': i })} onClick={() => void useCohost.getState().ask(q)}>
              {!asked && <img src={iconOf(starterArt(q, i))} alt="" draggable={false} />}
              <span>{asked ? (STARTER_PILL[q] ?? q) : q}</span>
            </button>
          ))}
        </div>
      )}
      <form className="jack-ask" onSubmit={send}>
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ask Jack about your night…"
          autoComplete="off"
          maxLength={300}
          aria-label="Ask Jack"
          data-testid="jack-input"
        />
        <button type="submit" aria-label="Send" data-testid="jack-send" disabled={busy || !text.trim()}>
          <Arrow />
        </button>
      </form>
    </section>
  )
}

/** one thing Jack says: typing dots, then his words one by one, then the card if he offers to do something */
function JackLine({ m, onTalk }: { m: CohostMessage; onTalk: (ms: number) => void }) {
  // decided once: a line that was on screen before (the panel reopened) shows whole
  const [fresh] = useState(() => !revealed.has(m.id) && !matches(REDUCED))
  const words = m.text.split(/\s+/).filter(Boolean)
  const step = revealOf(words.length)
  const revealMs = fresh ? Math.round(words.length * step + DUR_BASE) : 0

  // once per line, when its words arrive
  const arrived = useEffectEvent(() => {
    revealed.add(m.id)
    if (fresh) onTalk(revealMs)
  })
  const ready = !m.pending && !!m.text
  useEffect(() => {
    if (ready) arrived()
  }, [ready])

  if (m.pending) {
    return (
      <p className="jack-msg jack-msg--jack" aria-label="Jack is typing">
        <span className="jack-dots"><i /><i /><i /></span>
      </p>
    )
  }
  return (
    <>
      <p className="jack-msg jack-msg--jack">
        {fresh
          ? words.map((w, i) => (
              // the space sits outside the word: an inline-block drops its own trailing space
              <Fragment key={i}>
                <span className="jack-w" style={{ animationDelay: `${Math.round(i * step)}ms` }}>{w}</span>{' '}
              </Fragment>
            ))
          : m.text}
      </p>
      {m.card && <Card id={m.id} card={m.card} done={m.state === 'done'} delay={revealMs} />}
    </>
  )
}

function Card({ id, card, done, delay }: { id: number; card: ActionCard; done: boolean; delay: number }) {
  return (
    <div className="jack-card" style={cssVars({ '--d': `${delay}ms` })}>
      {card.rows.map((r, i) => (
        <div className="jack-card__row" key={i} style={cssVars({ '--i': i })}>
          {r.when && <span className="jack-card__when">{r.when}</span>}
          <img src={iconOf(r.art)} alt="" draggable={false} />
          <div>
            <span>{r.name}</span>
            {r.sub && <small>{r.sub}</small>}
          </div>
          {r.amount && <span className="jack-card__amt">{r.amount}</span>}
        </div>
      ))}
      {done ? (
        <p className="jack-card__done">
          <Check /> Done
          {card.undoable && (
            <>
              {' · '}
              <button type="button" data-testid="jack-undo" data-sfx="remove" onClick={() => useCohost.getState().undo(id)}>
                Undo
              </button>
            </>
          )}
        </p>
      ) : (
        <button type="button" className="jack-card__go" data-testid="jack-do" data-sfx="fix" onClick={() => useCohost.getState().act(id)}>
          {card.button}
        </button>
      )}
    </div>
  )
}
