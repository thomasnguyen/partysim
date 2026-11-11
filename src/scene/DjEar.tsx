// How close the camera is to the nearest speaker, 0..1, written to env.djNear for the DJ's sound (audio/dj.ts): zoomed in
// past the fit view with a speaker near the middle of the screen. Draws nothing; reads the store, allocates nothing.
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { damp, env, smoothstep } from './env'

const v = new THREE.Vector3()

/** zoom past the fit view at which the DJ starts to open, and where it is fully in close */
const ZOOM_FROM = 1.35
const ZOOM_FULL = 2.4
/** distance from the screen's centre (NDC, 1 = the edge) inside which a speaker counts as in front of you */
const CENTRE_FULL = 0.35
const CENTRE_GONE = 0.9

export function DjEar() {
  const camera = useThree((s) => s.camera)
  useFrame((_, dt) => {
    const { yardProps, layout, cinematic } = useToy.getState()
    let near = 0
    if (!cinematic) {
      const zoomK = smoothstep(ZOOM_FROM, ZOOM_FULL, camera.zoom / Math.max(1e-3, env.fitZoom))
      if (zoomK > 0) {
        for (const p of yardProps) {
          if (p.kind !== 'speaker') continue
          v.set(p.x - layout.width / 2, 0.5, p.y - layout.depth / 2).project(camera)
          const centred = 1 - smoothstep(CENTRE_FULL, CENTRE_GONE, Math.hypot(v.x, v.y))
          near = Math.max(near, zoomK * centred)
        }
      }
    }
    env.djNear = damp(env.djNear, near, 4, dt)
  })
  return null
}
