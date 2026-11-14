// The pick-up gesture for a placed decor toy: the yard drag's raycast (yardDrag.ts) onto the floor plane under the toy,
// a 5 px slop so a click stays a click, the camera held while it is carried; dropped in a room it moves there, dropped
// off the house it goes in the bin, with an Undo for a few seconds (ui/BinNote.tsx reads `useBin`).
import { useLayoutEffect, useRef } from 'react'
import { useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { create } from 'zustand'
import type { Layout, PlacedProp, Room } from '../layout/types'
import type { LookId } from '../shop/looks'
import { clampToRoom, openingPoint, roomAt, toPlan } from '../layout/derive'
import { FLOOR_Y, FRONT_TIERS, stepTopY, YARD_Y } from '../layout/heights'
import { STEPS_DEPTH, STEPS_HALF_W } from '../sim/elevation'
import { useToy } from '../state/store'
import { interaction } from './interaction'

/** floor height under a prop: the room floor, the tread it stands on when a look put it on the front steps, or the lawn */
export const floorAt = (layout: Layout, x: number, y: number) => {
  const D = layout.depth
  // a back or side lawn toy (a place dressed on its own, shop/looks.ts dressPlace)
  if (y < 0 || x < 0 || x > layout.width) return YARD_Y
  if (y <= D) return FLOOR_Y
  const f = openingPoint(layout, 'front')
  if (!f || Math.abs(x - f[0]) > STEPS_HALF_W + 0.5 || y > D + STEPS_DEPTH) return YARD_Y
  const tier = Math.min(FRONT_TIERS - 1, Math.max(0, Math.floor(((y - D) / STEPS_DEPTH) * FRONT_TIERS)))
  return stepTopY(tier, FRONT_TIERS)
}

const dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
const hit = new THREE.Vector3()
const ndc = new THREE.Vector2()

/** the toy in hand, if any: its id and where it is carried (plan metres), so the candle light pool follows it */
export const held = { id: '', x: 0, y: 0 }

/** one toy's carry state, written by the pointer handlers and read in its useFrame */
export interface PropDrag {
  /** carried (past the slop) */
  on: boolean
  /** where it is drawn: under the pointer while carried, its spot otherwise (plan metres) */
  x: number
  y: number
  /** the floor under that point, for the lift and the landing */
  floor: number
  /** the room under the pointer while carried; null means it will be binned */
  room: Room | null
  /** bumped on each drop into a room, so the toy plays its landing once */
  landed: number
}

/* ---------------- the bin ---------------- */

/** how long "Binned · Undo" stays */
export const BIN_NOTE_MS = 4000

interface Binned {
  prop: PlacedProp
  /** its index in `props`, so Undo puts it back in the same order */
  index: number
  lookId: LookId | null
  layoutId: string
  /** where it was let go (plan metres): the note stands over it */
  at: [number, number]
  /** bumps per bin, so the note re-enters for the next toy */
  n: number
}

export const useBin = create<{ binned: Binned | null }>(() => ({ binned: null }))
let binTimer = 0

/** take a toy off the house; the note offers it back for BIN_NOTE_MS */
function binProp(id: string, at: [number, number]) {
  const s = useToy.getState()
  const index = s.props.findIndex((p) => p.id === id)
  if (index < 0) return
  const prev = useBin.getState().binned
  useBin.setState({ binned: { prop: s.props[index], index, lookId: s.lookId, layoutId: s.layout.id, at, n: (prev?.n ?? 0) + 1 } })
  s.removeProp(id)
  window.clearTimeout(binTimer)
  binTimer = window.setTimeout(() => useBin.setState({ binned: null }), BIN_NOTE_MS)
}

/** put the binned toy back where it stood (and the look it was part of), unless the house has changed under it */
export function undoBin() {
  const b = useBin.getState().binned
  window.clearTimeout(binTimer)
  useBin.setState({ binned: null })
  if (!b) return
  const s = useToy.getState()
  if (s.layout.id !== b.layoutId || s.props.some((p) => p.id === b.prop.id)) return
  const props = [...s.props]
  props.splice(Math.min(b.index, props.length), 0, b.prop)
  useToy.setState({ props, lookId: s.lookId ?? b.lookId })
}

/* ---------------- the gesture ---------------- */

/** the pointer handlers for one placed toy */
export function usePropDrag(layout: Layout, prop: PlacedProp) {
  const drag = useRef<PropDrag>({ on: false, x: prop.x, y: prop.y, floor: floorAt(layout, prop.x, prop.y), room: null, landed: 0 })
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null

  const d = drag.current
  // a move from elsewhere (a look re-laid, a restore) carries the drawn spot to the stored one
  useLayoutEffect(() => {
    const c = drag.current
    if (c.on) return
    c.x = prop.x
    c.y = prop.y
    c.floor = floorAt(layout, prop.x, prop.y)
  }, [layout, prop.x, prop.y])

  const planAt = (clientX: number, clientY: number) => {
    const box = gl.domElement.getBoundingClientRect()
    ndc.set(((clientX - box.left) / box.width) * 2 - 1, -((clientY - box.top) / box.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    if (!raycaster.ray.intersectPlane(dragPlane, hit)) return null
    return toPlan(layout, hit.x, hit.z)
  }

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    const store = useToy.getState()
    // a toy in hand from the tray places on a click; the toys already down stay put under it
    if (store.activeProp || store.cinematic || store.phase !== 'live' || e.nativeEvent.button !== 0) return
    e.stopPropagation()
    dragPlane.constant = -floorAt(layout, prop.x, prop.y)
    const from = planAt(e.nativeEvent.clientX, e.nativeEvent.clientY)
    if (!from) return
    if (controls) controls.enabled = false
    const ox = prop.x - from[0]
    const oy = prop.y - from[1]
    const sx = e.nativeEvent.clientX
    const sy = e.nativeEvent.clientY
    let moved = false
    const move = (ev: PointerEvent) => {
      if (!moved) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 5) return
        moved = true
        d.on = true
        held.id = prop.id
        document.body.style.cursor = 'grabbing'
      }
      const q = planAt(ev.clientX, ev.clientY)
      if (!q) return
      d.x = q[0] + ox
      d.y = q[1] + oy
      d.room = roomAt(layout, d.x, d.y)
      d.floor = d.room ? FLOOR_Y : floorAt(layout, d.x, d.y)
      held.x = d.x
      held.y = d.y
      // the room it would land in glows and lifts its floor, as under a toy from the tray
      interaction.hoverRoomId = d.room?.id ?? null
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (controls) controls.enabled = true
      document.body.style.cursor = ''
      held.id = ''
      d.on = false
      if (!moved) return
      interaction.hoverRoomId = null
      const room = d.room
      if (!room) {
        binProp(prop.id, [d.x, d.y])
        return
      }
      const [x, y] = clampToRoom(room, d.x, d.y)
      d.x = +x.toFixed(2)
      d.y = +y.toFixed(2)
      d.floor = FLOOR_Y
      d.landed++
      useToy.getState().moveProp(prop.id, room.id, d.x, d.y)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  const handlers = {
    onPointerDown,
    // over a toy (and nothing in hand): the open hand; the room under it does not take the hover
    onPointerMove: (e: ThreeEvent<PointerEvent>) => {
      const s = useToy.getState()
      if (s.activeProp || s.cinematic) return
      e.stopPropagation()
      if (!d.on) document.body.style.cursor = 'grab'
    },
    onPointerOut: () => {
      if (!d.on) document.body.style.cursor = ''
    },
  }
  return { drag, handlers }
}
