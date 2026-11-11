import { exposeDev } from '../dev'

// Shared per-frame values. Mutated by EnvDriver (Scene.tsx) at negative useFrame priority so every
// other frame callback reads a settled value; no React state, no allocations.
export const env = {
  /** smoothed haunt, 0 = day, 1 = moon. Cinematic forces it to 1. */
  haunt: 0.35,
  /** seconds since mount */
  time: 0,
  /** the audio's beat clock minus `time` (audio/party.ts sets it while the DJ plays), so the scene bobs on the music */
  beatShift: 0,
  /** 0..1: the camera in close on the speaker (scene/Speaker.tsx writes it); the DJ opens up by it */
  djNear: 0,
  /** the zoom that fits the whole site on screen (scene/CameraRig.tsx): "in close" is measured against it */
  fitZoom: 1,
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export const damp = (a: number, b: number, lambda: number, dt: number) =>
  a + (b - a) * (1 - Math.exp(-lambda * dt))
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
/** ease-out with a slight overshoot in the last stretch (--ease-pop dialect) */
export const easeOutBack = (t: number, s = 1.25) => {
  const u = t - 1
  return 1 + (s + 1) * u * u * u + s * u * u
}
export const easeOutCubic = (t: number) => 1 - (1 - t) * (1 - t) * (1 - t)
export const easeInOutSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * t)
/**
 * A lamp behind a window: a slow breath with a faint candle shiver on top, around 1. `ph` keeps rooms out of
 * step; `depth` is the swing either side (0.06 reads as alive, 0.15 as a fault).
 */
export const lampFlicker = (t: number, ph: number, depth = 0.06) =>
  1 + depth * (0.6 * Math.sin(t * 1.3 + ph * 11) * Math.sin(t * 0.47 + ph * 5) + 0.4 * Math.sin(t * 7.9 + ph * 23) * Math.sin(t * 3.1 + ph * 3))
/** the speakers' tempo: half the DJ loop's 160 BPM (audio/dj.ts), so the dancers, cones and rings bob every other beat */
export const MUSIC_BPM = 80
/** seconds on the beat's clock: the DJ's audio when it plays, the frame clock otherwise */
export const beatClock = () => env.time + env.beatShift
/** the beat's phase in radians: |sin| makes one hump per beat (readers freeze it under reduced motion) */
export const beatPhase = () => (beatClock() * MUSIC_BPM * Math.PI) / 60
/** 0..1, peaking on each beat: a quick attack, a slower release */
export const beatPulse = () => {
  const u = ((beatClock() * MUSIC_BPM) / 60) % 1
  return u < 0.12 ? u / 0.12 : Math.exp(-(u - 0.12) * 5)
}
/** the dusk beat: a rose cast that crests at about half haunt and is gone by night (sky and grade share it) */
export const duskK = (h: number) => Math.sin(Math.PI * Math.min(1, h * 1.15)) ** 2
/** the moon's slow breath around 1 (the backdrop glow and the moon haze pulse together) */
export const moonBreath = (t: number) => 0.82 + 0.18 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 1)
/**
 * Lights-on is an event inside the flip, not a fade: each room throws its switch at its own haunt, so a seek from
 * 8 pm to 9 pm wakes the house room by room. `ph` is the room's hash.
 */
export const lampThreshold = (ph: number) => 0.22 + 0.38 * ph
/**
 * The host's flip (the sky button in stage 2's pill), in seconds: long enough that haunt crosses the lamp
 * thresholds over about 0.7 s, so the rooms catch one by one instead of all at once.
 */
export const FLIP_S = 2.8
/** the first 0.4 s after a switch is thrown: on, two quick stutters, then steady (a fluorescent catching) */
export const switchOn = (dt: number) => {
  if (dt < 0 || dt >= 0.3) return 1
  if (dt < 0.07) return 1
  if (dt < 0.12) return 0.18
  if (dt < 0.2) return 1
  if (dt < 0.24) return 0.4
  return 1
}

/**
 * What the live game's twist does to the house this frame. TwistDriver (TwistFx.tsx) writes it at priority -2,
 * right after EnvDriver; the lamps, the light rig, the crowd and the ring read it. At rest every dial is 1 (or 0)
 * and nobody's cost changes.
 */
export const twistFx = {
  /** the twist's TwistFx kind while it shows (including its fade-out), else null */
  kind: null as null | 'blackout' | 'glow-only' | 'lights-out' | 'spotlight' | 'flash' | 'sync' | 'brew' | 'flicker',
  /** 0..1, eased: the twist fading in over the event's first second and out over its last */
  k: 0,
  /** the spot, plan metres, and how far out from it counts as at the game (squared) */
  x: 0,
  y: 0,
  r2: 0,
  /** the share of the crowd in on the game (a scavenger hunt moves nobody, so who hunts is a share, not a place) */
  share: 0,
  /** the spot in world space (ground height under it) */
  wx: 0,
  wy: 0,
  wz: 0,
  /** multiplier on the moon, sky and rim lights: below 1 the night goes darker, a flash pushes it over 1 */
  ambient: 1,
  /** multiplier on the outdoor lamps: path lights, the porch, the open door, string lights */
  yard: 1,
  /** multiplier on the game ring's own warm light */
  lamp: 1,
  /** multiplier on the house's room lamps and lit windows: a blackout turns the house down with the yard */
  rooms: 1,
  /** env.time when a dark twist landed: every lamp in the house dips once on that frame, like a power cut (powerDip) */
  cutAt: -10,
  /** 0..1: the ring's light retuned as the twist's own light (the spotlight's peach, the brew's green) */
  beam: 0,
  /** how far the lights-out twist has run, 0..1: rooms go dark one by one across it (see roomOut) */
  out: 0,
  /** flicker strength, 0..1 (see roomFlicker) */
  flicker: 0,
  /** guests at the game move to one beat, 0..1; `beat` is the shared phase in radians (frozen under reduced motion) */
  sync: 0,
  beat: 0,
  /** the flash pop, 0..1, decaying over ~120 ms */
  flash: 0,
  /** reduced motion: pulses, flashes and sway still; the darkness stays */
  still: false,
}

const fract = (x: number) => x - Math.floor(x)

/** a room's lamp under lights-out: each room throws its switch at its own point of the fade, like the flip in reverse */
export const roomOut = (ph: number) => (twistFx.out <= 0 ? 1 : 1 - smoothstep(0.08 + 0.6 * ph, 0.2 + 0.6 * ph, twistFx.out))

/** the one-beat dip every lamp shares when a dark twist lands, 0..1: hard off for 90 ms, back over 210 ms */
export const powerDip = () => {
  if (twistFx.still) return 0
  const dt = env.time - twistFx.cutAt
  if (dt < 0 || dt >= 0.3) return 0
  return dt < 0.09 ? 0.9 : 0.9 * (1 - (dt - 0.09) / 0.21)
}

/**
 * The flicker twist's shared power sag this frame, 0..1. Steady most of the time, then a burst in which the whole
 * house drops together: two or three hard dips of 60 to 120 ms, so the frame goes dark all at once instead of one
 * room at a time.
 */
export const powerSag = () => {
  const k = twistFx.flicker
  if (k <= 0 || twistFx.still) return 0
  const t = env.time
  const slot = Math.floor(t / 0.55)
  const burst = fract(Math.sin(slot * 12.9898 + 4.1) * 43758.5453)
  if (burst < 0.6) return 0
  const u = fract(t / 0.55) * 0.55
  const d1 = u > 0.03 && u < 0.09 + 0.06 * burst
  const d2 = u > 0.22 && u < 0.29 + 0.05 * fract(burst * 7.3)
  const d3 = burst > 0.8 && u > 0.41 && u < 0.5
  return d1 || d2 || d3 ? k : 0
}

/**
 * A lamp under the flicker twist (and the power-cut dip of any dark twist). The whole house shares the sag; between
 * dips one room in three stutters on its own pattern, so the house is never quite steady inside a burst.
 */
export const roomFlicker = (ph: number) => {
  const dip = powerDip()
  const k = twistFx.flicker
  if (k <= 0) return 1 - dip
  if (twistFx.still) return 1 - 0.45 * k
  const t = env.time
  const slot = Math.floor(t / 0.55)
  const burst = fract(Math.sin(slot * 12.9898 + 4.1) * 43758.5453)
  if (burst < 0.6) return (1 - 0.1 * k) * (1 - dip)
  const own = ph > 0.7 && lampFlicker(t * 5.3, ph + slot * 0.37, 0.95) < 0.8 ? 0.9 * k : 0
  return 1 - Math.max(0.94 * powerSag(), own, dip)
}

/** the crowning moment's timings and reach, in one place (see CrownFx.tsx) */
export const CROWN_HANG_S = 1.0
export const CROWN_ARC_S = 1.4
const CROWN_ARC_DEG = 8
/** a guest within this many metres of the winner raises a cup */
export const CROWN_RIPPLE_M = 4
/** how fast the ripple travels outward, metres per second */
export const CROWN_RIPPLE_MPS = 4
/** how long one guest's cup takes to go up, seconds */
export const CROWN_CUP_RISE_S = 0.25

export type CrownPhase = 'idle' | 'wait' | 'hang' | 'arc'

/**
 * The costume contest winner's moment. CrownDriver (CrownFx.tsx) writes it at priority -2; Crowd reads the phase and
 * the camera rig reads the arc. Render state only: the sim is never written to.
 */
export const crownFx = {
  phase: 'idle' as CrownPhase,
  /** seconds into the current phase (wall time, uncapped) */
  t: 0,
  /** 0..1 progress through the arc */
  arc: 0,
  /** reduced motion: hold still, no hang, no arc */
  still: false,
  /** the winner the moment belongs to, -1 when none */
  winnerId: -1,
}
exposeDev('__crown', crownFx)

/** the camera's azimuth offset in radians this frame: a sine hump over the arc, zero at both ends and under reduced motion */
export const crownArc = () => (crownFx.still || crownFx.phase !== 'arc' ? 0 : (CROWN_ARC_DEG * Math.PI) / 180 * Math.sin(Math.PI * crownFx.arc))

/** most rooms a storey can have for the trailer's lights-out */
export const TRAILER_ROOMS = 128

/**
 * The trailer's beats, written by TrailerBeats (priority -0.4, after the take's sim step). At rest the flash is 0 and
 * every lamp is 1, so nothing outside a take changes.
 */
export const trailerFx = {
  /** the lightning frame, 0..1: Post's grade turns the frame cold and bright */
  flash: 0,
  /** lights-out: each room's lamp, 0..1, by the room's index; `ids` maps a room id to it */
  lamp: new Float32Array(TRAILER_ROOMS).fill(1),
  ids: new Map<string, number>(),
  /** the house as a whole (a window with no room follows it) */
  house: 1,
  /** the party's outdoor lights (strings, path lights, the open door): out when the last guest has gone */
  yard: 1,
  /** the porch light, a little brighter once it is the only light left on */
  porch: 1,
}

/** a room's lamp under the trailer's lights-out, 1 at rest */
export const trailerLamp = (roomId: string | null | undefined) => {
  if (!roomId) return trailerFx.house
  const i = trailerFx.ids.get(roomId)
  return i === undefined ? trailerFx.house : trailerFx.lamp[i]
}
