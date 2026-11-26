// The chrome's foley and the night's bigger moments, in the same stop-motion voice as cues.ts: small wooden
// toys set down on a table, a drawer of a toy chest, a music box, a fuse box in the dark. Every sound is a few
// decaying modes and a breath of noise. UI sounds go to the `ui` bus, moments to `sfx`. The host picked recordings for
// a few moments (the winner, the blackout, the flicker, the brew: samples.ts); those play them once decoded.

import type { AnyEngine as Engine } from './engine'
import { cents, cleanupOnEnd, filter, noiseSource, osc, playNoise, pluck, swell } from './engine'
import { cheer, claps, REC as CUE_REC } from './cues'
import { playSample } from './samples'
import { click, press } from './buttons'

/** the recordings' levels, dB against their files, measured against the synthesized moments they replace */
const REC = {
  fanfare: -2.5,
  powercut: -6,
  flicker: 1.5,
  brew: -8.5,
} as const

const jitter = (n: number) => (Math.random() * 2 - 1) * n

/** [frequency ratio, amplitude, decay seconds] of one mode */
type Mode = readonly [number, number, number]

/** a small wooden block: a dry fundamental, an inharmonic second mode that dies fast, a whisker of a third */
const WOOD: readonly Mode[] = [
  [1, 1, 0.07],
  [2.62, 0.3, 0.03],
  [4.1, 0.1, 0.014],
]

interface Strike {
  /** fundamental, Hz */
  f: number
  level: number
  modes?: readonly Mode[]
  /** how far above pitch the strike starts before it settles (a struck toy's pitch sags as it rings) */
  drop?: number
  /** the contact click: share of the level, and its band */
  click?: number
  clickHz?: number
  out?: AudioNode
  /** keep this many voices free for the party: a tick that cannot get one is simply not heard */
  reserve?: number
}

/** a struck small body: up to a few decaying sine modes and a band of noise for the contact. One voice. */
const strike = (e: Engine, t: number, s: Strike) => {
  const modes = s.modes ?? WOOD
  let longest = 0
  for (const m of modes) longest = Math.max(longest, m[2])
  const end = t + longest + 0.04
  if (!e.acquire(t, end, s.reserve ?? 0)) return
  const { ctx } = e
  const out = s.out ?? e.ui
  const g = ctx.createGain()
  g.gain.value = s.level
  g.connect(out)
  const nodes: AudioNode[] = [g]
  let first: AudioScheduledSourceNode | null = null
  const drop = s.drop ?? 0.06
  for (const [ratio, amp, decay] of modes) {
    const o = osc(ctx, 'sine', s.f * ratio * (1 + drop))
    o.frequency.setValueAtTime(s.f * ratio * (1 + drop), t)
    o.frequency.exponentialRampToValueAtTime(s.f * ratio, t + 0.025)
    const mg = ctx.createGain()
    pluck(mg.gain, t, amp, 0.0015, decay)
    o.connect(mg).connect(g)
    o.start(t)
    o.stop(end)
    nodes.push(o, mg)
    first ??= o
  }
  const click = s.click ?? 0.25
  if (click > 0) {
    const n = noiseSource(e, 1)
    const bp = filter(ctx, 'bandpass', s.clickHz ?? 3400, 1.2)
    const ng = ctx.createGain()
    pluck(ng.gain, t, click * 2.5, 0.0005, 0.012)
    n.connect(bp).connect(ng).connect(g)
    playNoise(n, t, t + 0.03)
    cleanupOnEnd(n, bp, ng)
  }
  if (first) cleanupOnEnd(first, ...nodes)
}

/** a felt-footed toy set down on a wooden table: a soft low body that sags in pitch, then the contact. One voice. */
const thump = (e: Engine, t: number, f: number, level: number, decay = 0.14, out: AudioNode = e.ui, reserve = 0) => {
  const end = t + decay + 0.04
  if (!e.acquire(t, end, reserve)) return
  const { ctx } = e
  const o = osc(ctx, 'sine', f * 1.8)
  o.frequency.setValueAtTime(f * 1.8, t)
  o.frequency.exponentialRampToValueAtTime(f, t + 0.04)
  const g = ctx.createGain()
  pluck(g.gain, t, level, 0.002, decay)
  const n = noiseSource(e, 0.7)
  const lp = filter(ctx, 'lowpass', 900, 0.7)
  const ng = ctx.createGain()
  pluck(ng.gain, t, level * 0.6, 0.001, 0.035)
  o.connect(g).connect(out)
  n.connect(lp).connect(ng).connect(out)
  o.start(t)
  o.stop(end)
  playNoise(n, t, t + 0.06)
  cleanupOnEnd(o, g)
  cleanupOnEnd(n, lp, ng)
}

/** filtered noise moving from one band to another: drawers, slides, the flip's air. One voice. */
const sweep = (e: Engine, t: number, from: number, to: number, len: number, level: number, q = 1, out: AudioNode = e.ui, peakAt = 0.4) => {
  const end = t + len + 0.05
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const n = noiseSource(e, 1)
  const bp = filter(ctx, 'bandpass', from, q)
  bp.frequency.setValueAtTime(from, t)
  bp.frequency.exponentialRampToValueAtTime(to, t + len)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.linearRampToValueAtTime(level, t + len * peakAt)
  g.gain.setTargetAtTime(0.00001, t + len * peakAt, (len * (1 - peakAt)) / 3)
  n.connect(bp).connect(g).connect(out)
  playNoise(n, t, end)
  cleanupOnEnd(n, bp, g)
}

/** a music-box tine: a sine with a bright partial that dies first and a whisper of the octave. One voice. */
const tine = (e: Engine, t: number, f: number, level: number, decay = 0.7, out: AudioNode = e.ui, reserve = 0) => {
  const end = t + decay + 0.05
  if (!e.acquire(t, end, reserve)) return
  const { ctx } = e
  const body = osc(ctx, 'sine', f)
  const oct = osc(ctx, 'sine', f * 2)
  const bright = osc(ctx, 'sine', f * 3.93)
  const g = ctx.createGain()
  const go = ctx.createGain()
  const gb = ctx.createGain()
  pluck(go.gain, t, 0.12, 0.002, decay * 0.5)
  pluck(gb.gain, t, 0.35, 0.001, Math.min(0.12, decay * 0.25))
  pluck(g.gain, t, level, 0.003, decay)
  body.connect(g)
  oct.connect(go).connect(g)
  bright.connect(gb).connect(g)
  g.connect(out)
  for (const o of [body, oct, bright]) {
    o.start(t)
    o.stop(end)
  }
  cleanupOnEnd(body, oct, bright, go, gb, g)
}

/** a struck low bell, the flip's landing: inharmonic partials, the upper ones gone first. One voice. */
const bell = (e: Engine, t: number, f: number, level: number, decay: number, out: AudioNode = e.sfx) => {
  const end = t + decay + 0.1
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const g = ctx.createGain()
  pluck(g.gain, t, level, 0.008, decay)
  const nodes: AudioNode[] = [g]
  let first: OscillatorNode | null = null
  const partials: Mode[] = [
    [1, 1, decay],
    [2.01, 0.6, decay * 0.7],
    [2.76, 0.26, decay * 0.45],
    [4.07, 0.1, decay * 0.2],
  ]
  for (const [ratio, amp, dec] of partials) {
    const o = osc(ctx, 'sine', f * ratio)
    const pg = ctx.createGain()
    pluck(pg.gain, t, amp, 0.004, dec)
    o.connect(pg).connect(g)
    o.start(t)
    o.stop(end)
    nodes.push(o, pg)
    first ??= o
  }
  g.connect(out)
  if (first) cleanupOnEnd(first, ...nodes)
}

const at = (e: Engine) => e.ctx.currentTime + 0.012

// ── the chrome ─────────────────────────────────────────────────────────────────────────────────

// The chrome's controls play their recorded buttons (buttons.ts) once the sprite has decoded; `pressed` says the pointer
// already played the press, so only the release is left. Until then, the synthesized toy-box versions below.

/** a button: a soft mechanical key (until it loads, one small wooden tok, a hair different every press) */
export const tap = (e: Engine, weight = 1, pressed = false) => {
  if (click(e, 'tap', pressed)) return
  strike(e, at(e), { f: 1050 * cents(jitter(35)) * (weight < 1 ? 1.12 : 1), level: 0.16 * weight })
}

/** a switch: a toggle switch flicked (synthesized: two toks, rising when it turns on, falling when it turns off) */
export const toggle = (e: Engine, on: boolean, pressed = false) => {
  if (click(e, on ? 'toggleOn' : 'toggleOff', pressed)) return
  const t = at(e)
  const [a, b] = on ? [880, 1320] : [1250, 830]
  strike(e, t, { f: a * cents(jitter(15)), level: 0.13, click: 0.35 })
  strike(e, t + 0.055, { f: b * cents(jitter(15)), level: on ? 0.17 : 0.13, click: 0.15 })
}

/** a tray or a popover: a toy-chest drawer sliding out, then a key (or a knock) as it lands */
export const open = (e: Engine, pressed = false) => {
  const t = at(e)
  sweep(e, t, 520, 1900, 0.14, 0.075, 0.9)
  if (click(e, 'open', pressed, t + (pressed ? 0 : 0.03))) return
  strike(e, t + 0.1, { f: 700 * cents(jitter(25)), level: 0.15, clickHz: 2600 })
}

/** the same drawer pushed shut: a shorter slide down, a key (or a lower knock) */
export const close = (e: Engine, pressed = false) => {
  const t = at(e)
  sweep(e, t, 1700, 520, 0.1, 0.055, 0.9)
  if (click(e, 'close', pressed, t + (pressed ? 0 : 0.02))) return
  strike(e, t + 0.07, { f: 540 * cents(jitter(25)), level: 0.13, clickHz: 2200 })
}

/** the shop sheet: a bigger drawer, a paper-ish slide and a low knock */
export const sheet = (e: Engine, opening: boolean) => {
  const t = at(e)
  if (opening) {
    sweep(e, t, 380, 1500, 0.22, 0.08, 0.7)
    thump(e, t + 0.17, 170, 0.14, 0.12)
    strike(e, t + 0.17, { f: 620 * cents(jitter(25)), level: 0.1, clickHz: 2200, reserve: 2 })
  } else {
    sweep(e, t, 1400, 380, 0.16, 0.06, 0.7)
    thump(e, t + 0.12, 150, 0.1, 0.1)
    strike(e, t + 0.12, { f: 500 * cents(jitter(25)), level: 0.08, clickHz: 2000, reserve: 2 })
  }
}

/** the three host stages: the page slides over, then a music-box note that climbs with the stage */
const STAGE_NOTES = [392, 523.25, 659.25] // G4, C5, E5
export const stage = (e: Engine, index: number, reduced: boolean) => {
  const t = at(e)
  const f = STAGE_NOTES[Math.max(0, Math.min(2, index))]
  if (!reduced) sweep(e, t, 300, 2200, 0.26, 0.045, 0.8, e.ui, 0.55)
  tine(e, t + 0.13, f, 0.11, 0.9)
  tine(e, t + 0.2, f * 1.5, 0.05, 0.7)
}

/** a decor toy set down in a room; `pitch` keeps each kind of toy its own size */
export const place = (e: Engine, pitch = 1) => {
  const t = at(e)
  const p = pitch * cents(jitter(40))
  thump(e, t, 180 * p, 0.27, 0.13)
  strike(e, t + 0.004, { f: 780 * p, level: 0.07, modes: [[1, 1, 0.04], [2.62, 0.3, 0.02]], clickHz: 2000 })
  // the toy rocks once on its base and settles
  strike(e, t + 0.085, { f: 860 * p, level: 0.035, modes: [[1, 1, 0.03]], click: 0.4, reserve: 2 })
}

/** the reaper put down after a drag: the same set-down, a heavier toy */
export const placeHeavy = (e: Engine) => {
  const t = at(e)
  thump(e, t, 95, 0.42, 0.22)
  strike(e, t + 0.006, { f: 420, level: 0.15, modes: [[1, 1, 0.06], [2.62, 0.3, 0.03]], clickHz: 1600 })
  strike(e, t + 0.11, { f: 470, level: 0.04, modes: [[1, 1, 0.04]], reserve: 2 })
}

/** a toy picked out of the tray: a peg popping up out of its board */
export const pickup = (e: Engine) => {
  const t = at(e)
  if (!e.acquire(t, t + 0.12)) return
  const { ctx } = e
  const o = osc(ctx, 'sine', 520)
  o.frequency.setValueAtTime(520, t)
  o.frequency.exponentialRampToValueAtTime(1180, t + 0.05)
  const g = ctx.createGain()
  pluck(g.gain, t, 0.13, 0.003, 0.08)
  o.connect(g).connect(e.ui)
  o.start(t)
  o.stop(t + 0.12)
  cleanupOnEnd(o, g)
}

/** a toy or an event taken away: a popper's empty dome (synthesized: the pop falling, quieter) */
export const remove = (e: Engine, pressed = false) => {
  if (click(e, 'remove', pressed)) return
  const t = at(e)
  if (!e.acquire(t, t + 0.14)) return
  const { ctx } = e
  const o = osc(ctx, 'sine', 980)
  o.frequency.setValueAtTime(980, t)
  o.frequency.exponentialRampToValueAtTime(420, t + 0.08)
  const g = ctx.createGain()
  pluck(g.gain, t, 0.17, 0.002, 0.1)
  o.connect(g).connect(e.ui)
  o.start(t)
  o.stop(t + 0.14)
  cleanupOnEnd(o, g)
}

/** one detent as an event slides along the night: a tiny tick a little higher the later it sits */
export const detent = (e: Engine, minute: number) => {
  const step = Math.max(0, Math.min(1, minute / 360))
  // a rotary knob's notch, a touch higher the later in the night
  if (press(e, 'detent', undefined, cents(step * 400), 3)) return
  strike(e, at(e), { f: 1700 * cents(step * 700), level: 0.05, modes: [[1, 1, 0.018], [2.62, 0.25, 0.008]], click: 0.6, clickHz: 5200, reserve: 3 })
}

/** a whole look lands: its toys drop into the house one after another, then a note says it is done */
export const lookLands = (e: Engine) => {
  const t = at(e)
  const n = 6
  for (let i = 0; i < n; i++) {
    const s = t + i * 0.075 + jitter(0.012)
    const p = (0.8 + Math.random() * 0.5) * cents(i * 40)
    thump(e, s, 180 * p, 0.26 - i * 0.025, 0.11, e.ui, 1)
    strike(e, s + 0.004, { f: 800 * p, level: 0.05, modes: [[1, 1, 0.035]], clickHz: 2200, reserve: 2 })
  }
  tine(e, t + n * 0.075 + 0.06, 783.99, 0.08, 0.8)
}

/** a twist rolled: a dice popper pressed and the die jumping (synthesized: dice rattling in a cup and landing) */
export const dice = (e: Engine, pressed = false) => {
  if (click(e, 'dice', pressed)) return
  const t = at(e)
  const len = 0.32
  if (e.acquire(t, t + len + 0.05)) {
    const { ctx } = e
    const n = noiseSource(e, 1)
    const bp = filter(ctx, 'bandpass', 2600, 2.4)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    let h = t
    for (let i = 0; i < 6; i++) {
      h += 0.035 + Math.random() * 0.03 + i * 0.006
      if (h > t + len) break
      g.gain.setValueAtTime(0, h)
      g.gain.linearRampToValueAtTime(0.6 * (1 - i * 0.1), h + 0.002)
      g.gain.exponentialRampToValueAtTime(0.0001, h + 0.022)
    }
    n.connect(bp).connect(g).connect(e.ui)
    playNoise(n, t, t + len + 0.05)
    cleanupOnEnd(n, bp, g)
  }
  strike(e, t + len + 0.02, { f: 1500 * cents(jitter(60)), level: 0.14, modes: [[1, 1, 0.05], [2.62, 0.35, 0.02]] })
}

/** "Copy invite link": a camera's latch (or a quick snip), then two bright notes that say it is on the clipboard */
export const copied = (e: Engine, pressed = false) => {
  const t = at(e)
  if (!click(e, 'copy', pressed, t)) {
    strike(e, t, { f: 2400, level: 0.06, modes: [[1, 1, 0.015]], click: 0.6, clickHz: 4800 })
    strike(e, t + 0.045, { f: 2900, level: 0.06, modes: [[1, 1, 0.015]], click: 0.6, clickHz: 5200 })
  }
  tine(e, t + 0.1, 1318.5, 0.09, 0.6) // E6
  tine(e, t + 0.17, 1975.5, 0.075, 0.8) // B6
}

/** the big orange button: a space bar's thock (or a low wooden knock) with the air pulled in behind it (the trailer's drone takes it from there) */
export const cta = (e: Engine, pressed = false) => {
  const t = at(e)
  const rec = click(e, 'cta', pressed, t)
  // under the recorded key the knock is only body
  thump(e, t, 120, rec ? 0.14 : 0.26, 0.2)
  if (!rec) strike(e, t + 0.005, { f: 520, level: 0.14, modes: [[1, 1, 0.08], [2.62, 0.3, 0.03]] })
  sweep(e, t + 0.03, 2400, 400, 0.5, 0.03, 0.8, e.ui, 0.2)
}

/** the guest's answer: going climbs a music box to the octave, maybe asks, can't lets one note down gently */
export const rsvp = (e: Engine, answer: 'going' | 'maybe' | 'cant', pressed = false) => {
  const t = at(e)
  if (!click(e, 'rsvp', pressed, t)) strike(e, t, { f: 980, level: 0.09 })
  switch (answer) {
    case 'going': {
      const notes = [523.25, 659.25, 783.99, 1046.5] // C5 E5 G5 C6
      notes.forEach((f, i) => tine(e, t + 0.05 + i * 0.075, f, 0.1 - i * 0.008, i === 3 ? 1.2 : 0.7))
      thump(e, t + 0.05, 130, 0.12, 0.25)
      break
    }
    case 'maybe':
      tine(e, t + 0.05, 440, 0.09, 0.6) // A4
      tine(e, t + 0.16, 587.33, 0.085, 0.9) // D5, left open
      break
    case 'cant':
      tine(e, t + 0.05, 659.25, 0.075, 0.5) // E5
      tine(e, t + 0.17, 523.25, 0.065, 0.8) // C5, down and home
      break
    default: {
      const unhandled: never = answer
      return unhandled
    }
  }
}

// ── moments ────────────────────────────────────────────────────────────────────────────────────

/**
 * The flip. To night: the air drains down through a closing band, a sub swell sinks under it and a low bell
 * lands with a cold shimmer on top. To day: the air lifts and a bright triad opens. Reduced motion keeps only the
 * notes: the sweep is the sound of the move, and the move does not happen.
 */
export const flip = (e: Engine, toNight: boolean, reduced: boolean) => {
  const t = at(e)
  const { ctx } = e
  if (toNight) {
    if (!reduced) {
      sweep(e, t, 2600, 240, 1.1, 0.2, 0.8, e.sfx, 0.3)
      if (e.acquire(t, t + 1.7)) {
        const o = osc(ctx, 'sine', 72)
        o.frequency.setValueAtTime(72, t)
        o.frequency.exponentialRampToValueAtTime(46, t + 1.2)
        const g = ctx.createGain()
        swell(g.gain, t, 0.28, 0.4, 0.15, 1.1)
        o.connect(g).connect(e.sfx)
        o.start(t)
        o.stop(t + 1.7)
        cleanupOnEnd(o, g)
      }
      // a C minor chord drawn in backwards, opening as it swells and cut off as the bell lands: the pull into the night
      if (e.acquire(t, t + 0.56)) {
        const voices = [261.63, 392, 622.25].map((f) => osc(ctx, 'sawtooth', f))
        const lp = filter(ctx, 'lowpass', 300, 1.4)
        lp.frequency.setValueAtTime(300, t)
        lp.frequency.exponentialRampToValueAtTime(2400, t + 0.5)
        const g = ctx.createGain()
        g.gain.setValueAtTime(0.0001, t)
        g.gain.exponentialRampToValueAtTime(0.09, t + 0.49)
        g.gain.linearRampToValueAtTime(0, t + 0.52)
        for (const v of voices) {
          v.connect(lp)
          v.start(t)
          v.stop(t + 0.56)
        }
        lp.connect(g).connect(e.sfx)
        cleanupOnEnd(voices[0], voices[1], voices[2], lp, g)
      }
    }
    const land = t + (reduced ? 0 : 0.5)
    bell(e, land, 130.81, 0.16, 2.6) // C3
    tine(e, land + 0.06, 1244.5, 0.035, 1.4, e.sfx) // E flat 6
    tine(e, land + 0.18, 1568, 0.028, 1.6, e.sfx) // G6
  } else {
    if (!reduced) sweep(e, t, 320, 3600, 0.8, 0.08, 0.7, e.sfx, 0.6)
    const land = t + (reduced ? 0 : 0.42)
    tine(e, land, 783.99, 0.07, 1, e.sfx) // G5
    tine(e, land + 0.08, 987.77, 0.06, 1, e.sfx) // B5
    tine(e, land + 0.16, 1174.66, 0.055, 1.2, e.sfx) // D6
  }
}

/** the insight's fix lands: it clicks into place, a little run climbs, a breath of sparkle */
export const fixLands = (e: Engine, pressed = false) => {
  const t = at(e)
  if (!click(e, 'fix', pressed, t)) {
    strike(e, t, { f: 700, level: 0.12, clickHz: 2400 })
    strike(e, t + 0.05, { f: 1050, level: 0.1 })
  }
  const notes = [783.99, 987.77, 1174.66, 1567.98] // G5 B5 D6 G6
  notes.forEach((f, i) => tine(e, t + 0.13 + i * 0.06, f, 0.085 - i * 0.008, i === 3 ? 1.1 : 0.6))
  sweep(e, t + 0.2, 5000, 9000, 0.45, 0.018, 1.5, e.ui, 0.3)
}

/** the costume contest crowns its winner: a music-box run to the top, a held triad, the room cheers */
export const winner = (e: Engine) => {
  const t = at(e)
  if (playSample(e, 'fanfare', { t, db: REC.fanfare })) {
    playSample(e, 'cheer', { t: t + 0.9, db: CUE_REC.cheer - 2, fadeOut: 1.4 })
    return
  }
  const run = [523.25, 587.33, 659.25, 783.99, 880, 1046.5] // C D E G A C, a pentatonic climb
  run.forEach((f, i) => tine(e, t + i * 0.05, f, 0.075, 0.4, e.sfx, 2))
  const land = t + run.length * 0.05 + 0.03
  for (const [i, f] of [1318.5, 1567.98, 2093].entries()) tine(e, land + i * 0.012, f, 0.07, 1.6, e.sfx) // E6 G6 C7
  thump(e, land, 130, 0.2, 0.3, e.sfx)
  cheer(e, land + 0.15, 0.36, 1.6)
  claps(e, land + 0.25, 0.45, 1.4)
}

/**
 * A dark twist lands like a power cut: the relay clunks, the mains hum winds down to nothing, and the room goes
 * "ooh". A spotlight twist then throws one heavy switch back on.
 */
export const powerCut = (e: Engine, spotlight: boolean) => {
  const t = at(e)
  // the recorded power-down takes the relay and the hum; the room's "ooh" and the spotlight's switch stay
  const rec = playSample(e, 'powercut', { t, db: REC.powercut, fadeOut: 0.4 })
  if (!rec) powerDown(e, t)
  room(e, t + 0.35)
  if (spotlight) {
    const ts = t + 0.85
    thump(e, ts, 90, 0.34, 0.18, e.sfx)
    strike(e, ts + 0.002, { f: 2200, level: 0.06, modes: [[1, 1, 0.025], [1.47, 0.5, 0.02]], click: 0.6, out: e.sfx })
  }
}

/** the synthesized power-down: the relay clunks and the mains hum winds down to nothing */
const powerDown = (e: Engine, t: number) => {
  const { ctx } = e
  thump(e, t, 70, 0.4, 0.22, e.sfx)
  strike(e, t + 0.003, { f: 2900, level: 0.08, modes: [[1, 1, 0.02], [1.47, 0.6, 0.015]], click: 0.6, clickHz: 4200, out: e.sfx })
  strike(e, t + 0.004, { f: 380, level: 0.16, modes: [[1, 1, 0.09], [2.3, 0.4, 0.04]], click: 0, out: e.sfx })
  if (e.acquire(t, t + 1.05)) {
    const hum = osc(ctx, 'sawtooth', 120)
    hum.frequency.setValueAtTime(120, t)
    hum.frequency.exponentialRampToValueAtTime(28, t + 0.95)
    const lp = filter(ctx, 'lowpass', 600, 0.9)
    lp.frequency.setValueAtTime(600, t)
    lp.frequency.exponentialRampToValueAtTime(140, t + 0.95)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.15, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1)
    hum.connect(lp).connect(g).connect(e.sfx)
    hum.start(t)
    hum.stop(t + 1.05)
    cleanupOnEnd(hum, lp, g)
  }
}

/** the room in the dark: an "oooh" through two round vowel bands */
const room = (e: Engine, to: number) => {
  const { ctx } = e
  if (e.acquire(to, to + 1.4)) {
    const n = noiseSource(e, 0.9)
    const f1 = filter(ctx, 'bandpass', 330, 5)
    const f2 = filter(ctx, 'bandpass', 760, 6)
    const g2 = ctx.createGain()
    g2.gain.value = 0.5
    const g = ctx.createGain()
    f1.frequency.setValueAtTime(380, to)
    f1.frequency.linearRampToValueAtTime(300, to + 1.2)
    swell(g.gain, to, 0.5, 0.35, 0.25, 0.7)
    n.connect(f1).connect(g)
    n.connect(f2).connect(g2).connect(g)
    g.connect(e.sfx)
    playNoise(n, to, to + 1.4)
    cleanupOnEnd(n, f1, f2, g2, g)
  }
}

/** the flicker twist: a fluorescent tube that will not catch, buzzing in stutters */
export const flicker = (e: Engine) => {
  const t = at(e)
  if (playSample(e, 'flicker', { t, db: REC.flicker, fadeOut: 0.5 })) return
  const len = 1.5
  if (!e.acquire(t, t + len + 0.05)) return
  const { ctx } = e
  const a = osc(ctx, 'sawtooth', 120)
  const b = osc(ctx, 'square', 240.6)
  const hp = filter(ctx, 'highpass', 260)
  const bp = filter(ctx, 'bandpass', 1900, 0.8)
  const gb = ctx.createGain()
  gb.gain.value = 0.25
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, t)
  // on / off pairs: two false starts, a stutter, a longer catch that gives up
  const pattern: [number, number][] = [
    [0, 0.07],
    [0.13, 0.3],
    [0.36, 0.41],
    [0.5, 0.56],
    [0.68, 1.25],
  ]
  for (const [on, off] of pattern) {
    g.gain.setValueAtTime(0, t + on)
    g.gain.linearRampToValueAtTime(0.14, t + on + 0.003)
    g.gain.setValueAtTime(0.14, t + off - 0.004)
    g.gain.linearRampToValueAtTime(0, t + off)
  }
  a.connect(hp)
  b.connect(gb).connect(hp)
  hp.connect(bp).connect(g).connect(e.sfx)
  a.start(t)
  b.start(t)
  a.stop(t + len)
  b.stop(t + len)
  cleanupOnEnd(a, b, hp, bp, gb, g)
  // the tube's ping as it gives up
  strike(e, t + 1.25, { f: 3300, level: 0.03, modes: [[1, 1, 0.12], [1.51, 0.4, 0.08]], click: 0.2, out: e.sfx, reserve: 2 })
}

/** the flash twist: a camera flash charging up and firing */
export const flash = (e: Engine) => {
  const t = at(e)
  if (e.acquire(t, t + 0.45)) {
    const { ctx } = e
    const o = osc(ctx, 'sine', 1600)
    o.frequency.setValueAtTime(1600, t)
    o.frequency.exponentialRampToValueAtTime(6400, t + 0.38)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.03, t + 0.36)
    g.gain.linearRampToValueAtTime(0, t + 0.4)
    o.connect(g).connect(e.sfx)
    o.start(t)
    o.stop(t + 0.45)
    cleanupOnEnd(o, g)
  }
  const tp = t + 0.4
  strike(e, tp, { f: 1900, level: 0.12, modes: [[1, 1, 0.03]], click: 1, clickHz: 3000, out: e.sfx })
  thump(e, tp, 160, 0.2, 0.1, e.sfx)
}

/** the brew twist: a cauldron burping a few bubbles */
export const brew = (e: Engine) => {
  const t = at(e)
  if (playSample(e, 'brew', { t, db: REC.brew, fadeIn: 0.2, fadeOut: 1 })) return
  const n = 6
  const end = t + n * 0.16 + 0.15
  if (!e.acquire(t, end)) return
  const { ctx } = e
  const o = osc(ctx, 'sine', 300)
  const g = ctx.createGain()
  g.gain.value = 0
  for (let i = 0; i < n; i++) {
    const s = t + i * 0.16 + Math.random() * 0.05
    const base = 220 + Math.random() * 180
    o.frequency.setValueAtTime(base, s)
    o.frequency.exponentialRampToValueAtTime(base * 2.3, s + 0.06)
    g.gain.setValueAtTime(0, s)
    g.gain.linearRampToValueAtTime(0.12, s + 0.008)
    g.gain.linearRampToValueAtTime(0, s + 0.07)
  }
  o.connect(g).connect(e.sfx)
  o.start(t)
  o.stop(end)
  cleanupOnEnd(o, g)
}
