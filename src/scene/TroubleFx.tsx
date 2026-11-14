// What a trouble shows that the house's own dials cannot: rain over the open ground (the power trip and the rain's dim
// are dials in TwistDriver). One Points draw over the yards, positions built once per layout, the fall in the vertex
// shader: friendly toy rain, short soft drops, never a storm. Nothing draws while it is dry.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { isCoveredPatio, roomAt, siteOf, toWorld } from '../layout/derive'
import type { Layout } from '../layout/types'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { mulberry32 } from '../sim/rng'
import { useToy } from '../state/store'
import { env } from './env'

/** drops over the site on the desktop, and on the phone tier (narrow canvas) */
const DROPS = 1100
const DROPS_PHONE = 450
const PHONE_W = 720
/** metres a drop falls from, its size, and the drift sideways over the fall (a light breeze from the street) */
const FALL_H = 3.2
const DROP_M = 0.2
const DRIFT = 0.3
/** falls per second at full rain */
const RATE = 0.9
/** seconds the rain takes to come and to go */
const FADE_IN_S = 1.4
const FADE_OUT_S = 2.2

const rainMat = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 }, uK: { value: 0 }, uViewH: { value: 900 } },
  transparent: true,
  depthWrite: false,
  vertexShader: /* glsl */ `
    uniform float uTime; uniform float uK; uniform float uViewH;
    attribute float aPhase;
    varying float vA;
    void main() {
      float f = fract(aPhase - uTime * ${RATE.toFixed(3)});
      vec3 p = position;
      p.y += 0.04 + f * ${FALL_H.toFixed(2)};
      p.x += f * ${DRIFT.toFixed(2)};
      // in over the top of the fall, gone just before the ground (no drop lands in a guest's head)
      vA = uK * smoothstep(1.0, 0.86, f) * smoothstep(0.0, 0.06, f);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      gl_PointSize = ${DROP_M.toFixed(2)} * projectionMatrix[1][1] * 0.5 * uViewH;
    }`,
  fragmentShader: /* glsl */ `
    varying float vA;
    void main() {
      // a soft upright capsule: a toy drop, three times taller than it is wide
      vec2 c = gl_PointCoord - 0.5;
      float d = length(vec2(c.x * 3.2, max(abs(c.y) - 0.22, 0.0) * 2.2));
      float a = smoothstep(0.5, 0.28, d) * vA;
      if (a < 0.01) discard;
      gl_FragColor = vec4(0.74, 0.82, 1.0, a * 0.5);
    }`,
})

/** the drops' ground points (world space) over open ground: outside every room and every covered patio */
function dropsOf(layout: Layout, n: number) {
  const site = siteOf(layout)
  const dry = site.zones.filter(isCoveredPatio)
  const rnd = mulberry32(0x5eed + n)
  const pos = new Float32Array(n * 3)
  const phase = new Float32Array(n)
  let k = 0
  for (let tries = 0; k < n && tries < n * 6; tries++) {
    const x = site.x + rnd() * site.w
    const y = site.y + rnd() * site.d
    if (roomAt(layout, x, y)) continue
    if (dry.some((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.d)) continue
    const [X, Z] = toWorld(layout, x, y)
    pos[k * 3] = X - DRIFT / 2
    pos[k * 3 + 1] = groundY(layout, x, y)
    pos[k * 3 + 2] = Z
    phase[k] = rnd()
    k++
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos.subarray(0, k * 3), 3))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase.subarray(0, k), 1))
  return geo
}

export function TroubleFx({ layout }: { layout: Layout }) {
  const pts = useRef<THREE.Points>(null)
  const raw = useRef(0)
  const gl = useThree((s) => s.gl)
  const narrow = useThree((s) => s.size.width <= PHONE_W)
  const geo = useMemo(() => dropsOf(layout, narrow ? DROPS_PHONE : DROPS), [layout, narrow])
  useEffect(() => () => geo.dispose(), [geo])

  useFrame((_, dt) => {
    const s = useToy.getState()
    // the trailer's take carries the host's cues, so it rains in the trailer when it rains in the take
    const on = !!simFrame.world?.trouble.rain
    raw.current = on ? Math.min(1, raw.current + dt / FADE_IN_S) : Math.max(0, raw.current - dt / FADE_OUT_S)
    const p = pts.current
    if (!p) return
    p.visible = raw.current > 0
    if (!p.visible) return
    rainMat.uniforms.uK.value = raw.current
    rainMat.uniforms.uViewH.value = gl.domElement.height
    // reduced motion: the rain hangs still, so it still reads as rain without moving
    rainMat.uniforms.uTime.value = s.reducedMotion ? 0 : env.time
  })

  return <points ref={pts} geometry={geo} material={rainMat} visible={false} frustumCulled={false} renderOrder={3} raycast={() => null} />
}
