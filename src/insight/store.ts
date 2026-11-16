// The crowd-flow insight's tiny store: the heatmap toggle, the latest sentence, and the decision beat (tap the fix,
// replay the same seed to the same minute, read the jam's count again).
// Heatmap.tsx (inside the Canvas) re-runs analyze() every 2 s while `show` is on; anything may call it on demand.
import { create } from 'zustand'
import { exposeDev } from '../dev'
import { simFrame } from '../sim/host'
import type { World } from '../sim/types'
import { useToy } from '../state/store'
import { analyze as analyzeField, EVEN, lastDebug, STUCK_RADIUS, type Hot, type InsightAction, type InsightActionId, type InsightResult } from './analyze'
import { heat, stuckNear } from './field'
import type { LensId } from './lenses'
import { drinkWait, putFoodOnLawn, putSecondBar, putSecondFood } from '../state/musicBeat'

/** a one-tap fix the sim can replay: what it is called, and how it changes the night (false when it cannot) */
interface Fix {
  label: string
  /** the button's words, when "+ <label>" does not read */
  button?: string
  apply: (a: InsightAction) => boolean
  /** what the beat counts before and after, when it is not the guests stuck at the jam */
  count?: (w: World, a: InsightAction) => number
  measure: Beat['measure']
}

/** only advice the simulation actually reacts to gets a tap; the rest stays a sentence */
const FIXES: Partial<Record<InsightActionId, Fix>> = {
  pathlights: {
    label: 'path lights',
    apply: (a) => {
      if (!a.spot) return false
      useToy.getState().addYardProp('pathlights', a.spot.x, a.spot.y, a.spot.yaw, a.spot.length)
      return true
    },
    measure: 'stuck',
  },
  'move-speaker': {
    label: 'the speaker moved',
    button: 'Move the speaker',
    apply: (a) => {
      if (!a.move) return false
      useToy.getState().moveYardProp(a.move.id, a.move.x, a.move.y)
      return true
    },
    // guests drowned out from the start of the night to the minute: the same seed replayed with the speaker moved
    count: (w) => w.summary().drowned,
    measure: 'loud',
  },
  'cozy-room': {
    label: 'the room cozy',
    button: 'Make it cozy',
    apply: (a) => {
      if (!a.room) return false
      useToy.getState().setRoomLight(a.room.id, 'cozy')
      return true
    },
    // guests who had talked in a circle in the room by the minute: the same seed replayed with it cozy
    count: (w, a) => (a.room ? w.talkedIn(a.room.id) : 0),
    measure: 'talk',
  },
  'move-food': {
    label: 'the food on the lawn',
    apply: () => {
      putFoodOnLawn()
      return true
    },
    // plates served from the start of the night to the minute: the jam's spot is where the table stood, so a count of
    // guests stuck there always drops once it moves, whatever the night did
    count: (w) => w.summary().fed,
    measure: 'fed',
  },
  'add-food': {
    label: 'a second food table',
    apply: () => putSecondFood() !== null,
    // plates served from the start of the night to the minute: a second table does not clear the first one's spot, it feeds more
    count: (w) => w.summary().fed,
    measure: 'fed',
  },
  'add-bar': {
    label: 'a second drinks table',
    apply: () => putSecondBar() !== null,
    // the average wait for a drink from the start of the night to the minute: the number the second table's own tag shows
    count: (w) => drinkWait(w.summary()),
    measure: 'wait',
  },
}

export const fixOf = (a: InsightAction): Fix | null => (a.id ? (FIXES[a.id] ?? null) : null)

/** the decision beat: one jam, its count before the fix, and the same seed replayed to the same minute */
export interface Beat {
  /** the jam's named place and cell (plan metres), frozen at the tap; the count is read at this spot both times */
  place: string
  x: number
  y: number
  /** the party minute both counts are read at */
  minute: number
  /** the fix in words ("path lights") */
  fix: string
  /** what the counts are: guests stuck at the jam, guests drowned out by the music, or guests who talked in a room (more is better) */
  measure: 'stuck' | 'loud' | 'talk' | 'fed' | 'wait'
  /** guests stuck near the spot by `minute`, before the fix */
  before: number
  /** the replay's count so far; final once `done` */
  after: number
  /** the replay reached `minute` */
  done: boolean
  /** the party generation the replay runs in: a later restart or another house ends the beat */
  generation: number
}

/** a finished comparison stands this many party minutes while the night plays on, then the live sentence returns */
const BEAT_STANDS = 20

/** the beat while it holds the tag: as its replay runs, and after it until the night moves on (a seek, a restart,
 *  another house, or BEAT_STANDS minutes of play) */
export const standingBeat = (b: Beat | null, generation: number, minute: number, seeking: boolean): Beat | null =>
  b && b.generation === generation && (!b.done || (!seeking && minute >= b.minute - 1 && minute <= b.minute + BEAT_STANDS)) ? b : null

export interface InsightState {
  /** what the sentence is about: a jam, or the music drowning out the talk */
  kind: InsightResult['kind']
  /** heatmap visible (fades over --dur-base) */
  show: boolean
  setShow: (on: boolean) => void
  toggle: () => void
  /** which question the heatmap answers (lenses.ts); Flow by default, and the insight sentence always reads Flow */
  lens: LensId
  setLens: (id: LensId) => void
  sentence: string
  /** named place of the worst jam, or null when the flow is even */
  place: string | null
  /** party minute of the worst stretch (minutes after the start), or null */
  minute: number | null
  /** 0 = free-flowing, 1 = a hard jam */
  severity: number
  /** the five hottest spots on the picture, plan space */
  hot: Hot[]
  /** the advice as a tap: an action id and, for path lights, the run to place (addYardProp('pathlights', x, y, yaw, length)) */
  action: InsightAction
  /** guests stuck near the jam so far (the problem's own count), 0 when the flow is even */
  stuck: number
  /** the party minute `stuck` was counted at */
  stuckAt: number
  /** recompute now from the live field; also stores and returns the result */
  analyze: () => InsightResult
  /** the running or finished decision beat, or null */
  beat: Beat | null
  /** apply the current advice's fix, then replay the same seed to this minute and count the jam again */
  fix: () => void
}

/** how long the visible replay takes (ms): long enough to watch the night refill, short enough for one take */
const REPLAY_MS = 2600
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2)
let raf = 0

/** fast-forward the rebuilt night to `minute` over REPLAY_MS, counting the jam as it refills; `resume` plays on after */
function replay(minute: number, resume: boolean, stale: unknown, f: Fix, a: InsightAction) {
  cancelAnimationFrame(raf)
  const quick = useToy.getState().reducedMotion
  const t0 = performance.now()
  let last = false
  const tick = () => {
    const b = useInsight.getState().beat
    const toy = useToy.getState()
    if (!b || b.done || toy.party.generation !== b.generation) return
    const t = quick ? 1 : Math.min(1, (performance.now() - t0) / REPLAY_MS)
    if (!last) toy.seekParty(minute * easeInOut(t))
    last = t >= 1
    // the field still holds the old night until the new world's first step resets it
    const fresh = simFrame.world !== stale && heat.world === simFrame.world
    const now = simFrame.world
    const count = fresh && now ? (f.count ? f.count(now, a) : stuckNear(b.x, b.y, STUCK_RADIUS)) : 0
    const arrived = t >= 1 && !toy.party.seeking && fresh && (simFrame.world?.minute ?? 0) >= minute - 1e-6
    if (count !== b.after || arrived) useInsight.setState({ beat: { ...b, after: count, done: arrived } })
    if (arrived) {
      if (resume) toy.playParty()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}

export const useInsight = create<InsightState>((set, get) => ({
  show: false,
  setShow: (on) => set({ show: on }),
  toggle: () => set((s) => ({ show: !s.show })),
  lens: 'flow',
  setLens: (id) => set({ lens: id }),
  ...EVEN,
  stuckAt: 0,
  analyze: () => {
    const r = analyzeField(simFrame.world, useToy.getState().party.startMin)
    set({ kind: r.kind, sentence: r.sentence, place: r.place, minute: r.minute, severity: r.severity, hot: r.hot, action: r.action, stuck: r.stuck, stuckAt: simFrame.world?.minute ?? 0 })
    return r
  },
  beat: null,
  fix: () => {
    const s = get()
    const f = fixOf(s.action)
    const cell = lastDebug.cell
    const world = simFrame.world
    if (!f || !cell || !s.place || !world || (s.beat && !s.beat.done)) return
    // the count before, read now at the jam's own spot, from the start of the night to this minute
    const minute = world.minute
    const before = f.count ? f.count(world, s.action) : stuckNear(cell.x, cell.y, STUCK_RADIUS)
    if (!f.apply(s.action)) return
    const toy = useToy.getState()
    const resume = toy.party.playing
    set({ beat: null })
    // same seed, new generation: the world rebuilds with the fix in it
    toy.restartParty()
    toy.pauseParty()
    const generation = useToy.getState().party.generation
    set({ beat: { place: s.place, x: cell.x, y: cell.y, minute, fix: f.label, measure: f.measure, before, after: 0, done: false, generation } })
    replay(minute, resume, world, f, s.action)
  },
}))

exposeDev('__insight', useInsight)
exposeDev('__insightDebug', lastDebug)
exposeDev('__heat', heat)

/** has Flow something to say over the house: a problem at a place, or a comparison still standing? An even night is no news, so no tag */
export function useInsightNews(): boolean {
  const show = useInsight((s) => s.show)
  const place = useInsight((s) => s.place)
  const beat = useInsight((s) => s.beat)
  const stands = useToy((s) => standingBeat(beat, s.party.generation, s.party.minute, s.party.seeking) !== null)
  return show && (place !== null || stands)
}
