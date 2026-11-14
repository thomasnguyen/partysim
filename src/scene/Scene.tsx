// The toy, generated entirely from the Layout in the store.
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { ArrivalDriver, arrivalClock } from './arrival'
import { CameraRig } from './CameraRig'
import { damp, easeInOutSine, env, FLIP_S, lerp } from './env'
import { Atmosphere } from './Atmosphere'
import { Features } from './Features'
import { Furniture } from './Furniture'
import { House } from './House'
import { Backdrop, Lighting, Stage } from './Lighting'
import { Animatronic } from './Animatronic'
import { Crowd } from './Crowd'
import { LastTake } from './LastTake'
import { GuestPick } from './GuestPick'
import { Heatmap } from './Heatmap'
import { EventStage } from './EventStage'
import { Drinks } from './Drinks'
import { FoodTables } from './FoodTable'
import { Yard } from './Yard'
import { PropsLayer } from './props/PropsLayer'
import { Post } from './Post'
import { Decor } from './decor/Decor'
import { YardProps } from './YardProps'
import { DjEar } from './DjEar'
import { ArrivalWave } from './ArrivalWave'
import { RsvpWalkIns } from './RsvpWalkIns'
import { updatePropMaterials } from './props/shared'
import { pumpkinStare } from '../trailer/timeline'
import { trailerTime } from '../trailer/store'
import { fileTexturesSettled } from './textures'
import { TwistDriver, TwistFx } from './TwistFx'
import { ScareFx } from './ScareFx'
import { TroubleFx } from './TroubleFx'
import { PaintFx } from './PaintFx'
import { CrownDriver } from './CrownFx'
import { TrailerBeats } from './TrailerBeats'
import { InkDriver, PlanInk } from './PlanInk'

/**
 * The host's flip in progress: haunt eased from where it was to the held sky over FLIP_S. `t` < 0 = no flip, the
 * damp follows the store. `hold` is the last skyHold seen, so a change starts a flip. Module state: nothing allocates
 * per frame.
 */
const flip = { from: 0, to: 0, t: -1, hold: null as 0 | 1 | null }

function EnvDriver() {
  const gl = useThree((s) => s.gl)
  useLayoutEffect(() => {
    // tone mapping is applied by the post chain (Post.tsx); the renderer only fills the HDR buffer
    gl.shadowMap.type = THREE.PCFShadowMap
  }, [gl])
  useFrame((_, dt) => {
    const s = useToy.getState()
    // a tap starts from wherever the light is, so a tap mid-flip turns it round without a jump; a cleared hold
    // hands back to the damp, which carries haunt to the clock's sky
    if (s.skyHold !== flip.hold) {
      flip.hold = s.skyHold
      flip.t = s.skyHold === null ? -1 : 0
      flip.from = env.haunt
      flip.to = s.skyHold ?? 0
    }
    const target = s.cinematic ? 1 : s.haunt
    if (s.cinematic || s.reducedMotion) flip.t = -1
    if (s.reducedMotion) env.haunt = target
    else if (flip.t >= 0) {
      flip.t += dt
      const u = Math.min(1, flip.t / FLIP_S)
      env.haunt = lerp(flip.from, flip.to, easeInOutSine(u))
      if (u >= 1) flip.t = -1
    } else env.haunt = damp(env.haunt, target, s.cinematic ? 2.2 : 7, dt)
    env.time += dt
    // reduced motion: the carved faces neither turn to the lens nor surge hot on the scare (that surge is a flash)
    updatePropMaterials(env.haunt, s.cinematic && !s.reducedMotion ? pumpkinStare(trailerTime()) : 0)
  }, -2)
  return null
}

/** the guest page draws the house but is no host: RSVP walk-ins play on the host's screen only (as CameraRig.tsx reads it) */
const GUEST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('invite') === '1'
const isTexture = (v: unknown): v is THREE.Texture => !!v && (v as THREE.Texture).isTexture === true

/**
 * Holds the house hidden (the clock at 0) until every shader is compiled and every texture uploaded, then
 * lets the arrival run. Without it the first frames stall ~450 ms on synchronous program links, and every
 * group that appears mid-arrival stalls again. Replays on every `arrival` bump (layout switch, plan apply):
 * a new room count changes the light count, which recompiles every lit shader.
 */
function ArrivalGate({ root }: { root: RefObject<THREE.Group | null> }) {
  const gl = useThree((s) => s.gl)
  const get = useThree((s) => s.get)
  const arrival = useToy((s) => s.arrival)
  const warm = useRef(0)
  useLayoutEffect(() => {
    const g = root.current
    if (!g) return
    let cancelled = false
    arrivalClock.ready = false
    // the post chain renders the scene into a float target: compile with one bound so the program keys
    // (linear output, no tone mapping) match what the composer will ask for
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType })
    const prev = gl.getRenderTarget()
    gl.setRenderTarget(rt)
    g.visible = true
    const { scene, camera } = get()
    const compiled = gl.compileAsync(scene, camera)
    g.visible = false
    gl.setRenderTarget(prev)
    const limit = new Promise((r) => setTimeout(r, 3000))
    void Promise.race([Promise.all([compiled, fileTexturesSettled()]), limit]).then(() => {
      rt.dispose()
      if (cancelled) return
      // upload every texture now, so no upload lands mid-arrival
      const seen = new Set<THREE.Texture>()
      g.traverse((o) => {
        const m = (o as THREE.Mesh).material
        if (!m) return
        for (const mat of Array.isArray(m) ? m : [m]) {
          const vals: unknown[] = Object.values(mat)
          const u = (mat as THREE.ShaderMaterial).uniforms
          if (u) for (const k in u) vals.push(u[k].value)
          for (const v of vals) if (isTexture(v) && !seen.has(v) && v.image) seen.add(v)
        }
      })
      for (const t of seen) gl.initTexture(t)
      // two frames at t = 0 with everything drawn at a tiny scale: shadow-depth programs warm here
      g.visible = true
      warm.current = 2
    })
    return () => {
      cancelled = true
    }
  }, [arrival, gl, get, root])
  useFrame(() => {
    if (warm.current > 0 && --warm.current === 0) {
      arrivalClock.ready = true
      window.__sceneReady = performance.now()
      window.dispatchEvent(new Event('hauntplan:scene-ready'))
    }
  })
  return null
}

export function Scene() {
  const layout = useToy((s) => s.layout)
  const root = useRef<THREE.Group>(null)
  return (
    <>
      <EnvDriver />
      <TwistDriver />
      <CrownDriver />
      <ArrivalDriver />
      <InkDriver layout={layout} />
      <Backdrop />
      <CameraRig layout={layout} />
      <DjEar />
      <PlanInk layout={layout} />
      <Lighting layout={layout} />
      {/* everything lit lives under the gate: a lit material drawn while new programs are linking blocks the
          frame until the whole queue finishes (the Stage's shadow catcher did, ~300 ms on a layout switch) */}
      <group ref={root} visible={false}>
        <Stage layout={layout} />
        <group key={layout.id}>
          <Yard layout={layout} />
          <House layout={layout} />
          <Features layout={layout} />
          <Furniture layout={layout} />
          <Atmosphere layout={layout} />
          <PropsLayer layout={layout} />
          <Drinks layout={layout} />
          <FoodTables layout={layout} />
          <Animatronic layout={layout} />
          <Decor layout={layout} />
          <YardProps layout={layout} />
          <ArrivalWave layout={layout} />
        </group>
        <Crowd />
        <LastTake />
        {!GUEST && <RsvpWalkIns layout={layout} />}
        <GuestPick />
        <Heatmap />
        <EventStage />
        <TwistFx />
        <ScareFx layout={layout} />
        <TroubleFx layout={layout} />
        <PaintFx layout={layout} />
        <TrailerBeats />
      </group>
      <ArrivalGate root={root} />
      <Post />
    </>
  )
}
