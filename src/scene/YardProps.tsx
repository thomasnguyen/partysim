// The bought yard props the party reacts to, drawn from store.yardProps.
// Path lights: staked lamps every 0.9 m down both edges of a run (posts, bulbs, halos: 3 instanced draws for every run
// together) and one textured light pool per run. Fog machine: a little dark box with an ember LED, a ground fog
// disc and drifting puffs that swell every 6 s; at its cue its fog rolls up the front path and pools at the door
// (FogRoll, one instanced draw). Speaker: ./Speaker.tsx. No point lights; everything glows from env.haunt.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, PlacedYardProp } from '../layout/types'
import { frontPathOf, openingPoint } from '../layout/derive'
import { useToy } from '../state/store'
import { env, smoothstep, trailerFx, twistFx } from './env'
import { fileTexture, puffTexture } from './textures'
import { Fog } from './props/Fog'
import { Speaker } from './Speaker'
import { SecondBar } from './SecondBar'
import bulbGlowUrl from '../assets/textures/bulb-glow.png'
import { FLOOR_Y, YARD_Y } from '../layout/heights'
import { hash01 } from '../sim/rng'
import { STEPS_DEPTH } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { FOG_HOLD_MIN, FOG_RADIUS, FOG_ROLL_MIN, FOG_THIN_MIN } from '../sim/tuning'

/** stake spacing along a run, and how far either side of the centreline the stakes stand (guests walk between) */
const STAKE_EVERY = 0.9
const STAKE_SIDE = 0.55
const POST_H = 0.35
const FOG_PULSE = 6
/** the pool strip: wide and long enough that no stake's pool touches its edge */
const POOL_R = 0.95
const POOL_END = 1.2
const POOL_ACROSS = 2 * (STAKE_SIDE + POOL_R) + 0.4

const U = { uOn: { value: 0 }, uTime: { value: 0 }, uFreeze: { value: 0 } }

const postMat = new THREE.MeshStandardMaterial({ color: '#2b2230', roughness: 0.75, metalness: 0.1, flatShading: true })

/** the warm bulb: daytime frosted glass, warming to a glow with the haunt; a slow per-stake shimmer */
const bulbMat = new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: /* glsl */ `
    uniform float uOn; uniform float uTime; uniform float uFreeze;
    varying vec3 vCol;
    void main() {
      float ph = float(gl_InstanceID) * 1.73;
      float tw = 1.0 - 0.18 * (0.5 + 0.5 * sin(uTime * 1.3 + ph)) * (1.0 - uFreeze);
      vec3 day = vec3(0.9, 0.82, 0.66);
      vCol = day * (1.0 - uOn * 0.7) + vec3(1.0, 0.72, 0.4) * uOn * tw * 3.0;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vCol;
    void main() { gl_FragColor = vec4(vCol, 1.0); }`,
})

/** the bulb-glow sprite billboarded at each bulb (the Decor.tsx string-light technique) */
const haloMat = new THREE.ShaderMaterial({
  uniforms: { ...U, uMap: { value: null as THREE.Texture | null } },
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    uniform float uOn; uniform float uTime; uniform float uFreeze;
    varying vec3 vCol; varying vec2 vUv;
    void main() {
      vUv = uv;
      float ph = float(gl_InstanceID) * 1.73;
      float tw = 1.0 - 0.18 * (0.5 + 0.5 * sin(uTime * 1.3 + ph)) * (1.0 - uFreeze);
      vCol = vec3(1.0, 0.7, 0.38) * uOn * tw * 1.4;
      vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      c.xy += position.xy * 0.95;
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D uMap; varying vec3 vCol; varying vec2 vUv;
    void main() { float a = texture2D(uMap, vUv).a; gl_FragColor = vec4(vCol * a, a); }`,
})

const boxMat = new THREE.MeshStandardMaterial({ color: '#221a27', roughness: 0.6, metalness: 0.2, flatShading: true })
/** the machine's status light: an ember, not a red (DESIGN.md bans red) */
const ledMat = new THREE.MeshBasicMaterial({ color: '#ff6a2a', toneMapped: false })

const postGeo = (() => {
  const post = new THREE.CylinderGeometry(0.02, 0.026, POST_H, 6).translate(0, POST_H / 2, 0)
  const hood = new THREE.ConeGeometry(0.075, 0.06, 6).translate(0, POST_H + 0.03, 0)
  const g = mergeGeometries([post.toNonIndexed(), hood.toNonIndexed()])
  g.computeVertexNormals()
  return g
})()
const bulbGeo = new THREE.IcosahedronGeometry(0.045, 0).translate(0, POST_H - 0.035, 0)
const haloGeo = new THREE.PlaneGeometry(1, 1)
const machineGeo = (() => {
  const body = new THREE.BoxGeometry(0.42, 0.24, 0.3).translate(0, 0.12, 0)
  const nozzle = new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.14, 0.2)
  const g = mergeGeometries([body.toNonIndexed(), nozzle.toNonIndexed()])
  g.computeVertexNormals()
  return g
})()
const ledGeo = new THREE.SphereGeometry(0.022, 8, 6)
const discGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)

interface Run {
  key: string
  /** scene-space start, run direction, length */
  sx: number
  sz: number
  dx: number
  dz: number
  yaw: number
  length: number
}

/** a strip texture with a soft amber pool under every stake, built once per run */
function poolTexture(length: number): THREE.CanvasTexture {
  const PX = 40
  const along = length + POOL_END * 2
  const across = POOL_ACROSS
  const cv = document.createElement('canvas')
  cv.width = Math.round(across * PX)
  cv.height = Math.max(8, Math.round(along * PX))
  const c = cv.getContext('2d')!
  c.globalCompositeOperation = 'lighter'
  const n = Math.max(1, Math.floor(length / STAKE_EVERY))
  for (let k = 0; k <= n; k++) {
    const t = Math.min(length, k * STAKE_EVERY + STAKE_EVERY / 2)
    const side = k % 2 ? 1 : -1
    const x = (across / 2 + side * STAKE_SIDE) * PX
    const y = (t + POOL_END) * PX
    const r = POOL_R * PX
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(255,176,96,0.62)')
    g.addColorStop(0.45, 'rgba(255,150,70,0.22)')
    g.addColorStop(1, 'rgba(255,140,60,0)')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const poolMats: THREE.MeshBasicMaterial[] = []

function PathLights({ runs }: { runs: Run[] }) {
  const postRef = useRef<THREE.InstancedMesh>(null)
  const bulbRef = useRef<THREE.InstancedMesh>(null)
  const haloRef = useRef<THREE.InstancedMesh>(null)
  const stakes = useMemo(() => {
    const out: [number, number][] = []
    for (const r of runs) {
      const n = Math.max(1, Math.floor(r.length / STAKE_EVERY))
      // across: the run direction turned a quarter (the pool plane's local +X once it is turned by yaw)
      const ax = r.dz
      const az = -r.dx
      for (let k = 0; k <= n; k++) {
        const t = Math.min(r.length, k * STAKE_EVERY + STAKE_EVERY / 2)
        const side = k % 2 ? 1 : -1
        out.push([r.sx + r.dx * t + ax * side * STAKE_SIDE, r.sz + r.dz * t + az * side * STAKE_SIDE])
      }
    }
    return out
  }, [runs])
  const pools = useMemo(
    () =>
      runs.map((r) => {
        const mat = new THREE.MeshBasicMaterial({ map: poolTexture(r.length), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
        return { r, mat }
      }),
    [runs],
  )
  useLayoutEffect(() => {
    for (const p of pools) poolMats.push(p.mat)
    return () => {
      for (const p of pools) {
        p.mat.map?.dispose()
        p.mat.dispose()
        const k = poolMats.indexOf(p.mat)
        if (k >= 0) poolMats.splice(k, 1)
      }
    }
  }, [pools])
  useLayoutEffect(() => {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const one = new THREE.Vector3(1, 1, 1)
    const p = new THREE.Vector3()
    stakes.forEach(([x, z], i) => {
      // a hand-planted lean, a few degrees each way
      q.setFromEuler(new THREE.Euler((hash01(i * 3.1) - 0.5) * 0.12, hash01(i) * Math.PI, (hash01(i * 7.7) - 0.5) * 0.12))
      m.compose(p.set(x, 0, z), q, one)
      postRef.current?.setMatrixAt(i, m)
      bulbRef.current?.setMatrixAt(i, m)
      m.compose(p.set(x, POST_H - 0.035, z), q.identity(), one)
      haloRef.current?.setMatrixAt(i, m)
    })
    for (const r of [postRef, bulbRef, haloRef]) {
      if (!r.current) continue
      r.current.instanceMatrix.needsUpdate = true
      r.current.computeBoundingSphere()
    }
  }, [stakes])
  if (!stakes.length) return null
  const n = stakes.length
  return (
    <>
      <instancedMesh key={`p${n}`} ref={postRef} args={[postGeo, postMat, n]} castShadow raycast={() => null} />
      <instancedMesh key={`b${n}`} ref={bulbRef} args={[bulbGeo, bulbMat, n]} raycast={() => null} />
      <instancedMesh key={`h${n}`} ref={haloRef} args={[haloGeo, haloMat, n]} renderOrder={3} frustumCulled={false} raycast={() => null} />
      {pools.map(({ r, mat }) => (
        <mesh
          key={r.key}
          geometry={discGeo}
          material={mat}
          position={[r.sx + (r.dx * r.length) / 2, 0.025, r.sz + (r.dz * r.length) / 2]}
          rotation={[0, r.yaw, 0]}
          scale={[POOL_ACROSS, 1, r.length + POOL_END * 2]}
          renderOrder={2}
          raycast={() => null}
        />
      ))}
    </>
  )
}

function FogMachine({ p, X, Z }: { p: PlacedYardProp; X: number; Z: number }) {
  const puffs = useRef<THREE.Group>(null)
  const disc = useMemo(() => new THREE.MeshBasicMaterial({ map: puffTexture(), color: '#d8c6ee', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [])
  useLayoutEffect(() => () => disc.dispose(), [disc])
  const phase = p.seed * FOG_PULSE
  useFrame(() => {
    const reduced = useToy.getState().reducedMotion
    // a puff every 6 s: swells fast, drifts down slowly
    const u = reduced ? 1.2 : (env.time + phase) % FOG_PULSE
    const puff = smoothstep(0, 0.5, u) * (1 - smoothstep(0.6, 5, u))
    const level = 0.32 + 0.3 * env.haunt
    disc.opacity = level * (0.7 + 0.45 * puff)
    if (puffs.current) puffs.current.scale.setScalar(0.88 + 0.22 * puff)
    ledMat.color.setRGB(1, 0.42 + 0.2 * puff, 0.16)
  })
  return (
    <group position={[X, 0, Z]}>
      <group rotation={[0, p.yaw, 0]}>
        <mesh geometry={machineGeo} material={boxMat} castShadow raycast={() => null} />
        <mesh geometry={ledGeo} material={ledMat} position={[0.14, 0.2, 0.152]} raycast={() => null} />
      </group>
      <mesh geometry={discGeo} material={disc} position={[0, 0.04, 0]} scale={[FOG_RADIUS * 2.3, 1, FOG_RADIUS * 2.3]} rotation={[0, p.seed * 6.28, 0]} renderOrder={3} raycast={() => null} />
      <group ref={puffs}>
        <Fog seed={Math.floor(p.seed * 1000)} count={6} spread={FOG_RADIUS * 0.62} size={2.1} day={0.24} night={0.46} overlay />
      </group>
    </group>
  )
}

/* ---------- the roll: at its cue a fog machine's fog creeps up the front path and the steps to the door ---------- */

/** a puff every this many metres of route, this far either side of the centreline, and the pool at the door */
const ROLL_STEP = 0.3
const ROLL_SIDE = 0.5
const ROLL_POOL = 9
/** metres behind the head over which a puff thickens in */
const ROLL_RAMP = 0.9

/** the route in plan space (machine -> path at the machine's level -> foot of the steps -> doorstep) and its puffs */
function rollGeometry(layout: Layout, p: PlacedYardProp, W2: number, D2: number) {
  const door = openingPoint(layout, 'front')
  if (!door) return null
  const path = frontPathOf(layout)
  const lift = FLOOR_Y - YARD_Y
  // [x, y, height above the yard]
  const pts: [number, number, number][] = [[p.x, p.y, 0]]
  if (path) {
    const cx = path.x + path.w / 2
    const foot = Math.max(path.y, layout.depth) + STEPS_DEPTH + 0.1
    pts.push([cx, Math.min(Math.max(p.y, foot + 0.5), path.y + path.d - 0.5), 0])
    pts.push([door[0], foot, 0])
  }
  pts.push([door[0], door[1] + 0.4, lift])
  const pos: number[] = []
  const along: number[] = []
  const size: number[] = []
  const phase: number[] = []
  const add = (x: number, y: number, h: number, s: number, sz: number, k: number) => {
    pos.push(x - W2, h, y - D2)
    along.push(s)
    size.push(sz)
    phase.push(hash01(p.seed * 97 + k) * Math.PI * 2)
  }
  let s0 = 0
  let k = 0
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay, ah] = pts[i - 1]
    const [bx, by, bh] = pts[i]
    const len = Math.hypot(bx - ax, by - ay)
    if (len < 1e-3) continue
    // across: the segment turned a quarter
    const nx = -(by - ay) / len
    const ny = (bx - ax) / len
    for (let t = i === 1 ? 0 : ROLL_STEP; t <= len; t += ROLL_STEP) {
      const f = t / len
      const side = (hash01(p.seed * 31 + k) - 0.5) * 2 * ROLL_SIDE
      add(ax + (bx - ax) * f + nx * side, ay + (by - ay) * f + ny * side, ah + (bh - ah) * f, s0 + t, 0.95 + hash01(p.seed * 53 + k) * 0.55, k)
      k++
    }
    s0 += len
  }
  // the pool: wider puffs heaped round the doorstep and the top tread, arriving with the head
  const [ex, ey, eh] = pts[pts.length - 1]
  for (let j = 0; j < ROLL_POOL; j++) {
    const a = (j / ROLL_POOL) * Math.PI * 2 + hash01(p.seed * 7 + j)
    const r = 0.3 + hash01(p.seed * 11 + j) * 0.75
    add(ex + Math.cos(a) * r, ey + 0.35 + Math.abs(Math.sin(a)) * r, eh * 0.8, s0 - 0.4 + (j / ROLL_POOL) * 0.6, 1.35 + hash01(p.seed * 13 + j) * 0.6, k++)
  }
  const plane = new THREE.PlaneGeometry(1, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = plane.index
  geo.setAttribute('position', plane.getAttribute('position'))
  geo.setAttribute('uv', plane.getAttribute('uv'))
  geo.setAttribute('aPos', new THREE.InstancedBufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(along), 1))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(new Float32Array(size), 1))
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(new Float32Array(phase), 1))
  geo.instanceCount = along.length
  return { geo, length: s0 }
}

const rollMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: puffTexture() },
      uColor: { value: new THREE.Color('#d8c6ee') },
      uHead: { value: 0 },
      uTime: { value: 0 },
      uLevel: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    // fog outside the house draws over the steps, like the machine's own puffs
    depthTest: false,
    vertexShader: /* glsl */ `
      uniform float uHead; uniform float uTime; uniform float uLevel;
      attribute vec3 aPos; attribute float aS; attribute float aSize; attribute float aPh;
      varying vec2 vUv; varying float vA;
      void main() {
        vUv = uv;
        float behind = uHead - aS;
        float on = clamp(behind / ${ROLL_RAMP.toFixed(2)}, 0.0, 1.0);
        // the puffs at the head swell as it passes, then settle
        float front = 1.0 - clamp(behind / 2.0, 0.0, 1.0);
        float s = aSize * (0.5 + 0.5 * on) * (1.0 + 0.3 * front * on);
        vec3 p = aPos;
        p.x += sin(uTime * 0.22 + aPh) * 0.16;
        p.z += cos(uTime * 0.17 + aPh) * 0.1;
        p.y += s * 0.34 + sin(uTime * 0.3 + aPh) * 0.04;
        vec4 c = modelViewMatrix * vec4(p, 1.0);
        c.xy += position.xy * s;
        gl_Position = projectionMatrix * c;
        vA = uLevel * on * (0.78 + 0.22 * sin(uTime * 0.4 + aPh));
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor;
      varying vec2 vUv; varying float vA;
      void main() {
        gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * vA);
        #include <colorspace_fragment>
      }`,
  })

function FogRoll({ p, cue, layout, W2, D2 }: { p: PlacedYardProp; cue: number; layout: Layout; W2: number; D2: number }) {
  const ref = useRef<THREE.Mesh>(null)
  const roll = useMemo(() => rollGeometry(layout, p, W2, D2), [layout, p, W2, D2])
  const mat = useMemo(rollMaterial, [])
  useLayoutEffect(() => () => roll?.geo.dispose(), [roll])
  useLayoutEffect(() => () => mat.dispose(), [mat])
  useFrame(() => {
    const m = ref.current
    if (!m || !roll) return
    const s = useToy.getState()
    // the world's own minute moves every frame; the store's copy only 4 times a second
    const minute = simFrame.world?.minute ?? s.party.minute
    const t = (minute - cue) / FOG_ROLL_MIN
    const thin = 1 - smoothstep(0, 1, (minute - cue - FOG_ROLL_MIN - FOG_HOLD_MIN) / FOG_THIN_MIN)
    m.visible = t > 0 && thin > 0
    if (!m.visible) return
    // fog creeps and slows as it climbs
    const u = Math.min(1, t)
    const ease = 1 - (1 - u) * (1 - u)
    mat.uniforms.uHead.value = ease * (roll.length + ROLL_RAMP)
    mat.uniforms.uTime.value = s.reducedMotion ? 0 : env.time
    mat.uniforms.uLevel.value = (0.34 + 0.24 * env.haunt) * thin
  })
  if (!roll) return null
  return <mesh ref={ref} geometry={roll.geo} material={mat} visible={false} frustumCulled={false} renderOrder={3} raycast={() => null} />
}

export function YardProps({ layout }: { layout: Layout }) {
  const props = useToy((s) => s.yardProps)
  const W2 = layout.width / 2
  const D2 = layout.depth / 2
  const runs = useMemo<Run[]>(
    () =>
      props
        .filter((p) => p.kind === 'pathlights')
        .map((p) => ({ key: p.id, sx: p.x - W2, sz: p.y - D2, dx: Math.sin(p.yaw), dz: Math.cos(p.yaw), yaw: p.yaw, length: Math.max(0.9, p.length ?? 4) })),
    [props, W2, D2],
  )
  const fogs = useMemo(() => props.filter((p) => p.kind === 'fogmachine'), [props])
  const speakers = useMemo(() => props.filter((p) => p.kind === 'speaker'), [props])
  const bars = useMemo(() => props.filter((p) => p.kind === 'bar'), [props])
  useMemo(() => {
    haloMat.uniforms.uMap.value = fileTexture(bulbGlowUrl)
  }, [])
  useFrame(() => {
    // a twist that darkens the yard turns the path lights down to embers (or pulses them on the sync beat)
    const on = smoothstep(0.22, 0.72, env.haunt) * twistFx.yard * trailerFx.yard
    U.uOn.value = on
    U.uTime.value = env.time
    U.uFreeze.value = useToy.getState().reducedMotion ? 1 : 0
    for (const m of poolMats) m.opacity = 0.1 + on * 0.62
  })
  if (!props.length) return null
  return (
    <>
    {/* a second drinks table sits on its own ground height, like the site's own */}
    {bars.map((p) => (
      <SecondBar key={p.id} p={p} layout={layout} />
    ))}
    <group position={[0, YARD_Y, 0]}>
      <PathLights runs={runs} />
      {fogs.map((p) => (
        <FogMachine key={p.id} p={p} X={p.x - W2} Z={p.y - D2} />
      ))}
      {fogs.map((p) => p.cue !== undefined && <FogRoll key={`${p.id}-roll`} p={p} cue={p.cue} layout={layout} W2={W2} D2={D2} />)}
      {speakers.map((p) => (
        <Speaker key={p.id} p={p} layout={layout} />
      ))}
    </group>
    </>
  )
}
