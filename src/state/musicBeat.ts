// The music, drinks and food yard props: put out a speaker or a second drinks table, take them away, move them; move
// the food table, set out a second one. Moving the speaker, or putting out or moving a table, replays the same seed to
// the same minute and reads the night's number again (before -> after, both from the simulation): guests who danced,
// the average wait for a drink, or the plates served. A speaker move also reads the guests talking at that minute,
// before and after: where it stands decides where people can talk.
import { create } from 'zustand'
import { siteOf } from '../layout/derive'
import type { YardPropKind } from '../layout/types'
import { simFrame } from '../sim/host'
import { foodKeepOut, foodNavOf, foodTablesOf, foodYawAt, lawnFoodSpot } from '../sim/places'
import { MAX_FOODS, MAX_SPEAKERS, SPEAKER_REACH } from '../sim/tuning'
import type { PartySummary } from '../sim/types'
import { exposeDev } from '../dev'
import { useToy } from './store'

/** what a beat compares: 'dance' = guests who had danced by the minute; 'bar' = the average minutes a guest waited in a
 *  drinks line; 'food' = plates served by the minute (a wait would flatter food nobody can get to: only the served count) */
export type BeatKind = 'dance' | 'bar' | 'food'

/** a change's comparison: the number before it, and on the same seed after it, at the same minute */
export interface PropBeat {
  kind: BeatKind
  minute: number
  before: number
  after: number
  /** guests talking in a circle at the minute, before and after (the speaker's trade-off beside its dance floor) */
  talkBefore: number
  talkAfter: number
  done: boolean
  /** the party generation the replay runs in: a later restart ends the beat */
  generation: number
}

interface MusicState {
  beat: PropBeat | null
}

export const useMusic = create<MusicState>(() => ({ beat: null }))

/** below this party minute there is no night yet to compare: a change just happens */
const COMPARE_AFTER = 20
let raf = 0

/** the average party minutes a guest waited in a drinks line for each drink served so far (0 before the first) */
export const drinkWait = (s: PartySummary) => (s.served ? Math.round(s.waited / s.served) : 0)

const read = (kind: BeatKind, s: PartySummary) => {
  switch (kind) {
    case 'dance':
      return s.danced
    case 'bar':
      return drinkWait(s)
    case 'food':
      return s.fed
    default: {
      const unhandled: never = kind
      return unhandled
    }
  }
}

/** apply `change`, then replay the same seed to this minute with it and read `kind` again */
function compare(kind: BeatKind, change: () => void) {
  const toy = useToy.getState()
  const world = simFrame.world
  const minute = world ? world.minute : 0
  if (!world || minute < COMPARE_AFTER || toy.party.seeking) {
    change()
    return
  }
  const was = world.summary()
  const before = read(kind, was)
  const stale = world
  const resume = toy.party.playing
  change()
  // same seed, new generation: the world rebuilds with the change in it
  toy.restartParty()
  toy.pauseParty()
  const generation = useToy.getState().party.generation
  useMusic.setState({ beat: { kind, minute, before, after: 0, talkBefore: was.talking, talkAfter: 0, done: false, generation } })
  useToy.getState().seekParty(minute)
  cancelAnimationFrame(raf)
  const tick = () => {
    const b = useMusic.getState().beat
    const t = useToy.getState()
    if (!b || b.done || t.party.generation !== b.generation) return
    // the old night stays on simFrame until the driver builds the new one
    const w = simFrame.world !== stale ? simFrame.world : null
    const sum = w ? w.summary() : null
    const after = sum ? read(kind, sum) : 0
    const talkAfter = sum ? sum.talking : 0
    const arrived = !t.party.seeking && !!w && w.minute >= minute - 1e-6
    if (after !== b.after || talkAfter !== b.talkAfter || arrived) useMusic.setState({ beat: { ...b, after, talkAfter, done: arrived } })
    if (arrived) {
      if (resume) t.playParty()
      return
    }
    raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
}

const ofKind = (kind: YardPropKind) => useToy.getState().yardProps.filter((p) => p.kind === kind)

/** a spot on the back lawn (the first open one at `fx`, `fy` across it) */
function backLawnSpot(fx: number, fy: number): [number, number] {
  const site = siteOf(useToy.getState().layout)
  const lawn = site.zones.find((z) => z.id === 'back-lawn') ?? site.zones.find((z) => z.kind === 'lawn' && z.y < 0) ?? site.zones.find((z) => z.kind === 'lawn')
  let x = lawn ? lawn.x + lawn.w * fx : site.drinks.x + 3
  let y = lawn ? lawn.y + lawn.d * fy : site.drinks.y
  const grid = simFrame.world?.grid
  if (grid) [x, y] = grid.nearestFree(x, y)
  return [+x.toFixed(2), +y.toFixed(2)]
}

/**
 * Where a new speaker stands: the middle of the back lawn, near the crowd, unless its reach ring would take in a food
 * table or the first places of its line (foodKeepOut); then the open spot across the lawn nearest the middle whose
 * ring keeps clear of them. The middle when nowhere on the lawn does.
 */
function speakerSpot(): [number, number] {
  const s = useToy.getState()
  const keep = foodKeepOut(s.layout, s.yardProps)
  const clear = (x: number, y: number) => keep.every((c) => Math.hypot(x - c.x, y - c.y) >= SPEAKER_REACH + c.r)
  const mid = backLawnSpot(0.5, 0.55)
  if (clear(mid[0], mid[1])) return mid
  let best = mid
  let bestD = Infinity
  for (let i = 1; i <= 9; i++) {
    for (let j = 1; j <= 9; j++) {
      const p = backLawnSpot(i / 10, j / 10)
      const d = Math.hypot(p[0] - mid[0], p[1] - mid[1])
      if (d < bestD && clear(p[0], p[1])) {
        best = p
        bestD = d
      }
    }
  }
  return best
}

/** a speaker on the back lawn near the crowd, its dance ring clear of the food tables, or null at the limit */
export function addSpeaker(): string | null {
  if (ofKind('speaker').length >= MAX_SPEAKERS) return null
  const [x, y] = speakerSpot()
  return useToy.getState().addYardProp('speaker', x, y, 0)
}

export const removeSpeakers = () => {
  const s = useToy.getState()
  for (const p of ofKind('speaker')) s.removeYardProp(p.id)
}

/** move a speaker; past the opening minutes, replay the same seed and count the dance floor again */
export const moveSpeaker = (id: string, x: number, y: number) => compare('dance', () => useToy.getState().moveYardProp(id, x, y))

/** a second drinks table across the back lawn from the first, with no replay (the insight's fix replays on its own); its id, or null when one is out */
export function putSecondBar(): string | null {
  if (ofKind('bar').length) return null
  const site = siteOf(useToy.getState().layout)
  const lawn = site.zones.find((z) => z.id === 'back-lawn')
  // the far side of the lawn from the site's own table
  const right = lawn ? site.drinks.x < lawn.x + lawn.w / 2 : true
  const [x, y] = backLawnSpot(right ? 0.82 : 0.18, 0.4)
  // turned to face the house, so its line runs back onto the open lawn, not into the house
  return useToy.getState().addYardProp('bar', x, y, Math.PI)
}

/** a second drinks table across the back lawn from the first (one at most), replaying the night with it; its id */
export function addBar(): string | null {
  if (ofKind('bar').length) return null
  let id: string | null = null
  compare('bar', () => {
    id = putSecondBar()
  })
  return id
}

export const removeBars = () => {
  const s = useToy.getState()
  for (const p of ofKind('bar')) s.removeYardProp(p.id)
}

/** move the second drinks table; past the opening minutes, replay the same seed and read the wait again */
export const moveBar = (id: string, x: number, y: number) => compare('bar', () => useToy.getState().moveYardProp(id, x, y))

/**
 * Move a food table (`id` null = the house's own default one, which becomes a placed prop here) and face its line into
 * the most room; past the opening minutes, replay the same seed and read the food wait again.
 */
export function moveFood(id: string | null, x: number, y: number) {
  const layout = useToy.getState().layout
  const yaw = foodYawAt(layout, foodNavOf(layout), x, y) ?? 0
  compare('food', () => {
    const s = useToy.getState()
    if (id) s.moveYardProp(id, x, y, yaw)
    else s.addYardProp('food', x, y, yaw)
  })
}

/** a second food table on the back lawn, away from the first, with no replay (the insight's fix replays on its own); its id, or null at MAX_FOODS */
export function putSecondFood(): string | null {
  const s = useToy.getState()
  const placed = ofKind('food')
  if (placed.length >= MAX_FOODS) return null
  const tables = foodTablesOf(s.layout, s.yardProps)
  const spot = lawnFoodSpot(s.layout, foodNavOf(s.layout), tables)
  // the house's own table stays where it is, now as a placed prop beside the new one
  if (!placed.length) s.addYardProp('food', tables[0].x, tables[0].y, tables[0].yaw)
  return s.addYardProp('food', spot.x, spot.y, spot.yaw)
}

/** the first food table out onto the back lawn, with no replay (the insight's fix replays on its own) */
export function putFoodOnLawn() {
  const s = useToy.getState()
  const placed = ofKind('food')
  const others = foodTablesOf(s.layout, s.yardProps).slice(1)
  const spot = lawnFoodSpot(s.layout, foodNavOf(s.layout), others)
  if (placed.length) s.moveYardProp(placed[0].id, spot.x, spot.y, spot.yaw)
  else s.addYardProp('food', spot.x, spot.y, spot.yaw)
}

/** a second food table on the back lawn, away from the first (MAX_FOODS at most), replaying the night with it; its id */
export function addFood(): string | null {
  if (ofKind('food').length >= MAX_FOODS) return null
  let id: string | null = null
  compare('food', () => {
    id = putSecondFood()
  })
  return id
}

/** take the second food table away (the first stays where the host left it) */
export const removeFoods = () => {
  const s = useToy.getState()
  for (const p of ofKind('food').slice(1)) s.removeYardProp(p.id)
}

exposeDev('__music', { useMusic, addSpeaker, moveSpeaker, removeSpeakers, addBar, moveBar, removeBars, moveFood, addFood, removeFoods })
