// The room close-up's veil: each frame the rig projects the framed room (floor to wall top) to the screen and writes
// a path that darkens everything round it. The HUD owns the <path>; the scene only writes its `d` and opacity, so
// the dimming costs no draw call, no material and no shader change.
import * as THREE from 'three'
import { WALL_DEFAULTS, type Layout, type Room } from '../layout/types'
import { FLOOR_Y } from '../layout/heights'
import { POL0 } from '../trailer/framing'
import { easeInOutSine } from './env'

/** the close-up's polar angle: a little more overhead than home, so the view drops in over the near walls */
export const ROOM_POL = POL0 - THREE.MathUtils.degToRad(6)

/**
 * How high over a room's floor its tag rides in the close-up (camera at `az`, ROOM_POL) so the pill clears the back
 * wall's top on screen and never covers the room the viewer came to look at.
 */
export function closeUpTagHeight(room: Room, az: number) {
  const t = WALL_DEFAULTS.thickness
  const c = Math.cos(ROOM_POL)
  const reach = ((room.w + t) / 2) * c * Math.abs(Math.sin(az)) + ((room.d + t) / 2) * c * Math.abs(Math.cos(az))
  return WALL_DEFAULTS.height + reach / Math.sin(ROOM_POL)
}

export const roomVeil = {
  /** the HUD's veil path (registered by RoomTags), null while nothing draws it */
  el: null as SVGPathElement | null,
  /** 0..1 how far the veil is in (linear; eased when written) */
  k: 0,
  /** the room the veil cuts round; kept while it fades out */
  roomId: null as string | null,
  /** the last `d` and opacity written, so a still camera writes nothing */
  d: '',
  o: -1,
}

/** seconds for the veil to come in or go */
const VEIL_S = 0.6

const v = new THREE.Vector3()
const px = new Float32Array(8)
const py = new Float32Array(8)
const hull = new Int8Array(9)

const roomOf = (layout: Layout, id: string | null): Room | null => {
  if (!id) return null
  for (const r of layout.rooms) if (r.id === id) return r
  return null
}

/**
 * Ease the veil toward `want` (the room the camera frames, or null) and redraw its hole round that room's box on
 * screen. `w`/`h` are the canvas size in CSS px. No allocation unless the path changes (one string).
 */
export function drawRoomVeil(camera: THREE.Camera, layout: Layout, want: string | null, dt: number, w: number, h: number, reduced: boolean) {
  const el = roomVeil.el
  if (want) roomVeil.roomId = want
  const target = want ? 1 : 0
  const step = reduced ? 1 : dt / VEIL_S
  roomVeil.k = target > roomVeil.k ? Math.min(1, roomVeil.k + step) : Math.max(0, roomVeil.k - step)
  if (!el) return
  const room = roomOf(layout, roomVeil.roomId)
  if (roomVeil.k <= 0 || !room) {
    if (el.style.display !== 'none') el.style.display = 'none'
    roomVeil.o = -1
    if (!want) roomVeil.roomId = null
    return
  }
  if (el.style.display === 'none') el.style.display = ''
  const o = easeInOutSine(roomVeil.k)
  if (o !== roomVeil.o) {
    roomVeil.o = o
    el.style.opacity = String(o)
  }

  // the room's box: its floor grown to the wall centre lines, up to the wall tops
  const t = WALL_DEFAULTS.thickness / 2
  // plan to world inline (toWorld returns a fresh pair)
  const x0 = room.x - t - layout.width / 2
  const z0 = room.y - t - layout.depth / 2
  const x1 = x0 + room.w + 2 * t
  const z1 = z0 + room.d + 2 * t
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? x1 : x0, i & 4 ? WALL_DEFAULTS.height : FLOOR_Y, i & 2 ? z1 : z0).project(camera)
    px[i] = (v.x * 0.5 + 0.5) * w
    py[i] = (0.5 - v.y * 0.5) * h
  }
  // convex hull, gift wrapping from the leftmost point (8 points, so the simplest wrap is plenty)
  let start = 0
  for (let i = 1; i < 8; i++) if (px[i] < px[start] || (px[i] === px[start] && py[i] < py[start])) start = i
  let n = 0
  let p = start
  do {
    hull[n++] = p
    let q = (p + 1) % 8
    for (let r = 0; r < 8; r++) {
      const cross = (px[q] - px[p]) * (py[r] - py[p]) - (py[q] - py[p]) * (px[r] - px[p])
      if (cross < 0) q = r
    }
    p = q
  } while (p !== start && n < 8)

  let d = `M-40 -40H${w + 40}V${h + 40}H-40Z`
  for (let i = 0; i < n; i++) d += `${i ? 'L' : 'M'}${px[hull[i]].toFixed(1)} ${py[hull[i]].toFixed(1)}`
  d += 'Z'
  if (d !== roomVeil.d) {
    roomVeil.d = d
    el.setAttribute('d', d)
  }
}
