// The chrome's recorded buttons: Josh W. Comeau's Button Sounds (MIT; credit in assets/audio/LICENSE.md), real
// keyboards, switches and poppers, each recorded several times. docs/local/sounds/bs-build.mjs packs the picked ones into
// one sprite, every press and release in its own SLOT; a random take plays each time (never the same twice running),
// so a button never clicks the same way twice. Every call returns false until the sprite has decoded, so the caller
// can play its synthesized version instead.

import type { AnyEngine as Engine } from './engine'
import { playSample } from './samples'

/** seconds each take gets in the sprite: press i at (i - 1) * 2 * SLOT, its release one SLOT later */
const SLOT = 0.35

/** where each sound's takes start in the sprite and how many press/release pairs it has (printed by bs-build.mjs) */
const SPRITE = {
  'hi75-soft': { at: 0, n: 7 },
  'hi75-space': { at: 4.9, n: 6 },
  'hi75-knob': { at: 9.1, n: 8 },
  'guitar-toggle-on': { at: 14.7, n: 6 },
  'guitar-toggle-off': { at: 18.9, n: 6 },
  'camera-latch': { at: 23.1, n: 5 },
  'popper-dice': { at: 26.6, n: 5 },
  'popper-empty': { at: 30.1, n: 5 },
  'uhk-medium': { at: 33.6, n: 7 },
} as const

type ButtonSound = keyof typeof SPRITE

/**
 * Which recording each kind of control plays, and its level in dB against the sprite (each sound in the sprite sits at
 * the same press loudness), matched to the synthesized cue it replaces (momentary max, offline renders of audition.ts).
 */
const BUTTONS = {
  tap: ['hi75-soft', -1],
  toggleOn: ['guitar-toggle-on', 1],
  toggleOff: ['guitar-toggle-off', 0],
  open: ['uhk-medium', -7],
  close: ['uhk-medium', -9],
  copy: ['camera-latch', -3],
  cta: ['hi75-space', 1],
  fix: ['hi75-space', -1],
  dice: ['popper-dice', -4],
  remove: ['popper-empty', -7],
  rsvp: ['hi75-soft', -1],
  detent: ['hi75-knob', -17],
} as const satisfies Record<string, readonly [ButtonSound, number]>

export type ButtonRole = keyof typeof BUTTONS

const last = new Map<string, number>()
const take = (key: string, n: number) => {
  let i = Math.floor(Math.random() * n)
  if (n > 1 && i === last.get(key)) i = (i + 1) % n
  last.set(key, i)
  return i
}

const shot = (e: Engine, role: ButtonRole, up: boolean, t: number | undefined, rate: number, reserve: number) => {
  const [sound, db] = BUTTONS[role]
  const { at, n } = SPRITE[sound]
  const i = take(sound + (up ? '/up' : '/down'), n)
  // a hair of pitch either way on top of the take, as the library's own pitchVariation does
  const r = rate * (1 + (Math.random() * 2 - 1) * 0.03)
  return playSample(e, 'buttons', { t, db, out: e.ui, offset: at + (2 * i + (up ? 1 : 0)) * SLOT, duration: SLOT, rate: r, reserve })
}

/** the finger going down */
export const press = (e: Engine, role: ButtonRole, t?: number, rate = 1, reserve = 0) => shot(e, role, false, t, rate, reserve)

/** the button coming back up */
const release = (e: Engine, role: ButtonRole, t?: number, rate = 1, reserve = 0) => shot(e, role, true, t, rate, reserve)

/**
 * A whole click: the release alone when the pointer already played its press, else press and release 70 ms apart (a
 * key, or a click the script sent). False when the sprite has not decoded.
 */
export const click = (e: Engine, role: ButtonRole, pressed: boolean, t = e.ctx.currentTime + 0.012) => {
  if (pressed) return release(e, role, t)
  if (!press(e, role, t)) return false
  release(e, role, t + 0.07)
  return true
}
