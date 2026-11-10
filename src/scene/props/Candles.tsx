import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { useToy } from '../../state/store'
import { env } from '../env'
import { propMats } from './shared'

const STICKS: [number, number, number, number][] = [
  // x, z, height, radius
  [0, -0.05, 0.36, 0.07],
  [-0.12, 0.08, 0.24, 0.065],
  [0.12, 0.07, 0.17, 0.06],
]

function Flame({ x, z, h, phase }: { x: number; z: number; h: number; phase: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(() => {
    const m = ref.current
    if (!m) return
    const reduced = useToy.getState().reducedMotion
    const t = env.time
    const f = reduced ? 1 : 1 + 0.14 * Math.sin(t * 9 + phase) + 0.09 * Math.sin(t * 17.3 + phase * 2.1)
    m.scale.set(0.032 * (2 - f), 0.07 * f, 0.032 * (2 - f))
  })
  return (
    <mesh ref={ref} position={[x, h + 0.055, z]} material={propMats.flame} raycast={() => null}>
      <sphereGeometry args={[1, 8, 6]} />
    </mesh>
  )
}

export function Candles({ seed = 0 }: { seed?: number }) {
  return (
    <group>
      {STICKS.map(([x, z, h, r], i) => (
        <group key={i}>
          <mesh position={[x, h / 2, z]} material={propMats.wax} castShadow receiveShadow>
            <cylinderGeometry args={[r * 0.94, r, h, 10]} />
          </mesh>
          <Flame x={x} z={z} h={h} phase={seed * 40 + i * 2.1} />
        </group>
      ))}
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} material={propMats.candleHalo} raycast={() => null}>
        <planeGeometry args={[1.5, 1.5]} />
      </mesh>
    </group>
  )
}
