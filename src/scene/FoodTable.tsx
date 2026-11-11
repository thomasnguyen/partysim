// The food tables: the house's own (in the dining room or kitchen, else on the back lawn; sim/places.ts picks the spot)
// and a second one the host may set out. A walnut table like the drinks station, a cloth runner, a bowl, a tray of
// treats and a pumpkin pie. Dragged with ./yardDrag, indoors or out; the sim owns the blocked footprint and the line.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, PlacedYardProp } from '../layout/types'
import { groundY } from '../sim/elevation'
import { foodPlaceable, foodTablesOf } from '../sim/places'
import { FOOD_HALF_D, FOOD_HALF_W } from '../sim/tuning'
import type { TableSpot } from '../sim/types'
import { moveFood } from '../state/musicBeat'
import { useToy } from '../state/store'
import { useArrival, WAVE } from './arrival'
import { env, lampFlicker, smoothstep } from './env'
import { glowTexture } from './textures'
import { useYardDrag } from './yardDrag'

const walnut = new THREE.MeshStandardMaterial({ color: '#8a4f33', roughness: 0.8, metalness: 0 })
const walnutDark = new THREE.MeshStandardMaterial({ color: '#6a3a28', roughness: 0.84, metalness: 0 })
const runner = new THREE.MeshStandardMaterial({ color: '#6e3450', roughness: 0.9, metalness: 0 })
const dishes = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, flatShading: true })
const cloth = new THREE.MeshStandardMaterial({ color: '#f6e7cf', roughness: 0.92, metalness: 0 })
const hem = new THREE.MeshStandardMaterial({ color: '#ee7f2c', roughness: 0.85, metalness: 0 })
// the candle flames and the painted pool of their light: dim by day, past the bloom threshold at night
const flame = new THREE.MeshBasicMaterial({ color: '#b08a62', toneMapped: false })
const FLAME_DAY = new THREE.Color('#e0b070')
const FLAME_NIGHT = new THREE.Color('#ffc27a').multiplyScalar(2.6)
const poolMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#ffa55a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
/** where the two candlesticks and the tiered stand's top candle burn, table space */
const FLAMES: [number, number, number][] = [
  [-0.5, 0.42, -0.2],
  [0.5, 0.42, -0.2],
]

const TOP_Y = 0.74
/** the spread was laid out on a 1.1 m table; a longer table spreads it out */
const KX = FOOD_HALF_W / 0.55
const LEGS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
]

/** the dishes as one painted mesh: a bowl of apples, a tray of orange treats, a pumpkin pie, a stack of plates */
function dishGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const put = (g: THREE.BufferGeometry, hex: string, x: number, y: number, z: number) => {
    const out = (g.index ? g.toNonIndexed() : g).translate(x * KX, y, z)
    out.deleteAttribute('uv')
    const c = new THREE.Color(hex)
    const col = new Float32Array(out.attributes.position.count * 3)
    for (let k = 0; k < col.length; k += 3) c.toArray(col, k)
    out.setAttribute('color', new THREE.BufferAttribute(col, 3))
    parts.push(out)
  }
  const y0 = TOP_Y + 0.05
  // the bowl, apples heaped in it
  put(new THREE.CylinderGeometry(0.17, 0.1, 0.11, 14, 1, true), '#f3dfc2', -0.32, y0 + 0.055, -0.04)
  put(new THREE.CylinderGeometry(0.1, 0.1, 0.01, 14), '#f3dfc2', -0.32, y0 + 0.005, -0.04)
  for (const [ax, az, hex] of [[-0.06, 0, '#c8432e'], [0.05, 0.04, '#a9c47a'], [0, -0.06, '#c8432e'], [0.02, 0.06, '#c8432e']] as const) {
    put(new THREE.SphereGeometry(0.06, 8, 6), hex, -0.32 + ax, y0 + 0.11, -0.04 + az)
  }
  // the tray of treats
  put(new THREE.BoxGeometry(0.36, 0.025, 0.24), '#2e2232', 0.08, y0 + 0.012, 0.08)
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) put(new THREE.BoxGeometry(0.07, 0.05, 0.07), i === 1 && j === 0 ? '#3a2a54' : '#ee7f2c', 0.08 + (i - 1) * 0.1, y0 + 0.05, 0.08 + (j - 0.5) * 0.1)
  // the pumpkin pie: a crust and its orange top, one slice gone
  put(new THREE.CylinderGeometry(0.16, 0.14, 0.05, 18), '#d9a15f', 0.38, y0 + 0.025, -0.08)
  put(new THREE.CylinderGeometry(0.135, 0.135, 0.012, 18, 1, false, 0.6, Math.PI * 2 - 0.9), '#e8742a', 0.38, y0 + 0.054, -0.08)
  // a stack of plates at the front corner, where the line starts
  for (let k = 0; k < 4; k++) put(new THREE.CylinderGeometry(0.12, 0.1, 0.014, 14), k % 2 ? '#efe3c8' : '#f6ead8', -0.42, y0 + 0.007 + k * 0.016, 0.17)
  // a tiered stand of cupcakes at the back, so the table has a silhouette from across the lawn
  const sx = 0.03
  const sz = -0.17
  put(new THREE.CylinderGeometry(0.02, 0.05, 0.3, 8), '#f3dfc2', sx, y0 + 0.15, sz)
  put(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 16), '#f6ead8', sx, y0 + 0.13, sz)
  put(new THREE.CylinderGeometry(0.095, 0.095, 0.014, 14), '#f6ead8', sx, y0 + 0.27, sz)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + 0.4
    put(new THREE.CylinderGeometry(0.036, 0.028, 0.04, 8), k % 2 ? '#3a2a54' : '#7a4a2c', sx + Math.cos(a) * 0.1, y0 + 0.157, sz + Math.sin(a) * 0.1)
    put(new THREE.SphereGeometry(0.036, 7, 5), k % 2 ? '#ee7f2c' : '#f6ead8', sx + Math.cos(a) * 0.1, y0 + 0.185, sz + Math.sin(a) * 0.1)
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2
    put(new THREE.CylinderGeometry(0.034, 0.026, 0.04, 8), '#3a2a54', sx + Math.cos(a) * 0.052, y0 + 0.297, sz + Math.sin(a) * 0.052)
    put(new THREE.SphereGeometry(0.034, 7, 5), k === 0 ? '#f6ead8' : '#ee7f2c', sx + Math.cos(a) * 0.052, y0 + 0.325, sz + Math.sin(a) * 0.052)
  }
  // two candlesticks at the back corners; their flames are a separate glowing mesh
  for (const [fx, fy, fz] of FLAMES) {
    put(new THREE.CylinderGeometry(0.055, 0.07, 0.03, 10), '#2e2232', fx, y0 + 0.015, fz)
    put(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 8), '#2e2232', fx, y0 + 0.13, fz)
    put(new THREE.CylinderGeometry(0.026, 0.026, 0.16, 8), '#f6ead8', fx, y0 + fy - 0.14, fz)
  }
  const g = mergeGeometries(parts, false)
  g.computeVertexNormals()
  return g
}

function flameGeometry() {
  const y0 = TOP_Y + 0.05
  const parts = FLAMES.map(([fx, fy, fz]) => {
    const f = new THREE.SphereGeometry(0.034, 8, 6)
    f.scale(1, 1.7, 1)
    f.translate(fx * KX, y0 + fy, fz)
    f.deleteAttribute('uv')
    return f
  })
  return mergeGeometries(parts, false)
}

function Table({ layout, spot, id, index }: { layout: Layout; spot: TableSpot; id: string | null; index: number }) {
  const geo = useMemo(dishGeometry, [])
  const flames = useMemo(flameGeometry, [])
  const root = useRef<THREE.Group>(null)
  const pop = useRef<THREE.Group>(null)
  useArrival(pop, 'pop', WAVE.at + WAVE.spread * 0.6 + index * 0.08, WAVE.dur)
  // the drag gesture holds a prop; the house's own table drags as one too and becomes a placed prop on drop
  const p = useMemo<PlacedYardProp>(() => ({ id: id ?? 'food-default', kind: 'food', x: spot.x, y: spot.y, yaw: spot.yaw, seed: 0 }), [id, spot.x, spot.y, spot.yaw])
  const ok = (x: number, y: number) => foodPlaceable(layout, x, y)
  const { drag, handlers } = useYardDrag(layout, p, FOOD_HALF_W, (x, y) => moveFood(id, x, y), ok)
  useFrame(() => {
    const r = root.current
    if (!r) return
    const d = drag.current
    const x = d.on ? d.x : spot.x
    const y = d.on ? d.y : spot.y
    r.position.set(x - layout.width / 2, groundY(layout, x, y) + 0.014, y - layout.depth / 2)
    r.rotation.y = spot.yaw
    if (index === 0) {
      const k = smoothstep(0.2, 0.75, env.haunt)
      flame.color.copy(FLAME_DAY).lerp(FLAME_NIGHT, k * lampFlicker(env.time, 0.37, 0.12))
      poolMat.opacity = k * 0.4
    }
  })
  return (
    <group ref={root}>
      <group ref={pop}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={poolMat} raycast={() => null}>
          <planeGeometry args={[3.6, 3]} />
        </mesh>
        <RoundedBox args={[FOOD_HALF_W * 2, 0.08, FOOD_HALF_D * 2]} radius={0.035} smoothness={2} position={[0, TOP_Y, 0]} material={walnut} castShadow receiveShadow />
        <RoundedBox args={[FOOD_HALF_W * 2 - 0.12, 0.08, FOOD_HALF_D * 2 - 0.1]} radius={0.02} smoothness={1} position={[0, TOP_Y - 0.09, 0]} material={walnutDark} castShadow />
        {LEGS.map(([sx, sz]) => (
          <RoundedBox key={`${sx},${sz}`} args={[0.1, TOP_Y - 0.04, 0.1]} radius={0.025} smoothness={1} position={[sx * (FOOD_HALF_W - 0.09), (TOP_Y - 0.04) / 2, sz * (FOOD_HALF_D - 0.08)]} material={walnut} castShadow />
        ))}
        {/* a cream cloth to the knees with a pumpkin hem: the table reads against a dark lawn */}
        <RoundedBox args={[FOOD_HALF_W * 2 + 0.07, 0.34, FOOD_HALF_D * 2 + 0.07]} radius={0.03} smoothness={2} position={[0, TOP_Y + 0.042 - 0.17, 0]} material={cloth} castShadow receiveShadow raycast={() => null} />
        <mesh position={[0, TOP_Y - 0.3, 0]} material={hem} raycast={() => null}>
          <boxGeometry args={[FOOD_HALF_W * 2 + 0.085, 0.045, FOOD_HALF_D * 2 + 0.085]} />
        </mesh>
        <mesh geometry={flames} material={flame} raycast={() => null} />
        {/* a runner down the table, hanging over the front and back edges */}
        <mesh position={[0, TOP_Y + 0.047, 0]} material={runner} receiveShadow raycast={() => null}>
          <boxGeometry args={[0.42, 0.006, FOOD_HALF_D * 2 + 0.06]} />
        </mesh>
        <mesh geometry={geo} material={dishes} castShadow raycast={() => null} />
      </group>
      {/* the grab handle: an invisible box round the table */}
      <mesh visible={false} position={[0, 0.5, 0]} {...handlers}>
        <boxGeometry args={[FOOD_HALF_W * 2 + 0.3, 1, FOOD_HALF_D * 2 + 0.4]} />
      </mesh>
    </group>
  )
}

/** every food table in effect: the host's placed ones, or the house's own */
export function FoodTables({ layout }: { layout: Layout }) {
  const props = useToy((s) => s.yardProps)
  const tables = useMemo(() => {
    const placed = props.filter((p) => p.kind === 'food')
    return foodTablesOf(layout, props).map((spot, k) => ({ spot, id: placed[k]?.id ?? null }))
  }, [layout, props])
  return (
    <>
      {tables.map((t, k) => (
        <Table key={t.id ?? 'default'} layout={layout} spot={t.spot} id={t.id} index={k} />
      ))}
    </>
  )
}
