// Captions over the music, drinks and food yard props, anchored through anchorBridge.ts: the dance floor over the
// speaker, the drinks line over the second table, the food line over the food table, and after a change the same seed
// replayed to the same minute with the number before and after. Captions, never hero numbers; every one says illustrative.
// The live caption shows only while the pointer is near its prop (near.ts); a comparison stands on its own.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { foodTablesOf } from '../sim/places'
import { useToy } from '../state/store'
import { useMusic, type BeatKind, type PropBeat } from '../state/musicBeat'
import { useInsight } from '../insight/store'
import { clockLabel } from '../sim/clock'
import type { PartySummary } from '../sim/types'
import type { YardPropKind } from '../layout/types'
import { registerAnchor, type Anchor } from './anchorBridge'
import { PHONE, useMedia } from './media'
import { useNear } from './near'
import './tags.css'
import './insight.css'
import './yardtag.css'

/** a finished comparison stands this many party minutes while the night plays on */
const BEAT_STANDS = 20
/** the live caption shows while the pointer is this near it or its prop (px) */
const NEAR = 96

interface Copy {
  /** the comparison's count line ("guests who danced by 9:55 pm") */
  count: (time: string) => string
  /** after each number ('' for a count) */
  unit: string
  /** 1 = more is better, -1 = less is better */
  better: 1 | -1
  verdict: (b: PropBeat) => string
  /** the live caption: a title and its note */
  live: (s: PartySummary | null) => [string, string]
  testid: string
}

const COPY: Record<BeatKind, Copy> = {
  dance: {
    count: (t) => `guests who danced by ${t}`,
    unit: '',
    better: 1,
    verdict: (b) =>
      !b.done
        ? 'Replaying the same night with the speaker here…'
        : b.after > b.before
          ? 'Here, more guests find the dance floor.'
          : b.after === b.before
            ? 'Moving it made no difference this night.'
            : 'Fewer guests find the dance floor here.',
    live: (s) => ['Dance floor', `${s?.dancing ?? 0} dancing now · ${s?.danced ?? 0} so far · ${s?.talking ?? 0} talking · illustrative`],
    testid: 'speaker',
  },
  bar: {
    count: (t) => `average wait by ${t}`,
    unit: 'min',
    better: -1,
    verdict: (b) =>
      !b.done
        ? 'Replaying the same night with two drinks tables…'
        : b.after < b.before
          ? 'With two tables, the drinks line moves faster.'
          : b.after === b.before
            ? 'The second table made no difference this night.'
            : 'The drinks wait got longer this night.',
    live: (s) => ['Second drinks table', `longest line ${s?.barLine ?? 0} · illustrative`],
    testid: 'bar',
  },
  food: {
    count: (t) => `plates served by ${t}`,
    unit: '',
    better: 1,
    verdict: (b) =>
      !b.done
        ? 'Replaying the same night with the food here…'
        : b.after > b.before
          ? 'Here, more guests get a plate.'
          : b.after === b.before
            ? 'Moving the food made no difference this night.'
            : 'Fewer guests get a plate here.',
    live: (s) => ['Food table', `${s?.foodLine ?? 0} in line · ${s?.eating ?? 0} eating · illustrative`],
    testid: 'food',
  },
}

/** under the stepper, above the timeline: near the top the caption hangs below its prop instead */
const FLIP = { top: 96, bottom: 120, height: 0.1, lift: 12 }
/** each caption's anchor: over the speaker's cabinet, over the table's string of bulbs */
const ANCHORS: Record<BeatKind, Anchor> = {
  dance: { el: null, point: null, height: 1.55, flip: FLIP },
  bar: { el: null, point: null, height: 1.9, flip: FLIP },
  food: { el: null, point: null, height: 1.5, flip: FLIP },
}

/** the first yard prop of a kind, or null */
const useFirst = (prop: YardPropKind) => useToy((s) => s.yardProps.find((p) => p.kind === prop) ?? null)

function PropTag({ kind, spot }: { kind: BeatKind; spot: { x: number; y: number } | null }) {
  const sum = useToy((s) => s.party.summary)
  const minute = useToy((s) => s.party.minute)
  const seeking = useToy((s) => s.party.seeking)
  const generation = useToy((s) => s.party.generation)
  const startMin = useToy((s) => s.party.startMin)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  // a room's close-up is about that room, and a phone has no room for a caption over every table: there, only a
  // comparison after a change shows
  const closeUp = useToy((s) => !!s.closeUpRoomId)
  const phone = useMedia(PHONE)
  const beatNow = useMusic((s) => s.beat)
  // while a DJ set plays at the speaker its own tag counts the floor; the speaker's caption steps aside for it
  // and while "Food's out" is on its tag stands over the food table with the same eating count; the table's steps aside
  const djLive = useToy((s) => {
    const a = s.party.summary?.activeEvent
    if (!a) return false
    if (kind === 'food') return s.party.events.some((e) => e.id === a && e.preset === 'food')
    return kind === 'dance' && s.party.events.some((e) => e.id === a && e.style === 'dj' && e.place === 'auto')
  })
  // while the Flow pill says the speaker drowns out the talk (or replays moving it), it stands over the same spot: the
  // speaker's own caption steps aside for it
  const loudSaid = useInsight((s) => kind === 'dance' && s.show && (s.kind === 'loud' || s.beat?.measure === 'loud'))
  const ref = useRef<HTMLDivElement>(null)
  // the live count is a caption, not news: it waits until the pointer comes to its prop. A comparison always shows.
  const near = useNear(ref, NEAR)
  const c = COPY[kind]

  const beat =
    beatNow && beatNow.kind === kind && beatNow.generation === generation && (!beatNow.done || (!seeking && minute >= beatNow.minute - 1 && minute <= beatNow.minute + BEAT_STANDS))
      ? beatNow
      : null
  const visible = !!spot && phase === 'live' && !cinematic && !editing && !closeUp && (!!beat || (minute > 0 && !djLive && !loudSaid && !phone))
  const x = spot?.x ?? 0
  const y = spot?.y ?? 0

  useLayoutEffect(() => registerAnchor(ANCHORS[kind]), [kind])
  useLayoutEffect(() => {
    ANCHORS[kind].el = visible ? ref.current : null
    ANCHORS[kind].point = visible ? [x, y] : null
    return () => {
      ANCHORS[kind].el = null
      ANCHORS[kind].point = null
    }
  }, [kind, visible, x, y])

  if (!visible) return null
  const better = !!beat?.done && (beat.after - beat.before) * c.better > 0
  const [title, note] = c.live(sum)
  return (
    <div ref={ref} className={`tag-anchor insight-anchor yard-anchor${beat ? '' : ' shy'}${near ? ' is-near' : ''}`} style={{ opacity: 0 }}>
      <div className={`insight-tag${beat ? ' beat' : ''}`} data-testid={`${c.testid}-tag`} role="status">
        {beat ? (
          <div className="insight-tag__pill" data-testid={`${c.testid}-beat`} data-done={beat.done}>
            <span key={String(beat.done)} className="insight-tag__line">{c.verdict(beat)}</span>
            <span className="insight-tag__count" data-testid={`${c.testid}-count`}>
              {c.count(clockLabel(beat.minute, startMin))}
              <b className="insight-tag__was">
                {beat.before}
                {c.unit && <span className="insight-tag__unit">{c.unit}</span>}
              </b>
              <i aria-hidden="true">→</i>
              <b key={beat.after} className={`insight-tag__now${beat.done ? (better ? ' better' : ' same') : ''}`}>
                {beat.after}
                {c.unit && <span className="insight-tag__unit">{c.unit}</span>}
              </b>
            </span>
            {kind === 'dance' && (
              <span className="insight-tag__count" data-testid="speaker-talk-count">
                talking at {clockLabel(beat.minute, startMin)}
                <b className="insight-tag__was">{beat.talkBefore}</b>
                <i aria-hidden="true">→</i>
                <b key={beat.talkAfter} className={`insight-tag__now${beat.done ? (beat.talkAfter > beat.talkBefore ? ' better' : ' same') : ''}`}>
                  {beat.talkAfter}
                </b>
              </span>
            )}
            <span className="insight-tag__note">{beat.done ? 'Same seed, same minute · illustrative simulation' : 'Same seed · illustrative simulation'}</span>
          </div>
        ) : (
          <div className="insight-tag__pill" data-testid={`${c.testid}-live`}>
            {title}
            <span className="insight-tag__note">{note}</span>
          </div>
        )}
        <span className="insight-tag__pin" aria-hidden="true" />
      </div>
    </div>
  )
}

export const SpeakerTag = () => <PropTag kind="dance" spot={useFirst('speaker')} />
export const BarTag = () => <PropTag kind="bar" spot={useFirst('bar')} />
/** over the first food table (the house's own until the host moves it) */
export function FoodTag() {
  const layout = useToy((s) => s.layout)
  const props = useToy((s) => s.yardProps)
  const spot = useMemo(() => foodTablesOf(layout, props)[0] ?? null, [layout, props])
  // with Flow on, its sentence names the food when the food is the problem: one pill over the back of the house, not two
  const flow = useInsight((s) => s.show)
  return <PropTag kind="food" spot={flow ? null : spot} />
}
