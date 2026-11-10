// The glass controls over the selected animatronic, anchored through anchorBridge.ts.
import { useLayoutEffect, useRef } from 'react'
import { useToy } from '../state/store'
import { attractionAnchor } from './anchorBridge'
import { RotateLeft, RotateRight, X as XIcon } from './icons'
import './tags.css'

/** Floating controls over the selected animatronic: rotate, and a reminder that it drags. */
export function AttractionTag() {
  const selected = useToy((s) => s.party.attractionSelected)
  const dragging = useToy((s) => s.party.dragging)
  const at = useToy((s) => s.party.attraction)
  const rotate = useToy((s) => s.rotateAttraction)
  const select = useToy((s) => s.selectAttraction)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const ref = useRef<HTMLDivElement>(null)
  const show = selected && !dragging && phase === 'live' && !cinematic

  useLayoutEffect(() => {
    attractionAnchor.el = show ? ref.current : null
    attractionAnchor.point = show ? [at.x, at.y] : null
    return () => {
      attractionAnchor.el = null
      attractionAnchor.point = null
    }
  }, [show, at.x, at.y])

  if (!show) return null
  return (
    <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
      <div className="tag open" data-testid="attraction-controls">
        <span className="tag__name">Reaper</span>
        <button className="tag__btn" onClick={() => rotate(-Math.PI / 4)} aria-label="Rotate left" data-testid="attraction-rotate-left">
          <RotateLeft />
        </button>
        <button className="tag__btn" onClick={() => rotate(Math.PI / 4)} aria-label="Rotate right" data-testid="attraction-rotate-right">
          <RotateRight />
        </button>
        <span className="tag__hint">Drag to move</span>
        <button className="tag__x" onClick={() => select(false)} aria-label="Close">
          <XIcon />
        </button>
      </div>
    </div>
  )
}
