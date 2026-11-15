// "Check on the night": three things this rehearsal says about the house, worded to be checked against the real party.
// Computed once, when the run of show opens, from a private second world (insight/predict.ts); it never touches the live one.
import { useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { partyDb } from '../party/db'
import { formatClock } from '../sim/clock'
import { simFrame, type HostInputs, type WorldHandle } from '../sim/host'
import { startPrediction, type NightCheck as Night } from '../insight/predict'
import './nightcheck.css'

const NOTES_KEY = 'night-notes'
export type NoteId = 'busiest' | 'drinks' | 'home'
type Notes = Record<NoteId, string>
const NO_NOTES: Notes = { busiest: '', drinks: '', home: '' }
/** host-only: kept on this device, never in the party record guests read; bad JSON reads as empty */
export const readNotes = (): Notes => {
  try {
    const v: unknown = JSON.parse(partyDb.pref(NOTES_KEY) ?? '{}')
    const o = v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {}
    const pick = (k: NoteId) => (typeof o[k] === 'string' ? o[k].slice(0, 80) : '')
    return { busiest: pick('busiest'), drinks: pick('drinks'), home: pick('home') }
  } catch {
    return NO_NOTES
  }
}

const clock = (m: number) => formatClock(m, { minutes: 'nonzero' })

/** the lines, in words; a thing the sim cannot say is said as that, never a made-up number */
export function nightLines(n: Night, startMin: number) {
  const at = clock(n.atClock)
  const busiest =
    n.busiest.place && n.busiest.minute !== null ? `${n.busiest.place}, around ${clock(startMin + n.busiest.minute)}` : 'no jam predicted'
  const wait = n.drinks.waitMin === null ? '' : `, average wait so far about ${Math.max(1, Math.round(n.drinks.waitMin))} min`
  const drinks = n.drinks.line > 0 ? `${n.drinks.line} ${n.drinks.line === 1 ? 'guest' : 'guests'}${wait}` : `no line${wait}`
  const home = n.firstHome.minute === null ? 'nobody leaves before the end' : `about ${clock(startMin + n.firstHome.minute)}`
  return {
    busiest: { label: `Busiest place at ${at}`, text: busiest },
    drinks: { label: `Drinks line at ${at}`, text: drinks },
    home: { label: 'First guest heading home', text: home },
  }
}

/** the inputs the live world was built with, so the card answers for the night on screen */
export function inputsNow() {
  const s = useToy.getState()
  const live = simFrame.world as WorldHandle | null
  if (!live) return null
  const inputs: HostInputs & { layout: typeof s.layout; seed: number; startMin: number } = {
    layout: s.layout,
    seed: live.seed,
    startMin: s.party.startMin,
    target: s.party.target,
    events: live.appliedEvents,
    attraction: s.party.attraction,
    guestNames: live.appliedNames,
    yardProps: live.appliedYard,
    leader: live.appliedLeader,
    roomLights: live.appliedRooms,
    firePit: live.appliedPit,
    cues: live.appliedCues,
  }
  return inputs
}

/** step this long, then yield: well under a 16 ms frame */
export const SLICE_MS = 6

export function NightCheck() {
  const startMin = useToy((s) => s.party.startMin)
  const layout = useToy((s) => s.layout)
  const events = useToy((s) => s.party.events)
  const target = useToy((s) => s.party.target)
  const yardProps = useToy((s) => s.yardProps)
  const roomSettings = useToy((s) => s.roomSettings)
  const generation = useToy((s) => s.party.generation)
  const [night, setNight] = useState<Night | null>(null)
  // held here, above the async card, so a recompute never drops what the host typed
  const [notes, setNotes] = useState<Notes>(readNotes)
  const save = (next: Notes) => partyDb.setPref(NOTES_KEY, JSON.stringify(next))
  useEffect(() => {
    const inputs = inputsNow()
    if (!inputs) return
    setNight(null)
    const t0 = performance.now()
    const run = startPrediction(inputs)
    const startMs = performance.now() - t0
    const probe = window as unknown as { __nightCheck?: { totalMs: number; longestMs: number; startMs: number } }
    let longest = 0
    let timer = 0
    const tick = () => {
      const t1 = performance.now()
      const done = run.advance(SLICE_MS)
      longest = Math.max(longest, performance.now() - t1)
      if (done) {
        probe.__nightCheck = { totalMs: performance.now() - t0, longestMs: longest, startMs }
        setNight(run.result())
      } else timer = window.setTimeout(tick, 0)
    }
    timer = window.setTimeout(tick, 0)
    return () => window.clearTimeout(timer)
  }, [startMin, layout, events, target, yardProps, roomSettings, generation])
  if (!night)
    return (
      <section className="nightcheck" data-testid="night-check" aria-label="Check on the night" aria-busy="true">
        <h3 className="nightcheck__title">Check on the night</h3>
        <p className="nightcheck__cap">Rehearsing the night...</p>
      </section>
    )
  const l = nightLines(night, startMin)
  return (
    <section className="nightcheck" data-testid="night-check" aria-label="Check on the night">
      <h3 className="nightcheck__title">Check on the night</h3>
      <ul className="nightcheck__list">
        {(
          [
            ['night-check-busiest', l.busiest],
            ['night-check-drinks', l.drinks],
            ['night-check-home', l.home],
          ] as const
        ).map(([id, line]) => (
          <li key={id} className="nightcheck__row" data-testid={id}>
            <span className="nightcheck__line">
              <b>{line.label}:</b> {line.text}
            </span>
            <input
              className="nightcheck__note"
              data-testid={`night-note-${id.slice('night-check-'.length)}`}
              type="text"
              maxLength={80}
              placeholder="What happened"
              aria-label={`${line.label}: what happened`}
              value={notes[id.slice('night-check-'.length) as NoteId]}
              onChange={(e) => setNotes({ ...notes, [id.slice('night-check-'.length)]: e.target.value })}
              onBlur={() => save(notes)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') save(notes)
              }}
            />
            <span className="nightcheck__box" aria-hidden="true">
              {notes[id.slice('night-check-'.length) as NoteId] ? notes[id.slice('night-check-'.length) as NoteId] : <i>What happened</i>}
            </span>
          </li>
        ))}
      </ul>
      <p className="nightcheck__cap">Illustrative simulation of this house, not a forecast.</p>
      <p className="nightcheck__cap">Notes stay on this device.</p>
    </section>
  )
}
