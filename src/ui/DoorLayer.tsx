// The guest's first screen: the name over the host's front door. One tap swings the door open and starts the trailer.
// A link sent with no name asks for one on the door (optional): typed, it is the guest's name everywhere.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToy } from '../state/store'
import { SWING_MS, useDoor } from '../state/door'
import { useTrailer } from '../trailer/store'
import { partyDb } from '../party/db'
import { Arrow } from './icons'
import { nameFrom } from './guestKit'
import { cssVars } from './cssVars'
import './door.css'

/** the trailer starts this long after the tap, while the leaf is still swinging */
const TRAIL_AFTER_MS = 800

/** how much of the layout's foot the on-screen keyboard covers, in px (0 with no keyboard, or no visualViewport) */
function useKeyboardInset(on: boolean) {
  const [inset, setInset] = useState(0)
  useEffect(() => {
    const vv = window.visualViewport
    if (!on || !vv) return
    const read = () => setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)))
    vv.addEventListener('resize', read)
    vv.addEventListener('scroll', read)
    return () => {
      vv.removeEventListener('resize', read)
      vv.removeEventListener('scroll', read)
      setInset(0)
    }
  }, [on])
  return inset
}

export function DoorLayer({ name, onName }: { name: string; onName?: (typed: string) => void }) {
  const phase = useDoor((s) => s.phase)
  const timers = useRef<number[]>([])
  const ask = !!onName && !name.trim()
  // a guest who typed their name here once before finds it waiting (never focused: no keyboard until they tap)
  const [typed, setTyped] = useState(() => (ask ? (partyDb.me() ?? '') : ''))
  const kb = useKeyboardInset(ask && phase === 'closed')
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((id) => window.clearTimeout(id))
  }, [])
  if (phase === 'open') return null

  const who = name.trim() || 'You'
  const tap = () => {
    if (useDoor.getState().phase !== 'closed') return
    // a name typed but not sent still counts: the trailer should not say "You" to someone who just wrote theirs
    if (ask && nameFrom(typed)) onName(typed)
    const reduced = useToy.getState().reducedMotion
    useDoor.getState().open(reduced)
    if (reduced) {
      useTrailer.getState().play(false)
      return
    }
    timers.current.push(window.setTimeout(() => useTrailer.getState().play(false), TRAIL_AFTER_MS))
    timers.current.push(window.setTimeout(() => useDoor.getState().settle(), SWING_MS))
  }
  const send = (e: FormEvent) => {
    e.preventDefault()
    if (nameFrom(typed)) onName?.(typed)
  }

  return (
    <div className={`door${phase === 'opening' ? ' is-opening' : ''}`} style={cssVars({ '--kb': `${kb}px` })}>
      <button
        type="button"
        className="door__hit"
        data-testid="guest-door"
        data-sfx="cta"
        aria-label={`${who === 'You' ? "You're" : `${who}, you're`} invited. Tap the door`}
        disabled={phase !== 'closed'}
        onClick={tap}
      />
      <div className="door__words">
        <span key={who} className={`door__name${onName && name.trim() ? ' is-named' : ''}`}>
          {who}
        </span>
        {ask && (
          <form className="door__ask" onSubmit={send}>
            <input
              value={typed}
              maxLength={24}
              placeholder="Your first name"
              aria-label="Your first name"
              autoComplete="given-name"
              autoCapitalize="words"
              enterKeyHint="go"
              spellCheck={false}
              onChange={(e) => setTyped(e.target.value)}
              data-testid="door-name"
            />
            <button type="submit" className="door__go" disabled={!nameFrom(typed)} aria-label="Put my name on the door" data-testid="door-name-go">
              <Arrow />
            </button>
          </form>
        )}
        <span className="door__hint">Tap the door</span>
      </div>
    </div>
  )
}
