// The guest side's shared kit: who is acting on this phone, a guest's costume disc, and the small helpers the guest
// page (GuestSheet), the host's Pulse (GuestHost), the contest (Contest) and the invite (Invite, inviteLink) share.
// The disc and the name ask are styled in guest.css, which the components that render them import.
import { useLayoutEffect, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { partyDb, useCollection } from '../party/db'
import type { PollDoc, SignupDoc, VoteDoc } from '../party/seed'
import { rulesOf, type GameRules } from '../sim/games'
import type { PartyEvent } from '../sim/types'
import { variantForName } from '../sim/names'
import { COSTUMES } from '../sim/types'
import { cssVars } from './cssVars'
import { REDUCED, matches } from './media'

export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? ''
/** what a guest typed as their name: the first word, at most 24 characters, capitalised; '' when they typed nothing */
export const nameFrom = (typed: string) => {
  const n = firstOf(typed).slice(0, 24)
  return n.charAt(0).toUpperCase() + n.slice(1)
}
export const sameName = (a: string | null | undefined, b: string | null | undefined) => !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase()
/** the key a disc carries in the DOM (`data-who`), so a guest's own disc can be found and flown (GuestSheet's "I'm in") */
export const whoKey = (name: string) => firstOf(name).toLowerCase()

/** this device's self-chosen look, from the costume picker in the name ask; null until they pick one */
export const myVariant = (): number | null => {
  const v = partyDb.pref('costume')
  return v !== null && v !== '' ? Number(v) : null
}

/** a first-name initial in a disc the colour of that guest's costume: self-chosen for this device's own name, else hashed from it */
export function Disc({ name, fresh, i = 0 }: { name: string; fresh?: boolean; i?: number }) {
  const mine = sameName(name, partyDb.me())
  const v = (mine ? myVariant() : null) ?? variantForName(firstOf(name))
  return (
    <span className={`disc${fresh ? ' is-fresh' : ''}`} style={cssVars({ background: COSTUMES[v].body, color: COSTUMES[v].ink, '--i': i })} data-who={whoKey(name)} aria-hidden="true">
      {firstOf(name).charAt(0).toUpperCase() || '?'}
    </span>
  )
}

/**
 * A section enters as the page scrolls to it. Content is never hidden by default: a section already in view at mount
 * paints still ('still'); one below the fold is hidden by this hook after mount ('pending', before paint) and shown by
 * the observer when it comes into view ('in'). The timer is only a guard for an observer that never reports at all
 * (it always reports once on observe, so a section the reader has not reached keeps waiting for them). Reduced motion: always still.
 */
export function useEnter<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [state, setState] = useState<'still' | 'pending' | 'in'>('still')
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || matches(REDUCED) || typeof IntersectionObserver === 'undefined') return
    if (el.getBoundingClientRect().top < window.innerHeight) return
    setState('pending')
  }, [])
  useEffect(() => {
    const el = ref.current
    if (state !== 'pending' || !el) return
    let reported = false
    const show = () => setState('in')
    const io = new IntersectionObserver(([e]) => {
      reported = true
      if (e?.isIntersecting) show()
    }, { rootMargin: '0px 0px -6% 0px' })
    io.observe(el)
    const timer = window.setTimeout(() => !reported && show(), 2500)
    return () => {
      io.disconnect()
      window.clearTimeout(timer)
    }
  }, [state])
  return { ref, cls: state === 'still' ? '' : ` is-${state}`, entered: state === 'in' }
}

/**
 * Keys that arrived after the data was first there: those land with the pop (and, on a row, the gold ring). The baseline
 * is taken on the first non-empty load (or when `ready` first turns true), never at mount, so a hosted record hydrating
 * a moment after mount is not news. Until the baseline exists nothing is fresh.
 */
export function useFresh(keys: string[], ready: boolean = keys.length > 0) {
  const [seen, setSeen] = useState<Set<string> | null>(() => (ready ? new Set(keys) : null))
  useEffect(() => {
    if (seen === null && ready) setSeen(new Set(keys))
  }, [seen, ready, keys])
  return (k: string) => seen !== null && !seen.has(k)
}

/** true a beat after the first data shows (so one burst of collections lands together), or after 1.5 s regardless */
export function useReady(hasData: boolean) {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (ready) return
    const t = window.setTimeout(() => setReady(true), hasData ? 250 : 1500)
    return () => window.clearTimeout(t)
  }, [ready, hasData])
  return ready
}

export const timeAgo = (iso: string) => {
  const m = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${Math.round(m)}m`
  if (m < 60 * 24) return `${Math.round(m / 60)}h`
  return `${Math.round(m / 1440)}d`
}

/* ---------- Play: the night's games and who is in ---------- */

/** a game on the night: an event with rules, or a custom game the host wrote a how-to for */
export interface Game {
  ev: PartyEvent
  rules: GameRules | undefined
}
/** the night's games in time order: preset games with rules, plus a custom game the host described in `notes` */
export const gamesOf = (events: readonly PartyEvent[]): Game[] =>
  [...events]
    .filter((ev) => rulesOf(ev) || (ev.kind === 'game' && ev.notes?.trim()))
    .sort((a, b) => a.at - b.at)
    .map((ev) => ({ ev, rules: rulesOf(ev) }))
/** the sign-ups, oldest first, with the per-event buckets ready */
export function useSignups() {
  const all = useCollection<SignupDoc>('signups')
  const sorted = [...all].sort((a, b) => a.at.localeCompare(b.at))
  const forEvent = (id: string) => sorted.filter((s) => s.event === id)
  return { all: sorted, forEvent }
}

/** votes per option for a poll */
export const countVotes = (poll: PollDoc, votes: VoteDoc[]) => {
  const n = poll.options.map(() => 0)
  for (const v of votes) if (v.pollId === poll.id && v.option >= 0 && v.option < n.length) n[v.option]++
  return n
}

/* ---------- the guest's identity ---------- */

/**
 * Who is acting on this phone: the link's name, else what they typed once. An action that needs a name and has none
 * opens a one-line ask inside the section that asked (no modal), then runs.
 */
export interface Who {
  who: string
  need: (where: string, run: (name: string) => void) => void
  asking: string | null
  ask: ReactNode
}
export function useWho(to: string): Who {
  const [typed, setTyped] = useState(() => partyDb.me())
  const [pending, setPending] = useState<{ where: string; run: (name: string) => void } | null>(null)
  const who = to || typed || ''
  const need = (where: string, run: (name: string) => void) => (who ? run(who) : setPending({ where, run }))
  const ask = pending ? (
    <NameAsk
      onName={(n, costume) => {
        partyDb.setMe(n)
        partyDb.setPref('costume', String(costume))
        setTyped(n)
        pending.run(n)
        setPending(null)
      }}
    />
  ) : null
  return { who, need, asking: pending?.where ?? null, ask }
}

function NameAsk({ onName }: { onName: (name: string, costume: number) => void }) {
  const [v, setV] = useState('')
  const [costume, setCostume] = useState(() => myVariant() ?? 0)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    const n = nameFrom(v)
    if (n) onName(n, costume)
  }
  return (
    <form className="gadd gadd--name" onSubmit={submit} data-testid="name-ask">
      <input autoFocus value={v} maxLength={24} placeholder="First, your first name" onChange={(e) => setV(e.target.value)} data-testid="name-input" />
      <div className="gcostumes" role="radiogroup" aria-label="Pick your look">
        {COSTUMES.map((c, i) => (
          <button
            key={c.name}
            type="button"
            role="radio"
            aria-checked={costume === i}
            title={c.name}
            className="gcostume"
            style={cssVars({ background: c.body, color: c.ink })}
            onClick={() => setCostume(i)}
            data-testid={`costume-${c.name.replace(/\s+/g, '-')}`}
          />
        ))}
      </div>
      <button type="submit" disabled={!firstOf(v)} data-testid="name-save">
        That's me
      </button>
    </form>
  )
}
