// The drinks station: walnut table, punch dispenser, cups, a bat garland and a string of bulbs. The sim owns the
// blocked footprint. Long axis is local X, facing is local +Z, matching the sim's facing vector. The house's own table
// is dragged with ./yardDrag (state/tableActions.ts says where it may stand and replays the night with it moved).
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout } from '../layout/types'
import { siteOf } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { LONG_HALF_ACROSS, LONG_HALF_ALONG } from '../sim/types'
import { canStand, moveTable, TABLE_CLEAR } from '../state/tableActions'
import { useArrival, WAVE } from './arrival'
import { batGeometry } from './Atmosphere'
import { env, smoothstep } from './env'
import { glowTexture } from './textures'
import { newCarry, newRingFade, poseCarried, poseRing, ringGeo, ringMaterial, useGroundDrag } from './yardDrag'

const walnut = new THREE.MeshStandardMaterial({ color: '#8a4f33', roughness: 0.8, metalness: 0 })
const walnutDark = new THREE.MeshStandardMaterial({ color: '#6a3a28', roughness: 0.84, metalness: 0 })
const plum = new THREE.MeshStandardMaterial({ color: '#6e3450', roughness: 0.8, metalness: 0 })
const cream = new THREE.MeshStandardMaterial({ color: '#f3dfc2', roughness: 0.75, metalness: 0 })
const punch = new THREE.MeshStandardMaterial({ color: '#f58a24', roughness: 0.45, metalness: 0, emissive: '#d9560a', emissiveIntensity: 0.15 })
const glass = new THREE.MeshStandardMaterial({ color: '#ffe9d2', roughness: 0.2, metalness: 0, transparent: true, opacity: 0.28, depthWrite: false })
const tap = new THREE.MeshStandardMaterial({ color: '#5a2c3e', roughness: 0.7, metalness: 0 })
const paper = new THREE.MeshBasicMaterial({ color: '#30162e', side: THREE.DoubleSide })
const cord = new THREE.MeshBasicMaterial({ color: '#34202e' })
const bulb = new THREE.MeshBasicMaterial({ color: '#b08a62', toneMapped: false })
const bulbGlow = new THREE.MeshBasicMaterial({
  map: glowTexture(),
  color: '#ffb25a',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
  side: THREE.DoubleSide,
})
const poolMat = new THREE.MeshBasicMaterial({
  map: glowTexture(),
  color: '#ff9a4a',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
})
const BULB_DAY = new THREE.Color('#b08a62')
// above 1.0 so the bulbs and the bar lantern reach the bloom threshold at night
const BULB_NIGHT = new THREE.Color('#ffc27a').multiplyScalar(2.6)
const extrasMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, flatShading: true, side: THREE.DoubleSide })

const SPAN = 2.3
const POST_Y = 2.02
const sag = (x: number, depth: number) => POST_Y - depth * (1 - Math.pow((2 * x) / SPAN, 2))

const buildGeometry = () => {
  const curve = (depth: number, y0 = 0) => {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= 14; i++) {
      const x = -SPAN / 2 + (SPAN * i) / 14
      pts.push(new THREE.Vector3(x, sag(x, depth) + y0, 0))
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, 0.012, 4)
  }
  const cords = mergeGeometries([curve(0.24), curve(0.42, -0.1)].map((g) => {
    const out = g.toNonIndexed()
    out.deleteAttribute('uv')
    return out
  }), false)
  const bulbs: THREE.BufferGeometry[] = []
  const glows: THREE.BufferGeometry[] = []
  for (let i = 0; i < 9; i++) {
    const x = -SPAN / 2 + (SPAN * (i + 0.5)) / 9
    const y = sag(x, 0.24) - 0.045
    const b = new THREE.IcosahedronGeometry(0.046, 1)
    b.scale(1, 1.25, 1)
    b.translate(x, y, 0)
    b.deleteAttribute('uv')
    bulbs.push(b)
    const q = new THREE.PlaneGeometry(0.62, 0.62)
    q.translate(x, y, 0.03)
    glows.push(q.toNonIndexed())
  }
  return { cords, bulbs: mergeGeometries(bulbs, false), glows: mergeGeometries(glows, false), ...buildExtras() }
}

/** bottles on the table, a pennant bunting on the low cord, and a lantern frame: one vertex-coloured mesh */
const buildExtras = () => {
  const parts: THREE.BufferGeometry[] = []
  const put = (g: THREE.BufferGeometry, color: string, x: number, y: number, z: number) => {
    const out = g.index ? g.toNonIndexed() : g
    for (const k of Object.keys(out.attributes)) if (k !== 'position') out.deleteAttribute(k)
    out.translate(x, y, z)
    const c = new THREE.Color(color)
    const n = out.attributes.position.count
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
    out.setAttribute('color', new THREE.BufferAttribute(a, 3))
    parts.push(out)
  }
  const bottles: [number, number, string, number][] = [
    [0.02, -0.24, '#3f6b3a', 0.3],
    [0.14, -0.2, '#8a3d22', 0.26],
    [-0.08, -0.18, '#4b2a5c', 0.32],
    [0.24, -0.27, '#3f6b3a', 0.24],
  ]
  for (const [x, z, c, h] of bottles) {
    put(new THREE.CylinderGeometry(0.045, 0.048, h, 7), c, x, 0.79 + h / 2, z)
    put(new THREE.CylinderGeometry(0.016, 0.03, 0.1, 6), c, x, 0.79 + h + 0.05, z)
    put(new THREE.CylinderGeometry(0.047, 0.047, h * 0.32, 7), '#f1dcb8', x, 0.79 + h * 0.45, z)
  }
  // bunting on the lower cord, behind the table (cord at local z -0.5)
  const flags = 9
  const cols = ['#f0832e', '#7d5aa8', '#f3dfc2']
  for (let i = 0; i < flags; i++) {
    const x = -SPAN / 2 + (SPAN * (i + 0.5)) / flags
    const y = sag(x, 0.42) - 0.1
    const tri = new THREE.BufferGeometry()
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.09, 0, 0, 0.09, 0, 0, 0, -0.2, 0], 3))
    put(tri, cols[i % 3], x, y, -0.49)
  }
  // lantern frame at the right end of the table; its glass is the bulb material
  const L: [number, number, number] = [0.74, 0.79, -0.2]
  put(new THREE.BoxGeometry(0.18, 0.03, 0.18), '#2e2232', L[0], L[1] + 0.015, L[2])
  put(new THREE.ConeGeometry(0.13, 0.1, 4).rotateY(Math.PI / 4), '#2e2232', L[0], L[1] + 0.31, L[2])
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(new THREE.BoxGeometry(0.018, 0.24, 0.018), '#2e2232', L[0] + sx * 0.07, L[1] + 0.14, L[2] + sz * 0.07)
  put(new THREE.TorusGeometry(0.04, 0.008, 4, 8), '#2e2232', L[0], L[1] + 0.38, L[2])
  const extras = mergeGeometries(parts, false)
  extras.computeVertexNormals()
  const glass = new THREE.CylinderGeometry(0.06, 0.065, 0.2, 6)
  glass.translate(L[0], L[1] + 0.14, L[2])
  return { extras, lanternGlass: glass }
}

const LEG: [number, number, number][] = [
  [-0.76, 0.34, -0.28],
  [0.76, 0.34, -0.28],
  [-0.76, 0.34, 0.28],
  [0.76, 0.34, 0.28],
]
const CUPS: [number, number][] = [
  [0.28, 0.08],
  [0.56, -0.08],
  [0.66, 0.2],
  [0.38, 0.27],
]
const BATS: [number, number][] = [
  [-0.72, 0.34],
  [0, 0.42],
  [0.72, 0.34],
]

const HOUSE_BAR = { kind: 'drinks' } as const

/** `place` draws a second table wherever it says (a yard prop, maybe held mid-drag); without it, the site's own, which
 *  the host can pick up and carry */
export function Drinks({ layout, place }: { layout: Layout; place?: () => { x: number; y: number; yaw: number } }) {
  const geo = useMemo(buildGeometry, [])
  const root = useRef<THREE.Group>(null)
  const pop = useRef<THREE.Group>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useMemo(ringMaterial, [])
  useArrival(pop, 'pop', WAVE.at + WAVE.spread * 0.5, WAVE.dur)
  const start = siteOf(layout).drinks
  const placed = useRef({ x: NaN, y: NaN })
  const carry = useRef(newCarry())
  const fade = useRef(newRingFade())
  const own = !place
  const { drag, handlers } = useGroundDrag(layout, start, TABLE_CLEAR.long, (x, y) => moveTable(HOUSE_BAR, x, y), {
    ok: (x, y) => canStand(layout, HOUSE_BAR, x, y),
    homeOnRefuse: true,
    onGround: true,
  })
  const ground = (x: number, y: number) => groundY(layout, x, y) + 0.014
  useFrame((_, dt) => {
    const r = root.current
    if (r && own) {
      // the site's own table: where the world has it, or in the host's hand
      const d = simFrame.world?.drinks ?? start
      poseCarried(r, carry.current, drag.current, d.x, d.y, layout, ground, dt)
      r.rotation.y = d.yaw
      if (ring.current) poseRing(ring.current, ringMat, fade.current, drag.current, carry.current, layout, ground, TABLE_CLEAR.long, dt)
    } else if (r && place) {
      const d = place()
      if (d.x !== placed.current.x || d.y !== placed.current.y) {
        placed.current.x = d.x
        placed.current.y = d.y
        // the ground under a yard prop is the yard
        r.position.set(d.x - layout.width / 2, groundY(layout, d.x, d.y) + 0.014, d.y - layout.depth / 2)
        r.rotation.y = d.yaw
      }
    }
    const k = smoothstep(0.2, 0.75, env.haunt)
    bulb.color.copy(BULB_DAY).lerp(BULB_NIGHT, k)
    bulbGlow.opacity = k * 0.8
    poolMat.opacity = k * 0.42
    punch.emissiveIntensity = 0.15 + k * 0.5
  })
  return (
    <>
    {own && <mesh ref={ring} geometry={ringGeo} material={ringMat} visible={false} renderOrder={2} raycast={() => null} />}
    <group ref={root}>
      {/* the grab handle: an invisible box round the table and its posts */}
      {own && (
        <mesh visible={false} position={[0, 0.6, -0.1]} {...handlers}>
          <boxGeometry args={[2.1, 1.3, 1.3]} />
        </mesh>
      )}
      <group ref={pop}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0.1]} material={poolMat} raycast={() => null}>
          <planeGeometry args={[4.2, 3.4]} />
        </mesh>

        {/* table */}
        <RoundedBox args={[LONG_HALF_ALONG * 2, 0.1, LONG_HALF_ACROSS * 2]} radius={0.04} smoothness={2} position={[0, 0.74, 0]} material={walnut} castShadow receiveShadow />
        <RoundedBox args={[1.58, 0.1, 0.62]} radius={0.02} smoothness={1} position={[0, 0.64, 0]} material={walnutDark} castShadow />
        {LEG.map((p, i) => (
          <RoundedBox key={i} args={[0.15, 0.68, 0.15]} radius={0.03} smoothness={1} position={p} material={walnut} castShadow />
        ))}

        {/* dispenser */}
        <group position={[-0.4, 0.79, -0.02]}>
          <mesh position={[0, 0.045, 0]} material={plum} castShadow>
            <cylinderGeometry args={[0.2, 0.25, 0.09, 14]} />
          </mesh>
          <mesh position={[0, 0.3, 0]} scale={[1, 0.86, 1]} material={punch} castShadow>
            <sphereGeometry args={[0.235, 16, 12]} />
          </mesh>
          <mesh position={[0, 0.32, 0]} material={glass} renderOrder={2}>
            <sphereGeometry args={[0.275, 16, 12]} />
          </mesh>
          <mesh position={[0, 0.575, 0]} material={plum} castShadow>
            <cylinderGeometry args={[0.13, 0.17, 0.07, 12]} />
          </mesh>
          <mesh position={[0, 0.65, 0]} material={plum} castShadow>
            <sphereGeometry args={[0.068, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.21, 0.27]} material={tap}>
            <boxGeometry args={[0.05, 0.05, 0.11]} />
          </mesh>
          <mesh position={[0, 0.25, 0.3]} material={tap}>
            <boxGeometry args={[0.11, 0.03, 0.035]} />
          </mesh>
        </group>

        <mesh geometry={geo.extras} material={extrasMat} castShadow raycast={() => null} />
        <mesh geometry={geo.lanternGlass} material={bulb} raycast={() => null} />

        {/* cups */}
        {CUPS.map(([x, z], i) => (
          <mesh key={i} position={[x, 0.86, z]} material={cream} castShadow>
            <cylinderGeometry args={[0.078, 0.058, 0.15, 10]} />
          </mesh>
        ))}

        {/* posts, garland and bulbs strung behind the table */}
        <group position={[0, 0, -0.5]}>
          {[-SPAN / 2, SPAN / 2].map((x) => (
            <group key={x} position={[x, 0, 0]}>
              <RoundedBox args={[0.1, POST_Y + 0.04, 0.1]} radius={0.025} smoothness={1} position={[0, (POST_Y + 0.04) / 2, 0]} material={walnutDark} castShadow />
              <mesh position={[0, POST_Y + 0.07, 0]} material={walnut}>
                <sphereGeometry args={[0.07, 8, 6]} />
              </mesh>
            </group>
          ))}
          <mesh geometry={geo.cords} material={cord} raycast={() => null} />
          <mesh geometry={geo.bulbs} material={bulb} raycast={() => null} />
          <mesh geometry={geo.glows} material={bulbGlow} raycast={() => null} />
          {BATS.map(([x, drop], i) => (
            <mesh
              key={i}
              geometry={batGeometry()}
              material={paper}
              position={[x, sag(x, drop) - 0.26, 0.01]}
              rotation={[0, 0, (x / SPAN) * 0.5]}
              scale={1.1}
              raycast={() => null}
            />
          ))}
        </group>
      </group>
    </group>
    </>
  )
}
