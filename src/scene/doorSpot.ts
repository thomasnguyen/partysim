// Where the front door stands in the scene: its centre on the threshold, and the way it faces out to the street.
import type { Layout } from '../layout/types'
import { frontDoor } from '../layout/derive'
import { frameOf, wallSpan } from './buildHouse'
import { wallPoint } from './geometry'

export interface DoorSpot {
  x: number
  /** the threshold: the scene's floor level at the door */
  y: number
  z: number
  /** the outward facing: the door's normal, as the rotation about the y axis */
  yaw: number
}

export function frontDoorSpot(layout: Layout): DoorSpot | null {
  const d = frontDoor(layout)
  if (!d) return null
  const f = frameOf(layout, d.wall)
  const { w0, w1 } = wallSpan(d.wall)
  const mid = (w0 + w1) / 2
  const [x, y, z] = wallPoint(f, d.opening.at, 0, mid)
  return { x, y, z, yaw: Math.atan2(f.nx, f.nz) }
}
