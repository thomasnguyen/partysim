// The guest card: click a guest in the house and read their night. Name and costume, a thought in their own voice,
// three needs read off the numbers the mood model drains from, and their night so far as dated beats. It rides over
// the guest through anchorBridge (a following anchor); on a phone it sits above the timeline. Polls the world at 4 Hz.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInspect } from '../state/inspect'
import { simFrame, slotOf } from '../sim/host'
import { clockLabel } from '../sim/clock'
import { COSTUMES, makeReadout, MOOD_GRUMPY, MOOD_HAPPY, STORY, type GuestReadout, type World } from '../sim/types'
import { registerAnchor, type Anchor } from './anchorBridge'
import { beatLine, metWho, placeWord, thoughtOf, toneOf } from './guestStory'
import { firstOf } from './guestKit'
import { PHONE, useMedia } from './media'
import { cssVars } from './cssVars'
import { X } from './icons'
import { exposeDev } from '../dev'
import './guestcard.css'

/** beats shown; older ones fold into "N earlier" */
const BEATS = 3
/** the card floats this high over the guest's feet (world metres): clear of the head and its emote bubble */
const CARD_H = 2.2
const NAME_H = 1.9
/** clear of the stepper and the CTA row along the top; a card that would cross it hangs below the guest's feet */
const TOP_SAFE = 96
/** clear of the timeline bar along the bottom */
const BOTTOM_SAFE = 132

interface Beat {
  /** position in the log, a stable key */
  k: number
  at: string
  text: string
  tone: 'up' | 'down' | ''
}
interface View {
  id: number
  name: string
  variant: number
  r: GuestReadout
  thought: string
  beats: Beat[]
  earlier: number
  /** the beat that sums up their night so far: going home early or winning, else the latest */
  outcome: Beat | null
  /** party minute read */
  minute: number
  /** first names: the friends they arrived with, and the guests from outside that group they have met (in order) */
  cameWith: string[]
  met: string[]
}
/** the same guest's night in the run before a restart or a scrub back: the fix, compared */
interface LastRun {
  id: number
  by: string
  mood: string
  beat: Beat
}

/** an anchor that follows guest `id` across slot shuffles; hidden while that guest is not at the party */
function guestAnchor(height: number, id: () => number | null, flip?: Anchor['flip']): Anchor {
  const point: [number, number] = [0, 0]
  return {
    el: null,
    point,
    height,
    flip,
    follow: () => {
      const w = simFrame.world
      const i = slotOf(w, id())
      if (!w || i < 0) return false
      const g = w.guests
      const a = simFrame.alpha
      point[0] = g.px[i] + (g.x[i] - g.px[i]) * a
      point[1] = g.py[i] + (g.y[i] - g.py[i]) * a
      return true
    },
  }
}

const cardAnchor = guestAnchor(CARD_H, () => useInspect.getState().id, { top: TOP_SAFE, bottom: BOTTOM_SAFE, height: -0.15, lift: 16 })
const nameAnchor = guestAnchor(NAME_H, () => {
  const s = useInspect.getState()
  return s.hover !== s.id ? s.hover : null
})

const scratch = makeReadout()

// evidence scripts find a guest to click (plan x, y; window.__project puts it on screen)
exposeDev('__inspect', {
  store: useInspect,
  guests: () => {
    const w = simFrame.world
    const out: number[][] = []
    if (!w) return out
    for (let i = 0; i < w.guests.count; i++) {
      w.inspect(i, scratch)
      out.push([w.guests.id[i], w.guests.x[i], w.guests.y[i], scratch.mood, scratch.doing, w.guests.talk[i], w.guests.gripe[i]])
    }
    return out
  },
})

/** read guest `id` off the world now, or null when they are not at the party */
function readGuest(id: number): View | null {
  const w = simFrame.world
  const i = slotOf(w, id)
  if (!w || i < 0) return null
  w.inspect(i, scratch)
  const r = { ...scratch }
  const { layout, party } = useToy.getState()
  const label = (k: number) => w.storyLabel(k)
  const log = w.story
  const from = Math.max(0, log.written - log.cap)
  const all: Beat[] = []
  let outcome: Beat | null = null
  const name = (k: number) => firstOf(w.nameOfId(k))
  const met: string[] = []
  for (let k = from; k < log.written; k++) {
    const j = k % log.cap
    if (log.id[j] !== id) continue
    const b: Beat = { k, at: clockLabel(log.t[j], party.startMin), text: beatLine(log.kind[j], log.arg[j], label, name), tone: toneOf(log.kind[j], log.arg[j]) }
    all.push(b)
    if (log.kind[j] === STORY.early || log.kind[j] === STORY.won) outcome = b
    if (log.kind[j] === STORY.met) {
      const who = name(metWho(log.arg[j]))
      if (!met.includes(who)) met.push(who)
    }
  }
  return {
    id,
    name: w.guestName(i),
    variant: w.guests.variant[i],
    r,
    thought: thoughtOf(r, placeWord(layout, w.guests.x[i], w.guests.y[i]), label),
    beats: all.slice(-BEATS),
    earlier: Math.max(0, all.length - BEATS),
    outcome: outcome ?? all[all.length - 1] ?? null,
    minute: w.minute,
    cameWith: w.cameWith(i).map(name),
    met,
  }
}

/** has guest `id` already gone home in this run (so the card closes), rather than not arrived yet (so it waits)? */
function wentHome(id: number): boolean {
  const log = simFrame.world?.story
  if (!log) return false
  for (let k = Math.max(0, log.written - log.cap); k < log.written; k++) {
    const j = k % log.cap
    if (log.id[j] === id && (log.kind[j] === STORY.early || log.kind[j] === STORY.home)) return true
  }
  return false
}

/** the run the card last read: a new world or the clock going back starts a new run */
const run = { world: null as World | null, minute: 0, last: null as View | null }
let lastRun: LastRun | null = null

/** "Mabel", "Mabel and Ozzie", "Mabel, Ozzie and Petra", "Mabel, Ozzie and 3 more" */
function listOf(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length > 3) return `${names.slice(0, 2).join(', ')} and ${names.length - 2} more`
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

const moodWord = (m: number) => (m >= MOOD_HAPPY ? 'happy' : m < MOOD_GRUMPY ? 'grumpy' : 'okay')

/** a need's bar; `low` is where it costs the guest mood (half for the needs, the grumpy line for mood itself) */
function Need({ label, value, i, low = value < 0.5 }: { label: string; value: number; i: number; low?: boolean }) {
  return (
    <li className={`guestcard__need${low ? ' low' : ''}`} style={cssVars({ '--i': i })}>
      <span>{label}</span>
      <i className="guestcard__bar" aria-hidden="true">
        <b style={{ transform: `scaleX(${Math.max(0.04, Math.min(1, value)).toFixed(3)})` }} />
      </i>
    </li>
  )
}

export function GuestCard() {
  const id = useInspect((s) => s.id)
  const hover = useInspect((s) => s.hover)
  const close = useInspect((s) => s.open)
  const visible = useToy((s) => s.stage === 'plan' && s.phase === 'live' && !s.cinematic && !s.editing)
  const phone = useMedia(PHONE)
  const [view, setView] = useState<View | null>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const nameRef = useRef<HTMLDivElement>(null)

  // 4 Hz: the card's numbers and story; the card closes when its guest is no longer at the party
  useEffect(() => {
    if (id === null || !visible) {
      setView(null)
      return
    }
    const tick = () => {
      const w = simFrame.world
      if (w && (w !== run.world || w.minute < run.minute - 0.5)) {
        // a restart or a scrub back: remember how this guest's night had gone, to set beside the new one
        const was = run.last
        if (run.world && was && was.id === id && was.outcome && was.beats.length > 1) {
          lastRun = { id, by: clockLabel(was.minute, useToy.getState().party.startMin), mood: moodWord(was.r.mood), beat: was.outcome }
        }
        run.world = w
        run.last = null
      }
      run.minute = w?.minute ?? 0
      const v = readGuest(id)
      if (!v) {
        // gone home: close; not here yet (a restart, a scrub back): wait for them
        if (wentHome(id)) useInspect.getState().open(null)
        else setView(null)
        return
      }
      run.last = v
      setView(v)
    }
    tick()
    const t = window.setInterval(tick, 250)
    return () => window.clearInterval(t)
  }, [id, visible])

  // one popover at a time: the event editor, the reaper or a room opening closes the card
  const other = useToy((s) => !!s.party.selectedEventId || s.party.attractionSelected || !!s.selectedRoomId)
  useEffect(() => {
    if (other) useInspect.getState().open(null)
  }, [other])

  useEffect(() => {
    if (id === null) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') useInspect.getState().open(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [id])

  const showCard = visible && !!view
  useLayoutEffect(() => {
    if (!showCard || phone) return
    cardAnchor.el = cardRef.current
    const off = registerAnchor(cardAnchor)
    return () => {
      cardAnchor.el = null
      off()
    }
  }, [showCard, phone])

  const hoverName = visible && !phone && hover !== null && hover !== id ? simFrame.world?.guestName(slotOf(simFrame.world, hover)) : ''
  const showName = !!hoverName
  useLayoutEffect(() => {
    if (!showName) return
    nameAnchor.el = nameRef.current
    const off = registerAnchor(nameAnchor)
    return () => {
      nameAnchor.el = null
      off()
    }
  }, [showName])

  return (
    <>
      {showName && (
        <div ref={nameRef} className="tag-anchor gname-anchor" style={{ opacity: 0 }}>
          <span className="gname" data-testid="guest-hover-name">
            {hoverName}
          </span>
        </div>
      )}
      {showCard && view && <Card view={view} last={lastRun?.id === view.id ? lastRun : null} phone={phone} cardRef={cardRef} onClose={() => close(null)} />}
    </>
  )
}

function Card({ view, last, phone, cardRef, onClose }: { view: View; last: LastRun | null; phone: boolean; cardRef: React.RefObject<HTMLDivElement | null>; onClose: () => void }) {
  const c = COSTUMES[view.variant] ?? COSTUMES[0]
  const mood = moodWord(view.r.mood)
  const { r } = view
  const body = (
    <div className="guestcard" key={view.id} data-testid="guest-card" role="dialog" aria-label={`${view.name}'s night`}>
      <div className="guestcard__head">
        <span className="guestcard__disc" style={{ background: c.body, color: c.ink }} aria-hidden="true">
          {firstOf(view.name).charAt(0).toUpperCase()}
        </span>
        <span className="guestcard__who">
          <b className="guestcard__name" data-testid="guest-card-name">{view.name}</b>
          <span className="guestcard__sub">
            {c.name} · <em className={`guestcard__mood ${mood}`}>{mood}</em>
          </span>
        </span>
        <button type="button" className="guestcard__x" onClick={onClose} aria-label="Close" data-testid="guest-card-close">
          <X />
        </button>
      </div>
      <p className="guestcard__company" data-testid="guest-card-company">
        <span>{view.cameWith.length ? `Came with ${listOf(view.cameWith)}` : 'Came on their own'}</span>
        {view.met.length > 0 && <span className="guestcard__met">Met {listOf(view.met)}</span>}
      </p>
      <p className="guestcard__thought" key={view.thought} data-testid="guest-card-thought">
        {view.thought}
      </p>
      <ul className="guestcard__needs" aria-label="Needs">
        <Need label="Mood" value={r.mood} i={0} low={r.mood < MOOD_GRUMPY} />
        <Need label="Drink" value={r.drink} i={1} />
        <Need label="Space" value={r.room} i={2} />
        <Need label="Fun" value={r.fun} i={3} />
        <Need label="Food" value={r.food} i={4} />
      </ul>
      <ol className="guestcard__story" data-testid="guest-card-story" aria-label="Their night so far">
        {view.earlier > 0 && <li className="guestcard__earlier">{view.earlier} earlier</li>}
        {view.beats.map((b) => (
          <li key={b.k} className={`guestcard__beat ${b.tone}`}>
            <time>{b.at}</time>
            <span>{b.text}</span>
          </li>
        ))}
      </ol>
      {last && (
        <p className="guestcard__last" data-testid="guest-card-last">
          <span className="guestcard__last-k">Last run, by {last.by}</span>
          <span className={`guestcard__last-v ${last.beat.tone}`}>
            {last.beat.text} · {last.mood}
          </span>
        </p>
      )}
      <p className="guestcard__note">One rehearsal of the night, not a forecast</p>
    </div>
  )
  if (phone) return <div className="guestcard-dock">{body}</div>
  return (
    <div ref={cardRef} className="tag-anchor guestcard-anchor" style={{ opacity: 0 }}>
      {body}
    </div>
  )
}
