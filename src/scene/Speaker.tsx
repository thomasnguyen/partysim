// A party speaker in the yard: a small cabinet whose cone and light strip pump on one shared beat, its reach ring
// on the lawn (gold, pulsing outward on the beat), dragged with ./yardDrag. The sim owns who dances
// (world.guests.dance); this file only draws the speaker and moves it. No loudness figure anywhere: the ring is
// where the music carries in the simulation, not a measurement.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Layout, PlacedYardProp } from '../layout/types'
import { FLOOR_Y, YARD_Y } from '../layout/heights'
import { SPEAKER_BOX_R, SPEAKER_REACH } from '../sim/tuning'
import { useToy } from '../state/store'
import { simFrame } from '../sim/host'
import { moveSpeaker } from '../state/musicBeat'
import { beatClock, beatPulse, damp, env, MUSIC_BPM, smoothstep } from './env'
import { useYardDrag } from './yardDrag'

const CAB_W = 0.5
const CAB_H = 0.82
const CAB_D = 0.4

const cabMat = new THREE.MeshStandardMaterial({ color: '#2b2132', roughness: 0.7, metalness: 0.1, flatShading: true })
const grilleMat = new THREE.MeshStandardMaterial({ color: '#17111b', roughness: 0.9, metalness: 0 })
const coneMat = new THREE.MeshStandardMaterial({ color: '#3a3040', roughness: 0.55, metalness: 0.2 })
/** the light strip round the woofer: warm gold (delight is gold), brightening with the night and the beat */
const stripMat = new THREE.MeshBasicMaterial({ color: '#ffc93f', toneMapped: false })
const STRIP_DAY = new THREE.Color('#b08a3c')
const STRIP_NIGHT = new THREE.Color('#ffc93f')

const GOLD = new THREE.Color('#ffc93f')
/** a spot the speaker cannot stand on reads lavender, never red */
const NOPE = new THREE.Color('#cfbaff')

const cabGeo = (() => {
  const body = new THREE.BoxGeometry(CAB_W, CAB_H, CAB_D).translate(0, CAB_H / 2 + 0.06, 0)
  const feet = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.BoxGeometry(0.07, 0.06, 0.07).translate(sx * 0.19, 0.03, sz * 0.14).toNonIndexed()))
  const handle = new THREE.BoxGeometry(0.26, 0.04, 0.08).translate(0, CAB_H + 0.08, 0)
  const g = mergeGeometries([body.toNonIndexed(), handle.toNonIndexed(), ...feet])
  g.computeVertexNormals()
  return g
})()
const grilleGeo = new THREE.PlaneGeometry(CAB_W * 0.86, CAB_H * 0.9)
const wooferGeo = new THREE.CylinderGeometry(0.17, 0.12, 0.05, 20).rotateX(Math.PI / 2)
const tweeterGeo = new THREE.CylinderGeometry(0.06, 0.045, 0.04, 14).rotateX(Math.PI / 2)
const stripGeo = new THREE.TorusGeometry(0.19, 0.014, 6, 32)
const ringGeo = new THREE.RingGeometry(0.975, 1, 96).rotateX(-Math.PI / 2)
const discGeo = new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2)

const WAVES = 2

export function Speaker({ p, layout }: { p: PlacedYardProp; layout: Layout }) {
  const root = useRef<THREE.Group>(null)
  const cone = useRef<THREE.Mesh>(null)
  const zone = useRef<THREE.Group>(null)
  const waves = useRef<(THREE.Mesh | null)[]>([])
  const mats = useMemo(
    () => ({
      ring: new THREE.MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      disc: new THREE.MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      waves: Array.from({ length: WAVES }, () => new THREE.MeshBasicMaterial({ color: GOLD.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })),
    }),
    [],
  )
  const { drag, handlers } = useYardDrag(layout, p, SPEAKER_BOX_R + 0.05, (x, y) => moveSpeaker(p.id, x, y))
  const fade = useRef({ bad: 0, hover: 0 })

  useFrame((_, dt) => {
    const r = root.current
    const z = zone.current
    if (!r || !z) return
    const d = drag.current
    const x = d.on ? d.x : p.x
    const y = d.on ? d.y : p.y
    const X = x - layout.width / 2
    const Z = y - layout.depth / 2
    // on the footprint (out in a court, or carried indoors) it stands level with the floors; the group sits at the yard's
    const lift = x >= 0 && x <= layout.width && y >= 0 && y <= layout.depth ? FLOOR_Y - YARD_Y : 0
    r.position.set(X, lift, Z)
    r.rotation.y = p.yaw
    z.position.set(X, lift + 0.03, Z)

    const reduced = useToy.getState().reducedMotion
    const night = smoothstep(0.15, 0.8, env.haunt)
    // a neighbour complained (a trouble cue): the speaker stands silent, no pulse, no ripples
    const hushed = !!simFrame.world?.trouble.hushed
    const pulse = reduced || hushed ? 0 : beatPulse()
    if (cone.current) cone.current.position.z = CAB_D / 2 + 0.02 + pulse * 0.025
    stripMat.color.copy(STRIP_DAY).lerp(STRIP_NIGHT, night).multiplyScalar(0.75 + 0.6 * pulse * (0.4 + 0.6 * night))

    const f = fade.current
    f.hover = damp(f.hover, d.over || d.on ? 1 : 0, 12, dt)
    f.bad = damp(f.bad, d.rejected ? 1 : 0, 18, dt)
    mats.ring.color.copy(GOLD).lerp(NOPE, f.bad)
    mats.disc.color.copy(mats.ring.color)
    mats.ring.opacity = (0.32 + 0.3 * night) * (0.85 + 0.15 * pulse) * (hushed ? 0.35 : 1) + 0.35 * f.hover
    mats.disc.opacity = 0.05 + 0.04 * night + 0.06 * f.hover
    // two ripples travel out from the cabinet, one per two beats, fading as they reach the edge of the floor
    const beats = (beatClock() * MUSIC_BPM) / 60
    for (let k = 0; k < WAVES; k++) {
      const m = waves.current[k]
      if (!m) continue
      const u = reduced ? 0 : ((beats + k) / WAVES) % 1
      m.scale.setScalar(SPEAKER_REACH * (0.18 + 0.82 * u))
      mats.waves[k].opacity = reduced || hushed ? 0 : (1 - u) * u * 4 * (0.1 + 0.22 * night)
    }
  })

  return (
    <>
      <group ref={zone}>
        <mesh geometry={discGeo} material={mats.disc} scale={SPEAKER_REACH} renderOrder={2} raycast={() => null} />
        <mesh geometry={ringGeo} material={mats.ring} scale={SPEAKER_REACH} renderOrder={2} raycast={() => null} />
        {mats.waves.map((m, k) => (
          <mesh
            key={k}
            ref={(el) => {
              waves.current[k] = el
            }}
            geometry={ringGeo}
            material={m}
            renderOrder={2}
            raycast={() => null}
          />
        ))}
      </group>
      <group ref={root}>
        <mesh
          visible={false}
          position={[0, 0.5, 0]}
          {...handlers}
        >
          <cylinderGeometry args={[0.55, 0.55, 1.1, 10]} />
        </mesh>
        <mesh geometry={cabGeo} material={cabMat} castShadow receiveShadow raycast={() => null} />
        <group position={[0, 0.06, 0]}>
          <mesh geometry={grilleGeo} material={grilleMat} position={[0, CAB_H / 2, CAB_D / 2 + 0.002]} raycast={() => null} />
          <mesh ref={cone} geometry={wooferGeo} material={coneMat} position={[0, CAB_H * 0.36, CAB_D / 2 + 0.02]} raycast={() => null} />
          <mesh geometry={stripGeo} material={stripMat} position={[0, CAB_H * 0.36, CAB_D / 2 + 0.012]} raycast={() => null} />
          <mesh geometry={tweeterGeo} material={coneMat} position={[0, CAB_H * 0.76, CAB_D / 2 + 0.015]} raycast={() => null} />
        </group>
      </group>
    </>
  )
}
