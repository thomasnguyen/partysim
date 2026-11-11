// Sun-to-moon rig. Every value is a continuous function of env.haunt; nothing snaps.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { siteOf, toWorld } from '../layout/derive'
import { env, smoothstep, lerp, duskK, moonBreath, twistFx } from './env'
import { groundShadowTexture } from './textures'
import { useToy } from '../state/store'
import { arrivalK, GROUND } from './arrival'
import { GROUND_Y } from '../layout/heights'

const c = (s: string) => new THREE.Color(s)
const P = {
  sun: c('#ffe4d2'),
  moon: c('#aaa2ee'),
  hemiSkyDay: c('#fff0e6'),
  hemiSkyNight: c('#64558c'),
  hemiGroundDay: c('#a26c86'),
  hemiGroundNight: c('#3a2458'),
  rimDay: c('#d9b8ff'),
  rimNight: c('#7a8cff'),
  bgCenterDay: c('#3a1c31'),
  bgEdgeDay: c('#180c16'),
  bgCenterNight: c('#251a40'),
  bgEdgeNight: c('#0e0918'),
  bgFloorDay: c('#160a14'),
  bgFloorNight: c('#0a0714'),
  shadowDay: c('#2c1228'),
  shadowNight: c('#120a30'),
}

export function Lighting({ layout }: { layout: Layout }) {
  const key = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const rim = useRef<THREE.DirectionalLight>(null)
  // the key frames the whole site, so shadows reach both yards
  const site = siteOf(layout)
  const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
  const span = Math.hypot(site.w, site.d) / 2 + 2
  const target = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const h = env.haunt
    // a twist can darken the night (blackout, glow only, spotlight) or a camera flash can light it for a blink
    const amb = twistFx.ambient
    const k = key.current
    if (k) {
      k.color.copy(P.sun).lerp(P.moon, h)
      k.intensity = lerp(2.9, 1.5, smoothstep(0, 1, h)) * amb
      // the key travels with the slider, so dragging sweeps real shadows across the floors
      k.position.set(cx + lerp(-8, 7, h), lerp(15, 13, h), cz + lerp(9, 6.5, h))
    }
    if (hemi.current) {
      hemi.current.color.copy(P.hemiSkyDay).lerp(P.hemiSkyNight, h)
      hemi.current.groundColor.copy(P.hemiGroundDay).lerp(P.hemiGroundNight, h)
      hemi.current.intensity = lerp(1.35, 1.35, h) * amb
    }
    if (rim.current) {
      rim.current.color.copy(P.rimDay).lerp(P.rimNight, h)
      rim.current.intensity = lerp(0.45, 0.75, h) * amb
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} />
      <primitive object={target} position={[cx, 0, cz]} />
      <directionalLight
        ref={key}
        target={target}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-span}
        shadow-camera-right={span}
        shadow-camera-top={span}
        shadow-camera-bottom={-span}
        shadow-camera-near={1}
        shadow-camera-far={50}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
        shadow-radius={5}
      />
      <directionalLight ref={rim} position={[9, 5, -10]} />
    </>
  )
}

/**
 * Seamless backdrop: a screen-filling gradient drawn behind everything. It is the sky of the flip: warm plum by
 * day, a rose dusk that crests halfway, then deep indigo with a moon glow that breathes over the house and a
 * darker floor under it, so a seek from 8 pm to 10 pm reads as a reveal. A fine static grain keeps it from
 * banding and matches the texture of the chrome.
 */
export function Backdrop() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: {
          uCenter: { value: new THREE.Color() },
          uEdge: { value: new THREE.Color() },
          uFloor: { value: new THREE.Color() },
          uDusk: { value: 0 },
          uMoon: { value: 0 },
          uAspect: { value: 1.6 },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
        fragmentShader: `
          varying vec2 vUv; uniform vec3 uCenter; uniform vec3 uEdge; uniform vec3 uFloor;
          uniform float uDusk; uniform float uMoon; uniform float uAspect;
          float grain(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
          void main(){
            vec2 p = vUv - vec2(0.56, 0.52);
            float d = smoothstep(0.05, 0.85, length(p * vec2(1.0, 1.15)));
            vec3 c = mix(uCenter, uEdge, d);
            // the floor: the lower edge sinks a shade, so the toy sits on something
            c = mix(c, uFloor, smoothstep(0.42, 0.0, vUv.y) * 0.85);
            // dusk: a rose band low on the sky, cresting mid-flip
            c += vec3(0.05, 0.012, 0.016) * uDusk * smoothstep(0.25, 0.95, vUv.y) * (1.0 - smoothstep(0.0, 0.7, abs(vUv.x - 0.62)));
            // the moon's glow over the back of the house, breathing
            vec2 m = (vUv - vec2(0.7, 0.9)) * vec2(uAspect, 1.0);
            c += vec3(0.026, 0.022, 0.07) * uMoon * exp(-dot(m, m) * 3.2);
            c *= 1.0 + (grain(gl_FragCoord.xy) - 0.5) * 0.1;
            gl_FragColor = vec4(max(c, 0.0), 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    [],
  )
  useFrame(({ size }) => {
    const h = env.haunt
    const u = mat.uniforms
    u.uCenter.value.copy(P.bgCenterDay).lerp(P.bgCenterNight, h)
    u.uEdge.value.copy(P.bgEdgeDay).lerp(P.bgEdgeNight, h)
    u.uFloor.value.copy(P.bgFloorDay).lerp(P.bgFloorNight, h)
    u.uDusk.value = duskK(h)
    const breath = useToy.getState().reducedMotion ? 1 : moonBreath(env.time)
    u.uMoon.value = smoothstep(0.4, 1, h) * breath
    u.uAspect.value = size.width / Math.max(1, size.height)
  })
  return (
    <mesh frustumCulled={false} renderOrder={-1000} material={mat} raycast={() => null}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  )
}

/** The matte stage: invisible except for shadows, so it stays seamless with the backdrop. */
export function Stage({ layout }: { layout: Layout }) {
  const shadowMat = useMemo(() => new THREE.ShadowMaterial({ color: '#2c1228', opacity: 0.5, depthWrite: false }), [])
  const site = siteOf(layout)
  const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
  const W = site.w + 8
  const D = site.d + 8
  const contact = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: groundShadowTexture(W, D),
        color: '#1a0a1c',
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
        toneMapped: false,
      }),
    [W, D],
  )
  const contactMesh = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const h = env.haunt
    shadowMat.color.copy(P.shadowDay).lerp(P.shadowNight, h)
    shadowMat.opacity = lerp(0.42, 0.42, h)
    // the grounding shadow arrives with the ground, never before it
    contact.opacity = lerp(0.5, 0.72, h) * arrivalK(GROUND.at, GROUND.dur)
    if (contactMesh.current) contactMesh.current.position.x = cx + lerp(0.5, -0.35, h)
  })
  return (
    <>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, GROUND_Y, cz]}
        material={shadowMat}
        receiveShadow
        onClick={(e) => {
          if (e.delta > 5) return
          const t = useToy.getState()
          t.selectRoom(null)
          t.selectAttraction(false)
        }}
      >
        <planeGeometry args={[240, 240]} />
      </mesh>
      <mesh
        ref={contactMesh}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx + 0.5, GROUND_Y + 0.004, cz + 0.3]}
        material={contact}
        renderOrder={1}
        raycast={() => null}
      >
        <planeGeometry args={[W, D]} />
      </mesh>
    </>
  )
}
