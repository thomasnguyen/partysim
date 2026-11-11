// One-shot cues, stop-motion foley flavoured: rounded, a little toy-like, never harsh. Each cue
// books its voices with the engine first and quietly skips any it cannot get. Where the host picked a recording
// (samples.ts) the cue plays it, and falls back to its synthesized version until the file has decoded.

import type { AnyEngine as Engine } from './engine'
import { cents, cleanupOnEnd, filter, noiseSource, osc, playNoise, pluck, swell } from './engine'
import { dB, playSample, sample } from './samples'

/**
 * The recordings' levels, dB against their files, each measured through the master chain against the synthesized cue
 * it replaces (docs/local/evidence/sounds/levels.txt).
 */
export const REC = {
  gasp: -11,
  cheer: -1,
  clink: 0,
  bell: -2.5,
  boom: 0,
  drone: 3,
} as const

const jitter = (n: number) => (Math.random() * 2 - 1) * n

// ── tuned partials ─────────────────────────────────────────────────────────────────────────────

/** a soft struck tone: sine body + triangle warmth + a quick tine on top. One voice. */
const chime = (e: Engine, t: number, freq: number, level: number, decay: number, out: AudioNode = e.sfx) => {
  const end = t + decay + 0.05
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const body = osc(ctx, 'sine', freq)
  const warm = osc(ctx, 'triangle', freq)
  const tine = osc(ctx, 'sine', freq * 4.02)
  const g = ctx.createGain()
  const gw = ctx.createGain()
  const gt = ctx.createGain()
  gw.gain.value = 0.25
  pluck(gt.gain, t, 0.22, 0.002, 0.18)
  pluck(g.gain, t, level, 0.004, decay)
  body.connect(g)
  warm.connect(gw).connect(g)
  tine.connect(gt).connect(g)
  g.connect(out)
  for (const o of [body, warm, tine]) {
    o.start(t)
    o.stop(end)
  }
  cleanupOnEnd(body, warm, tine, gw, gt, g)
}

/** a glass or cup ping: two inharmonic sines, short. One voice. */
const ping = (e: Engine, t: number, freq: number, level: number, decay = 0.35) => {
  const end = t + decay + 0.03
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const a = osc(ctx, 'sine', freq)
  const b = osc(ctx, 'sine', freq * 2.76)
  const gb = ctx.createGain()
  const g = ctx.createGain()
  pluck(gb.gain, t, 0.35, 0.001, decay * 0.45)
  pluck(g.gain, t, level, 0.001, decay)
  a.connect(g)
  b.connect(gb).connect(g)
  g.connect(e.sfx)
  a.start(t)
  b.start(t)
  a.stop(end)
  b.stop(end)
  cleanupOnEnd(a, b, gb, g)
}

/** a breathy noise burst through a moving band: a gasp (in) or a "hey!" texture. One voice. */
const breath = (e: Engine, t: number, centre: number, level: number, length: number, rise = 1.6) => {
  const end = t + length + 0.05
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const s = noiseSource(e, 1)
  const bp = filter(ctx, 'bandpass', centre, 2.2)
  const g = ctx.createGain()
  bp.frequency.setValueAtTime(centre, t)
  bp.frequency.exponentialRampToValueAtTime(centre * rise, t + length * 0.7)
  swell(g.gain, t, level, length * 0.25, length * 0.2, length * 0.55)
  s.connect(bp).connect(g).connect(e.sfx)
  playNoise(s, t, end)
  cleanupOnEnd(s, bp, g)
}

/** crowd cheer: pink noise through two vowel formants with a rough, bumpy envelope. One voice. */
export const cheer = (e: Engine, t: number, level: number, length = 1.6) => {
  const end = t + length + 0.1
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const s = noiseSource(e, 1.05)
  const hp = filter(ctx, 'highpass', 250)
  const fa = filter(ctx, 'bandpass', 720, 2.5)
  const fb = filter(ctx, 'bandpass', 1350, 3)
  const fc = filter(ctx, 'bandpass', 2600, 4)
  const gc = ctx.createGain()
  gc.gain.value = 0.5
  const g = ctx.createGain()
  // vowels open as the cheer peaks ("ehh → yeahh")
  fa.frequency.setValueAtTime(560, t)
  fa.frequency.linearRampToValueAtTime(780, t + 0.35)
  fb.frequency.setValueAtTime(1150, t)
  fb.frequency.linearRampToValueAtTime(1450, t + 0.35)
  const steps = 24
  const curve = new Float32Array(steps)
  for (let i = 0; i < steps; i++) {
    const x = i / (steps - 1)
    const shape = x < 0.12 ? x / 0.12 : Math.pow(1 - (x - 0.12) / 0.88, 1.6)
    curve[i] = Math.max(0.0001, level * shape * (0.8 + Math.random() * 0.4))
  }
  curve[steps - 1] = 0.0001
  g.gain.setValueAtTime(0.0001, t)
  g.gain.setValueCurveAtTime(curve, t, length)
  s.connect(hp)
  hp.connect(fa).connect(g)
  hp.connect(fb).connect(g)
  hp.connect(fc).connect(gc).connect(g)
  g.connect(e.sfx)
  playNoise(s, t, end)
  cleanupOnEnd(s, hp, fa, fb, fc, gc, g)
}

/** a smattering of claps: one noise voice gated into many short random spikes. One voice. */
export const claps = (e: Engine, t: number, level: number, length = 1.4, density = 14) => {
  const end = t + length + 0.1
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const s = noiseSource(e, 1)
  const bp = filter(ctx, 'bandpass', 1300, 1.1)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, t)
  const n = Math.round(density * length)
  const hits: number[] = []
  for (let i = 0; i < n; i++) hits.push(t + Math.pow(Math.random(), 1.4) * length)
  hits.sort((a, b) => a - b)
  let last = t
  for (const h of hits) {
    if (h - last < 0.03) continue // keep spikes apart so automation never overlaps
    const fade = 1 - (h - t) / length
    g.gain.setValueAtTime(0, h)
    g.gain.linearRampToValueAtTime(level * (0.5 + 0.5 * fade) * (0.6 + Math.random() * 0.4), h + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, h + 0.028)
    last = h
  }
  s.connect(bp).connect(g).connect(e.sfx)
  playNoise(s, t, end)
  cleanupOnEnd(s, bp, g)
}

// ── cues ───────────────────────────────────────────────────────────────────────────────────────

/** two-tone "ding-dong", detuned per guest so no two arrivals ring the same */
export const doorbell = (e: Engine, guest: number) => {
  const t = e.ctx.currentTime + 0.02
  // guest-stable detune within ±25 cents, plus a whisker of randomness
  const h = ((guest * 2654435761) >>> 0) / 4294967296
  const r = cents((h * 2 - 1) * 25 + jitter(3))
  chime(e, t, 659.25 * r, 0.16, 1.1) // E5
  chime(e, t + 0.42, 523.25 * r, 0.15, 1.6) // C5
}

/** riser → stylized scream → low thud, then two or three gasps from the room */
export const scare = (e: Engine) => {
  const { ctx } = e
  const t = ctx.currentTime + 0.02

  // riser: noise through a band sweeping up, 0.4 s
  if (e.acquire(t, t + 0.45)) {
    const s = noiseSource(e, 1)
    const bp = filter(ctx, 'bandpass', 300, 3)
    const g = ctx.createGain()
    bp.frequency.setValueAtTime(300, t)
    bp.frequency.exponentialRampToValueAtTime(3200, t + 0.4)
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.38)
    g.gain.linearRampToValueAtTime(0.0001, t + 0.43)
    s.connect(bp).connect(g).connect(e.sfx)
    playNoise(s, t, t + 0.45)
    cleanupOnEnd(s, bp, g)
  }

  // scream: sawtooth gliding down through "ah" formants with a nervous vibrato, 0.6 s
  const ts = t + 0.38
  if (e.acquire(ts, ts + 0.65)) {
    const v = osc(ctx, 'sawtooth', 920)
    const vib = osc(ctx, 'sine', 7.5)
    const vibDepth = ctx.createGain()
    vibDepth.gain.value = 22
    vib.connect(vibDepth).connect(v.frequency)
    v.frequency.setValueAtTime(920, ts)
    v.frequency.exponentialRampToValueAtTime(1050, ts + 0.08)
    v.frequency.exponentialRampToValueAtTime(380, ts + 0.6)
    const f1 = filter(ctx, 'bandpass', 850, 6)
    const f2 = filter(ctx, 'bandpass', 1300, 7)
    const f3 = filter(ctx, 'bandpass', 2900, 9)
    const g3 = ctx.createGain()
    g3.gain.value = 0.4
    const soft = filter(ctx, 'lowpass', 3600, 0.6)
    const g = ctx.createGain()
    swell(g.gain, ts, 0.5, 0.04, 0.3, 0.26)
    v.connect(f1).connect(soft)
    v.connect(f2).connect(soft)
    v.connect(f3).connect(g3).connect(soft)
    soft.connect(g).connect(e.sfx)
    v.start(ts)
    vib.start(ts)
    v.stop(ts + 0.65)
    vib.stop(ts + 0.65)
    cleanupOnEnd(v, vib, vibDepth, f1, f2, f3, g3, soft, g)
  }

  // thud: a sine dropping 95 → 38 Hz under a soft lowpassed knock
  const tt = t + 0.4
  if (e.acquire(tt, tt + 0.5)) {
    const o = osc(ctx, 'sine', 95)
    o.frequency.setValueAtTime(95, tt)
    o.frequency.exponentialRampToValueAtTime(38, tt + 0.3)
    const g = ctx.createGain()
    pluck(g.gain, tt, 0.55, 0.004, 0.45)
    const k = noiseSource(e, 0.6)
    const klp = filter(ctx, 'lowpass', 380, 0.8)
    const kg = ctx.createGain()
    pluck(kg.gain, tt, 0.35, 0.002, 0.09)
    o.connect(g).connect(e.sfx)
    k.connect(klp).connect(kg).connect(e.sfx)
    o.start(tt)
    o.stop(tt + 0.5)
    playNoise(k, tt, tt + 0.15)
    cleanupOnEnd(o, g)
    cleanupOnEnd(k, klp, kg)
  }

  // the room gasps a beat later
  const gasps = 2 + (Math.random() < 0.5 ? 1 : 0)
  for (let i = 0; i < gasps; i++) {
    breath(e, t + 1.05 + i * 0.16 + jitter(0.05), 1500 + Math.random() * 900, 0.13 - i * 0.02, 0.32 + Math.random() * 0.1)
  }
}

/** one guest's sharp intake of breath: the small answer to a scare inside the scream cooldown */
export const gasp = (e: Engine) => {
  if (playSample(e, 'gasp', { db: REC.gasp + (Math.random() * 3 - 1.5), rate: 0.94 + Math.random() * 0.12 })) return
  breath(e, e.ctx.currentTime + 0.02, 1400 + Math.random() * 900, 0.1, 0.3 + Math.random() * 0.1)
}

/** costume contest: a bright three-note toy-brass arpeggio landing on the triad */
export const fanfare = (e: Engine) => {
  const { ctx } = e
  const t = ctx.currentTime + 0.02
  const notes = [523.25, 659.25, 783.99] // C5 E5 G5
  notes.forEach((f, i) => {
    const s = t + i * 0.12
    const len = i === 2 ? 0.9 : 0.75 - i * 0.1
    const end = s + len + 0.1
    if (!e.acquire(s, end)) return
    const a = osc(ctx, 'sawtooth', f)
    const b = osc(ctx, 'sawtooth', f * cents(7))
    const lp = filter(ctx, 'lowpass', 900, 2)
    lp.frequency.setValueAtTime(700, s)
    lp.frequency.exponentialRampToValueAtTime(4200, s + 0.05)
    lp.frequency.exponentialRampToValueAtTime(1500, s + 0.3)
    const g = ctx.createGain()
    swell(g.gain, s, 0.085, 0.02, len * 0.55, len * 0.45)
    a.connect(lp)
    b.connect(lp)
    lp.connect(g).connect(e.sfx)
    a.start(s)
    b.start(s)
    a.stop(end)
    b.stop(end)
    cleanupOnEnd(a, b, lp, g)
  })
  // a sparkle on the landing
  ping(e, t + 0.26, 2093, 0.05, 0.5)
}

/** drinking game: a cheer burst with claps, and cups clinking */
export const drinkingGame = (e: Engine) => {
  const t = e.ctx.currentTime + 0.02
  if (playSample(e, 'cheer', { t, db: REC.cheer, fadeOut: 1.2 })) {
    for (let i = 0; i < 2; i++) playSample(e, 'clink', { t: t + 0.05 + i * 0.24, db: REC.clink - 4, rate: 1.05 + i * 0.12 })
    return
  }
  cheer(e, t, 0.55, 1.7)
  cheer(e, t + 0.12, 0.28, 1.3)
  claps(e, t + 0.2, 0.6, 1.5)
  for (let i = 0; i < 3; i++) ping(e, t + 0.05 + i * 0.22 + jitter(0.04), 2350 + Math.random() * 700, 0.1, 0.22)
}

/** toast: a chorus of detuned glass clinks over 1.5 s, then the room cheers */
export const toast = (e: Engine) => {
  const t = e.ctx.currentTime + 0.02
  if (sample('clink') && sample('cheer')) {
    // glasses meet round the room over a second and a half, each a little different, then the room cheers
    const n = 5
    for (let i = 0; i < n; i++) {
      const s = t + Math.pow(i / (n - 1), 1.3) * 1.4 + jitter(0.03)
      playSample(e, 'clink', { t: s, db: REC.clink - i * 0.8, rate: 0.9 + Math.random() * 0.3, reserve: 1 })
    }
    playSample(e, 'cheer', { t: t + 1.55, db: REC.cheer - 1, fadeOut: 1.4 })
    return
  }
  const n = 7
  for (let i = 0; i < n; i++) {
    const s = t + Math.pow(i / (n - 1), 1.3) * 1.5 + jitter(0.03)
    ping(e, s, 2600 * cents(jitter(120)), 0.17 - i * 0.008, 0.5)
  }
  cheer(e, t + 1.6, 0.42, 1.6)
  claps(e, t + 1.75, 0.5, 1.3)
}

/** last call: one soft low bell */
export const lastCall = (e: Engine) => {
  if (playSample(e, 'bell', { db: REC.bell, fadeOut: 0.8 })) return
  const { ctx } = e
  const t = ctx.currentTime + 0.02
  const end = t + 3.4
  if (!e.acquire(t, end)) return
  const f = 196 // G3
  const g = ctx.createGain()
  pluck(g.gain, t, 0.22, 0.006, 3.2)
  // a bell's inharmonic series; upper partials die first
  const partials: [number, number, number][] = [
    [1, 1, 3.2],
    [2, 0.45, 2.2],
    [2.76, 0.28, 1.4],
    [5.4, 0.1, 0.6],
  ]
  const nodes: AudioNode[] = [g]
  let first: OscillatorNode | null = null
  for (const [ratio, amp, dec] of partials) {
    const o = osc(ctx, 'sine', f * ratio)
    const pg = ctx.createGain()
    pluck(pg.gain, t, amp, 0.003, dec)
    o.connect(pg).connect(g)
    o.start(t)
    o.stop(end)
    nodes.push(o, pg)
    first ??= o
  }
  g.connect(e.sfx)
  if (first) cleanupOnEnd(first, ...nodes)
}

/**
 * The trailer's low hit under the date card: a sub boom falling 72 -> 44 Hz on the stinger bus (past the limiter, so
 * it keeps its weight over the drone), with a 110 Hz body and a soft knock on sfx so laptop speakers hear it too.
 * Always sounds: it books a voice so the party's cues make room, but never yields its own.
 */
export const lowHit = (e: Engine, t: number) => {
  // past the limiter like the synthesized sub, so the boom keeps its weight over the drone
  if (playSample(e, 'boom', { t, db: REC.boom, out: e.stinger, always: true })) return
  const { ctx } = e
  const end = t + 1.8
  e.acquire(t, end)

  const sub = osc(ctx, 'sine', 72)
  sub.frequency.setValueAtTime(72, t)
  sub.frequency.exponentialRampToValueAtTime(44, t + 0.45)
  const gs = ctx.createGain()
  pluck(gs.gain, t, 0.45, 0.006, 1.75)

  const body = osc(ctx, 'sine', 110)
  body.frequency.setValueAtTime(110, t)
  body.frequency.exponentialRampToValueAtTime(70, t + 0.3)
  const gb = ctx.createGain()
  pluck(gb.gain, t, 0.3, 0.004, 0.6)

  const knock = noiseSource(e, 0.6)
  const lp = filter(ctx, 'lowpass', 320, 0.8)
  const gk = ctx.createGain()
  pluck(gk.gain, t, 0.3, 0.002, 0.14)

  sub.connect(gs).connect(e.stinger)
  body.connect(gb).connect(e.sfx)
  knock.connect(lp).connect(gk).connect(e.sfx)
  sub.start(t)
  body.start(t)
  sub.stop(end)
  body.stop(t + 0.8)
  playNoise(knock, t, t + 0.25)
  cleanupOnEnd(sub, gs)
  cleanupOnEnd(body, gb)
  cleanupOnEnd(knock, lp, gk)
}

/**
 * The trailer's riser into the scare: noise through a band sweeping 260 -> 4200 Hz and a pair of detuned saws gliding
 * up two octaves, swelling over `rise` seconds to a peak at `peak` (context time), then cut dead so the scream lands
 * in the gap. Returns a stop for a take that ends early; like the low hit it always sounds.
 */
export const riser = (e: Engine, peak: number, rise: number) => {
  const { ctx } = e
  const t = Math.max(ctx.currentTime, peak - rise)
  const end = peak + 0.08
  e.acquire(t, end)

  const noise = noiseSource(e, 1.1)
  const bp = filter(ctx, 'bandpass', 260, 2.2)
  bp.frequency.setValueAtTime(260, t)
  bp.frequency.exponentialRampToValueAtTime(4200, peak)
  const gn = ctx.createGain()
  gn.gain.setValueAtTime(0.004, t)
  gn.gain.exponentialRampToValueAtTime(0.34, peak)
  gn.gain.linearRampToValueAtTime(0.0001, end)

  const a = osc(ctx, 'sawtooth', 220)
  const b = osc(ctx, 'sawtooth', 220 * cents(14))
  for (const o of [a, b]) {
    o.frequency.setValueAtTime(o.frequency.value, t)
    o.frequency.exponentialRampToValueAtTime(o.frequency.value * 4, peak)
  }
  const lp = filter(ctx, 'lowpass', 500, 1.4)
  lp.frequency.setValueAtTime(500, t)
  lp.frequency.exponentialRampToValueAtTime(6000, peak)
  const gt = ctx.createGain()
  gt.gain.setValueAtTime(0.0008, t)
  gt.gain.exponentialRampToValueAtTime(0.07, peak)
  gt.gain.linearRampToValueAtTime(0.0001, end)

  noise.connect(bp).connect(gn).connect(e.sfx)
  a.connect(lp)
  b.connect(lp)
  lp.connect(gt).connect(e.sfx)
  playNoise(noise, t, end)
  a.start(t)
  b.start(t)
  a.stop(end + 0.02)
  b.stop(end + 0.02)
  cleanupOnEnd(noise, bp, gn)
  cleanupOnEnd(a, b, lp, gt)

  return () => {
    const r = ctx.currentTime
    for (const g of [gn, gt]) {
      g.gain.cancelScheduledValues(r)
      g.gain.setValueAtTime(g.gain.value, r)
      g.gain.linearRampToValueAtTime(0.0001, r + 0.05)
    }
    for (const s of [noise, a, b]) {
      try {
        s.stop(r + 0.06)
      } catch {
        /* not started yet or already stopped */
      }
    }
  }
}

/** cinematic drone: a sub + fifth swell with a suspended fourth; `resolve` lands it and fades */
export const drone = (e: Engine) => {
  const release = e.hold()
  if (!release) return null
  const rec = droneRec(e, release)
  if (rec) return rec
  const { ctx } = e
  const t = ctx.currentTime + 0.02
  const root = 55 // A1
  const sub = osc(ctx, 'sine', root)
  const fifth = osc(ctx, 'sine', root * 1.5)
  const sus = osc(ctx, 'triangle', root * 4 * (4 / 3)) // D4, the suspension
  const air = osc(ctx, 'triangle', root * 3)
  const lp = filter(ctx, 'lowpass', 600, 0.5)
  const gSus = ctx.createGain()
  gSus.gain.value = 0.18
  const gAir = ctx.createGain()
  gAir.gain.value = 0.22
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(0.14, t + 2.4)
  // a bowed layer an octave up: its harmonics carry the drone on laptop and phone speakers, which drop the sub and
  // the fifth entirely; the ear fills the missing fundamental back in. Its band breathes open and shut slowly.
  const bow = osc(ctx, 'sawtooth', root * 2)
  const bow2 = osc(ctx, 'sawtooth', root * 2 * cents(9))
  const bowLp = filter(ctx, 'lowpass', 700, 1.2)
  const breathe = osc(ctx, 'sine', 0.13)
  const breatheDepth = ctx.createGain()
  breatheDepth.gain.value = 260
  breathe.connect(breatheDepth).connect(bowLp.frequency)
  const bowHp = filter(ctx, 'highpass', 180)
  const gBow = ctx.createGain()
  gBow.gain.value = 0.5
  bow.connect(bowLp)
  bow2.connect(bowLp)
  bowLp.connect(bowHp).connect(gBow).connect(g)
  sub.connect(g)
  fifth.connect(g)
  sus.connect(gSus).connect(lp)
  air.connect(gAir).connect(lp)
  lp.connect(g)
  g.connect(e.sfx)
  const oscs = [sub, fifth, sus, air, bow, bow2, breathe]
  for (const o of oscs) o.start(t)
  let done = false
  return () => {
    if (done) return
    done = true
    const r = ctx.currentTime
    // the suspended fourth falls to the major third: tension → home
    sus.frequency.cancelScheduledValues(r)
    sus.frequency.setValueAtTime(sus.frequency.value, r)
    sus.frequency.exponentialRampToValueAtTime(root * 4 * 1.25, r + 0.5)
    gSus.gain.setTargetAtTime(0.24, r, 0.2)
    g.gain.cancelScheduledValues(r)
    g.gain.setValueAtTime(g.gain.value, r)
    g.gain.setValueAtTime(g.gain.value, r + 0.6)
    g.gain.setTargetAtTime(0.0001, r + 0.6, 0.6)
    for (const o of oscs) o.stop(r + 3.2)
    cleanupOnEnd(sub, fifth, sus, air, lp, gSus, gAir, g, bow, bow2, bowLp, breathe, breatheDepth, bowHp, gBow)
    release()
  }
}

/** the recorded drone: swells in over 2.4 s like the synthesized one, and fades over about 2 s when released */
const droneRec = (e: Engine, release: () => void) => {
  const buf = sample('drone')
  if (!buf) return null
  const { ctx } = e
  const t = ctx.currentTime + 0.02
  const src = ctx.createBufferSource()
  src.buffer = buf
  src.loop = true
  src.loopEnd = Math.min(buf.duration, 1_499_400 / 44_100)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(dB(REC.drone), t + 2.4)
  src.connect(g).connect(e.sfx)
  src.start(t, Math.random() * 20)
  let done = false
  return () => {
    if (done) return
    done = true
    const r = ctx.currentTime
    g.gain.cancelScheduledValues(r)
    g.gain.setValueAtTime(g.gain.value, r)
    g.gain.setTargetAtTime(0.0001, r + 0.3, 0.55)
    src.stop(r + 3.2)
    cleanupOnEnd(src, g)
    release()
  }
}
