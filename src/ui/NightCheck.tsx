// "Check on the night": three things this rehearsal says about the house, worded to be checked against the real party.
// Computed once, when the run of show opens, from a private second world (insight/predict.ts); it never touches the live one.
import { useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { formatClock } from '../sim/clock'
import { simFrame, type HostInputs, type WorldHandle } from '../sim/host'
import { startPrediction, type NightCheck as Night } from '../insight/predict'
import './nightcheck.css'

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
function inputsNow() {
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
const SLICE_MS = 6

export function NightCheck() {
  const startMin = useToy((s) => s.party.startMin)
  const layout = useToy((s) => s.layout)
  const events = useToy((s) => s.party.events)
  const target = useToy((s) => s.party.target)
  const yardProps = useToy((s) => s.yardProps)
  const roomSettings = useToy((s) => s.roomSettings)
  const generation = useToy((s) => s.party.generation)
  const [night, setNight] = useState<Night | null>(null)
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
            <span className="nightcheck__box" aria-hidden="true">
              <i>What happened</i>
            </span>
          </li>
        ))}
      </ul>
      <p className="nightcheck__cap">Illustrative simulation of this house, not a forecast.</p>
    </section>
  )
}
