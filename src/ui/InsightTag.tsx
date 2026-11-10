// The crowd-flow sentence (insight/), said over the place it is about through anchorBridge.ts.
import { useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { useInsight } from '../insight/store'
import { lastDebug } from '../insight/analyze'
import { insightAnchor } from './anchorBridge'
import './tags.css'
import './insight.css'

/** a new spot has to be this far (plan metres) from the pinned one before the pill moves */
const HOLD = 2

/**
 * The crowd-flow sentence, said over the place it is about. While Flow is on, a glass pill stands over
 * the jam the sentence names (or over the busiest spot when the night flows evenly), with a pin at its
 * foot. It holds still until the trouble moves somewhere else, then pops in at the new spot.
 */
export function InsightTag() {
  const show = useInsight((s) => s.show)
  const sentence = useInsight((s) => s.sentence)
  const severity = useInsight((s) => s.severity)
  const place = useInsight((s) => s.place)
  const hot = useInsight((s) => s.hot[0])
  const action = useInsight((s) => s.action)
  const addYardProp = useToy((s) => s.addYardProp)
  const restart = useToy((s) => s.restartParty)
  const minute = useToy((s) => s.party.minute)
  const summary = useToy((s) => s.party.summary)
  const captureBefore = useInsight((s) => s.captureBefore)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const ref = useRef<HTMLDivElement>(null)
  const [pin, setPin] = useState<[number, number] | null>(null)

  // the sentence's own jam cell when it names a place (analyze() leaves it in lastDebug on the same run),
  // else the hottest spot in the picture
  const cell = place ? lastDebug.cell : null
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
  const hotJam = severity >= 0.6
  return (
    <div ref={ref} className="tag-anchor insight-anchor" style={{ opacity: 0 }}>
      <div className={`insight-tag${hotJam ? ' hot' : ''}`} key={`${pin[0]},${pin[1]}`} data-testid="insight-sentence" role="status">
        <p className="insight-tag__pill">
          {sentence}
          {action.id === 'pathlights' && action.spot && (
            <button
              type="button"
              className="insight-tag__act"
              data-testid="insight-action-pathlights"
              onClick={() => {
                // capture before state for the decision beat
                const beforeVibe = summary?.vibe ?? 0.7
                const beforeScore = Math.round(beforeVibe * 100)
                captureBefore(beforeScore, minute)
                // place the path lights and replay the same seed
                const sp = action.spot!
                addYardProp('pathlights', sp.x, sp.y, sp.yaw, sp.length)
                restart()
              }}
            >
              + Path lights · replay the night
            </button>
          )}
        </p>
        <span className="insight-tag__pin" aria-hidden="true" />
      </div>
    </div>
  )
}
