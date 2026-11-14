// The fixed-step driver with capped catch-up, mounted inside the Canvas. It feeds the store into the pure
// world handle (src/sim/host.ts). Seeking replays the deterministic world from the start (or fast-forwards
// from now) in chunks.
import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Layout, PlacedYardProp } from '../layout/types'
import { firePitOf, planDecor, type DecorLevel } from '../shop/decorPlan'
import { foodPropsOf } from '../sim/places'
import { useToy } from '../state/store'
import { FAST_STEP_BUDGET_MS, usePlaySpeed } from '../state/playSpeed'
import { makeHandle, simFrame, type HostInputs, type WorldHandle } from '../sim/host'
import { accumulate } from '../insight/field'
import { takeCues } from '../trailer/store'
import { captureLastTake } from './LastTake'
import { MINUTES_PER_SECOND, PARTY_IDLE_MIN, PARTY_LENGTH_MIN, STEP_DT } from '../sim/types'

/** most steps a seek runs in one animation frame: 30 simulated seconds, ~20–30 ms at 50 guests */
const SEEK_CHUNK = 900
const STEP_MIN = STEP_DT * MINUTES_PER_SECOND

const readInputs = (): HostInputs => {
  const s = useToy.getState()
  return {
    target: s.party.target,
    events: s.party.events,
    attraction: s.party.attraction,
    guestNames: s.party.guestNames,
    yardProps: s.yardProps,
    leader: s.party.contestLeader?.name ?? null,
    roomLights: s.roomSettings,
    firePit: firePitAt(s.layout, s.decorLevel, s.yardProps),
    cues: s.party.cues,
  }
}

let pitMemo: { layout: Layout | null; level: number; foods: readonly PlacedYardProp[]; at: { x: number; y: number } | null } = { layout: null, level: -1, foods: [], at: null }
/** where the yard decor puts the fire pit (the same spot scene/decor/Decor.tsx draws it), the same object until it moves */
function firePitAt(layout: Layout, level: DecorLevel, yardProps: readonly PlacedYardProp[]) {
  const foods = foodPropsOf(yardProps)
  if (pitMemo.layout === layout && pitMemo.level === level && pitMemo.foods === foods) return pitMemo.at
  const p = firePitOf(layout, planDecor(layout, level, foods))
  pitMemo = { layout, level, foods, at: p ? { x: p[0], y: p[1] } : null }
  return pitMemo.at
}

let cached: { key: string; world: WorldHandle; layout: Layout } | null = null

function worldFor(layout: Layout, seed: number, gen: number): WorldHandle {
  const key = `${layout.id}:${seed}:${gen}`
  // an arranged layout keeps its id, so the object is the key too (a reload restores an arrangement with no generation
  // bump); the editor's live preview swaps the object with the night paused, and keeps the world it had, as before
  const moved = !!cached && cached.layout !== layout && !useToy.getState().editing
  if (!cached || cached.key !== key || moved) {
    // a same-seed replay back to this minute leaves the old take standing faint for a moment (scene/LastTake.tsx)
    if (cached) captureLastTake(cached.world, layout, seed, gen)
    const world = makeHandle(layout, seed, readInputs)
    cached = { key, world, layout }
    simFrame.world = world
    simFrame.alpha = 1
  }
  return cached.world
}

/** Mount inside the Canvas. Steps the world while playing, runs seeks, and publishes a low-frequency summary. */
export function SimDriver() {
  const layout = useToy((s) => s.layout)
  const seed = useToy((s) => s.party.seed)
  const gen = useToy((s) => s.party.generation)
  const target = useToy((s) => s.party.target)
  const acc = useRef(0)
  const summaryAt = useRef(0)
  const seekStart = useRef(0)

  useEffect(() => {
    worldFor(layout, seed, gen).setTarget(target)
  }, [layout, seed, gen, target])

  useFrame((_, dt) => {
    const s = useToy.getState()
    const world = worldFor(layout, seed, gen)
    const a = s.party.attraction
    if (a.x !== world.attraction.x || a.y !== world.attraction.y || a.yaw !== world.attraction.yaw) {
      world.setAttraction(a.x, a.y, a.yaw)
    }
    // an event placed 'by the reaper' follows it once it is put down (not on every pointer move of a drag)
    if (s.party.events !== world.appliedEvents || (a !== world.resolvedFor && !s.party.dragging)) world.setEvents(s.party.events)
    if (s.party.guestNames !== world.appliedNames) world.setGuestNames(s.party.guestNames)
    if (s.yardProps !== world.appliedYard) world.setYardProps(s.yardProps)
    if (s.roomSettings !== world.appliedRooms) world.setRoomLights(s.roomSettings)
    const pit = firePitAt(s.layout, s.decorLevel, s.yardProps)
    if (pit !== world.appliedPit) world.setFirePit(pit)
    const leader = s.party.contestLeader?.name ?? null
    if (leader !== world.appliedLeader) world.setContestLeader(leader)
    // the trailer's take may own the world's cues (its scare re-timed to the beat): trailer/TrailerSim.tsx keeps them
    if (s.party.cues !== world.appliedCues && !takeCues.list) world.setCues(s.party.cues)

    // ---- seeking: rebuild from the start when going back, then fast-forward a chunk per frame ----
    const seekTo = s.party.seekTo
    if (seekTo !== null) {
      const t0 = performance.now()
      if (!seekStart.current) seekStart.current = t0
      if (seekTo < world.minute - STEP_MIN) world.rebuild()
      let n = 0
      // the flow field takes every step, so a seek leaves the same insight as watching the night play
      while (world.minute < seekTo - 1e-6 && n < SEEK_CHUNK) {
        world.step()
        accumulate(world)
        n++
      }
      simFrame.simMs = performance.now() - t0
      simFrame.alpha = 1
      acc.current = 0
      if (world.minute >= seekTo - 1e-6) {
        simFrame.lastSeekMs = performance.now() - seekStart.current
        seekStart.current = 0
        summaryAt.current = 0
        s.endSeek(world.summary())
      }
      return
    }

    const live = s.party.playing && !s.party.dragging && s.phase === 'live' && !s.cinematic && !s.editing
    if (live) {
      const speed = usePlaySpeed.getState().speed
      acc.current += Math.min(dt, 0.2) * speed
      let steps = 0
      const t0 = performance.now()
      // the first 6 steps run as at 1x; past them (4x and 8x only) the frame stops once it has spent its budget
      while (acc.current >= STEP_DT && steps < 6 * speed && (steps < 6 || performance.now() - t0 < FAST_STEP_BUDGET_MS)) {
        world.step()
        accumulate(world)
        acc.current -= STEP_DT
        steps++
      }
      simFrame.simMs = performance.now() - t0
      if (steps === 6 * speed || acc.current >= STEP_DT) acc.current = 0
      simFrame.clock += dt
      if (world.minute >= PARTY_LENGTH_MIN && (world.guests.count === 0 || world.minute >= PARTY_IDLE_MIN)) {
        s.pauseParty()
        s.setPartySummary(world.summary())
      }
    } else simFrame.simMs = 0
    simFrame.alpha = Math.min(1, acc.current / STEP_DT)
    summaryAt.current += dt
    if (summaryAt.current > 0.25) {
      summaryAt.current = 0
      s.setPartySummary(world.summary())
    }
  }, -1)
  return null
}
