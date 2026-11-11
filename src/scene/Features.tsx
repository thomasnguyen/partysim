// Front door portal, steps, shrubs, chimney, porch light. Positions come from layout features/openings.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import type { Feature, Layout } from '../layout/types'
import { WALL_DEFAULTS } from '../layout/types'
import { courtStepsOf, frontDoor, openingPoint, toWorld } from '../layout/derive'
import { STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { arrivalK, GROUND, useArrival, WALLS, WAVE, waveAt } from './arrival'
import { wallSpan } from './buildHouse'
import { frontDoorSpot } from './doorSpot'
import { env, lerp, smoothstep, trailerFx, twistFx } from './env'
import { bevelPrism, merge, rect, roundedRect } from './geometry'
import { mats } from './materials'
import { glowTexture, puffTexture, wedgeTexture } from './textures'
import { BACK_TIERS, FLOOR_Y, FRONT_TIERS, GROUND_Y, STAGE_Y, stepTopY } from '../layout/heights'
import { hash01 } from '../sim/rng'
import { SWING_MS, useDoor, type DoorPhase } from '../state/door'
import { useToy } from '../state/store'

/** the leaf's angle on its hinge: ajar on the host, swung open after a guest's tap */
const AJAR = 0.62
const OPEN_ANGLE = 1.9
function leafAngle(phase: DoorPhase, openedAt: number): number {
  if (phase === 'closed') return AJAR
  if (phase === 'open') return OPEN_ANGLE
  const t = Math.min(1, (performance.now() - openedAt) / SWING_MS)
  return AJAR + (OPEN_ANGLE - AJAR) * (1 - (1 - t) * (1 - t) * (1 - t))
}

const outlineShape = (pts: [number, number][]) => {
  const s = new THREE.Shape()
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)))
  s.closePath()
  return s
}

/** angle on the wreath, size */
const WREATH_BERRIES: [number, number][] = [[0.5, 0.045], [2.2, 0.04], [3.5, 0.05], [4.6, 0.038], [5.6, 0.042]]

const glowDay = new THREE.Color('#5b2f2c')
const glowNight = new THREE.Color('#ffa63f')

export function FrontDoor({ layout }: { layout: Layout }) {
  const root = useRef<THREE.Group>(null)
  // the portal is part of the house body: it rises with the walls
  useArrival(root, 'rise', WALLS.at + 0.12, WALLS.end - WALLS.at - 0.12)
  const spot = useRef<THREE.SpotLight>(null)
  // the leaf swings only when a guest taps it (state/door.ts); on the host it stays ajar
  const leaf = useRef<THREE.Group>(null)
  useFrame(() => {
    if (leaf.current) leaf.current.rotation.y = leafAngle(useDoor.getState().phase, useDoor.getState().openedAt)
  })

  const door = useMemo(() => {
    const d = frontDoor(layout)
    const spot = frontDoorSpot(layout)
    if (!d || !spot) return null
    const { w0, w1 } = wallSpan(d.wall)
    const depth = w1 - w0 + 0.16
    const h = d.opening.height ?? WALL_DEFAULTS.doorHeight
    const ih = d.opening.width / 2 + 0.03
    const hw = ih + 0.34
    const jamb = h - 0.12
    const top = h + 0.26
    const shoulder = h + 0.3
    const peak = shoulder + 0.52

    const portalShape = outlineShape([
      [-hw, 0], [-ih, 0], [-ih, jamb], [0, top], [ih, jamb], [ih, 0], [hw, 0], [hw, shoulder], [0, peak], [-hw, shoulder],
    ])
    const portal = new THREE.ExtrudeGeometry(portalShape, {
      depth,
      bevelEnabled: true,
      bevelThickness: 0.07,
      bevelSize: 0.07,
      bevelSegments: 2,
      steps: 1,
    })
    portal.translate(0, 0, -depth / 2)

    const ih2 = ih - 0.075
    const frame = new THREE.ExtrudeGeometry(
      outlineShape([
        [-ih, 0], [-ih2, 0], [-ih2, jamb - 0.03], [0, top - 0.09], [ih2, jamb - 0.03], [ih2, 0], [ih, 0], [ih, jamb], [0, top], [-ih, jamb],
      ]),
      { depth: depth + 0.05, bevelEnabled: false },
    )
    frame.translate(0, 0, -depth / 2 - 0.025)

    const backing = new THREE.ShapeGeometry(outlineShape([[-ih, 0], [ih, 0], [ih, jamb], [0, top], [-ih, jamb]]))
    return {
      x: spot.x, z: spot.z, yaw: spot.yaw, depth, ih2, jamb, h,
      portal, frame, backing,
    }
  }, [layout])

  const backMat = useMemo(() => new THREE.MeshBasicMaterial({ color: glowDay, toneMapped: false }), [])
  const wedgeMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: wedgeTexture(),
        color: '#ff8e36',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#ff9a3c',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  const target = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    // a twist that darkens the yard closes the door's light down with it
    const k = smoothstep(0.05, 0.75, env.haunt) * twistFx.yard * trailerFx.yard
    backMat.color.copy(glowDay).lerp(glowNight, k)
    wedgeMat.opacity = k * 0.7
    haloMat.opacity = k * 0.5
    if (spot.current) spot.current.intensity = k * 19
    // the leaf catches the light it is holding back
    mats.doorWood.emissiveIntensity = k * 0.42
  })

  if (!door) return null
  const W = door.ih2 * 2 - 0.02
  const H = door.jamb - 0.04
  return (
    <group ref={root} position={[door.x, 0, door.z]} rotation={[0, door.yaw, 0]}>
      <mesh geometry={door.portal} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={door.frame} material={mats.doorWood} castShadow />
      <mesh geometry={door.backing} material={backMat} position={[0, 0.01, -door.depth / 2 + 0.03]} raycast={() => null} />

      {/* leaf: hinged on the camera side, swung outward so the gap leaks light */}
      <group ref={leaf} position={[door.ih2, FLOOR_Y, door.depth / 2 + 0.01]} rotation={[0, AJAR, 0]}>
        <RoundedBox args={[W, H, 0.1]} radius={0.035} smoothness={2} position={[-W / 2, H / 2, 0]} material={mats.doorWood} castShadow receiveShadow />
        <RoundedBox args={[W * 0.62, H * 0.3, 0.03]} radius={0.012} smoothness={1} position={[-W / 2, H * 0.7, 0.05]} material={mats.clayDark} />
        <RoundedBox args={[W * 0.62, H * 0.3, 0.03]} radius={0.012} smoothness={1} position={[-W / 2, H * 0.3, 0.05]} material={mats.clayDark} />
        <mesh position={[-W + 0.11, H * 0.48, 0.09]} material={mats.knob} castShadow>
          <sphereGeometry args={[0.055, 10, 8]} />
        </mesh>
        {/* an autumn-leaf wreath on the upper panel: the one hand-hung thing on the house */}
        <group position={[-W / 2, H * 0.7, 0.075]}>
          <mesh material={mats.apricotDeep} castShadow>
            <torusGeometry args={[0.17, 0.055, 5, 11]} />
          </mesh>
          {WREATH_BERRIES.map(([a, r], i) => (
            <mesh key={i} position={[Math.cos(a) * 0.17, Math.sin(a) * 0.17, 0.045]} material={i % 2 ? mats.trim : mats.cream}>
              <icosahedronGeometry args={[r, 0]} />
            </mesh>
          ))}
        </group>
      </group>

      {/* the wedge of light on the steps */}
      <mesh position={[-0.1, -0.13, door.depth / 2 + 0.92]} rotation={[-Math.PI / 2 + 0.25, 0, 0]} material={wedgeMat} raycast={() => null}>
        <planeGeometry args={[1.9, 1.85]} />
      </mesh>
      <mesh position={[0, door.h * 0.55, door.depth / 2 + 0.12]} material={haloMat} raycast={() => null}>
        <planeGeometry args={[2.6, 2.8]} />
      </mesh>
      <primitive object={target} position={[-0.2, -0.5, 2.4]} />
      <spotLight
        ref={spot}
        position={[-0.05, 1.5, door.depth / 2 - 0.1]}
        target={target}
        color="#ff9440"
        intensity={0}
        angle={0.62}
        penumbra={0.85}
        distance={6}
        decay={1.6}
      />
    </group>
  )
}

/**
 * Steps run from the house edge out across the sim's ramp (STEPS_DEPTH deep, STEPS_HALF_W each side), so a
 * guest's feet stay on the treads. `tiers` is how many treads the same depth is divided into.
 */
function Steps({ x, side, layout, tiers, half = STEPS_HALF_W }: { x: number; side: 'front' | 'back'; layout: Layout; tiers: number; half?: number }) {
  const [X] = toWorld(layout, x, 0)
  const Z = side === 'front' ? layout.depth / 2 : -layout.depth / 2
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'lift', GROUND.at, GROUND.dur, GROUND_Y)
  const geos = useMemo(() => {
    const out: THREE.BufferGeometry[] = []
    for (let i = 0; i < tiers; i++) {
      const u = (i + 1) / tiers
      const depth = STEPS_DEPTH * u + 0.14
      const w = half * 2 + 0.1 + (i * 0.6) / Math.max(1, tiers - 1)
      const top = stepTopY(i, tiers)
      out.push(bevelPrism(roundedRect(0, depth / 2 - 0.14, w, depth, i === tiers - 1 ? 0.22 : 0.1, 2), { y0: STAGE_Y, top, bevel: 0.035 }))
    }
    return out
  }, [tiers, half])
  return (
    <group ref={ref} position={[X, 0, Z]} rotation={[0, side === 'front' ? 0 : Math.PI, 0]}>
      {geos.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.step} castShadow receiveShadow />
      ))}
    </group>
  )
}

function Shrub({ f, layout, index }: { f: Feature; layout: Layout; index: number }) {
  const [sx, Z] = toWorld(layout, f.x, f.y)
  // nudge away from the steps so the shrub frames the entrance rather than covering it
  const steps = layout.features.find((o) => o.kind === 'steps')
  const X = steps ? sx + Math.sign(f.x - steps.x) * 0.42 : sx
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'pop', waveAt(layout, X, Z) + index * 0.01, WAVE.dur)
  const { geo, r } = useMemo(() => {
    const h = hash01(`${f.x},${f.y}`)
    const r = 0.46 + h * 0.14
    const base = new THREE.IcosahedronGeometry(1, 1)
    const p = base.attributes.position
    for (let i = 0; i < p.count; i++) {
      const j = 0.9 + 0.2 * hash01(`${p.getX(i).toFixed(3)}|${p.getY(i).toFixed(3)}|${p.getZ(i).toFixed(3)}|${h}`)
      p.setXYZ(i, p.getX(i) * j, p.getY(i) * j, p.getZ(i) * j)
    }
    base.computeVertexNormals()
    return { geo: base, r }
  }, [f.x, f.y])
  return (
    <group ref={ref} position={[X, STAGE_Y + r * 0.8, Z]}>
      <mesh geometry={geo} material={mats.shrub} scale={[r, r * 1.08, r]} castShadow receiveShadow />
    </group>
  )
}

const SMOKE_N = 7
/**
 * Chimney smoke: a few soft puffs that leave the flue, swell, lean with the wind and thin out. All motion is in
 * the vertex shader from one clock, so it costs one draw call and nothing per frame on the CPU.
 */
const smokeMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uMap: { value: null as THREE.Texture | null }, uViewH: { value: 900 }, uTint: { value: new THREE.Color() }, uAlpha: { value: 0 } },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uViewH;
    attribute float aSeed; varying float vA;
    void main() {
      float life = fract(uTime * 0.085 + aSeed);
      vec3 p = position;
      p.y += life * 1.5;
      p.x += life * life * 0.9 + sin(uTime * 0.6 + aSeed * 30.0) * 0.07 * life;
      p.z += -life * life * 0.3 + cos(uTime * 0.5 + aSeed * 17.0) * 0.06 * life;
      vA = smoothstep(0.0, 0.12, life) * (1.0 - smoothstep(0.45, 1.0, life));
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      gl_PointSize = (0.26 + 0.6 * life) * projectionMatrix[1][1] * 0.5 * uViewH;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; uniform vec3 uTint; uniform float uAlpha; varying float vA;
    void main() {
      vec2 d = (gl_PointCoord - 0.5) * 2.0;
      float a = texture2D(uMap, gl_PointCoord).a * clamp(1.0 - dot(d, d), 0.0, 1.0) * vA * uAlpha;
      gl_FragColor = vec4(uTint, a);
      #include <colorspace_fragment>
    }`,
})
const smokeDay = new THREE.Color('#ffe3cf')
const smokeNight = new THREE.Color('#b9a9e6')
const smokeGeo = (() => {
  const g = new THREE.BufferGeometry()
  const pos = new Float32Array(SMOKE_N * 3)
  const seed = new Float32Array(SMOKE_N)
  for (let i = 0; i < SMOKE_N; i++) {
    pos.set([(hash01(`sx${i}`) - 0.5) * 0.12, 3.72, (hash01(`sz${i}`) - 0.5) * 0.08], i * 3)
    seed[i] = i / SMOKE_N + hash01(`ss${i}`) * 0.06
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 4.5, 0), 4)
  return g
})()

function ChimneySmoke() {
  const gl = useThree((s) => s.gl)
  useFrame(() => {
    const u = smokeMat.uniforms
    u.uMap.value ??= puffTexture()
    // reduced motion holds the plume where it is: still there, not moving
    u.uTime.value = useToy.getState().reducedMotion ? 12 : env.time
    u.uViewH.value = gl.domElement.height
    u.uTint.value.copy(smokeDay).lerp(smokeNight, smoothstep(0.2, 0.9, env.haunt))
    u.uAlpha.value = lerp(0.5, 0.4, env.haunt) * arrivalK(WALLS.end, 0.6)
  })
  return <points geometry={smokeGeo} material={smokeMat} renderOrder={5} frustumCulled={false} raycast={() => null} />
}

function Chimney({ f, layout }: { f: Feature; layout: Layout }) {
  const [X, Z] = toWorld(layout, f.x, f.y)
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'rise', WALLS.at + 0.18, WALLS.end - WALLS.at - 0.18)
  const geos = useMemo(
    () => ({
      stack: bevelPrism(rect(0, 0, 1.0, 0.82), { y0: 0, top: WALL_DEFAULTS.height, bevel: 0.05 }),
      taper: bevelPrism(rect(0, 0, 1.0, 0.82), { y0: 2.45, top: 3.3, bevel: 0.82, insets: [0.17, 0.26, 0.17, 0.26], softBand: false }),
      flue: bevelPrism(rect(0, 0, 0.5, 0.32), { y0: 3.28, top: 3.56, bevel: 0.02 }),
      cap: bevelPrism(rect(0, 0, 0.66, 0.46), { y0: 3.52, top: 3.68, bevel: 0.04 }),
      slot: new THREE.PlaneGeometry(0.36, 0.14),
    }),
    [],
  )
  return (
    <group ref={ref} position={[X, 0, Z]} rotation={[0, f.rot ?? 0, 0]}>
      <mesh geometry={geos.stack} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geos.taper} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geos.flue} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geos.cap} material={mats.plinth} castShadow receiveShadow />
      <mesh geometry={geos.slot} material={mats.ink} position={[0, 3.685, 0]} rotation={[-Math.PI / 2, 0, 0]} />
      <ChimneySmoke />
    </group>
  )
}

function PorchLight({ f, layout }: { f: Feature; layout: Layout }) {
  const [X, Z] = toWorld(layout, f.x, f.y)
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'pop', waveAt(layout, X, Z), WAVE.dur)
  const haloRef = useRef<THREE.Mesh>(null)
  const bulb = useMemo(() => new THREE.MeshBasicMaterial({ color: '#d9c0a0', toneMapped: false }), [])
  const halo = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#ffae55',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  useFrame(() => {
    const k = smoothstep(0.15, 0.7, env.haunt) * twistFx.yard
    // the trailer's lights-out: once the party has gone dark the porch is the one light left, a touch bigger and hotter
    const p = trailerFx.porch
    bulb.color.setRGB(lerp(0.72, 1, k), lerp(0.56, 0.72, k), lerp(0.4, 0.3, k)).multiplyScalar(1 + 0.9 * (p - 1))
    halo.opacity = Math.min(1, k * 0.7 * p)
    haloRef.current?.scale.setScalar(p * p)
  })
  return (
    <group ref={ref} position={[X, 1.62, Z + 0.34]}>
      <RoundedBox args={[0.17, 0.26, 0.17]} radius={0.04} smoothness={1} material={mats.trim} castShadow />
      <mesh position={[0, 0, 0.09]} material={bulb}>
        <boxGeometry args={[0.1, 0.16, 0.01]} />
      </mesh>
      <mesh ref={haloRef} position={[0, 0, 0.11]} material={halo} raycast={() => null}>
        <planeGeometry args={[0.9, 0.9]} />
      </mesh>
    </group>
  )
}

const DOOR_CREAM = new THREE.Color('#f6d3b8')
const DOOR_GROOVE = new THREE.Color('#a65f4f')
const DOOR_HANDLE = new THREE.Color('#5b3145')
/** vertex-coloured so the slab, its grooves and the handle are one draw call */
const garageDoorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })

/** a box as a position+normal+colour soup, for merging */
const colorBox = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color) => {
  const raw = new THREE.BoxGeometry(sx, sy, sz)
  const g = raw.toNonIndexed()
  raw.dispose()
  g.deleteAttribute('uv')
  g.translate(x, y, z)
  const n = g.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(a, 3))
  return g
}

/**
 * The roll-up door: a chunky clay portal like the front door's, and a cream slab of five panels with four
 * clay grooves, set back inside it. It stands in front of the low cutaway wall, so the house needs no cut.
 */
function GarageDoor({ f, layout }: { f: Feature; layout: Layout }) {
  const [X, Z] = toWorld(layout, f.x, f.y)
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'rise', WALLS.at + 0.14, WALLS.end - WALLS.at - 0.14)
  const w = f.w ?? 4.6
  const geos = useMemo(() => {
    const H = 2.15
    const jamb = 0.26
    const z0 = -0.2
    const z1 = 0.4
    const zc = (z0 + z1) / 2
    const dz = z1 - z0
    const portal = merge([
      bevelPrism(rect(-w / 2 - jamb / 2, zc, jamb, dz), { y0: 0, top: H + 0.02, bevel: 0.04 }),
      bevelPrism(rect(w / 2 + jamb / 2, zc, jamb, dz), { y0: 0, top: H + 0.02, bevel: 0.04 }),
      bevelPrism(rect(0, zc, w + jamb * 2 + 0.08, dz + 0.04), { y0: H, top: H + 0.38, bevel: 0.07 }),
    ])
    // slab front sits 0.12 behind the portal face: the door reads inset
    const face = z1 - 0.12
    const t = 0.06
    const g = 0.065
    const ph = (H - 0.02 - g * 4) / 5
    const parts: THREE.BufferGeometry[] = [colorBox(0, H / 2, face - t / 2 - 0.02, w, H, t, DOOR_GROOVE)]
    for (let i = 0; i < 5; i++) {
      const y = 0.02 + i * (ph + g) + ph / 2
      parts.push(colorBox(0, y, face - t / 2, w - 0.02, ph, t, DOOR_CREAM))
    }
    parts.push(colorBox(0, 0.02 + ph * 0.5, face + 0.02, 0.5, 0.06, 0.04, DOOR_HANDLE))
    return { portal, slab: merge(parts) }
  }, [w])
  useLayoutEffect(
    () => () => {
      geos.portal.dispose()
      geos.slab.dispose()
    },
    [geos],
  )
  return (
    <group ref={ref} position={[X, 0, Z]} rotation={[0, f.rot ?? 0, 0]}>
      <mesh geometry={geos.portal} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={geos.slab} material={garageDoorMat} castShadow receiveShadow />
    </group>
  )
}

export function Features({ layout }: { layout: Layout }) {
  const shrubs = layout.features.filter((f) => f.kind === 'shrub')
  // the back door always gets steps, whether or not the layout lists them as a feature
  const back = openingPoint(layout, 'back')
  const listed = layout.features.some((f) => f.kind === 'steps' && f.y < layout.depth / 2)
  const backSteps = back && !listed ? back[0] : null
  return (
    <>
      <FrontDoor layout={layout} />
      {layout.features.map((f, i) => {
        if (f.kind === 'steps') return <Steps key={i} x={f.x} side={f.y < layout.depth / 2 ? 'back' : 'front'} layout={layout} tiers={FRONT_TIERS} />
        if (f.kind === 'shrub') return <Shrub key={i} f={f} layout={layout} index={shrubs.indexOf(f)} />
        if (f.kind === 'chimney') return <Chimney key={i} f={f} layout={layout} />
        if (f.kind === 'porchLight') return <PorchLight key={i} f={f} layout={layout} />
        if (f.kind === 'garageDoor') return <GarageDoor key={i} f={f} layout={layout} />
        return null
      })}
      {backSteps !== null && <Steps x={backSteps} side="back" layout={layout} tiers={BACK_TIERS} />}
      {/* a court open to the yard: broad steps across its whole open side (the sim's ramp, sim/elevation.ts) */}
      {courtStepsOf(layout).map((s) => (
        <Steps key={`court-${s.side}-${s.x0}`} x={(s.x0 + s.x1) / 2} side={s.side} layout={layout} tiers={FRONT_TIERS} half={(s.x1 - s.x0) / 2 - 0.05} />
      ))}
    </>
  )
}
