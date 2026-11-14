// Picking a guest up and setting them down. The night pauses while a guest is held; a drop on a spot a guest can stand
// on becomes a drop cue at the world's minute (the world plays it on its next step, the same on every replay), a drop
// anywhere else is refused and the pawn flies home. `carry` is the plain dial the scene reads in useFrame.
import { create } from 'zustand'
import { simFrame } from '../sim/host'
import type { World } from '../sim/types'
import { CUE_LEAD } from './scareActions'
import { useToy } from './store'

/** none; in hand; flying home after a refusal or Escape; set down, waiting for the world to play its cue */
export const CARRY = { none: 0, held: 1, home: 2, waiting: 3 } as const

/** how high the held pawn hangs (metres), and how long a refused pawn takes to fly home (seconds) */
const LIFT = 0.55
const HOME_S = 0.38

export const carry = {
  phase: CARRY.none as number,
  /** the guest's stable id */
  id: -1,
  /** the spot under the pointer (plan metres) and whether a guest could stand there */
  x: 0,
  y: 0,
  ok: true,
  /** where they were picked up (plan metres), for the flight home */
  hx: 0,
  hy: 0,
  /** where the pawn is drawn this frame (plan metres), how high it hangs, and its swing (radians: along and across its facing) */
  dx: 0,
  dy: 0,
  up: 0,
  swing: 0,
  roll: 0,
  /** the swing's spring velocity, the flight's progress, the drop's cue */
  vSwing: 0,
  vRoll: 0,
  t: 0,
  cueId: '',
  /** world.time when they were lifted: a world that went back before it (a seek, a restart) has them again */
  at: 0,
}

interface PickupState {
  /** the guest in hand (stable id), or null */
  held: number | null
  /** the spot under the held pawn would refuse them */
  bad: boolean
  /** a refused let-go: where, and a counter so the same spot twice still replays the note */
  note: { x: number; y: number; n: number } | null
}

export const usePickup = create<PickupState>(() => ({ held: null, bad: false, note: null }))

let resume = false
let notes = 0
let noteTimer = 0

const slotOfId = (w: World, id: number) => {
  const g = w.guests
  for (let i = 0; i < g.count; i++) if (g.id[i] === id) return i
  return -1
}

/** lift guest `id` off the floor: the night pauses until they are set down */
export function liftGuest(id: number) {
  const w = simFrame.world
  const s = useToy.getState()
  const i = w ? slotOfId(w, id) : -1
  if (!w || i < 0) return false
  resume = s.party.playing
  if (resume) s.pauseParty()
  Object.assign(carry, { phase: CARRY.held, id, hx: w.guests.x[i], hy: w.guests.y[i], x: w.guests.x[i], y: w.guests.y[i], ok: true, t: 0, cueId: '', up: 0, swing: 0, roll: 0, vSwing: 0, vRoll: 0, at: w.time })
  carry.dx = carry.x
  carry.dy = carry.y
  usePickup.setState({ held: id, bad: false })
  return true
}

/** the pointer is over plan point (x, y) */
export function carryTo(x: number, y: number) {
  if (carry.phase !== CARRY.held) return
  carry.x = x
  carry.y = y
  carry.ok = !!simFrame.world?.standable(x, y)
  if (usePickup.getState().bad === carry.ok) usePickup.setState({ bad: !carry.ok })
}

const letGo = () => {
  usePickup.setState({ held: null, bad: false })
  if (resume) useToy.getState().playParty()
  resume = false
}

/** set the held guest down where the pointer is: a drop cue, or a refusal and the flight home */
export function dropGuest() {
  if (carry.phase !== CARRY.held) return
  const w = simFrame.world
  const id = carry.ok && w ? useToy.getState().addCue({ kind: 'drop', at: w.minute + CUE_LEAD, guestId: carry.id, x: +carry.x.toFixed(2), y: +carry.y.toFixed(2) }) : ''
  if (id) {
    carry.phase = CARRY.waiting
    carry.cueId = id
  } else {
    carry.phase = CARRY.home
    carry.t = 0
    usePickup.setState({ note: { x: carry.x, y: carry.y, n: ++notes } })
    window.clearTimeout(noteTimer)
    noteTimer = window.setTimeout(() => usePickup.setState({ note: null }), 1400)
  }
  letGo()
}

/** Escape, or a lift that never left its spot: back where they were, no cue */
export function putBack() {
  if (carry.phase !== CARRY.held) return
  carry.phase = CARRY.home
  carry.t = 0
  letGo()
}

/** once a frame, after the world stepped: ease the held pawn after the pointer, swing it, fly it home, or hand it back to the world */
export function tickCarry(dt: number, reduced: boolean) {
  if (carry.phase === CARRY.none) return
  const w = simFrame.world
  const i = w ? slotOfId(w, carry.id) : -1
  // gone home, or the night was rebuilt under them (a seek, a restart): the world has them again
  if (!w || i < 0 || w.time < carry.at - 1e-6) {
    if (carry.phase === CARRY.held) letGo()
    carry.phase = CARRY.none
    return
  }
  const k = 1 - Math.exp(-dt * 22)
  if (carry.phase === CARRY.held) {
    const px = carry.dx
    const py = carry.dy
    carry.dx += (carry.x - carry.dx) * k
    carry.dy += (carry.y - carry.dy) * k
    carry.up += (LIFT - carry.up) * (1 - Math.exp(-dt * 14))
    // a pawn held by the head swings: its feet trail the way it is carried, then rock back (an underdamped spring)
    const yaw = w.guests.yaw[i]
    const vx = dt > 0 ? (carry.dx - px) / dt : 0
    const vy = dt > 0 ? (carry.dy - py) / dt : 0
    const along = vx * Math.sin(yaw) + vy * Math.cos(yaw)
    const across = vx * Math.cos(yaw) - vy * Math.sin(yaw)
    const wantS = reduced ? 0 : Math.max(-0.5, Math.min(0.5, along * 0.06))
    const wantR = reduced ? 0 : Math.max(-0.5, Math.min(0.5, -across * 0.06))
    carry.vSwing += ((wantS - carry.swing) * 90 - carry.vSwing * 8) * dt
    carry.vRoll += ((wantR - carry.roll) * 90 - carry.vRoll * 8) * dt
    carry.swing += carry.vSwing * dt
    carry.roll += carry.vRoll * dt
    return
  }
  // settle the swing whatever happens next
  carry.swing *= 1 - k
  carry.roll *= 1 - k
  if (carry.phase === CARRY.home) {
    carry.t = Math.min(1, carry.t + dt / HOME_S)
    const e = 1 - (1 - carry.t) ** 3
    carry.dx = carry.x + (carry.hx - carry.x) * e
    carry.dy = carry.y + (carry.hy - carry.y) * e
    // over in an arc, then down onto the spot
    carry.up = LIFT * (1 - carry.t) + Math.sin(carry.t * Math.PI) * 0.25
    if (carry.t >= 1) carry.phase = CARRY.none
    return
  }
  // waiting: down onto the spot; the world's next step plays the jump and the landing squash
  carry.dx = carry.x
  carry.dy = carry.y
  carry.up *= 1 - Math.exp(-dt * 18)
  const n = w.cueLog.ids.indexOf(carry.cueId)
  if (n < 0 || w.cueLog.firedAt[n] >= 0) carry.phase = CARRY.none
}

/** the pawn guest slot `i` is drawn somewhere else this frame (in hand, flying home, or set down ahead of its cue) */
export const carried = (w: World, i: number) => carry.phase !== CARRY.none && w.guests.id[i] === carry.id
