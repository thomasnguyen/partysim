// The DJ: one licensed loop (assets/audio/sfx/dj.m4a, 32 bars at 160 BPM) playing from the speaker in the yard. Like
// the background music it reaches the speakers on its own path, beside the engine's master chain, so the trailer's
// record tap never hears it. Across the yard it is a muffled thump under the party; it opens up when the camera is in
// close on the speaker, when the DJ set is selected on the timeline, or while the set plays.
//
//   src (loop) ─ muffle (lowpass) ─ level (presence) ─ gate (fade in, cinematic, mute) ─ destination (not `out`)

import type { AnyEngine } from './engine'
import { dB, loopSeconds, sample } from './samples'

/** seconds from the loop's start to its first beat (onset detection on the file) */
const FIRST_BEAT = 0.02

/**
 * Levels in dB against the file (-23 LUFS), measured at the speakers (docs/local/evidence/sounds/levels.txt):
 * far is about -44 LUFS and only the low end carries; the set alone about -30; in close about -27, as loud as the
 * background music by day and never over the party.
 */
const FAR = -17
const SET = -7
const NEAR = -4
/** the muffle's cutoff, far and in close: a party heard through a fence, then standing beside it */
const MUFFLE_FAR = 380
const MUFFLE_NEAR = 16000
const FADE_IN = 2.5
const CINE_OUT = 0.6
const CINE_IN = 2.5

interface DjInputs {
  /** a speaker stands in the yard, or the DJ set is on (the booth stands without one) */
  present: boolean
  /** 0..1: the camera in close on the speaker */
  near: number
  /** 0..1: the set plays now, or is the selected or focused event */
  set: number
}

export interface Dj {
  /** how present the DJ is, 0 (gone or far) to 1 (in close): the background music steps back by it */
  readonly presence: number
  update(i: DjInputs): void
  /** seconds since the loop's first beat, on the audio clock (outputLatency taken off): the scene bobs to it */
  beatTime(): number
  setCinematic(on: boolean): void
  setMuted(m: boolean): void
  stop(): void
}

export const createDj = (e: AnyEngine, opts: { muted: boolean; cinematic: boolean }): Dj | null => {
  const buf = sample('dj')
  if (!buf) return null
  const { ctx } = e
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopStart = 0
  src.loopEnd = loopSeconds('dj', buf)
  const muffle = ctx.createBiquadFilter()
  muffle.type = 'lowpass'
  muffle.frequency.value = MUFFLE_FAR
  muffle.Q.value = 0.6
  const level = ctx.createGain()
  level.gain.value = 0
  const gate = ctx.createGain()
  gate.gain.value = 0
  src.connect(muffle).connect(level).connect(gate).connect(ctx.destination)
  const startAt = ctx.currentTime + 0.05
  src.start(startAt)

  let muted = opts.muted
  let cinematic = opts.cinematic
  let presence = 0

  const open = (seconds: number) => {
    const p = gate.gain
    const t = ctx.currentTime
    p.cancelScheduledValues(t)
    p.setValueAtTime(p.value, t)
    p.linearRampToValueAtTime(muted || cinematic ? 0 : 1, t + seconds)
  }
  open(FADE_IN)

  return {
    get presence() {
      return presence
    },
    update({ present, near, set }) {
      const t = ctx.currentTime
      // the closer of the two reasons wins: in close on the speaker, or the set itself
      const p = present ? Math.max(near, set * 0.75) : 0
      presence = p
      const db = FAR + Math.max((NEAR - FAR) * near, (SET - FAR) * set)
      level.gain.setTargetAtTime(present ? dB(db) : 0, t, 0.35)
      // the muffle opens on a log scale, so the middle of a zoom already sounds like a step closer
      const cut = MUFFLE_FAR * Math.pow(MUFFLE_NEAR / MUFFLE_FAR, Math.min(1, p * 1.15))
      muffle.frequency.setTargetAtTime(cut, t, 0.3)
    },
    beatTime() {
      const lat = (ctx as unknown as { outputLatency?: number }).outputLatency ?? 0
      return ctx.currentTime - lat - startAt - FIRST_BEAT
    },
    setCinematic(on) {
      if (on === cinematic) return
      cinematic = on
      open(on ? CINE_OUT : CINE_IN)
    },
    setMuted(m) {
      if (m === muted) return
      muted = m
      open(m ? 0.15 : 0.8)
    },
    stop() {
      try {
        src.stop(ctx.currentTime + 0.05)
      } catch {
        /* already stopped */
      }
      src.onended = () => {
        src.disconnect()
        gate.disconnect()
      }
    },
  }
}
