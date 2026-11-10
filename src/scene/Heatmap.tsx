// The crowd-flow heatmap: one draping mesh over the sim's walk grid, one draw call.
// Every frame it feeds the live guests into src/insight/field (O(guests)); at most 4x a second, while visible, it
// repaints an RGBA8 DataTexture (R = heat, G = walkable) that a tiny shader maps to amber -> pumpkin -> hot pink.
// The mesh follows the floor (house floor, steps, yard), so doorway jams show instead of hiding under the plinth.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { toWorld } from '../layout/derive'
import type { Layout } from '../layout/types'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { accumulate, heat, paint } from '../insight/field'
import { useInsight } from '../insight/store'
import { lastDebug } from '../insight/analyze'
import { useToy } from '../state/store'
import { YARD_Y, FLOOR_Y } from '../layout/heights'

/** --dur-base */
const FADE_S = 0.22
const PAINT_EVERY = 0.25
const ANALYZE_EVERY = 2

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const frag = /* glsl */ `
uniform sampler2D uMap;
uniform float uOpacity;
uniform vec3 uA;
uniform vec3 uB;
uniform vec3 uC;
varying vec2 vUv;
void main() {
  vec4 t = texture2D(uMap, vUv);
  float v = t.r;
  float walk = smoothstep(0.55, 0.9, t.g);
  // transparent -> amber haze -> pumpkin -> hot white-pink only at the very top (the jams)
  float a = 0.35 * smoothstep(0.03, 0.25, v) + 0.27 * smoothstep(0.25, 0.7, v) + 0.2 * smoothstep(0.8, 1.0, v);
  vec3 col = mix(uA, uB, smoothstep(0.25, 0.7, v));
  col = mix(col, uC, smoothstep(0.8, 1.0, v));
  gl_FragColor = vec4(col, a * walk * uOpacity);
}`

/** the floor under a grid corner, lifted clear of pavers, rugs and step treads */
function surfaceY(layout: Layout, x: number, y: number) {
  const g = groundY(layout, x, y)
  if (g >= FLOOR_Y - 1e-4) return FLOOR_Y + 0.045
  if (g > YARD_Y + 1e-4) return g + 0.07
  return YARD_Y + 0.035
}

function buildGeometry(layout: Layout) {
  const { cols, rows, cell, x0, y0 } = heat
  const nv = (cols + 1) * (rows + 1)
  const pos = new Float32Array(nv * 3)
  const uv = new Float32Array(nv * 2)
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const i = r * (cols + 1) + c
      const px = x0 + c * cell
      const py = y0 + r * cell
      const [X, Z] = toWorld(layout, px, py)
      pos[i * 3] = X
      pos[i * 3 + 1] = surfaceY(layout, px, py)
      pos[i * 3 + 2] = Z
      // texel centres sit on cell centres: corner c maps to u = c / cols
      uv[i * 2] = c / cols
      uv[i * 2 + 1] = r / rows
    }
  }
  const idx = new Uint32Array(cols * rows * 6)
  let o = 0
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c
      const b = a + 1
      const d = a + cols + 1
      const e = d + 1
      // faces up (+Y): plan y grows toward +Z
      idx[o++] = a
      idx[o++] = d
      idx[o++] = b
      idx[o++] = b
      idx[o++] = d
      idx[o++] = e
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(new THREE.BufferAttribute(idx, 1))
  g.computeBoundingSphere()
  return g
}

export function Heatmap() {
  const mesh = useRef<THREE.Mesh>(null)
  const st = useRef({ key: '', epoch: -1, opacity: 0, paintAt: 0, painted: -1, analyzeAt: 0, wasShown: false, data: new Uint8Array(4) })
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uMap: { value: null as THREE.DataTexture | null },
          uOpacity: { value: 0 },
          // THREE.Color converts the sRGB hex to the linear working space the composer expects
          uA: { value: new THREE.Color('#ffb45a') },
          uB: { value: new THREE.Color('#ff8a3d') },
          uC: { value: new THREE.Color('#ffd6e6').multiplyScalar(1.1) },
        },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )
  useEffect(
    () => () => {
      mat.dispose()
      ;(mat.uniforms.uMap.value as THREE.DataTexture | null)?.dispose()
      mesh.current?.geometry.dispose()
    },
    [mat],
  )

  useFrame((_, dt) => {
    const m = mesh.current
    const world = simFrame.world
    if (!m || !world) return
    const t0 = performance.now()
    accumulate(world)
    lastDebug.accMs = performance.now() - t0
    const s = st.current

    // (re)build the drape and its texture when the grid changes shape
    if (heat.epoch !== s.epoch) {
      s.epoch = heat.epoch
      s.painted = -1
      const L = world.layout
      const key = `${L.id}:${L.width}x${L.depth}:${heat.cols}x${heat.rows}:${heat.x0},${heat.y0}`
      if (key !== s.key) {
        s.key = key
        m.geometry.dispose()
        m.geometry = buildGeometry(L)
        ;(mat.uniforms.uMap.value as THREE.DataTexture | null)?.dispose()
        s.data = new Uint8Array(heat.cols * heat.rows * 4)
        const tex = new THREE.DataTexture(s.data, heat.cols, heat.rows, THREE.RGBAFormat, THREE.UnsignedByteType)
        tex.magFilter = THREE.LinearFilter
        tex.minFilter = THREE.LinearFilter
        tex.generateMipmaps = false
        tex.wrapS = THREE.ClampToEdgeWrapping
        tex.wrapT = THREE.ClampToEdgeWrapping
        mat.uniforms.uMap.value = tex
      }
    }

    const ins = useInsight.getState()
    const show = ins.show
    // the trailer is its own picture: the glow fades out while it plays; the toggle itself is left alone
    const target = show && !useToy.getState().cinematic ? 1 : 0
    const step = Math.min(dt, 0.1) / FADE_S
    s.opacity = target > s.opacity ? Math.min(1, s.opacity + step) : Math.max(0, s.opacity - step)
    mat.uniforms.uOpacity.value = s.opacity
    m.visible = s.opacity > 0.001

    if (m.visible) {
      s.paintAt -= dt
      if ((s.paintAt <= 0 || !s.wasShown) && s.painted !== heat.version) {
        s.paintAt = PAINT_EVERY
        s.painted = heat.version
        const p0 = performance.now()
        paint(s.data)
        lastDebug.paintMs = performance.now() - p0
        const tex = mat.uniforms.uMap.value as THREE.DataTexture | null
        if (tex) tex.needsUpdate = true
      }
    }
    if (show) {
      s.analyzeAt -= dt
      if (s.analyzeAt <= 0 || !s.wasShown) {
        s.analyzeAt = ANALYZE_EVERY
        ins.analyze()
      }
    }
    s.wasShown = show
  })

  return (
    <mesh ref={mesh} material={mat} visible={false} frustumCulled={false} renderOrder={1} raycast={() => null}>
      <bufferGeometry />
    </mesh>
  )
}
