// Dev-only audition helpers: play any cue on demand, record the master bus, or render a cue offline through the
// same graph into a WAV. Not imported by the app; load it from the console or a headless run with
// `await import('/src/audio/audition.ts')`.

import { _cueLog, _liveMusic, audio, liveEngine } from './party'
import { doorbell, drinkingGame, drone, fanfare, gasp, lastCall, lowHit, scare, toast } from './cues'
import * as foley from './foley'
import { createAmbient, createMurmur } from './beds'
import { buildEngine } from './engine'
import type { AnyEngine } from './engine'
import { createMusic, loadMusic } from './music'
import type { Music } from './music'
import { createDj } from './dj'
import { loadSamples } from './samples'
import { useToy } from '../state/store'
import { exposeDev } from '../dev'

export const CUES = ['doorbell', 'scare', 'costume', 'game', 'toast', 'last-call', 'cinematic'] as const
export type CueName = (typeof CUES)[number]

/** play one cue now (starts the audio layer first if needed). 'cinematic' runs the drone for 4 s. */
export const previewCue = async (name: CueName) => {
  await audio.start()
  const e = liveEngine()
  if (!e) return
  switch (name) {
    case 'doorbell':
      doorbell(e, Math.floor(Math.random() * 50))
      break
    case 'scare':
      scare(e)
      break
    case 'costume':
      fanfare(e)
      break
    case 'game':
      drinkingGame(e)
      break
    case 'toast':
      toast(e)
      break
    case 'last-call':
      lastCall(e)
      break
    case 'cinematic': {
      // through the store, so the duck runs too; falls back to the bare drone if the store refuses
      const store = useToy.getState()
      if (typeof store.setCinematic === 'function') {
        store.setCinematic(true)
        setTimeout(() => useToy.getState().setCinematic(false), 4000)
      } else {
        const release = drone(e)
        setTimeout(() => release?.(), 4000)
      }
      break
    }
    default: {
      const unhandled: never = name
      return unhandled
    }
  }
}

/** record the master bus for `seconds`; resolves with a webm/opus Blob */
export const recordMaster = async (seconds: number): Promise<Blob | null> => {
  await audio.start()
  const e = liveEngine()
  if (!e) return null
  const dest = e.ctx.createMediaStreamDestination()
  e.out.connect(dest)
  const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (ev) => chunks.push(ev.data)
  const done = new Promise<Blob>((resolve) => {
    rec.onstop = () => resolve(new Blob(chunks, { type: 'audio/webm' }))
  })
  rec.start()
  await new Promise((r) => setTimeout(r, seconds * 1000))
  rec.stop()
  const blob = await done
  e.out.disconnect(dest)
  return blob
}

/**
 * Record what the speakers hear: the engine's `out` and the music beside it (the trailer's record tap has only `out`).
 * `startSpeakers()` once the audio runs, `stopSpeakers()` resolves with a base64 webm/opus.
 */
let speakers: { rec: MediaRecorder; chunks: Blob[]; timer: ReturnType<typeof setInterval> } | null = null
export const startSpeakers = () => {
  const e = liveEngine()
  if (!e || speakers) return false
  const dest = e.ctx.createMediaStreamDestination()
  e.out.connect(dest)
  // the music loads a beat after the gesture: join it when it appears
  let joined: Music | null = null
  const timer = setInterval(() => {
    const m = _liveMusic()
    if (m && m !== joined) {
      joined = m
      m.out.connect(dest)
    }
  }, 30)
  const rec = new MediaRecorder(dest.stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 256000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (ev) => chunks.push(ev.data)
  rec.start()
  speakers = { rec, chunks, timer }
  return true
}
export const stopSpeakers = async () => {
  const s = speakers
  if (!s) return null
  speakers = null
  clearInterval(s.timer)
  const done = new Promise<void>((resolve) => {
    s.rec.onstop = () => resolve()
  })
  s.rec.stop()
  await done
  return base64(await new Blob(s.chunks, { type: 'audio/webm' }).arrayBuffer())
}

// ── offline renders ────────────────────────────────────────────────────────────────────────────

/** a cue to render: how long, and what to play at which second (each step runs at that context time) */
type Script = { seconds: number; steps: [number, (e: AnyEngine) => void][]; tick?: (e: AnyEngine, t: number) => void; music?: boolean }

/** the decoded track for offline renders (an AudioBuffer plays on any context) and the music of the render under way */
let musicBuf: AudioBuffer | null = null
let music: Music | null = null

/** the music, the beds and the crowd at a haunt, with cues on top: the birds and each duck as party.ts does them */
const mixScript = (haunt: number, crowd: number, opts: { music?: boolean; beds?: boolean; seconds?: number; dj?: { present: boolean; near: number; set: number }; cues?: [number, (e: AnyEngine) => void, number, number][] } = {}): Script => {
  const withMusic = opts.music ?? true
  const beds = opts.beds ?? true
  let amb: ReturnType<typeof createAmbient> | null = null
  let mur: ReturnType<typeof createMurmur> | null = null
  const cues = (opts.cues ?? []).map(([t, fn, depth, hold]): [number, (e: AnyEngine) => void] => [
    t,
    (e) => {
      fn(e)
      music?.duck(depth, hold)
    },
  ])
  return {
    seconds: opts.seconds ?? 16,
    music: withMusic,
    steps: [
      [
        0.01,
        (e) => {
          music = withMusic && musicBuf ? createMusic(e, musicBuf, { muted: false, cinematic: false, haunt }) : null
          if (opts.dj) createDj(e, { muted: false, cinematic: false })?.update(opts.dj)
          if (!beds) return
          amb = createAmbient(e)
          amb.attachSamples()
          amb.setHaunt(haunt)
          amb.setBirds(!music)
          if (crowd > 0) {
            mur = createMurmur(e)
            mur.attachSamples()
            mur.setCrowd(crowd, Math.round(crowd * 0.6))
          }
        },
      ],
      ...cues,
    ],
    tick: () => {
      amb?.tick(0.25)
      mur?.tick(0.25)
    },
  }
}

const once = (fn: (e: AnyEngine) => void, seconds: number): Script => ({ seconds, steps: [[0.05, fn]] })

const bedScript = (haunt: number, crowd: number): Script => {
  let amb: ReturnType<typeof createAmbient> | null = null
  let mur: ReturnType<typeof createMurmur> | null = null
  return {
    seconds: 10,
    steps: [
      [
        0.01,
        (e) => {
          amb = createAmbient(e)
          amb.attachSamples()
          amb.setHaunt(haunt)
          if (crowd > 0) {
            mur = createMurmur(e)
            mur.attachSamples()
            mur.setCrowd(crowd, Math.round(crowd * 0.6))
          }
        },
      ],
    ],
    tick: () => {
      amb?.tick(0.25)
      mur?.tick(0.25)
    },
  }
}

const SCRIPTS: Record<string, Script> = {
  // the background music alone, then under the beds, the crowd and the cues (the first 3 s are its fade in)
  'music-day': mixScript(0, 0, { seconds: 14, beds: false }),
  'music-night': mixScript(1, 0, { seconds: 14, beds: false }),
  'mix-day': mixScript(0, 0),
  'mix-night': mixScript(1, 0),
  'mix-night-full-house': mixScript(1, 50),
  'mix-night-full-house-no-music': mixScript(1, 50, { music: false }),
  'mix-day-doorbells': mixScript(0.1, 8, { seconds: 14, cues: [[5, (e) => doorbell(e, 5), 4, 1.1], [8.5, (e) => doorbell(e, 9), 4, 1.1]] }),
  'mix-night-winner': mixScript(1, 50, { seconds: 14, cues: [[6, foley.winner, 7, 3.2]] }),
  'mix-night-scare': mixScript(1, 50, { seconds: 12, cues: [[6, scare, 7, 1.8]] }),
  // the DJ at the speaker: far across the yard, the set playing, in close (beds and a full house under it, no music)
  'dj-far': mixScript(1, 0, { music: false, beds: false, seconds: 12, dj: { present: true, near: 0, set: 0 } }),
  'dj-set': mixScript(1, 0, { music: false, beds: false, seconds: 12, dj: { present: true, near: 0, set: 1 } }),
  'dj-near': mixScript(1, 0, { music: false, beds: false, seconds: 12, dj: { present: true, near: 1, set: 0 } }),
  'mix-night-full-house-dj-far': mixScript(1, 50, { music: false, seconds: 12, dj: { present: true, near: 0, set: 0 } }),
  'mix-night-full-house-dj-near': mixScript(1, 50, { music: false, seconds: 12, dj: { present: true, near: 1, set: 0 } }),
  'trailer-low-hit': once((e) => lowHit(e, e.ctx.currentTime + 0.02), 2.4),

  // the party's existing cues
  doorbell: once((e) => doorbell(e, 7), 2.4),
  scare: once(scare, 2.2),
  gasp: once(gasp, 0.8),
  'event-costume': once(fanfare, 1.6),
  'event-game': once(drinkingGame, 2.2),
  'event-toast': once(toast, 3.6),
  'event-last-call': once(lastCall, 3.6),
  'cinematic-drone': {
    seconds: 8,
    steps: [
      [
        0.05,
        (e) => {
          held = drone(e)
        },
      ],
      [4.5, () => held?.()],
    ],
  },
  'bed-night': bedScript(1, 0),
  'bed-day': bedScript(0.1, 0),
  'bed-night-full-house': bedScript(1, 50),
  // the chrome
  'ui-tap': { seconds: 1.6, steps: [0.05, 0.35, 0.65, 0.95, 1.25].map((t) => [t, (e: AnyEngine) => foley.tap(e)] as [number, (e: AnyEngine) => void]) },
  'ui-toggle': { seconds: 1.2, steps: [[0.05, (e) => foley.toggle(e, true)], [0.6, (e) => foley.toggle(e, false)]] },
  'ui-tray': { seconds: 1.3, steps: [[0.05, foley.open], [0.7, foley.close]] },
  'ui-sheet': { seconds: 1.4, steps: [[0.05, (e) => foley.sheet(e, true)], [0.75, (e) => foley.sheet(e, false)]] },
  'ui-stage': { seconds: 3.4, steps: [[0.05, (e) => foley.stage(e, 0, false)], [1.1, (e) => foley.stage(e, 1, false)], [2.15, (e) => foley.stage(e, 2, false)]] },
  'ui-place': { seconds: 1.6, steps: [[0.05, (e) => foley.pickup(e)], [0.5, (e) => foley.place(e, 1)], [1.0, (e) => foley.place(e, 0.8)]] },
  'ui-place-heavy': once(foley.placeHeavy, 0.8),
  'ui-remove': once(foley.remove, 0.5),
  'ui-detent': { seconds: 1.4, steps: Array.from({ length: 16 }, (_, i) => [0.05 + i * 0.07, (e: AnyEngine) => foley.detent(e, 60 + i * 15)] as [number, (e: AnyEngine) => void]) },
  'ui-look': once(foley.lookLands, 1.6),
  'ui-dice': once(foley.dice, 0.9),
  'ui-copy': once(foley.copied, 1.3),
  'ui-cta': once(foley.cta, 0.9),
  'ui-rsvp-going': once((e) => foley.rsvp(e, 'going'), 1.8),
  'ui-rsvp-maybe': once((e) => foley.rsvp(e, 'maybe'), 1.4),
  'ui-rsvp-cant': once((e) => foley.rsvp(e, 'cant'), 1.4),
  // moments
  'flip-to-night': once((e) => foley.flip(e, true, false), 3.6),
  'flip-to-day': once((e) => foley.flip(e, false, false), 2.2),
  'flip-to-night-reduced': once((e) => foley.flip(e, true, true), 3.2),
  'fix-lands': once(foley.fixLands, 1.8),
  'contest-winner': once(foley.winner, 3),
  'twist-power-cut': once((e) => foley.powerCut(e, false), 2.2),
  'twist-spotlight': once((e) => foley.powerCut(e, true), 2.2),
  'twist-flicker': once(foley.flicker, 1.8),
  'twist-flash': once(foley.flash, 1),
  'twist-brew': once(foley.brew, 1.4),
}
let held: (() => void) | null = null

const wav = (buf: AudioBuffer) => {
  const ch = buf.numberOfChannels
  const n = buf.length
  const data = new DataView(new ArrayBuffer(44 + n * ch * 4))
  const str = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i))
  }
  str(0, 'RIFF')
  data.setUint32(4, 36 + n * ch * 4, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  data.setUint32(16, 16, true)
  data.setUint16(20, 3, true) // IEEE float: a clip shows as a sample past 1.0 instead of hiding in a clamp
  data.setUint16(22, ch, true)
  data.setUint32(24, buf.sampleRate, true)
  data.setUint32(28, buf.sampleRate * ch * 4, true)
  data.setUint16(32, ch * 4, true)
  data.setUint16(34, 32, true)
  str(36, 'data')
  data.setUint32(40, n * ch * 4, true)
  const chans = Array.from({ length: ch }, (_, c) => buf.getChannelData(c))
  let o = 44
  for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++, o += 4) data.setFloat32(o, chans[c][i], true)
  return data.buffer
}

const base64 = (ab: ArrayBuffer) => {
  const bytes = new Uint8Array(ab)
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}

/** render one named script through the full master chain; resolves with a base64 float WAV */
export const renderCue = async (name: string) => {
  const sc = SCRIPTS[name]
  if (!sc) throw new Error(`no script ${name}; try ${Object.keys(SCRIPTS).join(', ')}`)
  const rate = 48000
  const ctx = new OfflineAudioContext(2, Math.ceil(sc.seconds * rate), rate)
  if (sc.music) musicBuf ??= await loadMusic(ctx)
  await loadSamples(ctx)
  const e = buildEngine(ctx)
  for (const [t, fn] of sc.steps) void ctx.suspend(t).then(() => {
    fn(e)
    void ctx.resume()
  })
  if (sc.tick) {
    const tick = sc.tick
    // 128-frame render quanta: suspend times must not collide with a step's
    for (let t = 0.25 + 128 / rate; t < sc.seconds; t += 0.25) void ctx.suspend(Math.round(t * rate / 128) * 128 / rate).then(() => {
      tick(e, t)
      void ctx.resume()
    })
  }
  return base64(wav(await ctx.startRendering()))
}

export const SCRIPT_NAMES = Object.keys(SCRIPTS)

exposeDev('__audition', { previewCue, recordMaster, startSpeakers, stopSpeakers, cues: CUES, renderCue, scripts: SCRIPT_NAMES })

/** cues the store diff fired, with AudioContext time (dev builds only) */
export const cueLog = _cueLog
