// Continuous layers: the ambient bed (wind + crickets by night, wind + birds by day) and the crowd
// murmur. Built once; every control change is a short setTargetAtTime from the 250 ms tick. Both start synthesized and
// hand over to their recordings (samples.ts) once those have decoded: `attachSamples`.

import type { AnyEngine as Engine } from './engine'
import { cleanupOnEnd, filter, noiseSource, osc } from './engine'
import { dB, loopSample, playSample, sample } from './samples'

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface Ambient {
  /** haunt 0..1 (read from env once per second) */
  setHaunt(h: number): void
  /** called every tick; maybe sprinkles a bird phrase by day */
  tick(dt: number): void
  /** the daytime birds on or off: off while the background music plays */
  setBirds(on: boolean): void
  /** swap the synthesized wind and crickets for the recordings, crossfading over 2 s; false if they have not loaded */
  attachSamples(): boolean
  stop(): void
}

/**
 * The recorded beds' levels, dB against the files (-23 LUFS). Measured through the master chain against the synthesized
 * bed they replace (docs/local/evidence/sounds/levels.txt): night is about -32 LUFS (crickets over wind), day -39.
 */
const CRICKETS_NIGHT = -7.5
const WIND_DAY = -14
const WIND_NIGHT = -12

export const createAmbient = (e: Engine): Ambient => {
  const { ctx } = e
  const now = ctx.currentTime

  // wind: pink noise → lowpass breathing on a slow LFO, gain breathing on a second, slower one
  const wind = noiseSource(e, 0.5)
  const windLp = filter(ctx, 'lowpass', 520, 0.9)
  const windHp = filter(ctx, 'highpass', 90)
  const windGain = ctx.createGain()
  windGain.gain.value = 0
  const windLfo = osc(ctx, 'sine', 0.07)
  const windLfoDepth = ctx.createGain()
  windLfoDepth.gain.value = 260
  windLfo.connect(windLfoDepth).connect(windLp.frequency)
  const gustLfo = osc(ctx, 'sine', 0.113)
  const gustDepth = ctx.createGain()
  gustDepth.gain.value = 0
  gustLfo.connect(gustDepth).connect(windGain.gain)
  wind.connect(windHp).connect(windLp).connect(windGain).connect(e.bed)
  wind.start(now, 0.3)
  windLfo.start(now)
  gustLfo.start(now)

  // crickets: a 4.6 kHz sine gated by a ~28 Hz pulse (the stridulation) inside ~1.4 Hz chirp groups
  const cricket = osc(ctx, 'sine', 4650)
  const pulse = osc(ctx, 'square', 28)
  const pulseDepth = ctx.createGain()
  pulseDepth.gain.value = 0.5
  const pulseGate = ctx.createGain()
  pulseGate.gain.value = 0.5 // 0.5 ± 0.5 → 0..1
  pulse.connect(pulseDepth).connect(pulseGate.gain)
  const chirp = osc(ctx, 'square', 1.35)
  const chirpDepth = ctx.createGain()
  chirpDepth.gain.value = 0.5
  const chirpGate = ctx.createGain()
  chirpGate.gain.value = 0.5
  chirp.connect(chirpDepth).connect(chirpGate.gain)
  const chirpSoft = filter(ctx, 'lowpass', 5200, 0.5) // rounds the square gating into soft ticks
  const cricketGain = ctx.createGain()
  cricketGain.gain.value = 0
  cricket.connect(pulseGate).connect(chirpGate).connect(chirpSoft).connect(cricketGain).connect(e.bed)
  // a second, farther cricket a little lower and out of step, so it reads as a lawn, not a beep
  const cricket2 = osc(ctx, 'sine', 4210)
  const chirp2 = osc(ctx, 'square', 1.07)
  const chirp2Depth = ctx.createGain()
  chirp2Depth.gain.value = 0.5
  const chirp2Gate = ctx.createGain()
  chirp2Gate.gain.value = 0.5
  chirp2.connect(chirp2Depth).connect(chirp2Gate.gain)
  const pulse2Gate = ctx.createGain()
  pulse2Gate.gain.value = 0.5
  pulseDepth.connect(pulse2Gate.gain)
  const cricket2Gain = ctx.createGain()
  cricket2Gain.gain.value = 0.55
  cricket2.connect(pulse2Gate).connect(chirp2Gate).connect(cricket2Gain).connect(chirpSoft)
  for (const o of [cricket, pulse, chirp, cricket2, chirp2]) o.start(now)

  let haunt = 0.35
  let birdClock = 2
  let birds = true

  const birdPhrase = (t: number) => {
    const notes = 2 + Math.floor(Math.random() * 3)
    const base = 2600 + Math.random() * 1400
    const end = t + notes * 0.13 + 0.1
    if (!e.acquire(t, end, 4)) return
    const o = osc(ctx, 'sine', base)
    const g = ctx.createGain()
    g.gain.value = 0
    const lvl = 0.035 * (1 - haunt)
    for (let i = 0; i < notes; i++) {
      const s = t + i * 0.13 + Math.random() * 0.03
      o.frequency.setValueAtTime(base * (0.85 + Math.random() * 0.1), s)
      o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.2), s + 0.07)
      g.gain.setValueAtTime(0, s)
      g.gain.linearRampToValueAtTime(lvl, s + 0.015)
      g.gain.linearRampToValueAtTime(0, s + 0.08)
    }
    o.connect(g).connect(e.bed)
    o.start(t)
    o.stop(end)
    cleanupOnEnd(o, g)
  }

  let rec: { crickets: NonNullable<ReturnType<typeof loopSample>>; wind: NonNullable<ReturnType<typeof loopSample>> } | null = null
  const synthStops = [wind, windLfo, gustLfo, cricket, pulse, chirp, cricket2, chirp2]

  const apply = () => {
    const t = ctx.currentTime
    const night = smooth(0.45, 0.9, haunt)
    if (rec) {
      rec.crickets.gain.gain.setTargetAtTime(dB(CRICKETS_NIGHT) * night, t, 1.5)
      rec.wind.gain.gain.setTargetAtTime(dB(WIND_DAY + (WIND_NIGHT - WIND_DAY) * haunt), t, 1.2)
      return
    }
    windGain.gain.setTargetAtTime(0.05 + 0.05 * haunt, t, 1.2)
    gustDepth.gain.setTargetAtTime(0.025 + 0.03 * haunt, t, 1.2)
    windLp.Q.setTargetAtTime(0.7 + haunt * 1.6, t, 1.2) // night wind whistles a touch more
    cricketGain.gain.setTargetAtTime(0.022 * night, t, 1.5)
  }
  apply()

  return {
    setHaunt(h) {
      if (Math.abs(h - haunt) < 0.005) return
      haunt = h
      apply()
    },
    tick(dt) {
      if (haunt > 0.6 || !birds) return
      birdClock -= dt
      if (birdClock > 0) return
      birdClock = 2.5 + Math.random() * 6 * (0.6 + haunt)
      birdPhrase(ctx.currentTime + 0.05)
    },
    setBirds(on) {
      birds = on
    },
    attachSamples() {
      if (rec) return true
      if (!sample('crickets') || !sample('wind')) return false
      const crickets = loopSample(e, 'crickets', e.bed, Math.random() * 60)
      const windRec = loopSample(e, 'wind', e.bed, Math.random() * 30)
      if (!crickets || !windRec) return false
      rec = { crickets, wind: windRec }
      const t = ctx.currentTime
      // the synthesized layers fade under the recordings, then stop for good
      for (const g of [windGain.gain, cricketGain.gain, gustDepth.gain]) g.setTargetAtTime(0, t, 0.6)
      for (const s of synthStops) {
        try {
          s.stop(t + 4)
        } catch {
          /* already stopped */
        }
      }
      apply()
      return true
    },
    stop() {
      const t = ctx.currentTime + 0.05
      for (const s of synthStops) {
        try {
          s.stop(t)
        } catch {
          /* already stopped */
        }
      }
      rec?.crickets.stop(t)
      rec?.wind.stop(t)
    },
  }
}

export interface Murmur {
  /** live guest count, socializing count; called on every summary */
  setCrowd(total: number, socializing: number): void
  /** 0..1 multiplier, ramped over `seconds` (last call thins the room) */
  thin(target: number, seconds: number): void
  tick(dt: number): void
  /** swap the synthesized talk and laughs for the recordings (the house party loop and a group laughing) */
  attachSamples(): boolean
  stop(): void
}

/**
 * The recorded crowd under `level` (which still carries how full the house is): this trim puts a full house at about
 * -29 LUFS through the chain, where the synthesized murmur sat (the crowd bus in engine.ts takes it 3 dB under that).
 */
const CROWD_TRIM = 6.5
/** a laugh is a 1.6 to 2.4 s slice of the group laughing, at this level */
const LAUGH_DB = -17

export const createMurmur = (e: Engine): Murmur => {
  const { ctx } = e
  const now = ctx.currentTime
  // two vowel-ish formant bands of pink noise, each with its own random wobble: reads as many
  // voices talking through a wall
  const src = noiseSource(e, 0.92)
  const hp = filter(ctx, 'highpass', 160)
  const f1 = filter(ctx, 'bandpass', 480, 1.4)
  const f2 = filter(ctx, 'bandpass', 1250, 2.2)
  const g1 = ctx.createGain()
  const g2 = ctx.createGain()
  g1.gain.value = 1
  g2.gain.value = 0.5
  const lp = filter(ctx, 'lowpass', 2400, 0.5)
  const level = ctx.createGain()
  level.gain.value = 0
  const thinGain = ctx.createGain()
  thinGain.gain.value = 1
  // syllables: three incommensurate flutters at speech rate (3 to 7 a second) so the band reads as talk, not hiss
  const syll = ctx.createGain()
  syll.gain.value = 0.8
  const flutters = [3.3, 4.9, 6.7].map((hz, i) => {
    const o = osc(ctx, 'sine', hz)
    const d = ctx.createGain()
    d.gain.value = 0.14 - i * 0.03
    o.connect(d).connect(syll.gain)
    o.start(now)
    return o
  })
  src.connect(hp)
  hp.connect(f1).connect(g1).connect(lp)
  hp.connect(f2).connect(g2).connect(lp)
  lp.connect(syll).connect(level).connect(thinGain).connect(e.crowd)
  src.start(now, 1.1)

  let total = 0
  let social = 0
  let laughClock = 3
  let rec: NonNullable<ReturnType<typeof loopSample>> | null = null

  const laughRec = (t: number) => {
    const buf = sample('laugh')
    if (!buf) return false
    const span = 1.6 + Math.random() * 0.8
    return playSample(e, 'laugh', {
      t,
      db: LAUGH_DB + (Math.random() * 4 - 2),
      out: e.crowd,
      offset: Math.random() * Math.max(0, buf.duration - span - 0.1),
      duration: span,
      rate: 0.95 + Math.random() * 0.1,
      fadeIn: 0.12,
      fadeOut: 0.5,
      reserve: 3,
    })
  }

  const laugh = (t: number) => {
    // "ha-ha-ha": a triangle voice pulsed into 3–5 syllables, each sliding down, through a vowel band
    const syll = 3 + Math.floor(Math.random() * 3)
    const gap = 0.1 + Math.random() * 0.04
    const end = t + syll * gap + 0.15
    if (!e.acquire(t, end, 3)) return
    const pitch = Math.random() < 0.5 ? 190 + Math.random() * 60 : 280 + Math.random() * 90
    const o = osc(ctx, 'sawtooth', pitch)
    const bp = filter(ctx, 'bandpass', 700 + Math.random() * 400, 3)
    const soft = filter(ctx, 'lowpass', 1800, 0.5)
    const g = ctx.createGain()
    g.gain.value = 0
    const lvl = 0.03 + 0.015 * Math.random()
    for (let i = 0; i < syll; i++) {
      const s = t + i * gap
      const decay = 1 - i / (syll + 1)
      o.frequency.setValueAtTime(pitch * (1.08 - i * 0.03), s)
      o.frequency.exponentialRampToValueAtTime(pitch * (0.92 - i * 0.03), s + gap * 0.8)
      g.gain.setValueAtTime(0, s)
      g.gain.linearRampToValueAtTime(lvl * decay, s + 0.02)
      g.gain.linearRampToValueAtTime(0, s + gap * 0.75)
    }
    o.connect(bp).connect(soft).connect(g).connect(e.crowd)
    o.start(t)
    o.stop(end)
    cleanupOnEnd(o, bp, soft, g)
  }

  return {
    setCrowd(n, s) {
      if (n === total && s === social) return
      total = n
      social = s
      const fill = Math.min(1, n / 50)
      const chatty = n > 0 ? Math.min(1, s / n) : 0
      // sqrt: the first few guests are clearly heard, a full house does not roar
      const target = 0.26 * Math.sqrt(fill) * (0.85 + 0.35 * chatty)
      level.gain.setTargetAtTime(target, ctx.currentTime, 0.8)
    },
    thin(target, seconds) {
      const t = ctx.currentTime
      thinGain.gain.cancelScheduledValues(t)
      thinGain.gain.setValueAtTime(thinGain.gain.value, t)
      thinGain.gain.linearRampToValueAtTime(target, t + Math.max(0.05, seconds))
    },
    tick(dt) {
      const t = ctx.currentTime
      // slow random modulation: voices swell and recede, the two bands drift apart
      g1.gain.setTargetAtTime(0.7 + Math.random() * 0.6, t, 0.35)
      g2.gain.setTargetAtTime(0.3 + Math.random() * 0.45, t, 0.35)
      f1.frequency.setTargetAtTime(420 + Math.random() * 140, t, 0.5)
      f2.frequency.setTargetAtTime(1100 + Math.random() * 300, t, 0.5)
      if (total < 10) return
      laughClock -= dt
      if (laughClock > 0) return
      // ~one laugh every 4–9 s at a full house, rarer when the room is thin
      laughClock = (3 + Math.random() * 5) * (1.6 - Math.min(1, total / 50) * 0.6)
      if (thinGain.gain.value > 0.5 && !laughRec(t + 0.05)) laugh(t + 0.05)
    },
    attachSamples() {
      if (rec) return true
      rec = loopSample(e, 'party', level, Math.random() * 48)
      if (!rec) return false
      const t = ctx.currentTime
      rec.gain.gain.setTargetAtTime(dB(CROWD_TRIM), t, 0.6)
      // the noise voices fade out under it; level, thin and the laughs carry on as before
      syll.gain.setTargetAtTime(0, t, 0.6)
      for (const s of [src, ...flutters]) {
        try {
          s.stop(t + 4)
        } catch {
          /* already stopped */
        }
      }
      return true
    },
    stop() {
      rec?.stop()
      for (const s of [src, ...flutters]) {
        try {
          s.stop(ctx.currentTime + 0.05)
        } catch {
          /* already stopped */
        }
      }
    },
  }
}
