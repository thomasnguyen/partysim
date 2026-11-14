// The crowd-flow sentence (insight/), said over the place it is about through anchorBridge.ts.
import { useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { fixOf, useInsight, type Beat } from '../insight/store'
import { lastDebug } from '../insight/analyze'
import { clockLabel } from '../sim/clock'
import { insightAnchor } from './anchorBridge'
import './tags.css'
import './insight.css'

/** a new spot has to be this far (plan metres) from the pinned one before the pill moves */
const HOLD = 2
/** a finished comparison stands this many party minutes while the night plays on, then the live sentence returns */
const BEAT_STANDS = 20

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** the verdict, in words that never claim more than the two counts show */
function verdict(b: Beat) {
  if (!b.done) return `Replaying the same night with ${b.fix}…`
  if (b.measure === 'talk') {
    if (b.after > b.before) return `With ${b.fix}, more guests stop to talk in ${b.place}.`
    if (b.after === b.before) return `${cap(b.fix)} made no difference in ${b.place} this night.`
    return `${cap(b.fix)} left fewer guests talking in ${b.place} this night.`
  }
  if (b.measure === 'wait') {
    if (b.after < b.before) return `With ${b.fix}, guests wait less for a drink.`
    if (b.after === b.before) return `${cap(b.fix)} made no difference to the wait this night.`
    return `${cap(b.fix)} made the wait for a drink longer this night.`
  }
  if (b.measure === 'fed') {
    if (b.after > b.before) return `With ${b.fix}, more plates go out this night.`
    if (b.after === b.before) return `${cap(b.fix)} served no more plates this night.`
    return `${cap(b.fix)} served fewer plates this night.`
  }
  if (b.measure === 'loud') {
    if (b.after < b.before) return `With ${b.fix}, fewer guests are drowned out at ${b.place}.`
    if (b.after === b.before) return `${cap(b.fix)} made no difference at ${b.place} this night.`
    return `${cap(b.fix)} drowned out more guests this night.`
  }
  if (b.after < b.before) return `With ${b.fix}, fewer guests get stuck at ${b.place}.`
  if (b.after === b.before) return `${cap(b.fix)} made no difference at ${b.place} this night.`
  return `${cap(b.fix)} made ${b.place} worse this night.`
}

/**
 * The crowd-flow sentence, said over the place it is about. While Flow is on, a glass pill stands over
 * the jam the sentence names (or over the busiest spot when the night flows evenly), with a pin at its
 * foot. It holds still until the trouble moves somewhere else, then pops in at the new spot.
 */
export function InsightTag() {
  const show = useInsight((s) => s.show)
  const sentence = useInsight((s) => s.sentence)
  const kind = useInsight((s) => s.kind)
  const severity = useInsight((s) => s.severity)
  const place = useInsight((s) => s.place)
  const hot = useInsight((s) => s.hot[0])
  const action = useInsight((s) => s.action)
  const stuck = useInsight((s) => s.stuck)
  const stuckAt = useInsight((s) => s.stuckAt)
  const fix = useInsight((s) => s.fix)
  const beatNow = useInsight((s) => s.beat)
  const generation = useToy((s) => s.party.generation)
  const minute = useToy((s) => s.party.minute)
  const seeking = useToy((s) => s.party.seeking)
  const startMin = useToy((s) => s.party.startMin)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const ref = useRef<HTMLDivElement>(null)
  const [pin, setPin] = useState<[number, number] | null>(null)

  // the beat holds its spot while its replay runs, and after it until the night moves on (a seek, a restart,
  // another house, or BEAT_STANDS minutes of play)
  const beat =
    beatNow && beatNow.generation === generation && (!beatNow.done || (!seeking && minute >= beatNow.minute - 1 && minute <= beatNow.minute + BEAT_STANDS)) ? beatNow : null
  // the sentence's own jam cell when it names a place (analyze() leaves it in lastDebug on the same run),
  // else the hottest spot in the picture
  const cell = beat ? beat : place ? lastDebug.cell : null
  const tx = cell ? cell.x : hot?.x
  const ty = cell ? cell.y : hot?.y
  if (tx === undefined || ty === undefined) {
    if (pin) setPin(null)
  } else if (!pin || Math.hypot(pin[0] - tx, pin[1] - ty) > HOLD) {
    setPin([tx, ty])
  }

  const visible = show && phase === 'live' && !cinematic && !editing && !!pin && !!sentence

  useLayoutEffect(() => {
    insightAnchor.el = visible ? ref.current : null
    insightAnchor.point = visible ? pin : null
    return () => {
      insightAnchor.el = null
      insightAnchor.point = null
    }
  }, [visible, pin])

  if (!visible || !pin) return null
  const better = !!beat?.done && (beat.measure === 'talk' || beat.measure === 'fed' ? beat.after > beat.before : beat.after < beat.before)
  const hotJam = beat ? !better : severity >= 0.6
  const f = fixOf(action)
  return (
    <div ref={ref} className="tag-anchor insight-anchor" style={{ opacity: 0 }}>
      <div className={`insight-tag${hotJam ? ' hot' : ''}${beat ? ' beat' : ''}`} key={`${pin[0]},${pin[1]}`} data-testid="insight-sentence" role="status">
        {beat ? (
          <div className="insight-tag__pill" data-testid="decision-beat" data-done={beat.done}>
            <span key={String(beat.done)} className="insight-tag__line">{verdict(beat)}</span>
            <span className="insight-tag__count" data-testid="decision-count">
              {beat.measure === 'loud' ? "couldn't hear by" : beat.measure === 'talk' ? 'talked in here by' : beat.measure === 'fed' ? 'plates served by' : beat.measure === 'wait' ? 'minutes per drink by' : 'stuck here by'} {clockLabel(beat.minute, startMin)}
              <b className="insight-tag__was">{beat.before}</b>
              <i aria-hidden="true">→</i>
              <b key={beat.after} className={`insight-tag__now${beat.done ? (better ? ' better' : ' same') : ''}`}>{beat.after}</b>
            </span>
            <span className="insight-tag__note">{beat.done ? 'Same seed, same minute · illustrative simulation' : 'Same seed · illustrative simulation'}</span>
          </div>
        ) : (
          <div className="insight-tag__pill">
            {sentence}
            {place && stuck > 0 && (
              <span className="insight-tag__note" data-testid="insight-count">
                <b>{stuck}</b> {stuck === 1 ? 'guest' : 'guests'} {kind === 'loud' ? "couldn't hear over the music" : 'stuck here'} by {clockLabel(stuckAt, startMin)} · illustrative
              </span>
            )}
            {f && (
              <button type="button" className="insight-tag__act" data-testid={`insight-action-${action.id}`} onClick={fix}>
                {f.button ?? `+ ${cap(f.label)}`} · replay the night
              </button>
            )}
          </div>
        )}
        <span className="insight-tag__pin" aria-hidden="true" />
      </div>
    </div>
  )
}
