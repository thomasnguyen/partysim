// The event glyphs (one family with icons.tsx) and an event's draggable pin on the timeline rail.
import { useRef, useState } from 'react'
import type { EventKind, IconId, PartyEvent } from '../sim/types'
import { PARTY_LENGTH_MIN } from '../sim/types'
import { clockLabel } from '../sim/clock'
import { twistOf } from '../sim/games'
import { cssVars } from './cssVars'

/**
 * The colour family an event wears everywhere it appears (library row, rail pin, span, editor glyph):
 * games gold, moments peach, scares lavender. Orange is kept for the one that is live.
 */
export const eventTone = (kind: EventKind): 'tone-game' | 'tone-moment' | 'tone-scare' => (kind === 'game' ? 'tone-game' : kind === 'scare' ? 'tone-scare' : 'tone-moment')

/* Authored SVG glyphs, one stroke weight (1.6), toy proportions, same family as icons.tsx. */
const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export function EventGlyph({ icon, size = 14 }: { icon: IconId; size?: number }) {
  const kind = icon
  return (
    <svg width={size} height={size} viewBox="0 0 14 14" aria-hidden="true" {...stroke}>
      {kind === 'mask' && (
        <>
          {/* a domino mask */}
          <path d="M1.4 5.6c0-1.1.9-1.8 1.9-1.6 1.4.2 2.4.8 3.7.8s2.3-.6 3.7-.8c1-.2 1.9.5 1.9 1.6 0 2.5-1.5 4.3-3.3 4.3-1 0-1.7-.8-2.3-1.7-.6.9-1.3 1.7-2.3 1.7-1.8 0-3.3-1.8-3.3-4.3z" />
          <path d="M3.6 6.4h1.6M8.8 6.4h1.6" />
        </>
      )}
      {kind === 'cup' && (
        <>
          {/* a party cup and a ping-pong ball */}
          <path d="M2 4.2h6.4l-1 8.3H3z" />
          <path d="M2.4 7h5.6" />
          <circle cx="11.2" cy="3.4" r="1.6" />
        </>
      )}
      {kind === 'glasses' && (
        <>
          {/* two glasses clinking */}
          <g transform="rotate(-14 4.2 7)">
            <path d="M2.2 2.6h4l-.4 3a1.6 1.6 0 0 1-3.2 0zM4.2 7.2v4.3M3 11.5h2.4" />
          </g>
          <g transform="rotate(14 9.8 7)">
            <path d="M7.8 2.6h4l-.4 3a1.6 1.6 0 0 1-3.2 0zM9.8 7.2v4.3M8.6 11.5h2.4" />
          </g>
          <path d="M7 .9v1" />
        </>
      )}
      {kind === 'ghost' && (
        <>
          {/* a ghost */}
          <path d="M2.8 12.4V6.6a4.2 4.2 0 0 1 8.4 0v5.8l-1.4-1-1.4 1-1.4-1-1.4 1-1.4-1z" />
          <path d="M5.6 6.4v.6M8.4 6.4v.6" />
        </>
      )}
      {kind === 'bell' && (
        <>
          {/* a bell */}
          <path d="M3.4 10.2V7a3.6 3.6 0 0 1 7.2 0v3.2l1.1 1.2H2.3z" />
          <path d="M5.9 12.9a1.3 1.3 0 0 0 2.2 0M7 1.6v1.8" />
        </>
      )}
      {kind === 'pumpkin' && (
        <>
          {/* a squat pumpkin, two ribs and a curled stem */}
          <path d="M7 4.3c-1-.8-2.7-.9-3.9-.1C1.6 5.1 1.2 7.3 1.8 9.2c.6 2 2.4 3.2 5.2 3.2s4.6-1.2 5.2-3.2c.6-1.9.2-4.1-1.3-5-1.2-.8-2.9-.7-3.9.1z" />
          <path d="M5.1 4.4c-.9 1.8-.9 5.8 0 7.8M8.9 4.4c.9 1.8.9 5.8 0 7.8" />
          <path d="M7 4.2c0-1.2.5-2.1 1.6-2.6" />
        </>
      )}
      {kind === 'mic' && (
        <>
          {/* a stage mic on its stand */}
          <rect x="4.9" y="1.4" width="4.2" height="6.8" rx="2.1" />
          <path d="M2.8 6.6a4.2 4.2 0 0 0 8.4 0M7 10.8v1.8M4.9 12.6h4.2" />
        </>
      )}
      {kind === 'film' && (
        <>
          {/* a clapperboard, the arm lifted */}
          <rect x="1.8" y="6.2" width="10.4" height="6.2" rx="1.4" />
          <path d="M1.9 5.9 1.5 4l9.8-2.3.5 1.9z" />
          <path d="M4.6 3.3l1.3 1.9M7.8 2.6l1.3 1.9" />
        </>
      )}
      {kind === 'music' && (
        <>
          {/* two beamed notes */}
          <path d="M5.2 11V3.5l6-1.5v7.4M5.2 5.7l6-1.5" />
          <circle cx="3.6" cy="11" r="1.6" />
          <circle cx="9.6" cy="9.4" r="1.6" />
        </>
      )}
      {kind === 'disc' && (
        <>
          {/* a record on the deck, the tonearm swung onto it */}
          <circle cx="6" cy="8" r="4.8" />
          <circle cx="6" cy="8" r="1.2" />
          <path d="M11.9 1.8v5.1L9.3 9.5" />
        </>
      )}
      {kind === 'camera' && (
        <>
          {/* a chunky camera */}
          <rect x="1.4" y="4.2" width="11.2" height="7.8" rx="2.1" />
          <path d="M4.6 4.2l.9-1.8h3l.9 1.8M10.4 6.2h.01" />
          <circle cx="7" cy="8.1" r="2.1" />
        </>
      )}
      {kind === 'map' && (
        <>
          {/* a folded map, x marks the spot */}
          <path d="M1.6 3.5 5.1 2l3.8 1.5L12.4 2v8.5l-3.5 1.5-3.8-1.5-3.5 1.5z" />
          <path d="M5.7 5.5l2.6 2.6M8.3 5.5 5.7 8.1" />
        </>
      )}
      {kind === 'wrap' && (
        <>
          {/* a mummy's bandaged face, eyes peeking out */}
          <rect x="2.4" y="1.6" width="9.2" height="10.8" rx="4.2" />
          <path d="M2.6 5.3 11.4 3.6M2.5 9.7l9-1.9" />
          <path d="M5.3 7.1v.2M8.7 6.4v.2" />
          <path d="M11.2 10.6 12.8 12" />
        </>
      )}
      {kind === 'apple' && (
        <>
          {/* an apple bobbing in ripples */}
          <path d="M7 4.6c-1.2-.8-3.6-.6-3.6 1.9 0 1.7 1.3 3.2 2.4 3.2.5 0 .8-.3 1.2-.3s.7.3 1.2.3c1.1 0 2.4-1.5 2.4-3.2 0-2.5-2.4-2.7-3.6-1.9z" />
          <path d="M7 4.5c0-1 .4-1.8 1.3-2.3" />
          <path d="M1.6 12c.9 0 .9-.7 1.8-.7s.9.7 1.8.7.9-.7 1.8-.7.9.7 1.8.7.9-.7 1.8-.7.9.7 1.8.7" />
        </>
      )}
      {kind === 'star' && (
        <>
          {/* a chubby five-point star */}
          <path d="M7 1.6 8.6 5.1l3.8.4-2.9 2.6.8 3.7L7 9.9l-3.3 1.9.8-3.7-2.9-2.6 3.8-.4z" />
        </>
      )}
      {kind === 'dice' && (
        <>
          {/* a die showing three */}
          <rect x="2" y="2" width="10" height="10" rx="2.6" />
          <path d="M4.9 4.9h.01M7 7h.01M9.1 9.1h.01" strokeWidth="2.2" />
        </>
      )}
      {kind === 'cauldron' && (
        <>
          {/* a cauldron with two curls of steam */}
          <path d="M2.2 6.2h9.6c0 3.6-1.8 6.2-4.8 6.2S2.2 9.8 2.2 6.2z" />
          <path d="M1.4 6.2h11.2M4.2 12.1l-.8 1.2M9.8 12.1l.8 1.2" />
          <path d="M5.4 4.2c-.7-.8.4-1.5-.2-2.4M8.6 4.2c.7-.8-.4-1.5.2-2.4" />
        </>
      )}
    </svg>
  )
}

interface PinProps {
  ev: PartyEvent
  /** px per party minute: the pin sits at ev.at * pxPerMin on the rail, and drags in the same scale */
  pxPerMin: number
  /** the party's start, minutes of day, for the tooltip */
  startMin: number
  active: boolean
  selected: boolean
  onSelect: () => void
  onMove: (at: number) => void
  /** hover/focus in and out: the timeline shows one floating label for the pin you are on */
  onHover: (on: boolean) => void
  /** the snapped minute while dragging, null when the drag ends */
  onDrag: (at: number | null) => void
}

/**
 * One event as a glyph pin on the rail. Drag it along the night (5-minute snap), click to edit.
 * No label of its own: the timeline shows one label at a time, above the pin you hover or drag.
 */
export function EventPin({ ev, pxPerMin, startMin, active, selected, onSelect, onMove, onHover, onDrag }: PinProps) {
  const drag = useRef<{ x: number; at: number; moved: boolean; id: number } | null>(null)
  const [dragAt, setDragAt] = useState<number | null>(null)

  const snap = (m: number) => Math.max(0, Math.min(PARTY_LENGTH_MIN - Math.min(ev.duration, 60), Math.round(m / 5) * 5))
  const x = (dragAt ?? ev.at) * pxPerMin
  const twist = twistOf(ev)

  return (
    <button
      type="button"
      className={`tl-pin ${eventTone(ev.kind)}${active ? ' on' : ''}${selected ? ' sel' : ''}${dragAt !== null ? ' dragging' : ''}`}
      style={cssVars({ '--x': `${x}px` })}
      data-testid={`timeline-event-${ev.id}`}
      data-popover-root="event"
      aria-label={`${ev.label}${twist ? ` · ${twist.name}` : ''}, ${clockLabel(ev.at, startMin)}, ${ev.duration} min`}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, at: ev.at, moved: false, id: e.pointerId }
      }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const dx = e.clientX - d.x
        if (!d.moved && Math.abs(dx) < 4) return
        d.moved = true
        const at = snap(d.at + dx / pxPerMin)
        setDragAt(at)
        onDrag(at)
      }}
      onPointerUp={(e) => {
        const d = drag.current
        drag.current = null
        if (!d || d.id !== e.pointerId) return
        if (d.moved && dragAt !== null) onMove(dragAt)
        else onSelect()
        setDragAt(null)
        onDrag(null)
      }}
      onPointerCancel={() => {
        drag.current = null
        setDragAt(null)
        onDrag(null)
      }}
      // Enter or Space on a focused pin is a click with detail 0: open (or close) its editor. A mouse or touch click has
      // detail 1 or more and was already handled on pointer up, so it is ignored here
      onClick={(e) => {
        if (e.detail === 0) onSelect()
      }}
    >
      <EventGlyph icon={ev.icon} size={15} />
    </button>
  )
}
