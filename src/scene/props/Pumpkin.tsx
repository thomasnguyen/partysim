import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type * as THREE from 'three'
import { propMats, pumpkinBody, pumpkinFace, pumpkinStem } from './shared'
import { lerp } from '../env'

const FLAT = -Math.PI / 2
const GOLD = '#ffc93f'

/** origin sits on the floor; radius ~0.33 before scale. Faces +Z. */
export function Pumpkin({ seed = 0, highlighted }: { seed?: number; highlighted?: boolean }) {
  const R = 0.33
  const haloRef = useRef<THREE.Mesh>(null)
  const k = useRef(0)

  useFrame((_, dt) => {
    if (!haloRef.current) return
    const target = highlighted ? 1 : 0
    k.current = lerp(k.current, target, dt * 8)
    const mat = haloRef.current.material as THREE.MeshBasicMaterial
    // tint from orange to gold, boost opacity
    const baseOpacity = propMats.pumpkinHalo.opacity
    if (k.current > 0.01) {
      mat.color.set(GOLD)
      mat.opacity = baseOpacity + k.current * 0.4
    } else {
      mat.color.set(propMats.pumpkinHalo.color)
      mat.opacity = baseOpacity
    }
  })

  return (
    <group>
      <group position={[0, R * 0.8, 0]} scale={[R, R, R]}>
        <mesh geometry={pumpkinBody()} material={propMats.pumpkin} castShadow receiveShadow />
        <mesh geometry={pumpkinFace(Math.floor(seed * 2))} material={propMats.carved} />
        <mesh geometry={pumpkinStem()} material={propMats.stem} position={[0, 0.84, 0]} castShadow />
      </group>
      <mesh ref={haloRef} position={[0, 0.015, 0]} rotation={[FLAT, 0, 0]} material={propMats.pumpkinHalo} raycast={() => null}>
        <planeGeometry args={[1.5, 1.5]} />
      </mesh>
    </group>
  )
}
