// The recorded sounds (assets/audio/sfx: Pixabay, and the chrome's buttons from Josh W. Comeau's Button Sounds; sources
// and licenses in assets/audio/LICENSE.md). Fetched after
// the gesture that starts the audio, never with the bundle; until a file has decoded, every cue that uses it plays its
// synthesized version instead, so the party never waits on the network.
//
// Every file was trimmed and loudness-matched offline (docs/local/sounds/prep.sh): the beds and the DJ sit at -23 LUFS
// integrated, the one-shots at a momentary max of -16 LUFS (cheer -19.6 and flicker -20.8, held back by their peaks).
// The dB each caller passes is measured against the synthesized cue it replaces, not guessed.

import bellUrl from '../assets/audio/sfx/bell.m4a?url'
import boomUrl from '../assets/audio/sfx/boom.m4a?url'
import brewUrl from '../assets/audio/sfx/brew.m4a?url'
import buttonsUrl from '../assets/audio/sfx/buttons.m4a?url'
import cheerUrl from '../assets/audio/sfx/cheer.m4a?url'
import clinkUrl from '../assets/audio/sfx/clink.m4a?url'
import cricketsUrl from '../assets/audio/sfx/crickets.m4a?url'
import djUrl from '../assets/audio/sfx/dj.m4a?url'
import droneUrl from '../assets/audio/sfx/drone.m4a?url'
import fanfareUrl from '../assets/audio/sfx/fanfare.m4a?url'
import flickerUrl from '../assets/audio/sfx/flicker.m4a?url'
import gaspUrl from '../assets/audio/sfx/gasp.m4a?url'
import laughUrl from '../assets/audio/sfx/laugh.m4a?url'
import partyUrl from '../assets/audio/sfx/party.m4a?url'
import powercutUrl from '../assets/audio/sfx/powercut.m4a?url'
import windUrl from '../assets/audio/sfx/wind.m4a?url'
import type { AnyEngine as Engine } from './engine'
import { cleanupOnEnd } from './engine'

const URLS = {
  // every chrome button's press and release takes, one sprite (buttons.ts); first, so the first clicks get it soonest
  buttons: buttonsUrl,
  crickets: cricketsUrl,
  wind: windUrl,
  party: partyUrl,
  dj: djUrl,
  drone: droneUrl,
  gasp: gaspUrl,
  cheer: cheerUrl,
  clink: clinkUrl,
  fanfare: fanfareUrl,
  bell: bellUrl,
  laugh: laughUrl,
  powercut: powercutUrl,
  flicker: flickerUrl,
  brew: brewUrl,
  boom: boomUrl,
} as const

export type SampleId = keyof typeof URLS

/** what a guest's phone loads: the night air and the buttons (the party itself is silent there) */
export const GUEST_SAMPLES: readonly SampleId[] = ['crickets', 'wind', 'buttons']
export const ALL_SAMPLES = Object.keys(URLS) as SampleId[]

/**
 * The loops' exact lengths in frames at 44.1 kHz. Each file's tail is already crossfaded into its head, so looping by
 * this length (not the decoded buffer's, which carries the encoder's padding) runs straight through the seam.
 */
const LOOP_FRAMES: Partial<Record<SampleId, number>> = {
  crickets: 2_469_600,
  wind: 1_278_900,
  party: 2_116_800,
  // 32 bars at exactly 160 BPM
  dj: 2_116_800,
  drone: 1_499_400,
}

export const loopSeconds = (id: SampleId, buf: AudioBuffer) => Math.min(buf.duration, (LOOP_FRAMES[id] ?? buf.length) / 44_100)

/** decoded buffers; an AudioBuffer plays on any context, so the offline renders reuse them */
const buffers = new Map<SampleId, AudioBuffer>()
const pending = new Map<SampleId, Promise<void>>()

export const sample = (id: SampleId): AudioBuffer | null => buffers.get(id) ?? null

/** fetch and decode the named sounds in parallel; a file that fails stays synthesized. Safe to call again. */
export const loadSamples = (ctx: BaseAudioContext, ids: readonly SampleId[] = ALL_SAMPLES) =>
  Promise.all(
    ids.map((id) => {
      if (buffers.has(id)) return Promise.resolve()
      let p = pending.get(id)
      if (!p) {
        p = (async () => {
          try {
            const res = await fetch(URLS[id])
            if (res.ok) buffers.set(id, await ctx.decodeAudioData(await res.arrayBuffer()))
          } catch {
            /* offline or a codec refusal: the synthesized cue covers it */
          }
          pending.delete(id)
        })()
        pending.set(id, p)
      }
      return p
    }),
  ).then(() => undefined)

export const dB = (d: number) => Math.pow(10, d / 20)

export interface ShotOpts {
  /** context time to start; default now + 20 ms */
  t?: number
  /** level in dB against the file's own */
  db: number
  out?: AudioNode
  /** playback rate: a touch of variety, and pitch with it */
  rate?: number
  /** seconds into the file */
  offset?: number
  /** seconds to play (of the file's time); default to the end */
  duration?: number
  /** fade in and out, seconds */
  fadeIn?: number
  fadeOut?: number
  /** voice budget headroom to keep, as in engine.acquire */
  reserve?: number
  /** book a voice but play even when the budget is full (the trailer's stingers) */
  always?: boolean
}

/** play a recorded sound once; false when it has not loaded or the voice budget said no, so the caller can fall back */
export const playSample = (e: Engine, id: SampleId, o: ShotOpts): boolean => {
  const buf = sample(id)
  if (!buf) return false
  const { ctx } = e
  const t = o.t ?? ctx.currentTime + 0.02
  const rate = o.rate ?? 1
  const offset = Math.min(o.offset ?? 0, buf.duration - 0.05)
  const span = Math.min(o.duration ?? buf.duration - offset, buf.duration - offset)
  const end = t + span / rate
  const got = e.acquire(t, end, o.reserve ?? 0)
  if (!got && !o.always) return false
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.playbackRate.value = rate
  const g = ctx.createGain()
  const level = dB(o.db)
  const fi = o.fadeIn ?? 0
  const fo = Math.min(o.fadeOut ?? 0, end - t)
  g.gain.setValueAtTime(fi > 0 ? 0 : level, t)
  if (fi > 0) g.gain.linearRampToValueAtTime(level, t + fi)
  if (fo > 0) {
    g.gain.setValueAtTime(level, end - fo)
    g.gain.linearRampToValueAtTime(0, end)
  }
  src.connect(g).connect(o.out ?? e.sfx)
  src.start(t, offset, span)
  cleanupOnEnd(src, g)
  return true
}

/** a looping bed from a recorded sound, silent until its gain is raised; null until the file has decoded */
export const loopSample = (e: Engine, id: SampleId, out: AudioNode, at = 0) => {
  const buf = sample(id)
  if (!buf) return null
  const { ctx } = e
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopStart = 0
  src.loopEnd = loopSeconds(id, buf)
  const gain = ctx.createGain()
  gain.gain.value = 0
  src.connect(gain).connect(out)
  // start each bed somewhere along its loop, so a restart never sounds like the same recording beginning again
  src.start(ctx.currentTime + 0.02, at % src.loopEnd)
  return {
    gain,
    stop(when = ctx.currentTime + 0.05) {
      try {
        src.stop(when)
      } catch {
        /* already stopped */
      }
      src.onended = () => {
        src.disconnect()
        gain.disconnect()
      }
    },
  }
}
