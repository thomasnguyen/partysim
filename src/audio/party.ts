// The party's sound layer. Web Audio: synthesized cues, recorded beds and one-shots (samples.ts), the background music
// (music.ts) and the DJ (dj.ts). Every file is fetched after the first gesture; the music and the DJ stay out of the
// trailer's record tap.
//
//   import { audio } from '../audio/party'
//   <button onClick={() => audio.start()}>…</button>   // start() must run inside a user gesture
//   audio.setMuted(true)
//
// It listens to the store on its own: guests arriving ring the doorbell, scares scream, timeline
// events play their stings, the cinematic ducks the room under a drone. Ambient night follows
// env.haunt. Nothing runs per frame: one 250 ms tick plus store diffs, all sound scheduled on the
// AudioContext clock.

import { useToy } from '../state/store'
import { exposeDev } from '../dev'
import type { ToyState } from '../state/store'
import { env } from '../scene/env'
import { defaultEvents } from '../sim/types'
import type { EventKind, PartyEvent, PartySummary } from '../sim/types'
import { createEngine } from './engine'
import type { Engine } from './engine'
import { createAmbient, createMurmur } from './beds'
import type { Ambient, Murmur } from './beds'
import { createMusic, loadMusic } from './music'
import type { Music } from './music'
import { createDj } from './dj'
import type { Dj } from './dj'
import { ALL_SAMPLES, GUEST_SAMPLES, loadSamples } from './samples'
import { drinkingGame, drone, fanfare, gasp, lastCall, scare, toast } from './cues'
import { brew, flash, flicker, powerCut, toggle, winner } from './foley'
import { twistOf } from '../sim/games'
import { simFrame } from '../sim/host'

const STORAGE_KEY = 'cth.audio.muted'
const TICK_MS = 250
/** the reaper startles guests all night; the full scream is a beat, not a loop */
const SCARE_GAP = 12
/** between screams a lone gasp can still answer a fresh scare */
const GASP_GAP = 3.5
/** a summary whose clock jumps further than this was a seek or a restart: re-baseline silently */
const TIME_JUMP = 3
/** seconds after a seek during which the party's cues stay silent */
const SEEK_SETTLE = 0.8
/** the cinematic ducks bed + crowd by −9 dB */
const DUCK = Math.pow(10, -9 / 20)

/** fields the timeline builder is adding; read defensively until they land */
type LiveSummary = PartySummary & { minute?: number; activeEvent?: string | null }
type LiveParty = ToyState['party'] & { events?: PartyEvent[]; seeking?: boolean }

const readMuted = () => {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

interface Live {
  e: Engine
  ambient: Ambient
  murmur: Murmur
  unsub: () => void
  timer: ReturnType<typeof setInterval>
  onVisibility: () => void
  releaseDrone: (() => void) | null
  /** the background track; null until it has loaded, and always on a guest's phone */
  music: Music | null
  /** the DJ at the speaker; null until it has loaded, and always on a guest's phone */
  dj: Dj | null
}

let live: Live | null = null
/** a guest's phone: the night air and the chrome's foley, but no crowd, no doorbells, no screams */
let guest = false
let starting: Promise<void> | null = null
const listeners = new Set<() => void>()

// diff baselines; null means "no summary yet", so the first one only sets the baseline
let lastTotal: number | null = null
let lastScares: number | null = null
let lastTime = 0
let lastEvent: string | null = null
let lastWinner: string | null = null
let lastScare = -Infinity
let lastGasp = -Infinity
let hauntClock = 0
let settleUntil = 0

/** dev-only: the last cues fired, with context time, for the headless audition */
const cueLog: { cue: string; at: number }[] = []
const trace = (l: Live, cue: string) => {
  if (!import.meta.env.DEV) return
  cueLog.push({ cue, at: Math.round(l.e.ctx.currentTime * 100) / 100 })
  if (cueLog.length > 60) cueLog.shift()
}

const notify = () => {
  for (const l of listeners) l()
}

/** cues only fire while someone can hear them; otherwise they would bunch up on resume */
const audible = (l: Live) => l.e.ctx.state === 'running' && !audio.muted

const kindOf = (id: string, party: LiveParty): EventKind | null => {
  const ev = party.events?.find((x) => x.id === id) ?? defaultEvents().find((x) => x.id === id)
  return ev?.kind ?? null
}

const durationOf = (id: string, party: LiveParty) =>
  party.events?.find((x) => x.id === id)?.duration ?? defaultEvents().find((x) => x.id === id)?.duration ?? 20

const resetBaselines = () => {
  lastTotal = null
  lastScares = null
  lastEvent = null
  lastWinner = null
  lastTime = 0
}

const onSummary = (l: Live, s: LiveSummary, party: LiveParty, settling: boolean) => {
  const now = l.e.ctx.currentTime
  // a restart or a seek moves the clock in one jump: re-baseline silently; the room refills
  if (lastTotal !== null && Math.abs(s.time - lastTime) > TIME_JUMP) resetBaselines()
  lastTime = s.time
  if (guest) return
  l.murmur.setCrowd(Math.max(0, s.total - (s.leaving ?? 0)), s.byState?.socializing ?? 0)
  const crowned = s.costumeWinner ? `${s.costumeWinner.id}` : null

  // a seek fast-forwards the night: follow along silently, or every skipped cue would pile up
  if (lastTotal === null || lastScares === null || settling) {
    // landing past last call keeps the room thinned; anywhere earlier it is full again
    const lc = (party.events ?? defaultEvents()).find((x) => x.kind === 'last-call')
    l.murmur.thin(lc && (s.minute ?? 0) >= lc.at ? 0.4 : 1, 1)
    lastTotal = s.total
    lastScares = s.scares
    lastEvent = s.activeEvent ?? null
    lastWinner = crowned
    return
  }

  // the contest crowns its winner: the music box, then the room
  if (crowned !== lastWinner) {
    lastWinner = crowned
    if (crowned && audible(l)) {
      winner(l.e)
      l.music?.duck(7, 3.2)
      trace(l, 'winner')
    }
  }

  // doorbell disabled per user request
  // if (s.total > lastTotal) {
  //   let ringFor = -1
  //   for (let n = lastTotal + 1; n <= s.total; n++) if (n <= 20 || n % 3 === 0) ringFor = n
  //   const gap = ringFor > LATE_GUEST ? DOORBELL_GAP_LATE : DOORBELL_GAP
  //   if (ringFor > 0 && now - lastRing >= gap && audible(l)) {
  //     lastRing = now
  //     doorbell(l.e, ringFor)
  //     l.music?.duck(4, 1.1)
  //     trace(l, `doorbell ${ringFor}`)
  //   }
  // }
  lastTotal = s.total

  // events first: the headline scare claims the scream before the counter bump it causes
  const ev = s.activeEvent ?? null
  if (ev !== lastEvent) {
    lastEvent = ev
    if (ev && audible(l)) playEvent(l, ev, party)
  }

  if (s.scares > lastScares && audible(l)) {
    if (now - lastScare >= SCARE_GAP) {
      lastScare = now
      lastGasp = now
      scare(l.e)
      l.music?.duck(7, 1.8)
      trace(l, 'scare')
    } else if (now - lastGasp >= GASP_GAP) {
      lastGasp = now
      gasp(l.e)
      trace(l, 'gasp')
    }
  }
  lastScares = s.scares
}

const playEvent = (l: Live, id: string, party: LiveParty) => {
  const kind = kindOf(id, party)
  trace(l, `event ${id} (${kind})`)
  // every event opens with a sting (or a twist's sound): the band steps back for it
  if (kind) l.music?.duck(kind === 'last-call' ? 5 : 6, kind === 'toast' || kind === 'last-call' ? 3 : 2)
  switch (kind) {
    case 'costume':
      fanfare(l.e)
      break
    case 'game':
      if (!playTwist(l, id, party)) drinkingGame(l.e)
      break
    case 'toast':
      toast(l.e)
      break
    case 'last-call':
      lastCall(l.e)
      // the room thins over the event: one party minute is one second
      l.murmur.thin(0.4, Math.min(60, Math.max(10, durationOf(id, party))))
      break
    case 'scare':
      // the headline scare always screams, even inside the cooldown; the counter bump that follows is absorbed
      if (l.e.ctx.currentTime - lastScare > 1.5) {
        lastScare = lastGasp = l.e.ctx.currentTime
        scare(l.e)
      }
      break
    case null:
      break
    default: {
      const unhandled: never = kind
      return unhandled
    }
  }
}

/** a game with a twist that changes the house opens with the house's sound instead of the cheer; false if it has none */
const playTwist = (l: Live, id: string, party: LiveParty) => {
  const ev = party.events?.find((x) => x.id === id) ?? defaultEvents().find((x) => x.id === id)
  const fx = ev ? twistOf(ev)?.fx : undefined
  if (!fx) return false
  trace(l, `twist ${fx}`)
  switch (fx) {
    case 'blackout':
    case 'glow-only':
    case 'lights-out':
      powerCut(l.e, false)
      return true
    case 'spotlight':
      powerCut(l.e, true)
      return true
    case 'flicker':
      flicker(l.e)
      return true
    case 'flash':
      flash(l.e)
      return true
    case 'brew':
      brew(l.e)
      return true
    case 'sync':
      return false
    default: {
      const unhandled: never = fx
      return unhandled
    }
  }
}

const setCinematic = (l: Live, on: boolean) => {
  const t = l.e.ctx.currentTime
  l.e.duck.gain.cancelScheduledValues(t)
  l.e.duck.gain.setValueAtTime(l.e.duck.gain.value, t)
  l.e.duck.gain.linearRampToValueAtTime(on ? DUCK : 1, t + (on ? 0.6 : 1.8))
  trace(l, on ? 'cinematic on' : 'cinematic off')
  l.music?.setCinematic(on)
  l.dj?.setCinematic(on)
  if (on) {
    l.releaseDrone?.()
    l.releaseDrone = drone(l.e)
  } else {
    l.releaseDrone?.()
    l.releaseDrone = null
  }
}

const tick = (l: Live) => {
  if (l.e.ctx.state !== 'running') return
  const dt = TICK_MS / 1000
  hauntClock -= dt
  if (hauntClock <= 0) {
    hauntClock = 1
    l.ambient.setHaunt(env.haunt)
    l.music?.setHaunt(env.haunt)
  }
  l.ambient.tick(dt)
  l.murmur.tick(dt)
  if (l.dj) tickDj(l, l.dj)
  tickPower(l)
}

/** the power trip (a trouble cue): the same cut a blackout twist makes, as the house goes dark (not on a seek through it) */
let powerWas = false
const tickPower = (l: Live) => {
  const st = useToy.getState()
  const on = !!simFrame.world?.trouble.power && !st.cinematic
  if (on && !powerWas && st.party.playing && !st.party.seeking) powerCut(l.e, false)
  powerWas = on
}

/** the DJ set's pull: 1 while it plays, 0.8 while it is the selected or focused event on the timeline (its detail) */
const djSetOf = (party: LiveParty) => {
  const evs = party.events ?? defaultEvents()
  const isDj = (id: string | null | undefined) => !!id && evs.some((x) => x.id === id && x.style === 'dj')
  if (isDj(party.summary?.activeEvent)) return 1
  return isDj(party.selectedEventId) || isDj(party.focusEventId) ? 0.8 : 0
}

const tickDj = (l: Live, dj: Dj) => {
  const st = useToy.getState()
  const set = djSetOf(st.party)
  // a neighbour complained (a trouble cue): the speaker is off for the rest of the night; a DJ set still plays its booth
  const hushed = !!simFrame.world?.trouble.hushed
  dj.update({ present: set > 0 || (!hushed && st.yardProps.some((p) => p.kind === 'speaker')), near: env.djNear, set })
  l.music?.setDjPresence(dj.presence)
  // the scene's beat follows the DJ's audio clock: small drifts ease in, a jump (a resumed tab) lands at once
  const shift = dj.beatTime() - env.time
  env.beatShift = Math.abs(shift - env.beatShift) > 0.5 ? shift : env.beatShift + (shift - env.beatShift) * 0.3
}

let suspendTimer: ReturnType<typeof setTimeout> | null = null

/** 150 ms ramp; once muted, the context suspends so a silent tab costs nothing */
const rampOut = (l: Live, muted: boolean) => {
  if (suspendTimer) clearTimeout(suspendTimer)
  suspendTimer = null
  const ramp = () => {
    const p = l.e.out.gain
    const t = l.e.ctx.currentTime
    p.cancelScheduledValues(t)
    p.setValueAtTime(p.value, t)
    p.linearRampToValueAtTime(muted ? 0 : 1, t + 0.15)
    l.music?.setMuted(muted)
    l.dj?.setMuted(muted)
  }
  if (muted) {
    ramp()
    suspendTimer = setTimeout(() => {
      suspendTimer = null
      if (live === l && audio.muted) void l.e.ctx.suspend()
    }, 220)
  } else if (l.e.ctx.state === 'suspended' && !document.hidden) {
    void l.e.ctx.resume().then(ramp)
  } else ramp()
}

const boot = async () => {
  const e = createEngine()
  if (!e) return
  e.out.gain.value = 0 // fade in from silence
  const ambient = createAmbient(e)
  ambient.setHaunt(env.haunt)
  const murmur = createMurmur(e)
  const onVisibility = () => {
    if (!live) return
    if (document.hidden) void live.e.ctx.suspend()
    else if (!audio.muted) void live.e.ctx.resume()
  }
  const l: Live = {
    e,
    ambient,
    murmur,
    unsub: () => {},
    timer: setInterval(() => live && tick(live), TICK_MS),
    onVisibility,
    releaseDrone: null,
    music: null,
    dj: null,
  }
  live = l
  resetBaselines()
  // a fresh context restarts its clock at zero
  lastScare = lastGasp = -Infinity
  settleUntil = 0
  const st = useToy.getState()
  if (st.party.summary) onSummary(l, st.party.summary, st.party, true)
  l.unsub = useToy.subscribe((s, prev) => {
    if (!live) return
    if (s.party.summary !== prev.party.summary) {
      // during a seek, and on the summary that ends it, follow silently: skipped cues must not pile up
      // a seek can land its new event a summary or two after it ends: stay quiet a beat longer
      const seeking = !!((s.party as LiveParty).seeking || (prev.party as LiveParty).seeking)
      if (seeking) settleUntil = live.e.ctx.currentTime + SEEK_SETTLE
      const settling = seeking || live.e.ctx.currentTime < settleUntil
      if (s.party.summary) onSummary(live, s.party.summary, s.party, settling)
      else {
        resetBaselines()
        live.murmur.thin(1, 1)
      }
    }
    if (s.cinematic !== prev.cinematic) setCinematic(live, s.cinematic)
  })
  if (st.cinematic) setCinematic(l, true)
  document.addEventListener('visibilitychange', onVisibility)
  // resume inside the gesture even when muted (browsers only unlock audio there); rampOut re-suspends
  if (!document.hidden) await e.ctx.resume()
  rampOut(l, audio.muted)
  audio.enabled = true
  notify()
  void startSamples(l)
  if (!guest) void startMusic(l)
}

/** the recordings, fetched after the gesture like the music; each bed swaps in as soon as its files have decoded */
const startSamples = async (l: Live) => {
  await loadSamples(l.e.ctx, guest ? GUEST_SAMPLES : ALL_SAMPLES)
  if (live !== l) return
  l.ambient.attachSamples()
  if (guest) return
  l.murmur.attachSamples()
  l.dj = createDj(l.e, { muted: audio.muted, cinematic: useToy.getState().cinematic })
  trace(l, 'samples')
}

/** fetched after the gesture that started the audio, so it never sits in the page's first load; never on a guest's phone */
const startMusic = async (l: Live) => {
  const buffer = await loadMusic(l.e.ctx)
  if (!buffer || live !== l || guest) return
  l.music = createMusic(l.e, buffer, { muted: audio.muted, cinematic: useToy.getState().cinematic, haunt: env.haunt })
  // the birds are random-pitched chirps: against a tune they read as wrong notes, so the band takes the day
  l.ambient.setBirds(false)
  trace(l, 'music')
}

export interface PartyAudio {
  /** true once start() has built the graph */
  enabled: boolean
  /** persisted to localStorage ('cth.audio.muted') */
  muted: boolean
  /** call from a user gesture; idempotent */
  start(): Promise<void>
  setMuted(m: boolean): void
  /** the sound button: the first press starts the audio unmuted, later presses mute and unmute; a switch tok says so */
  toggle(): Promise<void>
  /** a guest's phone: call before start(); the party itself stays silent there */
  setGuest(on: boolean): void
  dispose(): void
  /** for the HUD button: called whenever enabled or muted changes; returns an unsubscribe */
  subscribe(fn: () => void): () => void
}

export const audio: PartyAudio = {
  enabled: false,
  muted: readMuted(),
  start() {
    if (live) {
      // a later gesture can still unstick a context the browser suspended
      if (!document.hidden && !audio.muted && live.e.ctx.state === 'suspended') return live.e.ctx.resume()
      return Promise.resolve()
    }
    starting ??= boot().finally(() => {
      starting = null
    })
    return starting
  },
  setMuted(m) {
    audio.muted = m
    try {
      localStorage.setItem(STORAGE_KEY, m ? '1' : '0')
    } catch {
      /* private mode */
    }
    if (live) rampOut(live, m)
    notify()
  },
  async toggle() {
    if (!audio.enabled) {
      await audio.start()
      if (audio.muted) audio.setMuted(false)
    } else if (!audio.muted) {
      // muting is its own answer: the room fades out under the press
      audio.setMuted(true)
      return
    } else audio.setMuted(false)
    play('toggle', (e) => toggle(e, true))
  },
  setGuest(on) {
    guest = on
  },
  dispose() {
    const l = live
    if (!l) return
    live = null
    if (suspendTimer) clearTimeout(suspendTimer)
    suspendTimer = null
    l.unsub()
    clearInterval(l.timer)
    document.removeEventListener('visibilitychange', l.onVisibility)
    l.releaseDrone?.()
    l.music?.stop()
    l.dj?.stop()
    l.ambient.stop()
    l.murmur.stop()
    void l.e.dispose()
    audio.enabled = false
    notify()
  },
  subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  },
}

/**
 * Play one sound now if anyone can hear it. A sound asked for inside the very gesture that starts the audio waits
 * for the context to come up, so the first press is heard too.
 */
export const play = (label: string, fn: (e: Engine) => void) => {
  const go = (l: Live) => {
    if (!audible(l)) return
    fn(l.e)
    trace(l, label)
  }
  const l = live
  if (!l) {
    if (starting) void starting.then(() => live && go(live))
    return
  }
  if (audio.muted) return
  if (l.e.ctx.state === 'running') go(l)
  else if (!document.hidden) void l.e.ctx.resume().then(() => live === l && go(l))
}

/** dip the music under a cue fired outside this file (sfx.ts: the flip); nothing before it has loaded */
export const duckMusic = (depth: number, hold: number) => live?.music?.duck(depth, hold)

/** internal: dev cue log, for audition.ts only */
export const _cueLog = () => cueLog.slice()

/** the live engine (null until the first gesture starts the audio): audition.ts plays cues on it, the trailer recorder taps it */
export const liveEngine = (): Engine | null => live?.e ?? null

/** dev: the music's last node, which the record tap never hears; audition.ts records it beside `out` */
export const _liveMusic = (): Music | null => live?.music ?? null

exposeDev('__audio', audio)
