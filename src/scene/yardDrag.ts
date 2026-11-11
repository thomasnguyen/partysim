// The drag-to-place gesture for a yard prop (the speaker, the second drinks table): the reaper's raycast onto the yard
// plane, but the prop moves locally while held and commits once on drop, so the world replans once.
import { useRef } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout, PlacedYardProp } from '../layout/types'
import { siteOf, toPlan } from '../layout/derive'
import { YARD_Y } from '../layout/heights'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { useToy } from '../state/store'

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const ndc = new THREE.Vector2()

/** can a prop of radius `r` stand here: on a lawn, the patio or a court, clear of walls, tables, trees and the other props */
function placeable(layout: Layout, x: number, y: number, r: number): boolean {
  const w = simFrame.world
  if (!w || w.grid.circleHitsStatic(x, y, r)) return false
  return siteOf(layout).zones.some((z) => (z.kind === 'lawn' || z.kind === 'patio' || z.kind === 'court') && x >= z.x + r && x <= z.x + z.w - r && y >= z.y + r && y <= z.y + z.d - r)
}

/** where the prop is drawn while held (plan metres), whether the pointer is over a spot it cannot take, and hover */
export interface YardDrag {
  on: boolean
  x: number
  y: number
  rejected: boolean
  over: boolean
}

/** the pointer handlers for one yard prop; `drop` gets the last good spot when it moved. `ok` replaces the lawn-or-patio
 *  rule (a food table may also stand indoors); the drag plane sits at the ground under the prop where the drag starts */
export function useYardDrag(layout: Layout, p: PlacedYardProp, r: number, drop: (x: number, y: number) => void, ok?: (x: number, y: number) => boolean) {
  const drag = useRef<YardDrag>({ on: false, x: p.x, y: p.y, rejected: false, over: false })
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null

  const planAt = (clientX: number, clientY: number) => {
    const box = gl.domElement.getBoundingClientRect()
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(dragPlane, hit)) return null
    return toPlan(layout, hit.x, hit.z)
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    const store = useToy.getState()
    if (store.activeProp || store.cinematic || store.phase !== 'live') return
    e.stopPropagation()
    dragPlane.constant = -(ok ? groundY(layout, p.x, p.y) : YARD_Y)
    const from = planAt(e.nativeEvent.clientX, e.nativeEvent.clientY)
    if (!from) return
    if (controls) controls.enabled = false
    const ox = p.x - from[0]
    const oy = p.y - from[1]
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    const d = drag.current
    d.x = p.x
    d.y = p.y
    let moved = false
    const move = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return
        moved = true
        d.on = true
        document.body.style.cursor = 'grabbing'
      }
      const q = planAt(ev.clientX, ev.clientY)
      if (!q) return
      const nx = q[0] + ox
      const ny = q[1] + oy
      // a spot it cannot stand on leaves it at the last good one until the pointer finds another
      d.rejected = !(ok ? ok(nx, ny) : placeable(layout, nx, ny, r))
      if (!d.rejected) {
        d.x = nx
        d.y = ny
      }
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
      d.rejected = false
      if (moved && Math.hypot(d.x - p.x, d.y - p.y) > 0.05) drop(+d.x.toFixed(2), +d.y.toFixed(2))
      d.on = false
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const handlers = {
    onPointerDown,
    onClick: (e: ThreeEvent<MouseEvent>) => e.stopPropagation(),
    onPointerOver: () => {
      drag.current.over = true
      document.body.style.cursor = 'grab'
    },
    onPointerOut: () => {
      drag.current.over = false
      if (!drag.current.on) document.body.style.cursor = ''
    },
  }
  return { drag, handlers }
}
