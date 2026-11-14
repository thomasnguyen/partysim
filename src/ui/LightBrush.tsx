// The decor tray's Lights group: three brushes, each dipped in a room light. Pick one and sweep it across room floors
// (scene/PaintFx.tsx); the stroke commits as one replay of the same night (state/lightBrush.ts).
import { useEffect } from 'react'
import type { RoomLight } from '../layout/types'
import { LIGHT_NAME, useLightBrush } from '../state/lightBrush'
import { useScareBox } from '../state/scareActions'
import { useToy } from '../state/store'
import brushPng from '../assets/icons/light-brush.webp'
import { cssVars } from './cssVars'
import { LightGlyph } from './icons'
import './lightbrush.css'

const LIGHTS: RoomLight[] = ['bright', 'cozy', 'dark']

/** the tray's tile index the group's stagger starts from (after the room toys, the yard things and the scares) */
const FIRST = 11

export function LightBrush() {
  const held = useLightBrush((s) => s.held)
  const note = useLightBrush((s) => s.note)
  const hold = useLightBrush((s) => s.hold)

  // one tool in hand: a toy, a scare or the reaper picked up puts the brush down; Escape and closing the tray do too
  useEffect(() => {
    const offToy = useToy.subscribe((s, was) => {
      if ((s.activeProp && !was.activeProp) || (s.party.attractionSelected && !was.party.attractionSelected)) hold(null)
    })
    const offScare = useScareBox.subscribe((s, was) => {
      if (s.held && !was.held) hold(null)
    })
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && useLightBrush.getState().held) hold(null)
    }
    window.addEventListener('keydown', key)
    return () => {
      offToy()
      offScare()
      window.removeEventListener('keydown', key)
      hold(null)
    }
  }, [hold])
  // the stroke's note (what it painted) stays a few seconds, like a scare's
  useEffect(() => {
    if (!note) return
    const id = window.setTimeout(() => useLightBrush.setState({ note: null }), 5000)
    return () => window.clearTimeout(id)
  }, [note])

  const pick = (light: RoomLight) => {
    const s = useToy.getState()
    if (s.activeProp) s.setActiveProp(null)
    if (s.party.attractionSelected) s.selectAttraction(false)
    useScareBox.getState().hold(null)
    hold(held === light ? null : light)
  }

  return (
    <div className="tray__half tray__half--lights" data-testid="tray-lights">
      <div className="tray__items">
        {LIGHTS.map((light, i) => (
          <button
            key={light}
            className={`toy toy--brush is-${light}${held === light ? ' active' : ''}`}
            aria-pressed={held === light}
            data-testid={`brush-${light}`}
            style={cssVars({ '--i': FIRST + i })}
            onClick={() => pick(light)}
          >
            <span className="toy__art">
              <span className="brush__dab" aria-hidden="true">
                <LightGlyph light={light} />
              </span>
              <img src={brushPng} alt="" draggable={false} />
            </span>
            <span>{LIGHT_NAME[light]}</span>
          </button>
        ))}
      </div>
      <p className="tray__hint" data-testid="brush-hint" aria-live="polite">
        {note ? (
          <span className="tray__done" key={note.n}>
            {note.text}
          </span>
        ) : held ? (
          <>
            Sweep it across rooms · Esc puts it down. <span className="tray__aside">The night replays once when you let go.</span>
          </>
        ) : (
          'Pick a light, then sweep it across rooms.'
        )}
      </p>
    </div>
  )
}
