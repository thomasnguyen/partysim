// The sun and moon read-out in stage 2's stepper pill; mounting it drives the house's haunt from the party minute.
import { useEffect } from 'react'
import { useToy } from '../state/store'
import { clockLabel, dateLabel } from '../sim/clock'
import sunPng from '../assets/icons/sun.png'
import moonPng from '../assets/icons/moon.png'
import { cssVars } from './cssVars'

const smoothstep = (t: number) => t * t * (3 - 2 * t)

/** Parties are night parties: every one opens at sunset and is fully dark DARK_BY minutes in, whatever the date. */
export const DARK_BY = 50
const phaseOf = (minute: number) => (minute < 12 ? 'sunset' : minute < 30 ? 'dusk' : minute < DARK_BY ? 'nightfall' : 'after dark')

/**
 * Time of day follows the party clock: a read-out, not a control. It lives inside stage 2's stepper pill
 * ("2 · The night · moon 8:27 pm · dusk"); the generated sun token sets and the moon takes over as the
 * evening darkens the house. Mounting it is what drives the house's haunt from the party minute.
 */
export function SkyStatus() {
  const minute = useToy((s) => s.party.minute)
  const startMin = useToy((s) => s.party.startMin)
  const date = useToy((s) => s.party.date)
  const haunt = useToy((s) => s.haunt)
  const setHaunt = useToy((s) => s.setHaunt)

  // the sun-to-moon beat always plays: the sky darkens over the first DARK_BY party minutes
  useEffect(() => {
    setHaunt(smoothstep(Math.min(1, Math.max(0, minute / DARK_BY))))
  }, [minute, setHaunt])

  const sun = Math.max(0, 1 - Math.max(0, haunt - 0.45) / 0.35)
  const moon = Math.min(1, Math.max(0, (haunt - 0.45) / 0.35))
  // the playhead's own label, so the pill and the timeline never disagree by a rounded minute
  const time = clockLabel(minute, startMin)
  const phase = phaseOf(minute)

  return (
    <span className="stepper__status" data-testid="sky-clock" role="timer" aria-label={`${dateLabel(date)}, party time ${time}, ${phase}`}>
      <span className={`stepper__sky${moon > 0.5 ? ' night' : ''}`} aria-hidden="true" style={cssVars({ '--sun-k': sun, '--moon-k': moon })}>
        <img className="stepper__sun" src={sunPng} alt="" draggable={false} />
        <img className="stepper__moon" src={moonPng} alt="" draggable={false} />
      </span>
      <span className="stepper__time" aria-hidden="true">{time}</span>
      <span className="stepper__phase" aria-hidden="true">{phase}</span>
    </span>
  )
}
