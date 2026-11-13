// The sky in stage 2's stepper pill: the party time and phase, and the sun and moon glyph that flips the house.
import { useEffect } from 'react'
import { useToy } from '../state/store'
import { clockLabel, dateLabel } from '../sim/clock'
import sunPng from '../assets/icons/sun.webp'
import moonPng from '../assets/icons/moon.webp'
import { cssVars } from './cssVars'

const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** Parties are night parties: every one opens at sunset and is fully dark DARK_BY minutes in, whatever the date. */
export const DARK_BY = 50
const phaseOf = (minute: number) => (minute < 12 ? 'sunset' : minute < 30 ? 'dusk' : minute < DARK_BY ? 'nightfall' : 'after dark')

/**
 * Time of day follows the party clock unless the host has flipped the sky (`skyHold`). It lives inside stage 2's
 * stepper pill ("2 · The night · 8:27 pm · dusk", the sun and moon at the end). Mounting it is what drives the
 * house's haunt: the held sky when there is one, else the party minute.
 */
export function SkyStatus() {
  const minute = useToy((s) => s.party.minute)
  const startMin = useToy((s) => s.party.startMin)
  const date = useToy((s) => s.party.date)
  const hold = useToy((s) => s.skyHold)
  const setHaunt = useToy((s) => s.setHaunt)

  // the sun-to-moon beat plays over the first DARK_BY party minutes; a flip holds its own sky over the clock
  useEffect(() => {
    setHaunt(hold ?? smoothstep(Math.min(1, Math.max(0, minute / DARK_BY))))
  }, [minute, hold, setHaunt])

  // the playhead's own label, so the pill and the timeline never disagree by a rounded minute
  const time = clockLabel(minute, startMin)
  const phase = hold === 0 ? 'daylight' : hold === 1 ? 'after dark' : phaseOf(minute)

  return (
    <span className="stepper__status" data-testid="sky-clock" role="timer" aria-label={`${dateLabel(date)}, party time ${time}, ${phase}`}>
      <span className="stepper__time" aria-hidden="true">{time}</span>
      <span className="stepper__phase" aria-hidden="true">{phase}</span>
    </span>
  )
}

/**
 * The sun and moon at the end of stage 2's pill, made a button: one tap flips the house between daylight and
 * haunted night (the scene times it, Scene.tsx EnvDriver). The sun sets and the moon takes over as haunt rises.
 */
export function SkyFlip() {
  const haunt = useToy((s) => s.haunt)
  const held = useToy((s) => s.skyHold !== null)
  const flipSky = useToy((s) => s.flipSky)

  const sun = Math.max(0, 1 - Math.max(0, haunt - 0.45) / 0.35)
  const moon = Math.min(1, Math.max(0, (haunt - 0.45) / 0.35))

  return (
    <button
      type="button"
      className="stepper__flip"
      data-testid="sky-flip"
      aria-pressed={held}
      aria-label={haunt < 0.5 ? 'Flip to night' : 'Flip to day'}
      title={haunt < 0.5 ? 'Flip to night' : 'Flip to day'}
      onClick={flipSky}
    >
      <span className={`stepper__sky${moon > 0.5 ? ' night' : ''}`} aria-hidden="true" style={cssVars({ '--sun-k': sun, '--moon-k': moon })}>
        <img className="stepper__sun" src={sunPng} alt="" draggable={false} />
        <img className="stepper__moon" src={moonPng} alt="" draggable={false} />
      </span>
    </button>
  )
}
