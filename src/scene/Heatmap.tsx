// The crowd heatmap: one draping mesh over the sim's walk grid, one draw call.
// Every frame it feeds the live guests into src/insight/field (O(guests)); at most 4x a second, while visible, it
// repaints the chosen lens (insight/lenses.ts) into an RGBA8 DataTexture (R = heat, G = walkable) that a tiny shader
// maps through that lens's colour ramp. The Loud lens's R is the distance to the nearest speaker, drawn as rings.
// Two texture slots: a lens change paints the new lens into the other slot and cross-fades (opacity only).
// The mesh follows the floor (house floor, steps, yard), so doorway jams show instead of hiding under the plinth.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { toWorld } from '../layout/derive'
import type { Layout } from '../layout/types'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { SPEAKER_LOUD, SPEAKER_REACH } from '../sim/tuning'
import { accumulate, heat, LOUD_RANGE, paint } from '../insight/field'
import { LENSES, lensIndex } from '../insight/lenses'
import { useInsight } from '../insight/store'
import { lastDebug } from '../insight/analyze'
import { useToy } from '../state/store'
import { YARD_Y, FLOOR_Y } from '../layout/heights'
import { MUSIC_BPM, beatClock } from './env'

/** --dur-base */
const FADE_S = 0.22
const PAINT_EVERY = 0.25
const ANALYZE_EVERY = 2
/** metres between the Loud lens's rings; one ring travels out per beat of the song */
const RING_GAP = 0.8

const vert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const frag = /* glsl */ `
uniform sampler2D uMapA;
uniform sampler2D uMapB;
uniform float uOpacity;
uniform float uMix;
uniform vec3 uA[3];
uniform vec3 uB[3];
uniform float uLoudA;
uniform float uLoudB;
uniform float uRange;
uniform float uReach;
uniform float uLoud;
uniform float uBeat;
uniform float uGap;
varying vec2 vUv;

// transparent -> low haze -> mid -> the top colour only at the very top (the jams)
vec4 heatOf(float v, vec3 c0, vec3 c1, vec3 c2) {
  float a = 0.35 * smoothstep(0.03, 0.25, v) + 0.27 * smoothstep(0.25, 0.7, v) + 0.2 * smoothstep(0.8, 1.0, v);
  vec3 col = mix(c0, c1, smoothstep(0.25, 0.7, v));
  col = mix(col, c2, smoothstep(0.8, 1.0, v));
  return vec4(col, a);
}

// the speaker's reach as a picture: a filled dance floor, then a band of rings travelling outwards to the edge where
// talk becomes possible again (both radii are the sim's own, tuning.ts)
vec4 loudOf(float r, vec3 floorC, vec3 bandC, vec3 crestC) {
  float d = r * uRange;
  float onFloor = 1.0 - smoothstep(uReach - 0.1, uReach + 0.1, d);
  float inBand = (1.0 - onFloor) * (1.0 - smoothstep(uLoud - 0.15, uLoud + 0.15, d));
  float ph = fract(d / uGap - uBeat);
  float ring = pow(1.0 - abs(ph * 2.0 - 1.0), 5.0) * (1.0 - 0.55 * smoothstep(uReach, uLoud, d));
  float edge = 1.0 - smoothstep(0.0, 0.09, abs(d - uLoud));
  float rim = 1.0 - smoothstep(0.0, 0.07, abs(d - uReach));
  vec3 col = mix(bandC, floorC, onFloor);
  col = mix(col, crestC, ring * inBand * 0.7 + edge * 0.6);
  float a = onFloor * (0.4 + 0.12 * ring) + inBand * (0.1 + 0.36 * ring) + edge * 0.55 + rim * 0.35;
  return vec4(col, min(a, 0.85));
}

void main() {
  vec4 ta = texture2D(uMapA, vUv);
  vec4 tb = texture2D(uMapB, vUv);
  vec4 a = uLoudA > 0.5 ? loudOf(ta.r, uA[0], uA[1], uA[2]) : heatOf(ta.r, uA[0], uA[1], uA[2]);
  vec4 b = uLoudB > 0.5 ? loudOf(tb.r, uB[0], uB[1], uB[2]) : heatOf(tb.r, uB[0], uB[1], uB[2]);
  float wa = a.a * (1.0 - uMix);
  float wb = b.a * uMix;
  float al = wa + wb;
  vec3 col = (a.rgb * wa + b.rgb * wb) / max(al, 1e-4);
  float walk = smoothstep(0.55, 0.9, max(ta.g, tb.g));
  gl_FragColor = vec4(col, al * walk * uOpacity);
}`

/** one texture slot: its pixels, its texture and the lens painted into it */
interface Slot {
  data: Uint8Array
  tex: THREE.DataTexture | null
  lens: number
}

function makeTexture(data: Uint8Array) {
  const tex = new THREE.DataTexture(data, heat.cols, heat.rows, THREE.RGBAFormat, THREE.UnsignedByteType)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.generateMipmaps = false
  tex.wrapS = THREE.ClampToEdgeWrapping
  tex.wrapT = THREE.ClampToEdgeWrapping
  return tex
}

/** point a slot's ramp uniforms at lens `li` (THREE.Color takes the sRGB hex into the linear working space) */
function setRamp(ramp: THREE.Color[], loud: { value: number }, li: number) {
  const lens = LENSES[li]
  for (let j = 0; j < 3; j++) ramp[j].set(lens.ramp[j])
  // the Flow ramp's top stop is lifted a touch so the jams read white-hot (as before the lenses)
  if (lens.id === 'flow') ramp[2].multiplyScalar(1.1)
  loud.value = lens.source.by === 'speakers' ? 1 : 0
}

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
  const st = useRef({
    key: '',
    epoch: -1,
    opacity: 0,
    paintAt: 0,
    painted: -1,
    analyzeAt: 0,
    wasShown: false,
    /** the slot on top (uMix 0 = A, 1 = B), the eased mix, and whether the top slot still needs its first paint */
    front: 0,
    mix: 0,
    dirty: false,
    slots: [
      { data: new Uint8Array(4), tex: null, lens: 0 },
      { data: new Uint8Array(4), tex: null, lens: 0 },
    ] as Slot[],
  })
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: {
          uMapA: { value: null as THREE.DataTexture | null },
          uMapB: { value: null as THREE.DataTexture | null },
          uOpacity: { value: 0 },
          uMix: { value: 0 },
          uA: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
          uB: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color()] },
          uLoudA: { value: 0 },
          uLoudB: { value: 0 },
          uRange: { value: LOUD_RANGE },
          uReach: { value: SPEAKER_REACH },
          uLoud: { value: SPEAKER_LOUD },
          uBeat: { value: 0 },
          uGap: { value: RING_GAP },
        },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    [],
  )
  useEffect(() => {
    const u = mat.uniforms
    setRamp(u.uA.value as THREE.Color[], u.uLoudA, 0)
    setRamp(u.uB.value as THREE.Color[], u.uLoudB, 0)
  }, [mat])
  useEffect(
    () => () => {
      mat.dispose()
      for (const sl of st.current.slots) sl.tex?.dispose()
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
    const u = mat.uniforms

    // (re)build the drape and its textures when the grid changes shape
    if (heat.epoch !== s.epoch) {
      s.epoch = heat.epoch
      s.painted = -1
      const L = world.layout
      const key = `${L.id}:${L.width}x${L.depth}:${heat.cols}x${heat.rows}:${heat.x0},${heat.y0}`
      if (key !== s.key) {
        s.key = key
        m.geometry.dispose()
        m.geometry = buildGeometry(L)
        for (const sl of s.slots) {
          sl.tex?.dispose()
          sl.data = new Uint8Array(heat.cols * heat.rows * 4)
          sl.tex = makeTexture(sl.data)
        }
        u.uMapA.value = s.slots[0].tex
        u.uMapB.value = s.slots[1].tex
      }
    }

    const ins = useInsight.getState()
    const toy = useToy.getState()
    const show = ins.show
    // the trailer is its own picture: the glow fades out while it plays; the toggle itself is left alone
    const target = show && !toy.cinematic ? 1 : 0
    const step = Math.min(dt, 0.1) / FADE_S
    s.opacity = target > s.opacity ? Math.min(1, s.opacity + step) : Math.max(0, s.opacity - step)
    u.uOpacity.value = s.opacity
    m.visible = s.opacity > 0.001

    // a new lens goes into the slot underneath, which then fades up over the old one
    const li = lensIndex(ins.lens)
    const front = s.slots[s.front]
    if (front.lens !== li) {
      s.front ^= 1
      const next = s.slots[s.front]
      next.lens = li
      setRamp((s.front ? u.uB.value : u.uA.value) as THREE.Color[], s.front ? u.uLoudB : u.uLoudA, li)
      s.dirty = true
      // an invisible heatmap, or reduced motion, just swaps
      if (!m.visible || toy.reducedMotion) s.mix = s.front
    }
    s.mix = s.front > s.mix ? Math.min(1, s.mix + step) : Math.max(0, s.mix - step)
    u.uMix.value = s.mix
    if (!toy.reducedMotion) u.uBeat.value = (beatClock() * MUSIC_BPM) / 60

    if (m.visible) {
      s.paintAt -= dt
      const loud = LENSES[li].source.by === 'speakers'
      if (s.dirty || ((s.paintAt <= 0 || !s.wasShown) && (loud || s.painted !== heat.version))) {
        s.paintAt = PAINT_EVERY
        s.painted = heat.version
        s.dirty = false
        const sl = s.slots[s.front]
        const p0 = performance.now()
        paint(sl.data, li)
        lastDebug.paintMs = performance.now() - p0
        if (sl.tex) sl.tex.needsUpdate = true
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
