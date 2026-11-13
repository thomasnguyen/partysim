// The strip over the timeline once the night is over: what the simulated party added up to, and Replay.
import { useToy } from '../state/store'
import { PARTY_LENGTH_MIN } from '../sim/types'
import { vibeWordOf } from './Vibe'
import './nightrecap.css'

/**
 * Shows only when the night has played to its end and stopped. The night's tallies are captions, never hero numbers,
 * and the strip says plainly that the simulation is illustrative.
 */
export function NightRecap() {
  const party = useToy((s) => s.party)
  const stage = useToy((s) => s.stage)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const restart = useToy((s) => s.restartParty)

  const sum = party.summary
  if (party.playing || party.dragging || party.seeking || party.minute < PARTY_LENGTH_MIN || !sum || stage !== 'plan' || cinematic || editing) return null

  return (
    <div className="recap" data-testid="night-recap">
      <b className="recap__word" data-testid="recap-word">
        {vibeWordOf(sum)}
      </b>
      <span className="recap__cap">{sum.served} drinks poured</span>
      {sum.served > 0 && <span className="recap__cap">about {Math.round(sum.waited / sum.served)} min in line each</span>}
      {sum.danced > 0 && <span className="recap__cap">{sum.danced} danced</span>}
      {sum.leftEarly > 0 && <span className="recap__cap">{sum.leftEarly} left early</span>}
      <span className="recap__cap">{sum.scares} scares</span>
      <span className="recap__note">Illustrative simulation, not a forecast</span>
      <button type="button" className="recap__replay" data-testid="recap-replay" onClick={restart}>
        Replay
      </button>
    </div>
  )
}
