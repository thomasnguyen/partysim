// The bought yard props the party reacts to, drawn from store.yardProps.
// Path lights: staked lamps every 0.9 m down both edges of a run (posts, bulbs, halos: 3 instanced draws for every run
// together) and one textured light pool per run. Fog machine: a little dark box with an ember LED, a ground fog
// disc and drifting puffs that swell every 6 s. No point lights; everything glows from env.haunt.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, PlacedYardProp } from '../layout/types'
import { useToy } from '../state/store'
import { env, smoothstep, twistFx } from './env'
import { fileTexture, puffTexture } from './textures'
import { Fog } from './props/Fog'
import bulbGlowUrl from '../assets/textures/bulb-glow.png'
import { YARD_Y } from '../layout/heights'
import { hash01 } from '../sim/rng'
import { FOG_RADIUS } from '../sim/tuning'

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
  useMemo(() => {
    haloMat.uniforms.uMap.value = fileTexture(bulbGlowUrl)
  }, [])
  useFrame(() => {
    // a twist that darkens the yard turns the path lights down to embers (or pulses them on the sync beat)
    const on = smoothstep(0.22, 0.72, env.haunt) * twistFx.yard
    U.uOn.value = on
    U.uTime.value = env.time
    U.uFreeze.value = useToy.getState().reducedMotion ? 1 : 0
    for (const m of poolMats) m.opacity = 0.1 + on * 0.62
  })
  if (!props.length) return null
  return (
    <group position={[0, YARD_Y, 0]}>
      <PathLights runs={runs} />
      {fogs.map((p) => (
        <FogMachine key={p.id} p={p} X={p.x - W2} Z={p.y - D2} />
      ))}
    </group>
  )
}
