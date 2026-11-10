import { propMats, pumpkinBody, pumpkinFace, pumpkinStem } from './shared'

const FLAT = -Math.PI / 2

/** origin sits on the floor; radius ~0.33 before scale. Faces +Z. */
export function Pumpkin({ seed = 0 }: { seed?: number }) {
  const R = 0.33
  return (
    <group>
      <group position={[0, R * 0.8, 0]} scale={[R, R, R]}>
        <mesh geometry={pumpkinBody()} material={propMats.pumpkin} castShadow receiveShadow />
        <mesh geometry={pumpkinFace(Math.floor(seed * 2))} material={propMats.carved} />
        <mesh geometry={pumpkinStem()} material={propMats.stem} position={[0, 0.84, 0]} castShadow />
      </group>
      <mesh position={[0, 0.015, 0]} rotation={[FLAT, 0, 0]} material={propMats.pumpkinHalo} raycast={() => null}>
        <planeGeometry args={[1.5, 1.5]} />
      </mesh>
    </group>
  )
}
