import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../../state/store'
import { env, lerp } from '../env'
import { ghostBody, propMats } from './shared'

const GOLD = new THREE.Color('#ffc93f')

/** A little sheet ghost. Bobs and sways unless reduced motion is on. Faces +Z. */
export function Ghost({ seed = 0, highlighted }: { seed?: number; highlighted?: boolean }) {
  const ref = useRef<THREE.Group>(null)
  const phase = seed * 20
  const k = useRef(0)

  useFrame((_, dt) => {
    const g = ref.current
    if (!g) return
    const reduced = useToy.getState().reducedMotion
    const t = reduced ? 0 : env.time
    g.position.y = 0.34 + Math.sin(t * 1.4 + phase) * 0.065
    g.rotation.z = Math.sin(t * 0.9 + phase) * 0.055
    g.rotation.y = Math.sin(t * 0.55 + phase) * 0.14

    // highlight glow on the sheet material
    const target = highlighted ? 1 : 0
    k.current = lerp(k.current, target, dt * 8)
    if (k.current > 0.01) {
      propMats.sheet.emissive.set(GOLD)
      propMats.sheet.emissiveIntensity = 0.35 + k.current * 0.25
    } else {
      propMats.sheet.emissive.set(propMats.sheet.emissive) // keep current
    }
  })

  return (
    <group ref={ref} position={[0, 0.34, 0]}>
      <mesh geometry={ghostBody()} material={propMats.sheet} scale={[0.92, 1.08, 0.92]} castShadow />
      <mesh position={[-0.105, 0.82, 0.265]} scale={[0.04, 0.058, 0.02]} material={propMats.eye}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
      <mesh position={[0.105, 0.82, 0.265]} scale={[0.04, 0.058, 0.02]} material={propMats.eye}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    </group>
  )
}
