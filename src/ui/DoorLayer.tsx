// The guest's first screen: the name over the host's front door. One tap swings the door open and starts the trailer.
import { useEffect, useRef } from 'react'
import { useToy } from '../state/store'
import { SWING_MS, useDoor } from '../state/door'
import { useTrailer } from '../trailer/store'
import './door.css'

/** the trailer starts this long after the tap, while the leaf is still swinging */
const TRAIL_AFTER_MS = 800

export function DoorLayer({ name }: { name: string }) {
  const phase = useDoor((s) => s.phase)
  const timers = useRef<number[]>([])
  useEffect(() => {
    const pending = timers.current
    return () => pending.forEach((id) => window.clearTimeout(id))
  }, [])
  if (phase === 'open') return null

  const who = name.trim() || 'You'
  const tap = () => {
    if (useDoor.getState().phase !== 'closed') return
    const reduced = useToy.getState().reducedMotion
    useDoor.getState().open(reduced)
    if (reduced) {
      useTrailer.getState().play(false)
      return
    }
    timers.current.push(window.setTimeout(() => useTrailer.getState().play(false), TRAIL_AFTER_MS))
    timers.current.push(window.setTimeout(() => useDoor.getState().settle(), SWING_MS))
  }

  return (
    <button type="button" className={`door${phase === 'opening' ? ' is-opening' : ''}`} data-testid="guest-door" data-sfx="cta" disabled={phase !== 'closed'} onClick={tap}>
      <span className="door__name">{who}</span>
      <span className="door__hint">Tap the door</span>
    </button>
  )
}
