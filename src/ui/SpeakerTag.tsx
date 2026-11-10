// The dance floor's caption over the speaker, anchored through anchorBridge.ts: who is dancing now, and after a move,
// the same seed replayed to the same minute with the count before and after. Captions, never hero numbers.
import { useLayoutEffect, useRef } from 'react'
import { useToy } from '../state/store'
import { useMusic, type DanceBeat } from '../state/musicBeat'
import { clockLabel } from '../sim/clock'
import { registerAnchor, type Anchor } from './anchorBridge'
import './tags.css'
import './insight.css'

const speakerAnchor: Anchor = { el: null, point: null, height: 1.55 }
/** a finished comparison stands this many party minutes while the night plays on */
const BEAT_STANDS = 20

function verdict(b: DanceBeat) {
  if (!b.done) return 'Replaying the same night with the speaker here…'
  if (b.after > b.before) return 'Here, more guests find the dance floor.'
  if (b.after === b.before) return 'Moving it made no difference this night.'
  return 'Fewer guests find the dance floor here.'
}

export function SpeakerTag() {
  const spk = useToy((s) => s.yardProps.find((p) => p.kind === 'speaker') ?? null)
  const sum = useToy((s) => s.party.summary)
  const minute = useToy((s) => s.party.minute)
  const seeking = useToy((s) => s.party.seeking)
  const generation = useToy((s) => s.party.generation)
  const startMin = useToy((s) => s.party.startMin)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const beatNow = useMusic((s) => s.beat)
  const ref = useRef<HTMLDivElement>(null)

  const beat =
    beatNow && beatNow.generation === generation && (!beatNow.done || (!seeking && minute >= beatNow.minute - 1 && minute <= beatNow.minute + BEAT_STANDS)) ? beatNow : null
  const visible = !!spk && phase === 'live' && !cinematic && !editing && (!!beat || minute > 0)
  const x = spk?.x ?? 0
  const y = spk?.y ?? 0

  useLayoutEffect(() => registerAnchor(speakerAnchor), [])
  useLayoutEffect(() => {
    speakerAnchor.el = visible ? ref.current : null
    speakerAnchor.point = visible ? [x, y] : null
    return () => {
      speakerAnchor.el = null
      speakerAnchor.point = null
    }
  }, [visible, x, y])

  if (!visible) return null
  const better = !!beat?.done && beat.after > beat.before
  const dancing = sum?.dancing ?? 0
  return (
    <div ref={ref} className="tag-anchor insight-anchor" style={{ opacity: 0 }}>
      <div className={`insight-tag${beat ? ' beat' : ''}`} data-testid="speaker-tag" role="status">
        {beat ? (
          <div className="insight-tag__pill" data-testid="speaker-beat" data-done={beat.done}>
            <span key={String(beat.done)} className="insight-tag__line">{verdict(beat)}</span>
            <span className="insight-tag__count" data-testid="speaker-count">
              guests who danced by {clockLabel(beat.minute, startMin)}
              <b className="insight-tag__was">{beat.before}</b>
              <i aria-hidden="true">→</i>
              <b key={beat.after} className={`insight-tag__now${beat.done ? (better ? ' better' : ' same') : ''}`}>{beat.after}</b>
            </span>
            <span className="insight-tag__note">{beat.done ? 'Same seed, same minute · illustrative simulation' : 'Same seed · illustrative simulation'}</span>
          </div>
        ) : (
          <div className="insight-tag__pill" data-testid="speaker-floor">
            Dance floor
            <span className="insight-tag__note">
              <b>{dancing}</b> dancing now · <b>{sum?.danced ?? 0}</b> so far · illustrative
            </span>
          </div>
        )}
        <span className="insight-tag__pin" aria-hidden="true" />
      </div>
    </div>
  )
}
