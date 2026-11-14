// The short note over a door the host clicked (state/doorActions.ts): "Shut all night", "The garage is off limits
// tonight", "Open", or, for a door that would cut the party off from something it needs, the sentence saying what. It
// stands over the door like the Replay_Note and, mounted after it, stacks above it rather than on it (AnchorFrame).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NOTE_MS, REFUSED_MS, useDoorNote } from '../state/doorActions'
import { useToy } from '../state/store'
import { registerAnchor, type Anchor } from './anchorBridge'
import doorPng from '../assets/icons/door-closed.webp'
import './tags.css'
import './doortag.css'

const anchor: Anchor = { el: null, point: null, height: 1, flip: { top: 96, bottom: 120, height: 0.1, lift: 12 } }

export function DoorTag() {
  const note = useDoorNote((s) => s.note)
  const live = useToy((s) => s.phase === 'live' && !s.cinematic && !s.editing && s.stage === 'plan')
  const [gone, setGone] = useState<number>(-1)
  const ref = useRef<HTMLDivElement>(null)

  // each note stands a moment, then goes; a newer click replaces it at once
  useEffect(() => {
    if (!note) return
    const id = window.setTimeout(() => setGone(note.t), note.refused ? REFUSED_MS : NOTE_MS)
    return () => window.clearTimeout(id)
  }, [note])

  const visible = !!note && gone !== note.t && live
  const x = note?.at[0] ?? 0
  const y = note?.at[1] ?? 0

  useLayoutEffect(() => registerAnchor(anchor), [])
  useLayoutEffect(() => {
    anchor.el = visible ? ref.current : null
    anchor.point = visible ? [x, y] : null
    return () => {
      anchor.el = null
      anchor.point = null
    }
  }, [visible, x, y])

  if (!visible) return null
  return (
    <div ref={ref} className="tag-anchor door-anchor" style={{ opacity: 0 }}>
      <div
        key={note.t}
        className={`door-tag${note.refused ? ' refused' : ''}`}
        data-testid={note.refused ? 'door-refused' : 'door-tag'}
        role="status"
      >
        <img className="door-tag__icon" src={doorPng} alt="" draggable={false} />
        <span className="door-tag__text">{note.text}</span>
      </div>
    </div>
  )
}
