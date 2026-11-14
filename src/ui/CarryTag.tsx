// The tag over the guest in hand: their name while carried, "Can't stand there" over a spot that refuses them, and the
// same words left for a moment where a refused let-go happened (the pawn flies home). Positioned by the anchor bridge.
import { useLayoutEffect, useRef } from 'react'
import { simFrame } from '../sim/host'
import { carry, usePickup } from '../state/pickup'
import { registerAnchor, type Anchor } from './anchorBridge'
import './tags.css'
import './carrytag.css'

/** the tag's tether hangs from just over the held pawn's head (its hang plus a pawn's height) */
const OVER_HEAD = 1.95

export function CarryTag() {
  const held = usePickup((s) => s.held)
  const bad = usePickup((s) => s.bad)
  const note = usePickup((s) => s.note)
  if (held !== null) return <Held id={held} bad={bad} />
  if (note) return <Refused key={note.n} x={note.x} y={note.y} />
  return null
}

function Held({ id, bad }: { id: number; bad: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const a: Anchor = {
      el: ref.current,
      point: [carry.dx, carry.dy],
      height: OVER_HEAD,
      follow: (an) => {
        an.point![0] = carry.dx
        an.point![1] = carry.dy
        an.height = OVER_HEAD + carry.up
        return true
      },
    }
    const off = registerAnchor(a)
    return () => {
      off()
      a.el = null
      a.point = null
    }
  }, [])
  const name = simFrame.world?.nameOfId(id) ?? 'Guest'
  return (
    <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
      <div className={`tag carrytag${bad ? ' carrytag--bad' : ''}`} data-testid="guest-carry-tag" aria-live="polite">
        <span className="tag__name">{bad ? "Can't stand there" : name}</span>
      </div>
    </div>
  )
}

function Refused({ x, y }: { x: number; y: number }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const a: Anchor = { el: ref.current, point: [x, y], height: 0.3 }
    const off = registerAnchor(a)
    return () => {
      off()
      a.el = null
      a.point = null
    }
  }, [x, y])
  return (
    <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
      <div className="tag carrytag carrytag--bad carrytag--gone" data-testid="guest-carry-tag">
        <span className="tag__name">Can't stand there</span>
      </div>
    </div>
  )
}
