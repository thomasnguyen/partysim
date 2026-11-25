// "Try one": the first visit's last word. Once the planner is theirs and the visitor pauses, three things that each pay
// off at once; doing any one (here or with the real control) ticks it and the card folds away for good.
import { useEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInspect } from '../state/inspect'
import { simFrame } from '../sim/host'
import { Check, X } from './icons'
import { cssVars } from './cssVars'
import { PHONE, matches } from './media'
import sunPng from '../assets/icons/sun.webp'
import moonPng from '../assets/icons/moon.webp'
import ghostPng from '../assets/icons/ghost.webp'
import witchPng from '../assets/icons/guest-witch.webp'

type Item = 'flip' | 'dress' | 'meet'

/** the card waits for this long a pause in the visitor's pressing, scrolling and typing (ms) */
const IDLE_MS = 2600
/** a ticked row stands this long before the card folds away (ms) */
const TICKED_MS = 1500
/** the fold's own length (ms, guide.css .try.is-leaving) */
const LEAVE_MS = 360

/** the guest whose card a tap on "Meet a guest" opens: anyone at the party now, picked at random */
function someGuest(): number | null {
  const g = simFrame.world?.guests
  if (!g || g.count === 0) return null
  return g.id[Math.floor(Math.random() * g.count)] ?? null
}

export function TryOne({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(false)
  const [picked, setPicked] = useState<Item | null>(null)
  const [leaving, setLeaving] = useState(false)
  const stage = useToy((s) => s.stage)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const nightNow = useToy((s) => s.haunt > 0.5)
  // the flip chip keeps the words it was picked with while the house turns over under it
  const [nightAtPick, setNightAtPick] = useState<boolean | null>(null)
  const night = nightAtPick ?? nightNow
  const shownRef = useRef(false)
  useEffect(() => {
    shownRef.current = shown
  }, [shown])

  // speak only once the visitor pauses: every press, scroll or key restarts the wait
  useEffect(() => {
    if (shown) return
    // on a phone the decision beat's card stands at the foot of the screen, where this card goes: wait until it has gone
    const show = () => {
      if (matches(PHONE) && document.querySelector('[data-testid="decision-beat"]')) t = window.setTimeout(show, IDLE_MS)
      else setShown(true)
    }
    let t = window.setTimeout(show, IDLE_MS)
    const busy = () => {
      window.clearTimeout(t)
      t = window.setTimeout(show, IDLE_MS)
    }
    const opts = { capture: true, passive: true } as const
    window.addEventListener('pointerdown', busy, opts)
    window.addEventListener('wheel', busy, opts)
    window.addEventListener('keydown', busy, opts)
    return () => {
      window.clearTimeout(t)
      window.removeEventListener('pointerdown', busy, opts)
      window.removeEventListener('wheel', busy, opts)
      window.removeEventListener('keydown', busy, opts)
    }
  }, [shown])

  // the same three things done with the real controls count too; found before the card shows, it never shows
  useEffect(() => {
    const did = (item: Item) => {
      if (!shownRef.current) onDone()
      else setPicked((p) => p ?? item)
    }
    const offToy = useToy.subscribe((s, p) => {
      if (s.skyHold !== p.skyHold && s.skyHold !== null) {
        setNightAtPick((n) => n ?? s.skyHold === 0)
        did('flip')
      }
      if (s.lookId !== p.lookId && s.lookId) did('dress')
    })
    const offInspect = useInspect.subscribe((s, p) => {
      if (s.id !== null && s.id !== p.id) did('meet')
    })
    return () => {
      offToy()
      offInspect()
    }
  }, [onDone])

  // a tick stands a moment, then the card folds away
  useEffect(() => {
    if (!picked) return
    const t = window.setTimeout(() => setLeaving(true), TICKED_MS)
    return () => window.clearTimeout(t)
  }, [picked])
  useEffect(() => {
    if (!leaving) return
    const t = window.setTimeout(onDone, LEAVE_MS)
    return () => window.clearTimeout(t)
  }, [leaving, onDone])

  if (!shown || stage !== 'plan' || cinematic || editing) return null

  const go = (item: Item) => {
    if (picked) return
    setPicked(item)
    if (item === 'flip') {
      setNightAtPick(nightNow)
      useToy.getState().flipSky()
    }
    else if (item === 'dress') document.querySelector<HTMLButtonElement>('[data-testid="rail-looks"]:not([aria-expanded="true"])')?.click()
    else {
      const id = someGuest()
      if (id !== null) useInspect.getState().open(id)
    }
  }
  const rows: { item: Item; img: string; label: string }[] = [
    { item: 'flip', img: night ? sunPng : moonPng, label: night ? 'Flip to day' : 'Flip to night' },
    { item: 'dress', img: ghostPng, label: 'Dress it up' },
    { item: 'meet', img: witchPng, label: 'Meet a guest' },
  ]

  return (
    <div className={`try${picked ? ' is-picked' : ''}${leaving ? ' is-leaving' : ''}`} data-testid="try-one" role="group" aria-label="Things to try">
      <div className="try__head">
        <span key={picked ? 'nice' : 'try'} className="try__eyebrow">{picked ? 'Nice. The rest is yours.' : 'Try one'}</span>
        {!picked && (
          <button type="button" className="try__close" onClick={() => setLeaving(true)} aria-label="Close" data-testid="try-close">
            <X />
          </button>
        )}
      </div>
      <div className="try__row">
        {rows.map((r, i) => (
          <button
            key={r.item}
            type="button"
            className={`try__chip${picked === r.item ? ' is-on' : ''}`}
            onClick={() => go(r.item)}
            disabled={!!picked}
            data-testid={`try-${r.item}`}
            style={cssVars({ '--i': i })}
          >
            <img src={r.img} alt="" draggable={false} />
            <span>{r.label}</span>
            {picked === r.item && (
              <span className="try__tick" aria-hidden="true">
                <Check size={10} strokeWidth={2.4} />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  )
}
