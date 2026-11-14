// The Replay_Note: after a change to the house (state/sameSeed.ts), the same seed replayed to the same minute, with the
// number before and after floated over the thing that changed. A caption, never a hero number; it always says illustrative.
import { useLayoutEffect, useRef } from 'react'
import { useToy } from '../state/store'
import { useReplay, type ReplayBeat } from '../state/sameSeed'
import { clockLabel } from '../sim/clock'
import { registerAnchor, type Anchor } from './anchorBridge'
import './tags.css'
import './insight.css'
import './yardtag.css'
import './replaynote.css'

/** a finished comparison stands this many party minutes while the night plays on (as YardTag.tsx) */
const BEAT_STANDS = 20
const anchor: Anchor = { el: null, point: null, height: 1.6, flip: { top: 96, bottom: 120, height: 0.1, lift: 12 } }

const better = (b: ReplayBeat) => b.done && (b.after - b.before) * (b.lowerIsBetter ? -1 : 1) > 0

export function ReplayNote() {
  const beatNow = useReplay((s) => s.beat)
  const minute = useToy((s) => s.party.minute)
  const seeking = useToy((s) => s.party.seeking)
  const generation = useToy((s) => s.party.generation)
  const startMin = useToy((s) => s.party.startMin)
  const live = useToy((s) => s.phase === 'live' && !s.cinematic && !s.editing)
  const ref = useRef<HTMLDivElement>(null)

  const beat =
    beatNow && beatNow.generation === generation && (!beatNow.done || (!seeking && minute >= beatNow.minute - 1 && minute <= beatNow.minute + BEAT_STANDS))
      ? beatNow
      : null
  const visible = !!beat && live
  const x = beat?.at[0] ?? 0
  const y = beat?.at[1] ?? 0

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
    <div ref={ref} className="tag-anchor insight-anchor yard-anchor replay-anchor" style={{ opacity: 0 }}>
      <div className="insight-tag beat" data-testid="replay-note" role="status">
        <div className="insight-tag__pill" data-done={beat.done}>
          {beat.done && beat.plain && beat.before === 0 && beat.after === 0 ? (
            <span className="insight-tag__count" data-testid="replay-count">{beat.plain}</span>
          ) : (
            <span className="insight-tag__count" data-testid="replay-count">
              {beat.label} {clockLabel(beat.minute, startMin)}
              <b className="insight-tag__was">{beat.before}</b>
              <i aria-hidden="true">→</i>
              <b key={beat.after} className={`insight-tag__now${beat.done ? (better(beat) ? ' better' : ' same') : ''}`}>
                {beat.after}
              </b>
            </span>
          )}
          <span className="insight-tag__note">{beat.done ? 'Same seed, same minute · illustrative' : 'Replaying the same seed · illustrative'}</span>
        </div>
        <span className="insight-tag__pin" aria-hidden="true" />
      </div>
    </div>
  )
}
