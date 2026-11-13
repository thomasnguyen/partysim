// The audio graph: one AudioContext, a master chain with a gentle limiter, three busses and a voice
// budget. Everything here is synthesized; the only buffer is one shared 2-second pink-ish noise loop. The background
// music is the one file, and it bypasses this graph (music.ts).
//
//   bed ──┐
//         ├─ duck ─┐
//   crowd ┘        ├─ master ─ limiter ─ trim ─ out(mute) ─ destination
//   sfx ───────────┤                                          └─ record (MediaStream, for the trailer export)
//   ui ────────────┘  (the chrome's foley: taps, trays, toggles; never ducked)
//   stinger ─────────────────────────────────────────── out    (the trailer's low hit: past the limiter, recorded)
//   music (music.ts) ──────────────────────────────────────────── destination   (beside `out`: `record` never hears it)

/**
 * Cap on simultaneous one-shot voices. The three beds (wind, crickets, murmur) run outside the
 * budget, so the total stays at about 12.
 */
const MAX_VOICES = 9

/** the ambience (wind, crickets, birds) sits this many dB over its measured level, the crowd this many under */
const BED_DB = 4
const CROWD_DB = -3

/** an engine on any context: what the cues take, so the same cue plays live or renders offline */
export type AnyEngine = Engine<BaseAudioContext>

export interface Engine<C extends BaseAudioContext = AudioContext> {
  readonly ctx: C
  /** long-running ambience: wind, crickets, birds */
  readonly bed: GainNode
  /** crowd murmur and laughs */
  readonly crowd: GainNode
  /** one-shot cues: doorbell, scare, stings */
  readonly sfx: GainNode
  /**
   * The trailer's sub hits: joins at `out`, past the limiter, so a boom is not flattened by the drone it lands on.
   * Mute and the record tap still hear it; the cue sets a level with headroom, since nothing limits it.
   */
  readonly stinger: GainNode
  /** the chrome's foley (foley.ts): quieter than the party, and the cinematic does not duck it */
  readonly ui: GainNode
  /** bed + crowd pass through here; the cinematic ducks it */
  readonly duck: GainNode
  /** the final node before the destination (mute lives here); taps record from it */
  readonly out: GainNode
  /** the same signal as a MediaStream, for the trailer recorder; null where the browser cannot make one */
  readonly record: MediaStreamAudioDestinationNode | null
  /** shared pink-ish noise, 2 s, mono */
  readonly noise: AudioBuffer
  /**
   * Reserve a voice that sounds over [start, end] (context time). Returns false when the budget is
   * full; the caller then skips the sound. `reserve` keeps headroom for cues that matter more.
   */
  acquire(start: number, end: number, reserve?: number): boolean
  /** a held voice (drones) that ends when `release` is called */
  hold(): (() => void) | null
  dispose(): Promise<void>
}

const makeNoise = (ctx: BaseAudioContext): AudioBuffer => {
  const len = Math.floor(ctx.sampleRate * 2)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const d = buf.getChannelData(0)
  // Paul Kellet's economy pink filter: warmer than white, so filtered noise reads as air, not hiss
  let b0 = 0, b1 = 0, b2 = 0
  let seed = 22222
  for (let i = 0; i < len; i++) {
    seed = (seed * 16807) % 2147483647
    const white = (seed / 2147483647) * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    d[i] = (b0 + b1 + b2 + white * 0.1848) * 0.2
  }
  // crossfade the loop seam so looping sources never click
  const fade = Math.floor(ctx.sampleRate * 0.02)
  for (let i = 0; i < fade; i++) {
    const t = i / fade
    d[i] = d[i] * t + d[len - fade + i] * (1 - t)
  }
  return buf
}

export const createEngine = (): Engine | null => {
  const Ctor: typeof AudioContext | undefined =
    typeof window === 'undefined'
      ? undefined
      : window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) return null
  return buildEngine(new Ctor({ latencyHint: 'playback' }))
}

/** the same graph on any context: the live one above, or an OfflineAudioContext for rendering cues to a file */
export const buildEngine = <C extends BaseAudioContext>(ctx: C): Engine<C> => {
  const gain = (v: number) => {
    const g = ctx.createGain()
    g.gain.value = v
    return g
  }
  const bed = gain(Math.pow(10, BED_DB / 20))
  const crowd = gain(Math.pow(10, CROWD_DB / 20))
  const sfx = gain(1)
  const ui = gain(1)
  const stinger = gain(1)
  const duck = gain(1)
  const master = gain(0.7)
  const limiter = ctx.createDynamicsCompressor()
  // gentle: soft knee, fast attack, short release; the spec adds auto make-up gain, the trim undoes it
  limiter.threshold.value = -16
  limiter.knee.value = 8
  limiter.ratio.value = 12
  limiter.attack.value = 0.003
  limiter.release.value = 0.2
  const trim = gain(0.5)
  const out = gain(1)
  bed.connect(duck)
  crowd.connect(duck)
  duck.connect(master)
  sfx.connect(master)
  ui.connect(master)
  master.connect(limiter).connect(trim).connect(out).connect(ctx.destination)
  stinger.connect(out)
  // a second tap after the mute gain, so a recording hears exactly what the speakers do
  const live = ctx as unknown as { createMediaStreamDestination?: () => MediaStreamAudioDestinationNode }
  const record = live.createMediaStreamDestination ? live.createMediaStreamDestination() : null
  if (record) out.connect(record)

  const noise = makeNoise(ctx)

  // voice budget: intervals in context time
  let voices: { start: number; end: number }[] = []
  const acquire = (start: number, end: number, reserve = 0) => {
    const now = ctx.currentTime
    voices = voices.filter((v) => v.end > now)
    let overlap = 0
    for (const v of voices) if (v.start < end && v.end > start) overlap++
    if (overlap + reserve >= MAX_VOICES) return false
    voices.push({ start, end })
    return true
  }
  const hold = () => {
    const v = { start: ctx.currentTime, end: Number.POSITIVE_INFINITY }
    if (!acquire(v.start, v.end)) return null
    // acquire pushed a copy; replace it with the held record so release can end it
    voices[voices.length - 1] = v
    return () => {
      v.end = ctx.currentTime + 3
    }
  }

  return {
    ctx,
    bed,
    crowd,
    sfx,
    stinger,
    ui,
    duck,
    out,
    record,
    noise,
    acquire,
    hold,
    dispose: async () => {
      // an OfflineAudioContext has nothing to close
      const c = ctx as unknown as { close?: () => Promise<void> }
      try {
        await c.close?.()
      } catch {
        /* already closed */
      }
    },
  }
}

// ── small helpers shared by the cues ───────────────────────────────────────────────────────────

/** attack → exponential decay envelope on a gain param; returns the time the voice is silent */
export const pluck = (p: AudioParam, t: number, peak: number, attack: number, decay: number) => {
  p.cancelScheduledValues(t)
  p.setValueAtTime(0.0001, t)
  p.linearRampToValueAtTime(peak, t + attack)
  // setTarget with tau = decay/5 reaches ~-43 dB by t + attack + decay
  p.setTargetAtTime(0.00001, t + attack, decay / 5)
  return t + attack + decay
}

/** attack → hold → release, all linear-ish; returns end time */
export const swell = (p: AudioParam, t: number, peak: number, attack: number, hold: number, release: number) => {
  p.cancelScheduledValues(t)
  p.setValueAtTime(0.0001, t)
  p.linearRampToValueAtTime(peak, t + attack)
  p.setValueAtTime(peak, t + attack + hold)
  p.setTargetAtTime(0.00001, t + attack + hold, release / 4)
  return t + attack + hold + release
}

/** a one-shot noise source reading the shared buffer from a random offset */
export const noiseSource = (e: AnyEngine, rate = 1) => {
  const s = e.ctx.createBufferSource()
  s.buffer = e.noise
  s.loop = true
  s.playbackRate.value = rate
  return s
}

/** start a source at t from a random point in the shared buffer and stop it at end */
export const playNoise = (s: AudioBufferSourceNode, t: number, end: number) => {
  s.start(t, Math.random() * 1.8)
  s.stop(end + 0.05)
}

export const osc = (ctx: BaseAudioContext, type: OscillatorType, freq: number) => {
  const o = ctx.createOscillator()
  o.type = type
  o.frequency.value = freq
  return o
}

export const filter = (ctx: BaseAudioContext, type: BiquadFilterType, freq: number, q = 0.707) => {
  const f = ctx.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  return f
}

/** disconnect a chain once its source ends, so finished voices are garbage collected */
export const cleanupOnEnd = (src: AudioScheduledSourceNode, ...nodes: AudioNode[]) => {
  src.onended = () => {
    src.disconnect()
    for (const n of nodes) n.disconnect()
  }
}

/** cents → playback ratio */
export const cents = (c: number) => Math.pow(2, c / 1200)
