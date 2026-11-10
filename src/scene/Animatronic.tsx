// The hooded reaper: an original sample attraction, articulated from primitives. The sim owns where it is and
// when it fires (simFrame.world.attraction); this file owns how that looks, plus the drag-to-place gesture.
import { useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { RoundedBox } from '@react-three/drei'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout } from '../layout/types'
import { toPlan } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { useToy } from '../state/store'
import { useArrival, WAVE } from './arrival'
import { damp, env, smoothstep } from './env'
import { bevelPrism, rect } from './geometry'
import { glowTexture } from './textures'
import { YARD_Y } from '../layout/heights'
import { Pumpkin } from './props/Pumpkin'

const robeMat = new THREE.MeshStandardMaterial({ color: '#8c4569', roughness: 0.88, metalness: 0, flatShading: true, side: THREE.DoubleSide, emissive: '#4a2a58', emissiveIntensity: 0 })
const capeMat = new THREE.MeshStandardMaterial({ color: '#74365a', roughness: 0.9, metalness: 0, flatShading: true, side: THREE.DoubleSide, emissive: '#4a2a58', emissiveIntensity: 0 })
const baseMat = new THREE.MeshStandardMaterial({ color: '#5a3a44', roughness: 0.85, metalness: 0 })
const boltMat = new THREE.MeshStandardMaterial({ color: '#a8785a', roughness: 0.7, metalness: 0 })
const boneMat = new THREE.MeshStandardMaterial({ color: '#efdfc4', roughness: 0.78, metalness: 0 })
const jointMat = new THREE.MeshStandardMaterial({ color: '#7a5340', roughness: 0.75, metalness: 0 })
const armMat = new THREE.MeshStandardMaterial({ color: '#a97f64', roughness: 0.8, metalness: 0 })
const voidMat = new THREE.MeshBasicMaterial({ color: '#1a0c1c' })
const eyeMat = new THREE.MeshBasicMaterial({ color: '#d98a24', toneMapped: false })
const haloMat = new THREE.MeshBasicMaterial({
  map: glowTexture(),
  color: '#ff9a2e',
  transparent: true,
  opacity: 0,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  toneMapped: false,
})
/** Move the reaper through the world's validation, then mirror into the store. */
function tryMoveAttraction(x: number, y: number, yaw: number): boolean {
  const w = simFrame.world
  if (!w || !w.setAttraction(x, y, yaw)) return false
  useToy.getState().setAttraction(x, y, yaw)
  return true
}

/** the two jack-o'-lanterns keeping watch at the plinth's front corners, looking out to either side; the trailer's
 *  scare cut always frames the reaper, so these are the pumpkins that turn to the lens on the scare. They show only
 *  in the trailer: the shop prices what the host placed, and the planning view must not show pumpkins it does not list */
const WATCH = [
  { x: -0.68, z: 0.36, yaw: -0.75, s: 0.8, seed: 0 },
  { x: 0.7, z: 0.3, yaw: 1.15, s: 0.7, seed: 0.5 },
] as const

const EYE_IDLE = new THREE.Color('#d98a24')
const EYE_FLARE = new THREE.Color('#ffd27a')

const buildGeometry = () => {
  // robe: flared bell with a zigzag hem
  const robePts = [
    [0.47, 0], [0.42, 0.28], [0.34, 0.66], [0.27, 0.92], [0.27, 1.06], [0.2, 1.17],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const robe = new THREE.LatheGeometry(robePts, 14).toNonIndexed()
  {
    const p = robe.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 0.3) continue
      const k = 1 - y / 0.3
      const th = Math.atan2(p.getX(i), p.getZ(i))
      p.setY(i, y + Math.abs(Math.sin(th * 4)) * 0.11 * k)
    }
    robe.deleteAttribute('uv')
    robe.computeVertexNormals()
  }
  // shoulder cape: a short open cone over the robe
  const capePts = [
    [0.46, 0.68], [0.42, 0.82], [0.34, 1.02], [0.2, 1.17],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const cape = new THREE.LatheGeometry(capePts, 12).toNonIndexed()
  {
    const p = cape.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 0.78) continue
      const th = Math.atan2(p.getX(i), p.getZ(i))
      p.setY(i, y + Math.abs(Math.sin(th * 3)) * 0.09)
    }
    cape.deleteAttribute('uv')
    cape.computeVertexNormals()
  }
  // hood: lathe with a face-sized gap around +Z and a tip bent backward
  const GAP = 0.82
  const hoodPts = [
    [0.001, 0.56], [0.05, 0.55], [0.13, 0.44], [0.215, 0.3], [0.262, 0.14], [0.262, 0], [0.22, -0.12],
  ].map(([r, y]) => new THREE.Vector2(r, y))
  const hood = new THREE.LatheGeometry(hoodPts, 16, GAP, Math.PI * 2 - GAP * 2).toNonIndexed()
  {
    const p = hood.attributes.position
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i)
      if (y > 0.2) p.setZ(i, p.getZ(i) - (y - 0.2) * (y - 0.2) * 1.05)
    }
    hood.deleteAttribute('uv')
    hood.computeVertexNormals()
  }
  // skull
  const cranium = new THREE.IcosahedronGeometry(0.155, 2)
  cranium.scale(1, 1.02, 0.98)
  cranium.translate(0, 0.075, 0.075)
  const jaw = new THREE.BoxGeometry(0.17, 0.085, 0.13, 1, 1, 1)
  jaw.translate(0, -0.075, 0.115)
  const skull = mergeGeometries([cranium, jaw.toNonIndexed()].map((g) => {
    g.deleteAttribute('uv')
    g.computeVertexNormals()
    return g
  }), false)
  // fingers, merged onto a palm; hand origin at the wrist, reaching down -Y
  const hand: THREE.BufferGeometry[] = []
  const palm = new THREE.BoxGeometry(0.13, 0.11, 0.06)
  palm.translate(0, -0.055, 0)
  hand.push(palm.toNonIndexed())
  for (let i = 0; i < 3; i++) {
    const f = new THREE.CapsuleGeometry(0.021, 0.1, 2, 6)
    const x = -0.045 + i * 0.045
    f.rotateZ((i - 1) * 0.14)
    f.translate(x, -0.165, 0)
    hand.push(f.toNonIndexed())
  }
  const handGeo = mergeGeometries(hand.map((g) => {
    g.deleteAttribute('uv')
    g.computeVertexNormals()
    return g
  }), false)
  const base = bevelPrism(rect(0, 0, 0.96, 0.96), { y0: 0, top: 0.13, bevel: 0.035 })
  return { robe, cape, hood, skull, hand: handGeo, base }
}

function Arm({
  side,
  shoulderRef,
  elbowRef,
  hand,
}: {
  side: 1 | -1
  shoulderRef: (g: THREE.Group | null) => void
  elbowRef: (g: THREE.Group | null) => void
  hand: THREE.BufferGeometry
}) {
  return (
    <group ref={shoulderRef} position={[side * 0.335, 1.04, 0.03]}>
      <mesh material={jointMat} castShadow>
        <sphereGeometry args={[0.075, 10, 8]} />
      </mesh>
      <RoundedBox args={[0.085, 0.34, 0.085]} radius={0.025} smoothness={1} position={[0, -0.18, 0]} material={armMat} castShadow />
      <group ref={elbowRef} position={[0, -0.36, 0]}>
        <mesh material={jointMat} castShadow>
          <sphereGeometry args={[0.062, 10, 8]} />
        </mesh>
        <RoundedBox args={[0.072, 0.31, 0.072]} radius={0.022} smoothness={1} position={[0, -0.165, 0]} material={boneMat} castShadow />
        <mesh geometry={hand} material={boneMat} position={[0, -0.325, 0]} castShadow />
      </group>
    </group>
  )
}

const REST = { shoulder: -0.62, elbow: -0.82, spread: 0.1 }
const FIRE = { shoulder: -2.42, elbow: -0.42, spread: 0.34 }

const ringGeo = new THREE.RingGeometry(0.965, 1, 72)
const discGeo = new THREE.CircleGeometry(1, 48)
const chevronGeo = (() => {
  const s = new THREE.Shape()
  s.moveTo(-0.26, -0.1)
  s.lineTo(0, 0.2)
  s.lineTo(0.26, -0.1)
  s.lineTo(0.15, -0.1)
  s.lineTo(0, 0.07)
  s.lineTo(-0.15, -0.1)
  s.closePath()
  return new THREE.ShapeGeometry(s)
})()
const OK = new THREE.Color('#ffb25a')
const BAD = new THREE.Color('#ff4a4a')

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const ndc = new THREE.Vector2()

export function Animatronic({ layout }: { layout: Layout }) {
  const geo = useMemo(buildGeometry, [])
  const cinematic = useToy((s) => s.cinematic)
  const root = useRef<THREE.Group>(null)
  const pop = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const eyeHalo = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  const joints = useRef<{ sL: THREE.Group | null; sR: THREE.Group | null; eL: THREE.Group | null; eR: THREE.Group | null }>({
    sL: null,
    sR: null,
    eL: null,
    eR: null,
  })
  // placement visuals
  const zone = useRef<THREE.Group>(null)
  const trig = useRef<THREE.Group>(null)
  const foot = useRef<THREE.Mesh>(null)
  const zoneMats = useMemo(
    () => ({
      disc: new THREE.MeshBasicMaterial({ color: OK.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      ring: new THREE.MeshBasicMaterial({ color: OK.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      foot: new THREE.MeshBasicMaterial({ color: '#fff0dc', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    }),
    [],
  )

  const anim = useRef({ fire: 0, zone: 0, bad: 0, headYaw: 0, rejected: false, x: NaN, y: NaN, gy: 0 })
  useArrival(pop, 'pop', WAVE.at + WAVE.spread * 0.6, WAVE.dur)

  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null

  useFrame((_, dt) => {
    const world = simFrame.world
    const r = root.current
    if (!world || !r) return
    const a = world.attraction
    const s = anim.current
    if (a.x !== s.x || a.y !== s.y) {
      s.x = a.x
      s.y = a.y
      s.gy = groundY(layout, a.x, a.y)
    }
    const hx = layout.width / 2
    const hz = layout.depth / 2
    r.position.set(a.x - hx, s.gy, a.y - hz)
    r.rotation.y = a.yaw

    const { reducedMotion, party } = useToy.getState()
    const firing = a.active > 0
    s.fire = reducedMotion ? (firing ? 1 : 0) : damp(s.fire, firing ? 1 : 0, firing ? 11 : 2.6, dt)
    const k = s.fire
    const t = env.time

    const breathe = reducedMotion ? 0 : Math.sin(t * 1.15)
    const shudder = reducedMotion ? 0 : Math.sin(t * 43) * 0.024 * smoothstep(0.55, 1, k)

    if (torso.current) {
      torso.current.position.y = 0.13 + k * 0.2
      torso.current.rotation.x = 0.02 + k * 0.26 + shudder
      torso.current.rotation.z = shudder * 0.7
      const sy = 1 + breathe * 0.009 + k * 0.08
      torso.current.scale.set(1 - k * 0.02, sy, 1 - k * 0.02)
    }

    // while firing the head snaps to the nearest guest; otherwise a slow idle look around
    let want = reducedMotion ? 0 : Math.sin(t * 0.37) * 0.16
    if (firing) {
      want = 0
      const g = world.guests
      let best = Infinity
      for (let i = 0; i < g.count; i++) {
        const dx = g.x[i] - a.x
        const dy = g.y[i] - a.y
        const d = dx * dx + dy * dy
        if (d < best && d < 36) {
          best = d
          let rel = Math.atan2(dx, dy) - a.yaw
          while (rel > Math.PI) rel -= Math.PI * 2
          while (rel < -Math.PI) rel += Math.PI * 2
          want = Math.max(-1.05, Math.min(1.05, rel))
        }
      }
    }
    s.headYaw = reducedMotion ? want : damp(s.headYaw, want, firing ? 9 : 2, dt)
    if (head.current) {
      head.current.rotation.y = s.headYaw
      head.current.rotation.x = 0.07 + k * 0.18 + (reducedMotion ? 0 : breathe * 0.012)
    }

    const shoulder = REST.shoulder + (FIRE.shoulder - REST.shoulder) * k + (reducedMotion ? 0 : breathe * 0.02)
    const elbow = REST.elbow + (FIRE.elbow - REST.elbow) * k
    const spread = REST.spread + (FIRE.spread - REST.spread) * k
    const j = joints.current
    if (j.sL && j.sR && j.eL && j.eR) {
      j.sL.rotation.set(shoulder + shudder * 3, 0, -spread)
      j.sR.rotation.set(shoulder - shudder * 3, 0, spread)
      j.eL.rotation.x = elbow
      j.eR.rotation.x = elbow
    }

    const night = smoothstep(0.2, 0.85, env.haunt)
    robeMat.emissiveIntensity = night * 0.55
    capeMat.emissiveIntensity = night * 0.55
    eyeMat.color.copy(EYE_IDLE).lerp(EYE_FLARE, Math.max(k, night * 0.45))
    haloMat.opacity = Math.min(1, night * 0.3 + k * 0.85)
    if (eyeHalo.current) eyeHalo.current.scale.setScalar(0.75 + k * 0.7)
    if (light.current) light.current.intensity = k * 26

    // trigger area and footprint only while selected or dragging
    const showing = party.attractionSelected || party.dragging
    s.zone = reducedMotion ? (showing ? 1 : 0) : damp(s.zone, showing ? 1 : 0, 12, dt)
    s.bad = damp(s.bad, s.rejected ? 1 : 0, 18, dt)
    if (zone.current) {
      zone.current.visible = s.zone > 0.01
      zone.current.position.set(a.x - hx, YARD_Y + 0.035, a.y - hz)
    }
    if (trig.current) {
      trig.current.position.set(Math.sin(a.yaw) * a.triggerOffset, 0, Math.cos(a.yaw) * a.triggerOffset)
      trig.current.scale.setScalar(a.triggerRadius)
      trig.current.rotation.y = a.yaw
    }
    if (foot.current) foot.current.scale.setScalar(a.radius)
    zoneMats.ring.color.copy(OK).lerp(BAD, s.bad)
    zoneMats.disc.color.copy(zoneMats.ring.color)
    zoneMats.ring.opacity = s.zone * 0.95
    zoneMats.disc.opacity = s.zone * 0.2
    zoneMats.foot.opacity = s.zone * 0.8
  })

  const planAt = (clientX: number, clientY: number) => {
    const box = gl.domElement.getBoundingClientRect()
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(dragPlane, hit)) return null
    return toPlan(layout, hit.x, hit.z)
  }

  const onDown = (e: ThreeEvent<PointerEvent>) => {
    const store = useToy.getState()
    if (store.activeProp || store.cinematic || store.phase !== 'live') return
    e.stopPropagation()
    if (controls) controls.enabled = false
    store.selectAttraction(true)
    const start = store.party.attraction
    const from = planAt(e.nativeEvent.clientX, e.nativeEvent.clientY)
    if (!from) return
    const ox = start.x - from[0]
    const oy = start.y - from[1]
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    let dragging = false
    const move = (ev: PointerEvent) => {
      if (!dragging) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return
        dragging = true
        useToy.getState().setAttractionDragging(true)
        document.body.style.cursor = 'grabbing'
      }
      const p = planAt(ev.clientX, ev.clientY)
      if (!p) return
      const yaw = useToy.getState().party.attraction.yaw
      // a rejected spot leaves the reaper at its last valid one; the ring goes red until the pointer finds a good one
      anim.current.rejected = !tryMoveAttraction(p[0] + ox, p[1] + oy, yaw)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      anim.current.rejected = false
      if (dragging) useToy.getState().setAttractionDragging(false)
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  return (
    <>
      <group ref={zone} visible={false}>
        <group ref={trig}>
          <mesh geometry={discGeo} material={zoneMats.disc} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} raycast={() => null} />
          <mesh geometry={ringGeo} material={zoneMats.ring} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} raycast={() => null} />
          <mesh geometry={chevronGeo} material={zoneMats.ring} rotation={[-Math.PI / 2, 0, Math.PI]} scale={0.42} position={[0, 0.002, 0]} renderOrder={2} raycast={() => null} />
        </group>
        <mesh ref={foot} geometry={ringGeo} material={zoneMats.foot} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2} raycast={() => null} />
      </group>
      <group ref={root}>
        <group ref={pop}>
          <mesh
            visible={false}
            position={[0, 0.95, 0]}
            onPointerDown={onDown}
            onClick={(e) => e.stopPropagation()}
            onPointerOver={() => {
              document.body.style.cursor = 'grab'
            }}
            onPointerOut={() => {
              if (!useToy.getState().party.dragging) document.body.style.cursor = ''
            }}
          >
            <cylinderGeometry args={[0.72, 0.72, 2, 10]} />
          </mesh>
          <mesh geometry={geo.base} material={baseMat} castShadow receiveShadow />
          <group visible={cinematic}>
            {WATCH.map((p) => (
              <group key={p.seed} position={[p.x, 0, p.z]} rotation={[0, p.yaw, 0]} scale={p.s}>
                <Pumpkin seed={p.seed} />
              </group>
            ))}
          </group>
          {([[-0.37, -0.37], [0.37, -0.37], [-0.37, 0.37], [0.37, 0.37]] as const).map(([x, z], i) => (
            <mesh key={i} position={[x, 0.135, z]} material={boltMat}>
              <cylinderGeometry args={[0.04, 0.045, 0.03, 8]} />
            </mesh>
          ))}
          <group ref={torso} position={[0, 0.13, 0]}>
            <mesh geometry={geo.robe} material={robeMat} castShadow receiveShadow />
            <mesh geometry={geo.cape} material={capeMat} castShadow />
            <Arm
              side={-1}
              hand={geo.hand}
              shoulderRef={(g) => {
                joints.current.sL = g
              }}
              elbowRef={(g) => {
                joints.current.eL = g
              }}
            />
            <Arm
              side={1}
              hand={geo.hand}
              shoulderRef={(g) => {
                joints.current.sR = g
              }}
              elbowRef={(g) => {
                joints.current.eR = g
              }}
            />
            <group ref={head} position={[0, 1.27, 0.02]} scale={1.22}>
              <mesh geometry={geo.hood} material={robeMat} castShadow />
              <mesh material={voidMat} position={[0, 0.07, -0.02]}>
                <sphereGeometry args={[0.215, 12, 10]} />
              </mesh>
              <mesh geometry={geo.skull} material={boneMat} />
              {/* sockets, eyes and nose sit proud of the skull */}
              {[-1, 1].map((sx) => (
                <group key={sx}>
                  <mesh position={[sx * 0.062, 0.085, 0.205]} scale={[1, 1.1, 0.5]} material={voidMat}>
                    <sphereGeometry args={[0.05, 10, 8]} />
                  </mesh>
                  <mesh position={[sx * 0.062, 0.085, 0.222]} material={eyeMat}>
                    <sphereGeometry args={[0.031, 10, 8]} />
                  </mesh>
                </group>
              ))}
              <mesh position={[0, 0.015, 0.228]} rotation={[0.2, 0, 0]} material={voidMat}>
                <coneGeometry args={[0.026, 0.05, 3]} />
              </mesh>
              {[-0.05, -0.017, 0.017, 0.05].map((x) => (
                <mesh key={x} position={[x, -0.078, 0.181]} material={voidMat}>
                  <boxGeometry args={[0.012, 0.05, 0.006]} />
                </mesh>
              ))}
              <mesh ref={eyeHalo} position={[0, 0.085, 0.27]} material={haloMat} raycast={() => null}>
                <planeGeometry args={[0.72, 0.72]} />
              </mesh>
              <pointLight ref={light} position={[0, 0.1, 0.5]} color="#ffa23e" intensity={0} distance={6.5} decay={1.6} />
            </group>
          </group>
        </group>
      </group>
    </>
  )
}
