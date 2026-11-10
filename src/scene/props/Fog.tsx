import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../../state/store'
import { env } from '../env'
import { puffTexture } from '../textures'
import { hash01 } from '../../sim/rng'

interface Props {
  seed?: number
  count?: number
  spread?: number
  size?: number
  /** resting opacity by day */
  day?: number
  /** resting opacity by night */
  night?: number
  /** draw over solid geometry instead of being cut by it; only for fog outside the house */
  overlay?: boolean
  /** highlighted by shop line hover (no visual effect for fog) */
  highlighted?: boolean
}

/** Translucent soft planes drifting slowly. Must sit under an unrotated parent: they copy the camera. */
export function Fog({ seed = 0, count = 3, spread = 0.5, size = 1.15, day = 0.3, night = 0.55, overlay = false, highlighted: _highlighted }: Props) {
  const camera = useThree((s) => s.camera)
  const refs = useRef<(THREE.Mesh | null)[]>([])
  const puffs = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        px: (hash01(`${seed}x${i}`) - 0.5) * spread * 2,
        pz: (hash01(`${seed}z${i}`) - 0.5) * spread * 2,
        ph: hash01(`${seed}p${i}`) * Math.PI * 2,
        s: size * (0.75 + hash01(`${seed}s${i}`) * 0.5),
        mat: new THREE.MeshBasicMaterial({
          map: puffTexture(),
          color: '#d8c6ee',
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: !overlay,
          toneMapped: false,
        }),
      })),
    [seed, count, spread, size, overlay],
  )
  useFrame(() => {
    const reduced = useToy.getState().reducedMotion
    const t = reduced ? 0 : env.time
    const level = day + (night - day) * env.haunt
    puffs.forEach((p, i) => {
      const m = refs.current[i]
      if (!m) return
      m.quaternion.copy(camera.quaternion)
      m.position.x = p.px + Math.sin(t * 0.22 + p.ph) * 0.22
      m.position.z = p.pz + Math.cos(t * 0.17 + p.ph) * 0.14
      // the billboard leans with the camera: lifting it by a share of its size keeps the edge off the floor
      m.position.y = p.s * 0.42 + Math.sin(t * 0.3 + p.ph) * 0.05
      p.mat.opacity = level * (0.72 + 0.28 * Math.sin(t * 0.4 + p.ph))
    })
  })
  return (
    <group>
      {puffs.map((p, i) => (
        <mesh
          key={i}
          ref={(m) => {
            refs.current[i] = m
          }}
          material={p.mat}
          raycast={() => null}
          renderOrder={3}
        >
          <planeGeometry args={[p.s, p.s]} />
        </mesh>
      ))}
    </group>
  )
}
