// The first-visit guide: the hero's title narrates one night (HeroText) and one line under it says what to do. The guests walk up, the
// night skips ahead to its snag, the house offers the one-tap fix, the same night replays with it, then the planner is
// theirs, with a small "Try one" card (TryOne.tsx) once they pause. Once per device; it hands over the moment the
// visitor goes their own way, and never puts up more than one thing at a time.
import { useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { fixOf, standingBeat, useInsight } from '../insight/store'
import { useCohost } from '../state/cohost'
import { partyDb } from '../party/db'
import { clockLabel } from '../sim/clock'
import { guiding, useGuide, type GuideStep } from './guideStep'
import { TryOne } from './TryOne'
import { cssVars } from './cssVars'
import { useCalm } from './calm'
import { DUR_STAGE } from './motion'
import type { Beat } from '../insight/store'
import './guide.css'

const PREF = 'guide-done'
/** `?guide` runs it again on a device that has seen it */
const forced = new URLSearchParams(window.location.search).has('guide')
/** the night cuts ahead this soon after the house has risen and the camera arrived (ms): long enough to read the pitch
 *  and see the first guests at the gate */
const ARRIVE_MS = 2200
/** the house's slow dim (ms, guide.css `html[data-guide-cut]`): the seek starts once the lights are down */
const CUT_IN_MS = 900
/** the lights stay down at least this long (ms), however fast the sim catches up under them */
const CUT_HOLD_MS = 2000
/** party minutes to try, in order, for a snag the sim can fix: 9:30 pm on an 8 pm night, then 10:30 */
const SNAGS = [90, 150]
/** the replay's verdict holds the screen alone this long before the planner settles in around it (ms) */
const FIXED_HOLD_MS = 1600

/** the guide switched Flow on to show the snag (the visitor did not): it switches it off again once the fix has had its moment */
let flowLent = false
/** the hero's words as last shown, so they fade as they stood instead of swapping on their way out */
const said = { title: '', line: '' }

const set = (step: GuideStep) => useGuide.setState({ step })
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

const over = () => set('over')

/** the walk-through is over (done, or the visitor left it): the night plays on and the "Try one" card waits its turn */
function handOver() {
  if (!guiding(useGuide.getState().step)) return
  set('try')
  partyDb.setPref(PREF, '1')
  useToy.getState().playParty()
}

/** fast-forward to `minute` in view, then wait for the sim to arrive; false if the visitor left the guide on the way */
async function skipTo(minute: number): Promise<boolean> {
  const t0 = performance.now()
  useGuide.setState({ cutTo: minute })
  // the house dims before the night moves, so the seek's in-between frames are never seen
  await sleep(useToy.getState().reducedMotion ? 0 : CUT_IN_MS)
  if (useGuide.getState().step !== 'jump') return false
  useToy.getState().seekParty(minute)
  while (useToy.getState().party.seeking || performance.now() - t0 < CUT_HOLD_MS) {
    if (useGuide.getState().step !== 'jump') return false
    await frame()
  }
  return true
}

/** skip ahead to the first snag the sim has a fix for and pause on it; false when the night has none to offer */
async function jump(): Promise<boolean> {
  set('jump')
  for (const minute of SNAGS) {
    if (!(await skipTo(minute))) return false
    useToy.getState().pauseParty()
    const ins = useInsight.getState()
    if (!ins.show) flowLent = true
    ins.setShow(true)
    // the heat field picks up the new world on its next steps; give it a beat before reading it
    await sleep(350)
    if (useGuide.getState().step !== 'jump') return false
    if (fixOf(ins.analyze().action)) return true
    useToy.getState().playParty()
  }
  return false
}

/** what the line says now */
function useLine(step: GuideStep): string | null {
  const target = useToy((s) => s.party.target)
  const minute = useToy((s) => s.party.minute)
  const startMin = useToy((s) => s.party.startMin)
  const beat = useInsight((s) => s.beat)
  const cutTo = useGuide((s) => s.cutTo)
  const clock = clockLabel(minute, startMin)
  switch (step) {
    case 'arrive':
      return target > 0 ? `${target} guests are on their way.` : 'The night is about to start.'
    case 'jump':
      return cutTo !== null ? `Later that night · ${clockLabel(cutTo, startMin)}` : 'Later that night…'
    case 'fix':
      return beat ? 'Replaying the same night with the fix…' : `Paused at ${clock}. Try the fix on the house.`
    case 'fixed':
      return 'Now it’s yours.'
    case 'off':
    case 'try':
    case 'over':
      return null
  }
}

/** the replay's count in words: what fell or rose, in the decision beat's own measure */
function countWords(b: Beat): string {
  const n = `${b.before} → ${b.after}`
  switch (b.measure) {
    case 'wait':
      return `${n} minutes a drink`
    case 'stuck':
      return `${n} guests stuck`
    case 'fed':
      return `${n} plates served`
    case 'loud':
      return `${n} guests drowned out`
    case 'talk':
      return `${n} guests talking`
  }
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/**
 * The hero's title and line. While the guide runs, the title says what is happening on the house now, from the sim's
 * own numbers; otherwise it says what the product does, in three steps. It steps aside for good (this page load) once
 * the guide has handed the planner over or the visitor has done something in it (calm.ts).
 */
export function HeroText() {
  const step = useGuide((s) => s.step)
  const away = useCalm((s) => s.started) || step === 'try'
  const [gone, setGone] = useState(away)
  useEffect(() => {
    if (!away || gone) return
    const t = window.setTimeout(() => setGone(true), DUR_STAGE)
    return () => window.clearTimeout(t)
  }, [away, gone])
  const target = useToy((s) => s.party.target)
  const sentence = useInsight((s) => s.sentence)
  const beat = useInsight((s) => s.beat)
  const guests = target > 0 ? `${target} tiny guests` : 'tiny guests'
  // before the guide starts, a visitor it will run for sees the hook first, not the summary it ends on
  const pitch = step === 'arrive' || step === 'jump' || (step === 'off' && (forced || partyDb.pref(PREF) !== '1'))
  let title = 'Plan your Halloween party in your real house.'
  let line = `Rehearse it with ${guests}, fix what jams, then send the trailer invite.`
  if (pitch) {
    title = 'Your party invite is a horror movie trailer.'
    line = `First, rehearse the night in your real house with ${guests}.`
  } else if (step === 'fix' && !beat) {
    // the insight's sentence is "<what goes wrong>; <the fix>": the title takes the first half
    title = `${cap(sentence.split(';')[0]?.trim() ?? sentence)}.`.replace(/\.\.$/, '.')
    line = 'The rehearsal found where the night jams. One tap tries a fix.'
  } else if ((step === 'fix' || step === 'fixed') && beat) {
    title = beat.done ? `Fixed: ${countWords(beat)}.` : 'Same guests, same night, one change.'
    line = `Replayed on the same seed with ${beat.fix}. Illustrative, not a forecast.`
  }
  if (away) {
    title = said.title || title
    line = said.line || line
  }
  useEffect(() => {
    if (away) return
    said.title = title
    said.line = line
  }, [away, title, line])
  if (gone) return null
  return (
    <>
      <h1 className={away ? 'is-away' : undefined} style={cssVars({ '--i': 2 })}>
        <span key={title} className="hero__swap">
          {title}
        </span>
      </h1>
      <p className={away ? 'is-away' : undefined} style={cssVars({ '--i': 3 })}>
        <span key={line} className="hero__swap">
          {line}
        </span>
      </p>
    </>
  )
}

/**
 * The guide's line, inside the hero under the pitch. `hold` is the first-seconds hold (only the house, the pitch and the
 * one button), `ready` is the house being up, `reveal` lets the planner settle in around the house.
 */
export function Guide({ hold, ready, reveal }: { hold: boolean; ready: boolean; reveal: () => void }) {
  const step = useGuide((s) => s.step)
  const live = useToy((s) => s.phase === 'live')
  const stage = useToy((s) => s.stage)
  const cinematic = useToy((s) => s.cinematic)
  const show = useInsight((s) => s.show)
  const beatDone = useInsight((s) => !!s.beat?.done)
  const line = useLine(step)

  // start with the hold, once per device
  useEffect(() => {
    if (step !== 'off' || !ready) return
    // no hold this load (a deep link, ?intro=off, back from another stage): no guide either
    if (!hold) {
      set('over')
      return
    }
    if (!forced && partyDb.pref(PREF) === '1') {
      set('over')
      return
    }
    set('arrive')
  }, [step, hold, ready])

  // the guests walk up, then the night skips to its snag; no snag to fix and the planner simply settles in
  useEffect(() => {
    if (step !== 'arrive' || !live) return
    const t = window.setTimeout(() => {
      void jump().then((found) => {
        if (useGuide.getState().step !== 'jump') return
        if (found) {
          set('fix')
          // the guide says what Jack's nudge would, so his stays down this page load
          useCohost.getState().dismissNudge()
        } else {
          flowLent = false
          useInsight.getState().setShow(false)
          handOver()
          reveal()
        }
      })
    }, ARRIVE_MS)
    return () => window.clearTimeout(t)
  }, [step, live, reveal])

  // before the snag, any press, scroll or key means the visitor is exploring: the guide gets out of the way
  useEffect(() => {
    if (step !== 'arrive' && step !== 'jump') return
    const quit = () => {
      handOver()
      // the hold's own listener may be gone by the time this event reaches it (ending the guide re-runs its effect)
      reveal()
    }
    const opts = { capture: true } as const
    window.addEventListener('pointerdown', quit, opts)
    window.addEventListener('wheel', quit, opts)
    window.addEventListener('keydown', quit, opts)
    return () => {
      window.removeEventListener('pointerdown', quit, opts)
      window.removeEventListener('wheel', quit, opts)
      window.removeEventListener('keydown', quit, opts)
    }
  }, [step, reveal])

  // the replay landed: let the verdict stand alone a moment, then the planner settles in and the night plays on
  useEffect(() => {
    if (step === 'fix' && beatDone) set('fixed')
  }, [step, beatDone])
  useEffect(() => {
    if (step !== 'fixed') return
    const t = window.setTimeout(() => {
      reveal()
      handOver()
    }, FIXED_HOLD_MS)
    return () => window.clearTimeout(t)
  }, [step, reveal])

  // a press elsewhere on the snag lets the planner in: the visitor is exploring, so the walk-through hands over (the
  // fix's tag stays on the house for whenever they want it)
  const beatOn = useInsight((s) => !!s.beat)
  useEffect(() => {
    if (step === 'fix' && !hold && !beatOn) handOver()
  }, [step, hold, beatOn])

  // the fix's tag goes when Flow is turned off, and the walk-through with it; the invite or another stage ends it too
  useEffect(() => {
    if (!guiding(step)) return
    if (stage !== 'plan' || cinematic || ((step === 'fix' || step === 'fixed') && !show)) handOver()
  }, [step, stage, cinematic, show])

  // the guide cleans up after itself: the comparison stands its while over the house, then Flow, its heatmap and its
  // lens strip go with it. A visitor who has switched Flow off, or picked another lens, has made it theirs: hands off.
  const beat = useInsight((s) => s.beat)
  const lens = useInsight((s) => s.lens)
  const stands = useToy((s) => standingBeat(beat, s.party.generation, s.party.minute, s.party.seeking) !== null)
  useEffect(() => {
    if (!flowLent) return
    if (!show || lens !== 'flow') flowLent = false
    else if (!guiding(step) && beat?.done && !stands) {
      flowLent = false
      useInsight.getState().setShow(false)
    }
  }, [step, show, lens, beat, stands])

  if (step === 'try') return <TryOne onDone={over} />
  if (!line) return null
  return (
    <>
      <div className={`guide guide--${step}`} data-testid="guide-line" role="status">
        <span className="guide__dot" aria-hidden="true" />
        <span key={step === 'jump' ? 'jump' : line} className="guide__text">
          {line}
        </span>
      </div>
      {(step === 'arrive' || step === 'jump' || step === 'fix') && <GuideCut on={step === 'jump'} />}
    </>
  )
}

/**
 * The cut: the house dims slowly, like the lights going down, while the night jumps ahead under it; the line under the
 * pitch names the time. It marks the page (guide.css dims `.canvas-root`) from the guests' arrival to the snag, so the
 * dim and the slower return are plain transitions.
 */
function GuideCut({ on }: { on: boolean }) {
  // the mark goes back to 'off' (never away) when the cut ends or this unmounts, so a visitor who taps mid-cut, and the
  // guide hands over under them, sees the house come back up slowly rather than stay dim
  useEffect(() => {
    const root = document.documentElement
    root.dataset.guideCut = on ? 'on' : 'off'
    return () => {
      root.dataset.guideCut = 'off'
    }
  }, [on])
  return null
}
