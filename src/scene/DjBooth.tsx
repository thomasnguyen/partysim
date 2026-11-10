// The DJ set's booth: a plum cabinet with two decks and a mixer on top and a jack-o'-lantern face and light strip on its
// front, standing on the set's spot (eventSpotOf: against the speaker's side, else the back lawn) whenever a DJ set is on
// the timeline. While the set plays the records spin and the face and strip pump on the speaker's beat. Three instanced
// draws for every booth together (body, records, glow); no light, shared materials. The sim blocks its circle.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toWorld } from '../layout/derive'
import type { Layout, PlacedYardProp } from '../layout/types'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { boothSpotsOf, eventSpotOf } from '../sim/places'
import { BOOTH_HALF_W, MAX_BOOTHS } from '../sim/tuning'
import type { PartyEvent } from '../sim/types'
import { useToy, type PartyState } from '../state/store'
import { beatPulse, clamp01, easeOutBack, env, smoothstep } from './env'

/** modelled at 0.92 x 0.44 m, then scaled to the sim's footprint (BOOTH_HALF_W) */
const W = 0.92
const D = 0.44
const K = (BOOTH_HALF_W * 2) / W
/** the cabinet's height; the top slab sits on it, the decks and the mixer on the slab */
const H = 0.56
const SLAB_Y = H + 0.025
const SLAB_TOP = SLAB_Y + 0.03
const DECK_X = 0.25
const DECK_TOP = SLAB_TOP + 0.035
const REC_Y = DECK_TOP + 0.008
/** revolutions a second while the set plays: quicker than a real 33, so it reads at toy scale */
const SPIN = 0.9
const POP_S = 0.42

/** one geometry, coloured per vertex: what is built from it shares one material and one draw */
function painted(g: THREE.BufferGeometry, color: string, x: number, y: number, z: number, ry = 0) {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  if (ry) out.rotateY(ry)
  out.translate(x, y, z)
  const c = new THREE.Color(color)
  const n = out.getAttribute('position').count
  const cols = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) cols.set([c.r, c.g, c.b], i * 3)
  out.setAttribute('color', new THREE.BufferAttribute(cols, 3))
  return out
}
const box = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r)

/** the cabinet, the top, two decks, the mixer and its knobs, two tonearms: clay colours, one merged geometry */
const bodyGeo = (() => {
  const parts = [
    painted(box(W - 0.04, H - 0.04, D - 0.02, 0.05), '#8e3f63', 0, H / 2, 0),
    painted(box(W + 0.04, 0.06, D + 0.06, 0.025), '#2b2132', 0, SLAB_Y, 0),
    painted(box(W + 0.02, 0.04, D + 0.02, 0.018), '#4a2640', 0, 0.02, 0),
    painted(box(0.36, 0.035, 0.36, 0.014), '#3a3040', -DECK_X, SLAB_TOP + 0.0175, 0),
    painted(box(0.36, 0.035, 0.36, 0.014), '#3a3040', DECK_X, SLAB_TOP + 0.0175, 0),
    painted(box(0.12, 0.05, 0.3, 0.014), '#17111b', 0, SLAB_TOP + 0.025, 0),
  ]
  for (let k = 0; k < 3; k++) parts.push(painted(new THREE.CylinderGeometry(0.014, 0.014, 0.022, 8), '#f3dfc2', 0, SLAB_TOP + 0.06, -0.08 + k * 0.07))
  for (const sx of [-1, 1]) {
    // the tonearm: a post at the deck's back corner and an arm reaching onto the record
    parts.push(painted(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 8), '#cbbfd6', sx * DECK_X + 0.14, DECK_TOP + 0.025, -0.13))
    parts.push(painted(new THREE.BoxGeometry(0.018, 0.014, 0.2), '#cbbfd6', sx * DECK_X + 0.1, DECK_TOP + 0.045, -0.05, 0.35))
  }
  const g = mergeGeometries(parts)
  g.computeVertexNormals()
  return g.scale(K, K, K)
})()

/** a record: the black disc, a pumpkin label and a cream tick near the rim, so the spin reads */
const recordGeo = (() => {
  const g = mergeGeometries([
    painted(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 28), '#17111b', 0, 0, 0),
    painted(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 16), '#ee7f2c', 0, 0, 0),
    painted(new THREE.BoxGeometry(0.05, 0.016, 0.018), '#f3dfc2', 0.105, 0, 0),
  ])
  g.computeVertexNormals()
  return g.scale(K, K, K)
})()

/** the glow on the front: a light strip under the top and a jack-o'-lantern face (two eyes, a zigzag grin) */
const glowGeo = (() => {
  const z = D / 2 - 0.004
  const flat = (pts: [number, number][]) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)))
    const g = new THREE.ShapeGeometry(s).toNonIndexed()
    g.deleteAttribute('uv')
    g.deleteAttribute('normal')
    return g
  }
  const strip = new THREE.PlaneGeometry(W - 0.12, 0.028).toNonIndexed()
  strip.deleteAttribute('uv')
  strip.deleteAttribute('normal')
  strip.translate(0, H - 0.07, 0)
  const eye = (cx: number) => flat([[cx - 0.055, 0.33], [cx + 0.055, 0.33], [cx, 0.42]])
  const grin = flat([
    [-0.15, 0.25], [-0.1, 0.2], [-0.05, 0.235], [0, 0.19], [0.05, 0.235], [0.1, 0.2], [0.15, 0.25],
    [0.115, 0.15], [0.055, 0.175], [0, 0.135], [-0.055, 0.175], [-0.115, 0.15],
  ])
  const g = mergeGeometries([strip, eye(-0.09), eye(0.09), grin])
  g.translate(0, 0, z + 0.016)
  return g.scale(K, K, K)
})()

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05, flatShading: true })
const recordMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15 })
/** gold, like the speaker's strip (delight is gold); above 1 at night so the bloom catches it on the beat */
const glowMat = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false, side: THREE.DoubleSide })
const GLOW_DAY = new THREE.Color('#9a6a2c')
const GLOW_NIGHT = new THREE.Color('#ffc93f')

type Attraction = PartyState['attraction']
interface Booth {
  x: number
  y: number
  yaw: number
  gy: number
}
const m4 = new THREE.Matrix4()
const q = new THREE.Quaternion()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()
const up = new THREE.Vector3(0, 1, 0)
const off = new THREE.Vector3()
const col = new THREE.Color()

/** every DJ set's booth; nothing mounts while the timeline has none */
export function DjBooths() {
  const has = useToy((s) => s.party.events.some((e) => e.style === 'dj'))
  return has ? <Booths /> : null
}

function Booths() {
  const body = useRef<THREE.InstancedMesh>(null)
  const records = useRef<THREE.InstancedMesh>(null)
  const glow = useRef<THREE.InstancedMesh>(null)
  const st = useMemo(
    () => ({
      events: null as readonly PartyEvent[] | null,
      layout: null as Layout | null,
      attraction: null as Attraction | null,
      yard: null as readonly PlacedYardProp[] | null,
      booths: [] as Booth[],
      /** the sets' windows, party minutes, and which booth each plays at */
      at: new Float32Array(16),
      end: new Float32Array(16),
      of: new Int8Array(16),
      sets: 0,
      appear: new Float32Array(MAX_BOOTHS),
      spin: new Float32Array(MAX_BOOTHS * 2),
      live: new Float32Array(MAX_BOOTHS),
    }),
    [],
  )

  // the glow's per-booth colour exists from the first frame, so its shader never recompiles mid-night
  useLayoutEffect(() => {
    const gl = glow.current
    if (!gl) return
    for (let k = 0; k < MAX_BOOTHS; k++) gl.setColorAt(k, col.set('#ffffff'))
  }, [])

  useFrame((_, dt) => {
    const b = body.current
    const r = records.current
    const gl = glow.current
    if (!b || !r || !gl) return
    const { party, layout, yardProps, reducedMotion } = useToy.getState()
    if (st.events !== party.events || st.layout !== layout || st.attraction !== party.attraction || st.yard !== yardProps) {
      st.events = party.events
      st.layout = layout
      st.attraction = party.attraction
      st.yard = yardProps
      const spots = boothSpotsOf(party.events, layout, party.attraction, yardProps).slice(0, MAX_BOOTHS)
      // against a speaker it turns with the speaker; elsewhere it faces south, toward the house
      const spk = yardProps.find((p) => p.kind === 'speaker')
      const next = spots.map((p) => ({ x: p.x, y: p.y, yaw: spk && Math.abs(spk.x - p.x) + Math.abs(spk.y - p.y) < 1.2 ? spk.yaw : 0, gy: groundY(layout, p.x, p.y) }))
      // a booth that came or moved lands again; one standing where it stood stays put
      for (let k = 0; k < next.length; k++) {
        const was = st.booths[k]
        if (!was || Math.hypot(was.x - next[k].x, was.y - next[k].y) > 0.05) st.appear[k] = reducedMotion ? 1 : 0
      }
      st.booths = next
      st.sets = 0
      for (const ev of party.events) {
        if (ev.style !== 'dj' || st.sets >= st.at.length) continue
        const p = eventSpotOf(ev, layout, party.attraction, yardProps)
        let k = 0
        while (k < next.length - 1 && Math.hypot(next[k].x - p.x, next[k].y - p.y) > 0.05) k++
        st.at[st.sets] = ev.at
        st.end[st.sets] = ev.at + ev.duration
        st.of[st.sets] = k
        st.sets++
      }
    }

    const n = st.booths.length
    b.count = n
    r.count = n * 2
    gl.count = n
    const minute = simFrame.world?.minute ?? party.minute
    const night = smoothstep(0.15, 0.8, env.haunt)
    const pulse = reducedMotion ? 0.5 : beatPulse()
    for (let k = 0; k < n; k++) {
      const bt = st.booths[k]
      let on = 0
      for (let s = 0; s < st.sets; s++) if (st.of[s] === k && minute >= st.at[s] && minute < st.end[s]) on = 1
      // the set eases on and off over a second, so a seek into it does not snap
      st.live[k] += (on - st.live[k]) * Math.min(1, dt * 4)
      if (st.appear[k] < 1) st.appear[k] = clamp01(st.appear[k] + dt / POP_S)
      const grow = st.appear[k] >= 1 ? 1 : easeOutBack(st.appear[k], 1.4)
      const [X, Z] = toWorld(layout, bt.x, bt.y)
      q.setFromAxisAngle(up, bt.yaw)
      pos.set(X, bt.gy, Z)
      scl.set(grow, grow, grow)
      m4.compose(pos, q, scl)
      b.setMatrixAt(k, m4)
      gl.setMatrixAt(k, m4)
      const live = st.live[k]
      col.copy(GLOW_DAY).lerp(GLOW_NIGHT, night).multiplyScalar(0.55 + live * (0.35 + (0.6 + 1.4 * night) * pulse))
      gl.setColorAt(k, col)
      for (let d = 0; d < 2; d++) {
        const i = k * 2 + d
        if (!reducedMotion) st.spin[i] += dt * SPIN * Math.PI * 2 * live * (d ? 1 : 1.04)
        off.set(d ? DECK_X : -DECK_X, REC_Y, 0).multiplyScalar(grow * K).applyQuaternion(q)
        pos.set(X + off.x, bt.gy + off.y, Z + off.z)
        q.setFromAxisAngle(up, bt.yaw - st.spin[i])
        m4.compose(pos, q, scl)
        r.setMatrixAt(i, m4)
        q.setFromAxisAngle(up, bt.yaw)
      }
    }
    b.instanceMatrix.needsUpdate = true
    r.instanceMatrix.needsUpdate = true
    gl.instanceMatrix.needsUpdate = true
    if (gl.instanceColor) gl.instanceColor.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={body} args={[bodyGeo, bodyMat, MAX_BOOTHS]} count={0} castShadow receiveShadow frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={records} args={[recordGeo, recordMat, MAX_BOOTHS * 2]} count={0} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={glow} args={[glowGeo, glowMat, MAX_BOOTHS]} count={0} frustumCulled={false} raycast={() => null} />
    </>
  )
}
