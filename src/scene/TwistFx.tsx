// What a game's twist does to the house while the game is live. TwistDriver sets the dials in env.twistFx (the
// lamps, the light rig, the crowd and the ring read them); TwistFx draws what only a twist has: glow sticks over
// guests, glow balls over the table, the spotlight cone, the photo flash, the brew. No lights: darkness is a dial on
// the existing rig and lamps, and every glow is one additive Points set or one mesh. Nothing draws when no twist is on.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { simFrame } from '../sim/host'
import { twistOf, type Twist, type TwistFx as FxKind } from '../sim/games'
import { eventSpotOf } from '../sim/places'
import { groundY } from '../sim/elevation'
import { MAX_GUESTS, S, type PartyEvent } from '../sim/types'
import { toWorld } from '../layout/derive'
import type { Layout, PlacedYardProp } from '../layout/types'
import type { PartyState } from '../state/store'
import { RING_R, findEvent } from './eventSpot'
import { clamp01, damp, easeInOutSine, env, lerp, powerSag, smoothstep, twistFx } from './env'
import { fileTexture, glowTexture } from './textures'
import bulbGlowUrl from '../assets/textures/bulb-glow.png'

/** seconds a twist takes to come up or go down */
const FADE_S = 1
/** party minutes at either end of the game over which the twist fades with the clock */
const FADE_MIN = 1
/** the sync twist's tempo: one hop per beat */
const BPM = 116

/**
 * Each kind at full strength. ambient: the moon, sky and rim lights. yard: outdoor lamps. rooms: the house's own
 * lamps and windows (a blackout turns the house down too, so the dark reads as the house's, not the lawn's). lamp:
 * the ring's own warm light. beam: the ring light retuned as the twist's light (spotlight peach, brew green, the
 * glow twists' pale green over the players).
 */
const DIALS: Record<FxKind, { ambient: number; yard: number; rooms: number; lamp: number; beam: number }> = {
  blackout: { ambient: 0.4, yard: 0.08, rooms: 0.4, lamp: 0, beam: 1 },
  'glow-only': { ambient: 0.5, yard: 0.25, rooms: 0.55, lamp: 0, beam: 1 },
  'lights-out': { ambient: 0.66, yard: 0.75, rooms: 1, lamp: 1, beam: 0 },
  spotlight: { ambient: 0.58, yard: 0.45, rooms: 0.72, lamp: 0, beam: 1 },
  flash: { ambient: 0.88, yard: 1, rooms: 1, lamp: 1, beam: 0 },
  sync: { ambient: 0.82, yard: 1, rooms: 1, lamp: 1, beam: 0 },
  brew: { ambient: 0.74, yard: 0.7, rooms: 1, lamp: 0, beam: 1 },
  flicker: { ambient: 0.92, yard: 1, rooms: 1, lamp: 1, beam: 0 },
}
/** the twists that land like a power cut: every lamp in the house dips once as the dark arrives */
const CUTS: Record<FxKind, boolean> = { blackout: true, 'glow-only': true, 'lights-out': true, spotlight: true, flash: false, sync: false, brew: false, flicker: false }

type Attraction = PartyState['attraction']
const drv = {
  id: null as string | null,
  kind: null as FxKind | null,
  raw: 0,
  events: null as readonly PartyEvent[] | null,
  layout: null as Layout | null,
  attraction: null as Attraction | null,
  yard: null as readonly PlacedYardProp[] | null,
  nextFlash: 0,
  flashAt: -10,
  /** the live event's twist, looked up once per (event, twist) rather than per frame */
  fxEvId: null as string | null,
  fxTwist: undefined as string | undefined,
  fx: undefined as Twist | undefined,
}

const fract = (x: number) => x - Math.floor(x)

/** Sets env.twistFx each frame from the live event's twist, then a power trip's dark over it. Mount right after
 *  EnvDriver (same priority, after it). */
export function TwistDriver() {
  useFrame((_, dt) => {
    twistFrame(dt)
    powerFrame(dt)
  }, -2)
  return null
}

/** the power trip (a trouble cue) at full strength: the house's lamps and windows nearly out, the yard's lamps and the
 *  moon's rig down with it (the whole circuit trips). Eased in fast, back slower; the house dips as it goes and returns. */
const POWER = { rooms: 0.1, ambient: 0.74, yard: 0.4, lamp: 0.35 }
const POWER_IN_S = 0.35
const POWER_OUT_S = 1.2
const pow = { on: false, raw: 0, rain: 0 }
/** rain (a trouble cue): the moon behind cloud and the yard a touch dimmer while it falls, eased in and out */
const RAIN = { ambient: 0.84, yard: 0.85 }
const RAIN_S = 1.6

function powerFrame(dt: number) {
  const s = useToy.getState()
  // the trailer's take carries the host's cues: a power trip in it goes dark there too
  const on = (s.cinematic || s.phase === 'live') && !!simFrame.world?.trouble.power
  if (on !== pow.on) {
    pow.on = on
    twistFx.cutAt = env.time
  }
  pow.raw = on ? Math.min(1, pow.raw + dt / POWER_IN_S) : Math.max(0, pow.raw - dt / POWER_OUT_S)
  const wet = !!simFrame.world?.trouble.rain
  pow.rain = wet ? Math.min(1, pow.rain + dt / RAIN_S) : Math.max(0, pow.rain - dt / RAIN_S)
  if (pow.rain > 0) {
    const r = easeInOutSine(pow.rain)
    twistFx.ambient *= lerp(1, RAIN.ambient, r)
    twistFx.yard *= lerp(1, RAIN.yard, r)
  }
  if (pow.raw <= 0) return
  const k = easeInOutSine(pow.raw)
  twistFx.rooms *= lerp(1, POWER.rooms, k)
  twistFx.yard *= lerp(1, POWER.yard, k)
  twistFx.lamp *= lerp(1, POWER.lamp, k)
  twistFx.ambient *= lerp(1, POWER.ambient, k)
}

function twistFrame(dt: number) {
  const s = useToy.getState()
  const { party, layout } = s
  const active = s.cinematic || s.phase !== 'live' ? null : (party.summary?.activeEvent ?? null)
  const ev = findEvent(party.events, active)
  if (ev ? ev.id !== drv.fxEvId || ev.twist !== drv.fxTwist : drv.fxEvId !== null) {
    drv.fxEvId = ev ? ev.id : null
    drv.fxTwist = ev?.twist
    drv.fx = ev ? twistOf(ev) : undefined
  }
  const fx = ev ? (drv.fx?.fx ?? null) : null
  const wantId = fx && ev ? ev.id : null

  // another twist (or none): fade the current one out first, then switch
  if ((wantId !== drv.id || fx !== drv.kind) && drv.raw <= 0.001) {
    drv.id = wantId
    drv.kind = fx
    drv.events = null
    drv.nextFlash = env.time + 0.5
  }
  const same = ev !== null && wantId !== null && wantId === drv.id && fx === drv.kind
  if (same && (drv.events !== party.events || drv.layout !== layout || drv.attraction !== party.attraction || drv.yard !== s.yardProps)) {
    drv.events = party.events
    drv.layout = layout
    drv.attraction = party.attraction
    drv.yard = s.yardProps
    const p = eventSpotOf(ev, layout, party.attraction, s.yardProps)
    twistFx.x = p.x
    twistFx.y = p.y
    const r = RING_R[ev.style] * 1.9
    twistFx.r2 = r * r
    twistFx.share = ev.share
    const [X, Z] = toWorld(layout, p.x, p.y)
    twistFx.wx = X
    twistFx.wz = Z
    twistFx.wy = groundY(layout, p.x, p.y)
  }
  // the clock fades it over the game's first and last minute; the real-time ramp covers a seek or a new pick
  const minute = simFrame.world?.minute ?? 0
  const target = same ? clamp01(Math.min(minute - ev.at, ev.at + ev.duration - minute) / FADE_MIN) : 0
  const step = dt / FADE_S
  const was = drv.raw
  drv.raw = drv.raw < target ? Math.min(target, drv.raw + step) : Math.max(target, drv.raw - step)
  // the dark lands like a power cut: on the frame a dark twist starts coming up, every lamp in the house dips once
  if (was <= 0 && drv.raw > 0 && drv.kind && CUTS[drv.kind]) twistFx.cutAt = env.time

  const still = s.reducedMotion
  twistFx.still = still
  const kind = drv.raw > 0 ? drv.kind : null
  twistFx.kind = kind
  const k = easeInOutSine(drv.raw)
  twistFx.k = k
  if (!kind) {
    twistFx.ambient = 1
    twistFx.yard = 1
    twistFx.rooms = 1
    twistFx.lamp = 1
    twistFx.beam = 0
    twistFx.out = 0
    twistFx.flicker = 0
    twistFx.sync = 0
    twistFx.flash = 0
    return
  }
  const d = DIALS[kind]
  twistFx.yard = lerp(1, d.yard, k)
  twistFx.rooms = lerp(1, d.rooms, k)
  twistFx.lamp = lerp(1, d.lamp, k)
  twistFx.beam = d.beam * k
  twistFx.out = kind === 'lights-out' ? drv.raw : 0
  twistFx.flicker = kind === 'flicker' ? k : 0
  twistFx.sync = kind === 'sync' ? k : 0
  twistFx.beat = still ? 0 : env.time * Math.PI * (BPM / 60)
  // the flash: a pop every 3 to 5 s once the twist is up, 120 ms to fade
  if (kind === 'flash' && !still && drv.raw > 0.6 && env.time >= drv.nextFlash) {
    drv.flashAt = env.time
    drv.nextFlash = env.time + 3 + 2 * fract(Math.sin(env.time * 91.7) * 43758.5453)
  }
  twistFx.flash = kind === 'flash' && !still ? Math.exp(-(env.time - drv.flashAt) / 0.12) * k : 0
  // the yard lamps pulse on the sync beat; a flash lights the whole yard for a blink
  if (kind === 'sync' && !still) twistFx.yard *= 1 - 0.35 * k * (1 - Math.abs(Math.sin(twistFx.beat)))
  if (kind === 'flicker') twistFx.yard *= roomFlickerYard()
  twistFx.ambient = lerp(1, d.ambient, k) * (1 + 1.6 * twistFx.flash)
}

/** the outdoor lamps sag with the house's power, a touch gentler */
const roomFlickerYard = () => (twistFx.still ? 1 - 0.3 * twistFx.flicker : 1 - 0.7 * powerSag())

/* ---------------- the twist's own glows ---------------- */

/** one additive point sprite family for every twist glow: world-sized under any zoom (the camera is orthographic) */
const glowMat = new THREE.ShaderMaterial({
  uniforms: { uMap: { value: null as THREE.Texture | null }, uViewH: { value: 900 } },
  transparent: true,
  depthWrite: false,
  // a glow is seen through a pergola's slats and a tree's leaves: it is light, not an object
  depthTest: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uViewH;
    attribute vec4 aCol; attribute float aSize;
    varying vec4 vCol;
    void main() {
      vCol = aCol;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize * projectionMatrix[1][1] * 0.5 * uViewH;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying vec4 vCol;
    void main() {
      float t = texture2D(uMap, gl_PointCoord).a;
      // a defined core with a short halo (the bulb texture is soft; cubing it tightens the glow)
      float a = (t * t * t * 1.4 + t * t * 0.25) * vCol.a;
      // alpha 1 so the additive blend adds exactly this much light
      gl_FragColor = vec4(vCol.rgb * a, 1.0);
    }`,
})

/** the soft beam of the spotlight: bright at the floor, gone by the top, thin at its silhouette */
const beamMat = new THREE.ShaderMaterial({
  uniforms: { uA: { value: 0 } },
  transparent: true,
  depthWrite: false,
  // a shaft of light reads through a pergola's slats and over a roofline: it is air, not an object
  depthTest: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    varying float vY; varying float vFace;
    void main() {
      vY = position.y;
      vec3 n = normalize(normalMatrix * normal);
      vFace = abs(n.z);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform float uA; varying float vY; varying float vFace;
    void main() {
      float a = uA * (0.35 + 0.65 * clamp(1.0 - vY, 0.0, 1.0)) * smoothstep(1.0, 0.8, vY) * pow(clamp(vFace, 0.0, 1.0), 2.5) * 0.17;
      // --peach; alpha 1 so the additive blend adds exactly this much light
      gl_FragColor = vec4(vec3(1.0, 0.82, 0.66) * a, 1.0);
    }`,
})

/**
 * The twist's darkness: one screen quad, deep indigo at an alpha that pools around the spot (near, out to r0
 * metres) and thins with distance (far, from r1). The spotlight cuts a lit hole of `hole` metres. Drawn after the
 * house, its lamps and halos (renderOrder 5) and before the twist's own glows, so the glows stay bright. As a twist
 * comes up the pool's radii start far outside the frame and close in on the spot, so the night visibly travels to
 * the game instead of cross-fading; the fade-out rolls it back out.
 */
const DARK: Record<FxKind, { near: number; far: number; r0: number; r1: number; hole: number }> = {
  blackout: { near: 0.56, far: 0.38, r0: 3.5, r1: 10, hole: 0 },
  'glow-only': { near: 0.62, far: 0.32, r0: 3.5, r1: 10, hole: 0 },
  'lights-out': { near: 0.36, far: 0.18, r0: 5, r1: 12, hole: 0 },
  spotlight: { near: 0.62, far: 0.42, r0: 3, r1: 10, hole: 1.5 },
  flash: { near: 0.14, far: 0.08, r0: 3, r1: 10, hole: 0 },
  sync: { near: 0.42, far: 0.2, r0: 3, r1: 10, hole: 0 },
  brew: { near: 0.3, far: 0.12, r0: 3, r1: 9, hole: 0 },
  flicker: { near: 0, far: 0, r0: 3, r1: 10, hole: 0 },
}

const darkMat = new THREE.ShaderMaterial({
  uniforms: {
    uCenter: { value: new THREE.Vector2() },
    /** NDC-y units per metre at the spot's depth (orthographic: the same everywhere) */
    uPerM: { value: 0.1 },
    uAspect: { value: 1.6 },
    /** how flat a ground circle looks from this camera (sin of its pitch) */
    uSquash: { value: 0.6 },
    uNear: { value: 0 },
    uFar: { value: 0 },
    uR0: { value: 3 },
    uR1: { value: 10 },
    uHole: { value: 0 },
  },
  transparent: true,
  depthTest: false,
  depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec2 vNdc;
    void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform vec2 uCenter; uniform float uPerM; uniform float uAspect; uniform float uSquash;
    uniform float uNear; uniform float uFar; uniform float uR0; uniform float uR1; uniform float uHole;
    varying vec2 vNdc;
    void main() {
      vec2 q = vNdc - uCenter;
      q.x *= uAspect;
      q.y /= uSquash;
      float m = length(q) / uPerM;
      float a = mix(uNear, uFar, smoothstep(uR0, uR1, m));
      if (uHole > 0.0) a *= smoothstep(uHole * 0.8, uHole * 1.25, m);
      // --plum-deep's night cousin: the dark is indigo, never black
      gl_FragColor = vec4(0.012, 0.008, 0.03, a);
    }`,
})

/** how far outside the frame the darkness starts before it closes in on the spot, metres */
const TRAVEL_M = 26

const PALE_GREEN: [number, number, number] = [0.5, 1.0, 0.46]
const PEACH: [number, number, number] = [1.0, 0.85, 0.7]
const BREW: [number, number, number] = [0.42, 0.78, 0.2]
/** --cream: the beat light over a dancer's head */
const CREAM: [number, number, number] = [1.0, 0.9, 0.8]

const BALLS = 5
const BALL_TRAIL = 3
const BUBBLES = 22
const STICK_TRAIL = 3

function makePoints(n: number) {
  const g = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)
  const col = new THREE.BufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage)
  const size = new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)
  g.setAttribute('position', pos)
  g.setAttribute('aCol', col)
  g.setAttribute('aSize', size)
  g.setDrawRange(0, 0)
  return { g, pos: pos.array as Float32Array, col: col.array as Float32Array, size: size.array as Float32Array, attrs: [pos, col, size] }
}
type Pts = ReturnType<typeof makePoints>

function put(p: Pts, i: number, x: number, y: number, z: number, c: readonly [number, number, number], hot: number, a: number, s: number) {
  p.pos[i * 3] = x
  p.pos[i * 3 + 1] = y
  p.pos[i * 3 + 2] = z
  p.col[i * 4] = c[0] * hot
  p.col[i * 4 + 1] = c[1] * hot
  p.col[i * 4 + 2] = c[2] * hot
  p.col[i * 4 + 3] = a
  p.size[i] = s
}
function flush(p: Pts, n: number) {
  p.g.setDrawRange(0, n)
  for (const a of p.attrs) a.needsUpdate = true
}

/** a glow ball lobbed back and forth across the table, criss-crossing the others; low and wide, under the tag */
function ballAt(b: number, t: number, out: THREE.Vector3) {
  const per = 1.6 + 0.33 * b
  const v = t / per + b * 0.37
  const u = fract(v)
  const dir = (Math.floor(v) & 1) === 0 ? 1 : -1
  const ang = b * 1.31 + 0.4
  const s = lerp(-1.3, 1.3, u) * dir
  out.set(twistFx.wx + Math.cos(ang) * s, twistFx.wy + 0.75 + 0.45 * Math.sin(Math.PI * u), twistFx.wz + Math.sin(ang) * s)
}

const v3 = new THREE.Vector3()

export function TwistFx() {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const parts = useMemo(() => {
    const sticks = makePoints(MAX_GUESTS * STICK_TRAIL)
    const balls = makePoints(BALLS * BALL_TRAIL)
    const bubbles = makePoints(BUBBLES)
    // a beam from a small lamp overhead (top radius 0.14 of the floor's), open at both ends
    const cone = new THREE.CylinderGeometry(0.1, 1, 1, 40, 1, true).translate(0, 0.5, 0)
    const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2)
    const discMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const pop = new THREE.PlaneGeometry(1, 1)
    const popMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: new THREE.Color(2.6, 2.4, 2.15), transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false })
    const screen = new THREE.PlaneGeometry(2, 2)
    return { sticks, balls, bubbles, cone, disc, discMat, pop, popMat, screen }
  }, [])
  useLayoutEffect(() => {
    glowMat.uniforms.uMap.value ??= fileTexture(bulbGlowUrl)
    return () => {
      for (const p of [parts.sticks, parts.balls, parts.bubbles]) p.g.dispose()
      parts.cone.dispose()
      parts.disc.dispose()
      parts.discMat.dispose()
      parts.pop.dispose()
      parts.popMat.dispose()
      parts.screen.dispose()
    }
  }, [parts])

  const sticksRef = useRef<THREE.Points>(null)
  const ballsRef = useRef<THREE.Points>(null)
  const bubblesRef = useRef<THREE.Points>(null)
  const beamRef = useRef<THREE.Mesh>(null)
  const discRef = useRef<THREE.Mesh>(null)
  const popRef = useRef<THREE.Mesh>(null)
  const darkRef = useRef<THREE.Mesh>(null)

  // the trail behind each stick: two lagging copies of the head, per slot; `seen` snaps a slot that just joined
  const trail = useMemo(() => ({ a: new Float32Array(MAX_GUESTS * 3), b: new Float32Array(MAX_GUESTS * 3), id: new Int32Array(MAX_GUESTS).fill(-1) }), [])
  const on = useRef(false)

  useFrame((_, dt) => {
    const sticks = sticksRef.current, balls = ballsRef.current, bubbles = bubblesRef.current
    const beam = beamRef.current, disc = discRef.current, pop = popRef.current, dark = darkRef.current
    if (!sticks || !balls || !bubbles || !beam || !disc || !pop || !dark) return
    const kind = twistFx.kind
    const k = twistFx.k
    if (!kind || k <= 0.002) {
      if (on.current) {
        on.current = false
        sticks.visible = balls.visible = bubbles.visible = beam.visible = disc.visible = pop.visible = dark.visible = false
        trail.id.fill(-1)
      }
      return
    }
    on.current = true
    glowMat.uniforms.uViewH.value = gl.domElement.height
    const still = twistFx.still
    const t = still ? 7 : env.time
    const { wx, wy, wz } = twistFx

    // the darkness, centred on the spot (lights-out: on the house)
    const dk = DARK[kind]
    dark.visible = dk.near > 0 || kind === 'flicker'
    if (dark.visible) {
      const u = darkMat.uniforms
      const w = simFrame.world
      if (kind === 'lights-out' && w) v3.set(0, 0.4, 0)
      else v3.set(wx, wy + 0.4, wz)
      v3.project(camera)
      u.uCenter.value.set(v3.x, v3.y)
      u.uPerM.value = camera.projectionMatrix.elements[5]
      u.uAspect.value = gl.domElement.width / Math.max(1, gl.domElement.height)
      camera.getWorldDirection(v3)
      u.uSquash.value = Math.max(0.2, Math.abs(v3.y))
      // the flicker's darkness is the power dipping: the whole night sags with each stutter
      const sag = kind === 'flicker' ? 0.32 * (1 - twistFx.yard) : 0
      // sync: the dark lifts a little on every beat, a club light the whole yard can see even when the dancers are hidden
      const lift = kind === 'sync' ? 1 - 0.75 * Math.abs(Math.sin(twistFx.beat)) : 1
      // a twist fired at dusk lays no indigo over a lit sky: the dark is the night's
      const night = smoothstep(0.3, 0.8, env.haunt)
      u.uNear.value = (dk.near * k * lift + sag) * night
      u.uFar.value = (dk.far * k * lift + sag) * night
      // the pool starts wide and closes in on the spot as the twist comes up (reduced motion: already there)
      const travel = still ? 0 : TRAVEL_M * (1 - k) ** 1.6
      u.uR0.value = dk.r0 + travel
      u.uR1.value = dk.r1 + travel
      u.uHole.value = dk.hole * (still ? 1 : 1 + 0.035 * Math.sin(env.time * 1.15))
    }

    // glow sticks: every guest at the game (glow-only), the hunters inside the dark house (lights-out), or a beat
    // light over each dancer's head (sync), so the beat reads through the pergola's slats
    const wantSticks = kind === 'glow-only' || kind === 'lights-out' || kind === 'sync'
    sticks.visible = wantSticks
    const world = simFrame.world
    if (wantSticks && world) {
      const g = world.guests
      const layout = world.layout
      const hx = layout.width / 2, hz = layout.depth / 2
      const alpha = simFrame.alpha
      const dancing = kind === 'glow-only'
      const beat = kind === 'sync'
      const pulse = Math.abs(Math.sin(twistFx.beat)) ** 6
      const P = parts.sticks
      let n = 0
      for (let i = 0; i < g.count; i++) {
        const st = g.state[i]
        if (st === S.arriving) continue
        const px = g.px[i] + (g.x[i] - g.px[i]) * alpha
        const py = g.py[i] + (g.y[i] - g.py[i]) * alpha
        if (dancing || beat) {
          // the players: the guests standing at the ring, as Crowd reads them
          const dx = px - twistFx.x, dy = py - twistFx.y
          if (st !== S.socializing || dx * dx + dy * dy > twistFx.r2) {
            trail.id[i] = -1
            continue
          }
          if (beat) {
            put(P, n++, px - hx, groundY(layout, px, py) + 1.45, py - hz, CREAM, 1.6, k * pulse, 0.9)
            continue
          }
        } else if (fract(g.id[i] * 0.618034 + 0.31) >= twistFx.share || px < 0 || px > layout.width || py < 0 || py > layout.depth) {
          // the hunters: the same share of the crowd the sim lets in on the hunt, and only once they are inside the
          // dark house, where the stick tells the story
          trail.id[i] = -1
          continue
        }
        // the hand: dancers hold it high and draw circles; hunters hold it out in front, bobbing with the step
        const ph = g.id[i] * 1.37
        const yaw = g.yaw[i]
        const lx = dancing ? 0.3 + 0.16 * Math.cos(t * 5.2 + ph) : 0.24
        const ly = dancing ? 1.2 + 0.24 * Math.sin(t * 5.2 + ph) : 0.66 + 0.04 * Math.sin(t * 6 + ph)
        const lz = dancing ? 0.1 : 0.32
        const cy = Math.cos(yaw), sy = Math.sin(yaw)
        const x = px - hx + lx * cy + lz * sy
        const y = groundY(layout, px, py) + ly
        const z = py - hz - lx * sy + lz * cy
        const j = i * 3
        if (trail.id[i] !== g.id[i]) {
          trail.id[i] = g.id[i]
          trail.a[j] = trail.b[j] = x
          trail.a[j + 1] = trail.b[j + 1] = y
          trail.a[j + 2] = trail.b[j + 2] = z
        } else {
          trail.a[j] = damp(trail.a[j], x, 16, dt)
          trail.a[j + 1] = damp(trail.a[j + 1], y, 16, dt)
          trail.a[j + 2] = damp(trail.a[j + 2], z, 16, dt)
          trail.b[j] = damp(trail.b[j], trail.a[j], 16, dt)
          trail.b[j + 1] = damp(trail.b[j + 1], trail.a[j + 1], 16, dt)
          trail.b[j + 2] = damp(trail.b[j + 2], trail.a[j + 2], 16, dt)
        }
        const sz = dancing ? 0.6 : 0.8
        put(P, n++, x, y, z, PALE_GREEN, 2.2, k, sz)
        put(P, n++, trail.a[j], trail.a[j + 1], trail.a[j + 2], PALE_GREEN, 1.2, 0.6 * k, sz * 0.8)
        put(P, n++, trail.b[j], trail.b[j + 1], trail.b[j + 2], PALE_GREEN, 0.7, 0.35 * k, sz * 0.62)
      }
      flush(P, n)
    }

    // blackout: glow balls lobbed over the table, each with a short comet tail
    balls.visible = kind === 'blackout'
    if (balls.visible) {
      const P = parts.balls
      let n = 0
      for (let b = 0; b < BALLS; b++) {
        for (let tr = 0; tr < BALL_TRAIL; tr++) {
          ballAt(b, t - tr * 0.055, v3)
          put(P, n++, v3.x, v3.y, v3.z, PALE_GREEN, tr === 0 ? 2.4 : 1.1, k * (1 - tr * 0.3), 0.74 - tr * 0.16)
        }
      }
      flush(P, n)
    }

    // spotlight and brew share the floor disc; the spotlight adds the cone
    const breath = still ? 1 : 1 + 0.035 * Math.sin(t * 1.15)
    beam.visible = kind === 'spotlight'
    disc.visible = kind === 'spotlight' || kind === 'brew'
    if (beam.visible) {
      const R = 1.05 * breath
      beam.position.set(wx, wy + 0.02, wz)
      beam.scale.set(R, 5.4, R)
      beamMat.uniforms.uA.value = k * (still ? 1 : 0.92 + 0.08 * Math.sin(t * 1.15))
    }
    if (disc.visible) {
      const brew = kind === 'brew'
      const r = brew ? 1.75 * (still ? 1 : 1 + 0.05 * Math.sin(t * 0.7)) : 1.3 * breath
      disc.position.set(wx, wy + 0.035, wz)
      disc.scale.set(r, 1, r)
      disc.rotation.y = brew && !still ? t * 0.2 : 0
      const c = brew ? BREW : PEACH
      const hot = brew ? 1.25 : 1.1
      parts.discMat.color.setRGB(c[0] * hot, c[1] * hot, c[2] * hot)
      parts.discMat.opacity = k * (brew ? 0.9 : 0.95)
    }

    // brew: slow bubbles rising out of the pot
    bubbles.visible = kind === 'brew'
    if (bubbles.visible) {
      const P = parts.bubbles
      for (let b = 0; b < BUBBLES; b++) {
        const h = fract(b * 0.618034 + 0.13)
        const life = fract(t * (0.15 + 0.08 * h) + h * 3.1)
        const a = h * Math.PI * 2 + b
        const rad = 0.25 + 0.75 * fract(h * 7.3)
        const wob = 0.07 * Math.sin(t * 1.8 + b * 2.1)
        put(P, b, wx + Math.cos(a) * rad + wob, wy + 0.15 + life * 1.9, wz + Math.sin(a) * rad, PALE_GREEN, 1.2, k * Math.sin(Math.PI * life), 0.3 + 0.22 * h)
      }
      flush(P, BUBBLES)
    }

    // flash: a white-peach pop at the spot, facing the camera
    const f = twistFx.flash
    pop.visible = kind === 'flash' && f > 0.01
    if (pop.visible) {
      pop.position.set(wx, wy + 1.35, wz)
      pop.quaternion.copy(camera.quaternion)
      pop.scale.setScalar(3 + 4.5 * f)
      parts.popMat.opacity = f
    }
  })

  return (
    <>
      <points ref={sticksRef} geometry={parts.sticks.g} material={glowMat} visible={false} renderOrder={6} frustumCulled={false} raycast={() => null} />
      <points ref={ballsRef} geometry={parts.balls.g} material={glowMat} visible={false} renderOrder={6} frustumCulled={false} raycast={() => null} />
      <points ref={bubblesRef} geometry={parts.bubbles.g} material={glowMat} visible={false} renderOrder={6} frustumCulled={false} raycast={() => null} />
      <mesh ref={darkRef} geometry={parts.screen} material={darkMat} visible={false} renderOrder={5} frustumCulled={false} raycast={() => null} />
      <mesh ref={beamRef} geometry={parts.cone} material={beamMat} visible={false} renderOrder={6} frustumCulled={false} raycast={() => null} />
      <mesh ref={discRef} geometry={parts.disc} material={parts.discMat} visible={false} renderOrder={6} frustumCulled={false} raycast={() => null} />
      <mesh ref={popRef} geometry={parts.pop} material={parts.popMat} visible={false} renderOrder={7} frustumCulled={false} raycast={() => null} />
    </>
  )
}
