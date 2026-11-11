// Halloween presence that scales with haunt: the bat garland, door fog, pumpkins waking on the steps, and the
// night's air: low mist drifting over the lawns and fireflies over the yard (one draw call each, shader-driven;
// the phone tier draws fewer banks and no fireflies).
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { WALL_DEFAULTS, type Layout, type Room } from '../layout/types'
import { frontDoor, siteOf, toWorld, wallLength, wallThickness, alongWall } from '../layout/derive'
import { YARD_Y } from '../layout/heights'
import { hash01 } from '../sim/rng'
import { fileTexture, puffTexture } from './textures'
import bulbGlowUrl from '../assets/textures/bulb-glow.png'
import { useToy } from '../state/store'
import { arrivalClock, arrivalK, easePop, popScale, WAVE } from './arrival'

const ps = { xz: 0, y: 0 }
import { AZ0 } from './CameraRig'
import { frameOf } from './buildHouse'
import { env, easeOutBack, smoothstep, clamp01 } from './env'
import { Fog } from './props/Fog'
import { Pumpkin } from './props/Pumpkin'

export const batGeometry = (() => {
  let g: THREE.ShapeGeometry | null = null
  return () => {
    if (g) return g
    const right: [number, number][] = [
      [0.035, 0.075], [0.045, 0.13], [0.075, 0.08], [0.16, 0.12], [0.34, 0.17], [0.28, 0.03], [0.215, 0.07],
      [0.16, -0.035], [0.1, 0.0], [0.05, -0.1],
    ]
    const s = new THREE.Shape()
    s.moveTo(0, 0.07)
    for (const [x, y] of right) s.lineTo(x, y)
    s.lineTo(0, -0.15)
    for (const [x, y] of [...right].reverse()) s.lineTo(-x, y)
    s.closePath()
    g = new THREE.ShapeGeometry(s)
    return g
  }
})()

/** The room's tall wall that best faces the camera; the garland hangs on its inner face. */
function garlandSpot(layout: Layout) {
  const living = layout.rooms.filter((r) => r.kind === 'living')
  const pool = living.length ? living : layout.rooms
  const room = pool.reduce<Room>((a, b) => (b.w * b.d > a.w * a.d ? b : a), pool[0])
  if (!room) return null
  const camX = Math.sin(AZ0), camZ = Math.cos(AZ0)
  const [cx, cz] = toWorld(layout, room.x + room.w / 2, room.y + room.d / 2)
  let best: { x: number; z: number; yaw: number; len: number; score: number } | null = null
  for (const w of layout.walls) {
    if (w.low) continue
    const f = frameOf(layout, w)
    const rel = (cx - f.ox) * f.nx + (cz - f.oz) * f.nz
    const halfN = (Math.abs(f.nx) * room.w + Math.abs(f.nz) * room.d) / 2
    const t = wallThickness(w)
    if (Math.abs(Math.abs(rel) - halfN) > t / 2 + 0.12) continue
    const iSign = Math.sign(rel) || 1
    const ix = f.nx * iSign, iz = f.nz * iSign
    const facing = ix * camX + iz * camZ
    if (facing < 0.1) continue
    const centerU = (cx - f.ox) * f.dx + (cz - f.oz) * f.dz
    const halfU = (Math.abs(f.dx) * room.w + Math.abs(f.dz) * room.d) / 2
    const a = Math.max(0, centerU - halfU), b = Math.min(wallLength(w), centerU + halfU)
    if (b - a < 1) continue
    const score = (b - a) * facing
    if (!best || score > best.score) {
      const u = (a + b) / 2
      const [px, py] = alongWall(w, u)
      const [wx, wz] = toWorld(layout, px, py)
      best = {
        x: wx + ix * (t / 2 + 0.035),
        z: wz + iz * (t / 2 + 0.035),
        yaw: Math.atan2(ix, iz),
        len: b - a,
        score,
      }
    }
  }
  return best
}

/** the garland's ends pin a little under the wall tops */
const TOP = WALL_DEFAULTS.height - 0.3
const SAG = 0.26
const sagAt = (x: number, L: number) => TOP - SAG * (1 - Math.pow((2 * x) / L, 2))

function BatGarland({ layout }: { layout: Layout }) {
  const spot = useMemo(() => garlandSpot(layout), [layout])
  const root = useRef<THREE.Group>(null)
  const batMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#2b1428', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    [],
  )
  const L = spot ? Math.min(spot.len * 0.72, 3.5) : 0
  const count = Math.max(3, Math.min(5, Math.round(L / 1.2)))
  const string = useMemo(() => {
    if (!L) return null
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 16; i++) {
      const x = -L / 2 + (L * i) / 16
      pts.push(new THREE.Vector3(x, sagAt(x, L), 0))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.008, 4)
  }, [L])
  const bats = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const x = -L / 2 + (L * (i + 0.5)) / count
        const slope = (8 * SAG * x) / (L * L)
        return { x, y: sagAt(x, L) - 0.2, rot: Math.atan(slope) * 0.9, ph: i * 1.7 }
      }),
    [count, L],
  )
  const refs = useRef<(THREE.Mesh | null)[]>([])
  useFrame(() => {
    const k = smoothstep(0.22, 0.62, env.haunt)
    batMat.opacity = k
    const a = arrivalK(WAVE.at + 0.15, WAVE.dur)
    if (root.current) {
      root.current.visible = k > 0.01 && a > 0
      popScale(a, ps)
      root.current.scale.set(Math.max(1e-4, ps.xz), Math.max(1e-4, ps.y), Math.max(1e-4, ps.xz))
    }
    const reduced = useToy.getState().reducedMotion
    bats.forEach((b, i) => {
      const m = refs.current[i]
      if (m) m.rotation.z = b.rot + (reduced ? 0 : Math.sin(env.time * 1.1 + b.ph) * 0.05)
    })
  })
  if (!spot || !string) return null
  return (
    <group ref={root} position={[spot.x, 0, spot.z]} rotation={[0, spot.yaw, 0]}>
      <mesh geometry={string} material={batMat} raycast={() => null} />
      {bats.map((b, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          geometry={batGeometry()}
          material={batMat}
          position={[b.x, b.y, 0.012]}
          scale={1.7}
          raycast={() => null}
        />
      ))}
    </group>
  )
}

/** Fog at the front door: absent by day, rolling out by night. */
function DoorFog({ layout }: { layout: Layout }) {
  const pos = useMemo(() => {
    const d = frontDoor(layout)
    if (!d) return null
    const f = frameOf(layout, d.wall)
    const [px, py] = alongWall(d.wall, d.opening.at)
    const [X, Z] = toWorld(layout, px, py)
    return [X + f.nx * 1.5, -0.62, Z + f.nz * 1.5] as [number, number, number]
  }, [layout])
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    if (ref.current) ref.current.visible = env.haunt > 0.03 && arrivalClock.t > WAVE.at + WAVE.spread
  })
  if (!pos) return null
  return (
    <group ref={ref} position={pos}>
      <Fog seed={11} count={4} spread={0.7} size={1.9} day={0} night={0.62} overlay />
    </group>
  )
}

/** Pumpkins pop up on the steps one after another as the slider crosses thresholds. */
const STEP_PUMPKINS: { x: number; y: number; z: number; s: number; at: number; turn: number }[] = [
  { x: -1.02, y: -0.08, z: 0.28, s: 1.1, at: 0.25, turn: 0.25 },
  { x: 1.02, y: -0.08, z: 0.3, s: 0.92, at: 0.42, turn: 0.1 },
  { x: -1.24, y: -0.22, z: 0.78, s: 0.85, at: 0.58, turn: 0.35 },
]

function StepPumpkin({ p, rootX, rootZ }: { p: (typeof STEP_PUMPKINS)[number]; rootX: number; rootZ: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const g = ref.current
    if (!g) return
    const raw = clamp01((env.haunt - p.at) / 0.14)
    const k = easeOutBack(raw, 1.6) * easePop(arrivalK(WAVE.at + WAVE.spread, WAVE.dur))
    g.visible = k > 0.005
    g.scale.setScalar(Math.max(0.001, k) * p.s)
  })
  return (
    <group ref={ref} position={[rootX + p.x, p.y, rootZ + p.z]} rotation={[0, AZ0 * 0.7 + p.turn, 0]} visible={false}>
      <Pumpkin seed={p.turn * 2} />
    </group>
  )
}

function StepsDecor({ layout }: { layout: Layout }) {
  const steps = layout.features.find((f) => f.kind === 'steps')
  if (!steps) return null
  const [X] = toWorld(layout, steps.x, 0)
  const Z = layout.depth / 2
  return (
    <>
      {STEP_PUMPKINS.map((p, i) => (
        <StepPumpkin key={i} p={p} rootX={X} rootZ={Z} />
      ))}
    </>
  )
}

/* ---------------- the night air: lawn mist and fireflies ---------------- */

/** one write per frame drives both families; reduced motion freezes the clock */
const AIR = {
  uTime: { value: 0 },
  /** mist strength: rolls in through the second half of the flip */
  uMist: { value: 0 },
  /** firefly strength: they wake last, once it is properly dark */
  uFly: { value: 0 },
  /** drawing-buffer height in device px, so point sprites keep a world size under any zoom */
  uViewH: { value: 900 },
}

const MIST_MAX = 26
const MIST_PHONE = 10
/** the phone layout line (the same 720 px every stylesheet breaks on); the scene cannot import ui/media */
const PHONE_W = 720
/** wind across the yard (world xz, metres per lifetime); slow, and roughly away from the camera's left */
const WIND = new THREE.Vector2(1, -0.35).normalize()

const mistMat = new THREE.ShaderMaterial({
  uniforms: { ...AIR, uMap: { value: null as THREE.Texture | null }, uWind: { value: WIND } },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uMist; uniform vec2 uWind;
    attribute vec4 aWisp; // world x, world z, size, seed
    varying vec2 vUv; varying float vA;
    void main() {
      float s = aWisp.w;
      float life = fract(uTime * (0.018 + 0.014 * fract(s * 7.31)) + s);
      // low banks loosely along the wind: each lies at its own angle and its own length, so they never comb
      float ang = atan(-uWind.y, uWind.x) + (fract(s * 6.1) - 0.5) * 1.6 + uTime * 0.03 * (fract(s * 3.7) - 0.5);
      float sz = aWisp.z * (0.82 + 0.36 * life);
      vec2 q = position.xy * sz * vec2(1.2 + 0.8 * fract(s * 2.3), 1.0);
      q = vec2(q.x * cos(ang) - q.y * sin(ang), q.x * sin(ang) + q.y * cos(ang));
      vec2 at = aWisp.xy + uWind * (life - 0.5) * (1.6 + 1.4 * fract(s * 5.1));
      // -q.y keeps the quad's front face up
      vec3 p = vec3(at.x + q.x, ${(YARD_Y + 0.07).toFixed(3)} + 0.12 * fract(s * 13.7), at.y - q.y);
      vUv = uv;
      // breathe in, drift, thin out: never a pop at either end of a wisp's life
      vA = uMist * sin(3.14159 * life) * (0.55 + 0.45 * fract(s * 11.3));
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying vec2 vUv; varying float vA;
    void main() {
      // a soft bank with lumps inside it, never a hard-edged cloud
      vec2 d = (vUv - 0.5) * 2.0;
      float body = pow(clamp(1.0 - dot(d, d), 0.0, 1.0), 1.7);
      float a = body * (0.45 + 0.7 * texture2D(uMap, vUv).a) * vA;
      // moon lavender held low: a bank thickens toward --moon at half value, never toward white
      vec3 c = mix(vec3(0.36, 0.32, 0.58), vec3(0.62, 0.58, 0.84), clamp(a * 2.0, 0.0, 1.0));
      gl_FragColor = vec4(c, a * 0.12);
      #include <colorspace_fragment>
    }`,
})

/** spread `n` points over the lawns, biggest lawns first, inset from their edges */
function lawnSpots(layout: Layout, n: number, inset: number, key: string) {
  const lawns = siteOf(layout).zones.filter((z) => z.kind === 'lawn' && z.w > inset * 2 && z.d > inset * 2)
  const total = lawns.reduce((a, z) => a + z.w * z.d, 0)
  const out: { x: number; z: number; h: number }[] = []
  if (!total) return out
  for (const z of lawns) {
    const m = Math.max(1, Math.round((n * z.w * z.d) / total))
    for (let i = 0; i < m && out.length < n; i++) {
      const hx = hash01(`${key}${z.id}x${i}`)
      const hz = hash01(`${key}${z.id}z${i}`)
      const [x, wz] = toWorld(layout, z.x + inset + hx * (z.w - inset * 2), z.y + inset + hz * (z.d - inset * 2))
      out.push({ x, z: wz, h: hash01(`${key}${z.id}h${i}`) })
    }
  }
  return out
}

/** Low mist over the lawns at night: a handful of soft wisps that drift with the wind and walk through the guests' feet. */
function LawnMist({ layout }: { layout: Layout }) {
  useLayoutEffect(() => {
    mistMat.uniforms.uMap.value ??= puffTexture()
  }, [])
  const ref = useRef<THREE.Mesh>(null)
  const geo = useMemo(() => {
    const spots = lawnSpots(layout, MIST_MAX, 1.3, 'mist')
    const g = new THREE.InstancedBufferGeometry()
    const quad = new THREE.PlaneGeometry(1, 1)
    g.index = quad.index
    g.setAttribute('position', quad.attributes.position)
    g.setAttribute('uv', quad.attributes.uv)
    const a = new Float32Array(spots.length * 4)
    spots.forEach((p, i) => {
      a.set([p.x, p.z, 2.4 + p.h * 1.8, hash01(`wisp${i}`)], i * 4)
    })
    g.setAttribute('aWisp', new THREE.InstancedBufferAttribute(a, 4))
    g.instanceCount = spots.length
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, YARD_Y, 0), Math.hypot(layout.width, layout.depth) + 20)
    return g
  }, [layout])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  const n = useRef(0)
  useFrame(({ size }) => {
    // the phone tier draws a third of the banks: the overdraw of 26 long transparent quads is what a phone pays for
    n.current ||= geo.instanceCount
    geo.instanceCount = size.width <= PHONE_W ? Math.min(MIST_PHONE, n.current) : n.current
    if (ref.current) ref.current.visible = AIR.uMist.value > 0.005 && geo.instanceCount > 0
  })
  return <mesh ref={ref} geometry={geo} material={mistMat} renderOrder={3} frustumCulled={false} raycast={() => null} />
}

const FLY_N = 28
const flyMat = new THREE.ShaderMaterial({
  uniforms: { ...AIR, uMap: { value: null as THREE.Texture | null } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uFly; uniform float uViewH;
    attribute float aSeed; varying float vA;
    void main() {
      float s = aSeed; float t = uTime;
      vec3 p = position;
      p.x += sin(t * (0.31 + 0.2 * s) + s * 40.0) * 0.55 + sin(t * 0.9 + s * 9.0) * 0.12;
      p.z += cos(t * (0.27 + 0.18 * s) + s * 23.0) * 0.55;
      p.y += sin(t * (0.5 + 0.3 * s) + s * 17.0) * 0.22;
      // a slow glow, a brief bright pulse, then dark a while: fireflies, not fairy lights
      float ph = fract(t * (0.11 + 0.07 * fract(s * 5.3)) + s);
      float pulse = smoothstep(0.0, 0.12, ph) * (1.0 - smoothstep(0.12, 0.42, ph));
      vA = uFly * (0.22 + 0.78 * pulse);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * mv;
      // a 0.6 m sprite (most of it soft halo) at any zoom (orthographic: projectionMatrix[1][1] is 2 / frustum height)
      gl_PointSize = 0.6 * projectionMatrix[1][1] * 0.5 * uViewH * (0.85 + 0.3 * pulse);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying float vA;
    void main() {
      // a small hot core and a restrained halo, both --sun gold (linear): only the very core clips to white
      float t = texture2D(uMap, gl_PointCoord).a;
      float a = (t * t * 1.2 + sqrt(t) * 0.2) * vA;
      gl_FragColor = vec4(vec3(1.0, 0.58, 0.03) * 1.3 * a, a);
    }`,
})

/** A few fireflies over the yard after dark. */
function Fireflies({ layout }: { layout: Layout }) {
  useLayoutEffect(() => {
    flyMat.uniforms.uMap.value ??= fileTexture(bulbGlowUrl)
  }, [])
  const ref = useRef<THREE.Points>(null)
  const geo = useMemo(() => {
    const spots = lawnSpots(layout, FLY_N, 0.8, 'fly')
    const pos = new Float32Array(spots.length * 3)
    const seed = new Float32Array(spots.length)
    spots.forEach((p, i) => {
      pos.set([p.x, YARD_Y + 0.35 + p.h * 1.0, p.z], i * 3)
      seed[i] = hash01(`fly${i}`)
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, YARD_Y, 0), Math.hypot(layout.width, layout.depth) + 20)
    return g
  }, [layout])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  useFrame(({ size }) => {
    // no fireflies on the phone tier
    if (ref.current) ref.current.visible = AIR.uFly.value > 0.005 && size.width > PHONE_W
  })
  return <points ref={ref} geometry={geo} material={flyMat} renderOrder={4} frustumCulled={false} raycast={() => null} />
}

/** the air's clock and strengths, written once per frame */
function AirDriver() {
  const gl = useThree((s) => s.gl)
  useFrame(() => {
    const reduced = useToy.getState().reducedMotion
    AIR.uTime.value = reduced ? 41 : env.time + 41
    // the air settles in after the yard has landed, never during the arrival
    const a = arrivalK(WAVE.at + WAVE.spread, WAVE.dur)
    AIR.uMist.value = smoothstep(0.42, 0.95, env.haunt) * a
    AIR.uFly.value = smoothstep(0.72, 1, env.haunt) * a
    AIR.uViewH.value = gl.domElement.height
  })
  return null
}

export function Atmosphere({ layout }: { layout: Layout }) {
  return (
    <>
      <AirDriver />
      <BatGarland layout={layout} />
      <DoorFog layout={layout} />
      <StepsDecor layout={layout} />
      <LawnMist layout={layout} />
      <Fireflies layout={layout} />
    </>
  )
}
