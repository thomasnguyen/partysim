// Renders store props into the scene with a drop-and-squash landing, a fixed light pool, and the ghosted
// placement preview.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout, PlacedProp, PropKind } from '../../layout/types'
import { clampToRoom, openingPoint, toPlan, toWorld } from '../../layout/derive'
import { STEPS_DEPTH, STEPS_HALF_W } from '../../sim/elevation'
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
import { FLOOR_Y, FRONT_TIERS, stepTopY, YARD_Y } from '../../layout/heights'

/** find the catalog product for a prop kind */
const productForProp = (kind: PropKind) => CATALOG.find((p) => p.mapsTo === `prop:${kind}`)

const DROP = 0.3
const SQUASH = 0.08
const SETTLE = 0.2

/** floor height under a prop: the room floor, the tread it stands on when a look put it on the front steps, or the lawn */
const floorAt = (layout: Layout, x: number, y: number) => {
  const D = layout.depth
  // a back or side lawn toy (a place dressed on its own, shop/looks.ts dressPlace)
  if (y < 0 || x < 0 || x > layout.width) return YARD_Y
  if (y <= D) return FLOOR_Y
  const f = openingPoint(layout, 'front')
  if (!f || Math.abs(x - f[0]) > STEPS_HALF_W + 0.5 || y > D + STEPS_DEPTH) return YARD_Y
  const tier = Math.min(FRONT_TIERS - 1, Math.max(0, Math.floor(((y - D) / STEPS_DEPTH) * FRONT_TIERS)))
  return stepTopY(tier, FRONT_TIERS)
}

export function PropVisual({ kind, seed, highlighted }: { kind: PropKind; seed: number; highlighted?: boolean }) {
  if (kind === 'pumpkin') return <Pumpkin seed={seed} highlighted={highlighted} />
  if (kind === 'candle') return <Candles seed={seed} highlighted={highlighted} />
  if (kind === 'ghost') return <Ghost seed={seed} highlighted={highlighted} />
  return <Fog seed={seed} highlighted={highlighted} />
}

function Placed({ layout, prop }: { layout: Layout; prop: PlacedProp }) {
  const [X, Z] = toWorld(layout, prop.x, prop.y)
  const floor = floorAt(layout, prop.x, prop.y)
  const ref = useRef<THREE.Group>(null)
  const start = useRef<number | null>(null)
  const settled = useRef(false)
  const highlightY = useRef(0)
  const s2 = (prop.seed * 7.13) % 1
  const base = 1 + (s2 - 0.5) * 0.3
  // fog copies the camera, so it stays unrotated; the others keep their face toward the camera
  const yaw = prop.kind === 'fog' ? 0 : AZ0 + (prop.seed - 0.5) * 0.8

  const product = useMemo(() => productForProp(prop.kind), [prop.kind])
  const productId = product?.id
  const highlighted = useToy((s) => !!(productId && s.highlightProductId === productId))

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const s = useToy.getState()

    // lift when highlighted (skip if reduced motion)
    const targetY = highlighted && !s.reducedMotion ? 0.15 : 0
    highlightY.current = damp(highlightY.current, targetY, 14, dt)

    // the arrival playing again on a standing house (the plan-ink cut): the toy drops in with the wave again
    if (settled.current && !arrivalClock.done && arrivalClock.t < WAVE.at) {
      settled.current = false
      start.current = null
    }
    if (!settled.current) {
      if (s.reducedMotion) {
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

  return (
    <group ref={ref} position={[X, floor, Z]} rotation={[0, yaw, 0]} scale={base} visible={false} onClick={onClick}>
      <PropVisual kind={prop.kind} seed={prop.seed} highlighted={highlighted} />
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
      const [X, Z] = toWorld(layout, p.x, p.y)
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
