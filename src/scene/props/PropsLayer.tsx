// Renders store props into the scene with a drop-and-squash landing, a fixed light pool, and the ghosted
// placement preview.
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout, PlacedProp, PropKind } from '../../layout/types'
import { clampToRoom, toPlan, toWorld } from '../../layout/derive'
import { useToy } from '../../state/store'
import { CATALOG } from '../../shop/catalog'
import { arrivalClock, WAVE } from '../arrival'
import { AZ0 } from '../CameraRig'
import { clamp01, damp, easeOutBack, env, lerp, smoothstep } from '../env'
import { interaction } from '../interaction'
import { Candles } from './Candles'
import { Fog } from './Fog'
import { Ghost } from './Ghost'
import { Pumpkin } from './Pumpkin'
import { FLOOR_Y } from '../../layout/heights'
import { floorAt, held, usePropDrag } from '../propDrag'

/** find the catalog product for a prop kind */
const productForProp = (kind: PropKind) => CATALOG.find((p) => p.mapsTo === `prop:${kind}`)

const DROP = 0.3
const SQUASH = 0.08
const SETTLE = 0.2
/** carried: how high it rides over the floor, how much bigger, how far it leans into the motion */
const LIFT = 0.34
const HELD_SCALE = 1.06
/** carried off the house: it shrinks toward the bin */
const BIN_SCALE = 0.7
const LEAN = 0.05
const LEAN_MAX = 0.32
/** where on the drop curve a toy let go at LIFT already is, so the landing falls the last bit and squashes */
const LAND_FROM = Math.sqrt(1 - LIFT / 1.7)

export function PropVisual({ kind, seed, highlighted }: { kind: PropKind; seed: number; highlighted?: boolean }) {
  if (kind === 'pumpkin') return <Pumpkin seed={seed} highlighted={highlighted} />
  if (kind === 'candle') return <Candles seed={seed} highlighted={highlighted} />
  if (kind === 'ghost') return <Ghost seed={seed} highlighted={highlighted} />
  return <Fog seed={seed} highlighted={highlighted} />
}

function Placed({ layout, prop }: { layout: Layout; prop: PlacedProp }) {
  const ref = useRef<THREE.Group>(null)
  const start = useRef<number | null>(null)
  const settled = useRef(false)
  const highlightY = useRef(0)
  // the carry: how lifted (0 to 1), the lean, the scale toward the bin, the last landing played
  const carry = useRef({ k: 0, bin: 0, leanX: 0, leanZ: 0, landed: 0 })
  const s2 = (prop.seed * 7.13) % 1
  const base = 1 + (s2 - 0.5) * 0.3
  // fog copies the camera, so it stays unrotated; the others keep their face toward the camera
  const yaw = prop.kind === 'fog' ? 0 : AZ0 + (prop.seed - 0.5) * 0.8
  const { drag, handlers } = usePropDrag(layout, prop)

  const product = useMemo(() => productForProp(prop.kind), [prop.kind])
  const productId = product?.id
  const highlighted = useToy((s) => !!(productId && s.highlightProductId === productId))

  // where it stands when first drawn (one array, so a re-render never puts it back); after that the frame carries it
  const [at0] = useState((): [number, number, number] => {
    const [X, Z] = toWorld(layout, prop.x, prop.y)
    return [X, floorAt(layout, prop.x, prop.y), Z]
  })

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const s = useToy.getState()
    const d = drag.current
    const c = carry.current
    const reduced = s.reducedMotion
    const X = d.x - layout.width / 2
    const Z = d.y - layout.depth / 2
    const floor = d.floor

    // the toy in hand: it rides under the pointer, lifted, leaning into the way it moves, shrinking off the house
    if (d.on) {
      c.k = reduced ? 1 : damp(c.k, 1, 18, dt)
      c.bin = reduced ? (d.room ? 0 : 1) : damp(c.bin, d.room ? 0 : 1, 14, dt)
      const vx = dt > 0 ? (X - g.position.x) / dt : 0
      const vz = dt > 0 ? (Z - g.position.z) / dt : 0
      g.position.x = X
      g.position.z = Z
      const leanX = reduced ? 0 : Math.max(-LEAN_MAX, Math.min(LEAN_MAX, vz * LEAN))
      const leanZ = reduced ? 0 : Math.max(-LEAN_MAX, Math.min(LEAN_MAX, -vx * LEAN))
      c.leanX = damp(c.leanX, leanX, 12, dt)
      c.leanZ = damp(c.leanZ, leanZ, 12, dt)
      g.rotation.x = c.leanX
      g.rotation.z = c.leanZ
      g.position.y = floor + LIFT * c.k
      g.scale.setScalar(base * lerp(lerp(1, HELD_SCALE, c.k), BIN_SCALE, c.bin))
      g.visible = true
      return
    }

    // let go in a room: it falls the last bit from the carry height and squashes on the floor
    if (d.landed !== c.landed) {
      c.landed = d.landed
      c.k = 0
      c.bin = 0
      if (!reduced) {
        settled.current = false
        start.current = env.time - LAND_FROM * DROP
      }
    }
    c.leanX = damp(c.leanX, 0, 14, dt)
    c.leanZ = damp(c.leanZ, 0, 14, dt)
    g.rotation.x = c.leanX
    g.rotation.z = c.leanZ
    g.position.x = reduced ? X : damp(g.position.x, X, 26, dt)
    g.position.z = reduced ? Z : damp(g.position.z, Z, 26, dt)

    // lift when highlighted (skip if reduced motion)
    const targetY = highlighted && !reduced ? 0.15 : 0
    highlightY.current = damp(highlightY.current, targetY, 14, dt)

    // the arrival playing again on a standing house (the plan-ink cut): the toy drops in with the wave again
    if (settled.current && !arrivalClock.done && arrivalClock.t < WAVE.at) {
      settled.current = false
      start.current = null
    }
    if (!settled.current) {
      if (reduced) {
        g.position.y = floor + highlightY.current
        g.scale.setScalar(base)
        g.visible = true
        settled.current = true
        return
      }
      if (start.current === null) {
        if (!arrivalClock.ready) {
          g.visible = false
          return
        }
        // placed toys drop in with the wave; one dropped later lands at once
        start.current = env.time + Math.max(0, WAVE.at + s2 * WAVE.spread - arrivalClock.t)
      }
      const t = env.time - start.current
      if (t < 0) {
        g.visible = false
        return
      }
      g.visible = true
      if (t < DROP) {
        const p = t / DROP
        g.position.y = floor + (1 - p * p) * 1.7 + highlightY.current
        g.scale.setScalar(base)
      } else if (t < DROP + SQUASH) {
        const p = (t - DROP) / SQUASH
        g.position.y = floor + highlightY.current
        g.scale.set(base * lerp(1, 1.08, p), base * lerp(1, 0.92, p), base * lerp(1, 1.08, p))
      } else if (t < DROP + SQUASH + SETTLE) {
        const p = easeOutBack(clamp01((t - DROP - SQUASH) / SETTLE), 1.6)
        g.scale.set(base * lerp(1.08, 1, p), base * lerp(0.92, 1, p), base * lerp(1.08, 1, p))
      } else {
        g.position.y = floor + highlightY.current
        g.scale.setScalar(base)
        settled.current = true
      }
    } else {
      g.position.y = floor + highlightY.current
      g.scale.setScalar(base)
    }
  })

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return
    e.stopPropagation()
    if (useToy.getState().cinematic) return
    if (!product) return
    const s = useToy.getState()
    s.setShopOpen(true)
    s.setFocusProduct(product.id)
  }

  // the outer group carries and leans in world axes; the inner one keeps the toy's face toward the camera
  return (
    <group ref={ref} position={at0} scale={base} visible={false} onClick={onClick} {...handlers}>
      <group rotation={[0, yaw, 0]}>
        <PropVisual kind={prop.kind} seed={prop.seed} highlighted={highlighted} />
      </group>
    </group>
  )
}

const POOL = 3

/** A fixed pool of lights so dropping a prop never changes the light count and recompiles every shader. */
function PropLights({ layout }: { layout: Layout }) {
  const refs = useRef<(THREE.PointLight | null)[]>([])
  useFrame(() => {
    const { props } = useToy.getState()
    const k = smoothstep(0.15, 0.85, env.haunt)
    let n = 0
    for (let i = props.length - 1; i >= 0 && n < POOL; i--) {
      const p = props[i]
      if (p.kind !== 'candle' && p.kind !== 'pumpkin') continue
      const l = refs.current[n++]
      if (!l) continue
      const carried = held.id === p.id
      const [X, Z] = toWorld(layout, carried ? held.x : p.x, carried ? held.y : p.y)
      const candle = p.kind === 'candle'
      const flicker = candle ? 1 + 0.12 * Math.sin(env.time * 11 + p.seed * 30) : 1
      l.position.set(X, candle ? 0.62 : 0.5, Z)
      l.intensity = k * (candle ? 2.6 : 1.8) * flicker
    }
    for (; n < POOL; n++) {
      const l = refs.current[n]
      if (l) l.intensity = 0
    }
  })
  return (
    <>
      {Array.from({ length: POOL }, (_, i) => (
        <pointLight
          key={i}
          ref={(l) => {
            refs.current[i] = l
          }}
          color="#ff9f4d"
          intensity={0}
          distance={3.2}
          decay={1.7}
        />
      ))}
    </>
  )
}

/** A translucent stand-in for the toy in hand, following the pointer on the hovered floor. */
function Preview({ layout, kind }: { layout: Layout; kind: PropKind }) {
  const ref = useRef<THREE.Group>(null)
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#ffe0c0',
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
        roughness: 0.8,
        emissive: '#ff9a5a',
        emissiveIntensity: 0.25,
      }),
    [],
  )
  useLayoutEffect(() => {
    ref.current?.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh && (m.material as THREE.Material).type === 'MeshStandardMaterial') {
        m.material = mat
        m.castShadow = false
      }
    })
  }, [mat, kind])
  const shown = useRef(0)
  const yaw = AZ0
  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const room = layout.rooms.find((r) => r.id === interaction.hoverRoomId)
    shown.current = damp(shown.current, room ? 1 : 0, 16, dt)
    g.visible = shown.current > 0.02
    if (!room) return
    const [px, py] = toPlan(layout, interaction.x, interaction.z)
    const [x, y] = clampToRoom(room, px, py)
    const [X, Z] = toWorld(layout, x, y)
    const snap = shown.current < 0.1 ? 1 : 1 - Math.exp(-22 * dt)
    g.position.x = lerp(g.position.x, X, snap)
    g.position.z = lerp(g.position.z, Z, snap)
    g.position.y = FLOOR_Y + 0.1
    g.scale.setScalar(0.85 + 0.15 * shown.current)
  })
  return (
    <group ref={ref} rotation={[0, kind === 'fog' ? 0 : yaw, 0]} visible={false}>
      <PropVisual kind={kind} seed={0.42} />
    </group>
  )
}

export function PropsLayer({ layout }: { layout: Layout }) {
  const props = useToy((s) => s.props)
  const activeProp = useToy((s) => s.activeProp)
  return (
    <>
      <PropLights layout={layout} />
      {props.map((p) => (
        <Placed key={p.id} layout={layout} prop={p} />
      ))}
      {activeProp && <Preview key={activeProp} layout={layout} kind={activeProp} />}
    </>
  )
}
