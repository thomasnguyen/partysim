// The background music: one licensed track looping under the party in the host's app (assets/audio/LICENSE.md).
// It reaches the speakers on its own path, beside the engine's master chain, never through `out`, so the record tap
// that feeds the trailer MP4 cannot hear it. The file is fetched on the first gesture, not with the bundle.
//
//   src (loop) ─ level (day/night balance) ─ duck (under cues) ─ dj (steps back for the DJ) ─ gate (fade in, cinematic,
//   mute) ─ destination
//                                                                                     (not `out`, so not `record`)

import musicUrl from '../assets/audio/halloween-music.m4a?url'
import type { AnyEngine } from './engine'

/**
 * The loop is exactly 20 bars (2,761,044 samples at 44.1 kHz): the music after the loop point is already crossfaded
 * into the file's first 0.35 s. Looping by this length, not the decoded buffer's, ignores the encoder's padding.
 */
const LOOP_SECONDS = 2_761_044 / 44_100

const db = (d: number) => Math.pow(10, d / 20)

/**
 * Measured, not guessed (docs/local/evidence/music/levels.txt; the file itself is -23 LUFS). By day the music is
 * the room: about -28 LUFS against a -38 LUFS bed, about 5 dB under the doorbell at its loudest (9 once ducked).
 * At full night it steps down to about -33 LUFS, a decibel under the wind and crickets (-32) and well under the
 * full-house murmur (-28), so the night reads as the night and the party talks over the band.
 */
const DAY = db(-5)
const NIGHT = db(-10)
/** the first fade in after the gesture: slow enough that it arrives, not blares */
const FADE_IN = 3
/** with the camera in close on the speaker, the background music is this many dB under, so two songs never fight */
const DJ_STEP = 14
/** matches the cinematic's duck of the beds; the music comes back slower than it left */
const CINE_OUT = 0.6
const CINE_IN = 2.5

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface Music {
  /** the last node before the speakers: a dev recording taps it beside `out` to hear what the speakers hear */
  readonly out: GainNode
  /** haunt 0..1: the music steps down as night falls */
  setHaunt(h: number): void
  /** dip under a cue by `depth` dB for `hold` seconds, then recover; overlapping dips keep the deeper one */
  duck(depth: number, hold: number): void
  /** 0..1: how present the DJ is (audio/dj.ts); the band steps back under it, by DJ_STEP dB at full */
  setDjPresence(p: number): void
  /** out while the trailer plays on screen, back after */
  setCinematic(on: boolean): void
  setMuted(m: boolean): void
  stop(): void
}

/** fetch and decode the track on a context; null if the network or the codec refuses (the party plays on without it) */
export const loadMusic = async (ctx: BaseAudioContext): Promise<AudioBuffer | null> => {
  try {
    const res = await fetch(musicUrl)
    if (!res.ok) return null
    return await ctx.decodeAudioData(await res.arrayBuffer())
  } catch {
    return null
  }
}

export const createMusic = (e: AnyEngine, buffer: AudioBuffer, opts: { muted: boolean; cinematic: boolean; haunt: number }): Music => {
  const { ctx } = e
  const now = ctx.currentTime
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.loop = true
  src.loopStart = 0
  src.loopEnd = Math.min(LOOP_SECONDS, buffer.duration)
  const level = ctx.createGain()
  const duckG = ctx.createGain()
  const djG = ctx.createGain()
  const gate = ctx.createGain()
  const levelOf = (h: number) => DAY + (NIGHT - DAY) * smooth(0.3, 0.9, h)
  level.gain.value = levelOf(opts.haunt)
  gate.gain.value = 0
  src.connect(level).connect(duckG).connect(djG).connect(gate).connect(ctx.destination)
  src.start(now + 0.05)

  let muted = opts.muted
  let cinematic = opts.cinematic
  let haunt = opts.haunt

  const open = (seconds: number) => {
    const p = gate.gain
    const t = ctx.currentTime
    p.cancelScheduledValues(t)
    p.setValueAtTime(p.value, t)
    p.linearRampToValueAtTime(muted || cinematic ? 0 : 1, t + seconds)
  }
  open(FADE_IN)

  return {
    out: gate,
    setHaunt(h) {
      if (Math.abs(h - haunt) < 0.005) return
      haunt = h
      level.gain.setTargetAtTime(levelOf(h), ctx.currentTime, 1.5)
    },
    duck(depth, hold) {
      const p = duckG.gain
      const t = ctx.currentTime
      const to = Math.min(p.value, db(-depth))
      p.cancelScheduledValues(t)
      p.setValueAtTime(p.value, t)
      p.linearRampToValueAtTime(to, t + 0.08)
      p.setValueAtTime(to, t + 0.08 + hold)
      p.setTargetAtTime(1, t + 0.08 + hold, 0.45)
    },
    setDjPresence(p) {
      djG.gain.setTargetAtTime(db(-DJ_STEP * p), ctx.currentTime, 0.4)
    },
    setCinematic(on) {
      if (on === cinematic) return
      cinematic = on
      open(on ? CINE_OUT : CINE_IN)
    },
    setMuted(m) {
      if (m === muted) return
      muted = m
      // out with the room's 150 ms mute ramp; back in a little slower, so unmuting does not slam the band in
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
