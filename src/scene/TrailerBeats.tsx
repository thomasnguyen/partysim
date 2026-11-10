// The trailer's three scene beats: the lightning frame on the scare (a value Post's grade reads), a bat flock across the
// date card, and the lights-out ending, where each room goes dark as the guests who were in it head home. All of it is
// drawn into the WebGL canvas, so the recorder's copy of the canvas carries it into the MP4.
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { pointInRoom } from '../layout/derive'
import { simFrame } from '../sim/host'
import { DOING, makeReadout, type World } from '../sim/types'
import { hash01 } from '../sim/rng'
import { useToy } from '../state/store'
import { trailerTime, useTrailer } from '../trailer/store'
import { BATS_AT, BATS_DUR, LIGHTS_OUT_AT, lightning } from '../trailer/timeline'
import { damp, env, smoothstep, TRAILER_ROOMS, trailerFx } from './env'

/* ---------- lights-out: who belongs to which room, and how many of them are still at the party ---------- */

/** guest ids are spawn order; a night never spawns more than this */
const ID_CAP = 4096
/** the room each guest was in (or nearest to) when last call came; -1 = arrived later or already leaving */
const attr = new Int16Array(ID_CAP).fill(-1)
const init = new Uint16Array(TRAILER_ROOMS)
const remain = new Uint16Array(TRAILER_ROOMS)
/** env.time when a room's last guest went (its switch is thrown), -1 while some are still there */
const offAt = new Float32Array(TRAILER_ROOMS).fill(-1)
/** each room's own point in the house's emptying, for rooms nobody was in */
const roomPh = new Float32Array(TRAILER_ROOMS)
const readout = makeReadout()
let houseInit = 0

const going = (d: number) => d === DOING.leaving || d === DOING.givingUp

/** the room a plan point is in, else the nearest room by distance to its rectangle */
const roomIndexAt = (layout: Layout, x: number, y: number) => {
  let best = -1
  let bestD = Infinity
  const rooms = layout.rooms
  for (let r = 0; r < rooms.length && r < TRAILER_ROOMS; r++) {
    const room = rooms[r]
    if (pointInRoom(room, x, y)) return r
    const dx = Math.max(room.x - x, 0, x - (room.x + room.w))
    const dy = Math.max(room.y - y, 0, y - (room.y + room.d))
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = r
    }
  }
  return best
}

/** last call has come: note where every guest is, so each room knows whose leaving turns it off */
const snapshot = (layout: Layout, w: World) => {
  attr.fill(-1)
  init.fill(0)
  offAt.fill(-1)
  trailerFx.ids.clear()
  houseInit = 0
  layout.rooms.forEach((room, r) => {
    if (r >= TRAILER_ROOMS) return
    trailerFx.ids.set(room.id, r)
    roomPh[r] = hash01(room.id)
  })
  const g = w.guests
  for (let i = 0; i < g.count; i++) {
    const id = g.id[i]
    if (id < 0 || id >= ID_CAP) continue
    w.inspect(i, readout)
    if (going(readout.doing)) continue
    const r = roomIndexAt(layout, g.x[i], g.y[i])
    if (r < 0) continue
    attr[id] = r
    init[r]++
    houseInit++
  }
}

/** a switch thrown off: two quick stutters, then dark (a tired bulb letting go) */
const switchOff = (dt: number) => (dt < 0.05 ? 0.2 : dt < 0.11 ? 0.75 : dt < 0.16 ? 0.12 : 0)

const restLamps = () => {
  trailerFx.lamp.fill(1)
  trailerFx.house = 1
  trailerFx.yard = 1
  trailerFx.porch = 1
}

/* ---------- the bats ---------- */

const BATS = 7
/** each bat's start after BATS_AT, its lane off the flock's line (fraction of the height), its wingspan (px at 1440) */
const BAT_DELAY = [0, 0.13, 0.22, 0.36, 0.45, 0.58, 0.7]
const BAT_LANE = [-0.015, 0.04, -0.06, 0.01, 0.07, -0.035, 0.025]
const BAT_SPAN = [138, 104, 120, 92, 112, 98, 84]
/** seconds one bat takes to cross the frame */
const BAT_CROSS = 1.5
/** wingbeats per second */
const FLAP_HZ = 6.5

/** a bat seen from behind, wings up: span 1, the body on the origin. The vertex shader beats the wings. */
const batGeometry = () => {
  const half: [number, number][] = [
    [0.035, 0.165],
    [0.05, 0.085],
    [0.09, 0.07],
    [0.22, 0.15],
    [0.4, 0.235],
    [0.5, 0.215],
    [0.45, 0.1],
    [0.39, 0.02],
    [0.34, 0.07],
    [0.275, -0.015],
    [0.22, 0.035],
    [0.145, -0.05],
    [0.09, -0.02],
    [0.045, -0.12],
  ]
  const s = new THREE.Shape()
  s.moveTo(0, 0.1)
  for (const [x, y] of half) s.lineTo(x, y)
  s.lineTo(0, -0.16)
  for (let k = half.length - 1; k >= 0; k--) s.lineTo(-half[k][0], half[k][1])
  s.closePath()
  const g = new THREE.ShapeGeometry(s)
  g.setAttribute('aFlap', new THREE.InstancedBufferAttribute(new Float32Array(BATS), 1))
  return g
}

/** near black with a little plum, so a bat reads against the lit rooms and does not punch a hole in the night */
const batMaterial = () => {
  const m = new THREE.MeshBasicMaterial({ color: '#170b18', side: THREE.DoubleSide, fog: false, toneMapped: false })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aFlap;')
      // the wings hinge at the shoulders: 1 = tips up, -1 = tips down; the body holds still
      .replace('#include <begin_vertex>', 'vec3 transformed = vec3(position);\nfloat wing = smoothstep(0.05, 0.5, abs(position.x));\ntransformed.y += wing * (aFlap - 1.0) * 0.5 * abs(position.x);\ntransformed.x *= 1.0 - 0.12 * wing * (1.0 - abs(aFlap));')
  }
  return m
}

const pos = new THREE.Vector3()
const right = new THREE.Vector3()
const up = new THREE.Vector3()
const fwd = new THREE.Vector3()
const roll = new THREE.Quaternion()
const quat = new THREE.Quaternion()
const scl = new THREE.Vector3()
const mat = new THREE.Matrix4()
const Z = new THREE.Vector3(0, 0, 1)

export function TrailerBeats() {
  const bats = useRef<THREE.InstancedMesh>(null)
  const geo = useMemo(batGeometry, [])
  const material = useMemo(batMaterial, [])
  const snappedFor = useRef(-1)
  const resting = useRef(true)

  useFrame((state, dt) => {
    const s = useToy.getState()
    const t = s.cinematic ? trailerTime() : -1
    trailerFx.flash = t >= 0 ? lightning(t, s.reducedMotion) : 0

    // ---- lights-out ----
    const w = simFrame.world
    if (t < LIGHTS_OUT_AT || !w) {
      if (!resting.current) restLamps()
      resting.current = true
      snappedFor.current = -1
    } else {
      resting.current = false
      const take = useTrailer.getState().take
      if (snappedFor.current !== take) {
        snappedFor.current = take
        snapshot(s.layout, w)
      }
      const n = Math.min(s.layout.rooms.length, TRAILER_ROOMS)
      remain.fill(0, 0, n)
      let left = 0
      const g = w.guests
      for (let i = 0; i < g.count; i++) {
        const id = g.id[i]
        if (id < 0 || id >= ID_CAP || attr[id] < 0) continue
        w.inspect(i, readout)
        if (going(readout.doing)) continue
        remain[attr[id]]++
        left++
      }
      const share = houseInit ? left / houseInit : 0
      for (let r = 0; r < n; r++) {
        // a room nobody was in goes dark at its own point of the house emptying
        const on = init[r] ? remain[r] > 0 : share > 0.15 + 0.6 * roomPh[r]
        if (on) {
          offAt[r] = -1
          const target = init[r] ? 0.55 + 0.45 * (remain[r] / init[r]) : 1
          trailerFx.lamp[r] = damp(trailerFx.lamp[r], target, 9, dt)
        } else {
          if (offAt[r] < 0) offAt[r] = env.time
          trailerFx.lamp[r] = s.reducedMotion ? 0 : Math.min(trailerFx.lamp[r], switchOff(env.time - offAt[r]))
        }
      }
      trailerFx.house = damp(trailerFx.house, share > 0 ? 0.4 + 0.6 * share : 0, 6, dt)
      // the strings and path lights hold until most have gone, and the last guest out takes them
      trailerFx.yard = damp(trailerFx.yard, smoothstep(0.15, 0.65, share), 5, dt)
      trailerFx.porch = 1 + 0.6 * (1 - trailerFx.yard)
    }

    // ---- the bats ----
    const mesh = bats.current
    if (!mesh) return
    const bt = t - BATS_AT
    if (t < 0 || s.reducedMotion || bt < 0 || bt > BATS_DUR) {
      mesh.count = 0
      return
    }
    const cam = state.camera as THREE.OrthographicCamera
    const W = state.size.width
    const H = state.size.height
    // world units per screen pixel in the orthographic view, and the camera's own axes
    const wpp = (cam.top - cam.bottom) / cam.zoom / H
    right.setFromMatrixColumn(cam.matrixWorld, 0)
    up.setFromMatrixColumn(cam.matrixWorld, 1)
    fwd.setFromMatrixColumn(cam.matrixWorld, 2).negate()
    const flap = geo.getAttribute('aFlap') as THREE.InstancedBufferAttribute
    const k = W / 1440
    let shown = 0
    for (let i = 0; i < BATS; i++) {
      const u = (bt - BAT_DELAY[i]) / BAT_CROSS
      if (u <= 0 || u >= 1) continue
      // right to left, rising across the card: in px from the centre of the frame (y down)
      const x = W * (0.6 - 1.2 * u)
      const y = H * (0.07 - 0.3 * u + BAT_LANE[i] + 0.022 * Math.sin(u * 7 + i * 1.9))
      pos.copy(cam.position).addScaledVector(right, x * wpp).addScaledVector(up, -y * wpp).addScaledVector(fwd, 1.5)
      roll.setFromAxisAngle(Z, 0.2 + 0.12 * Math.sin(u * 5 + i))
      quat.copy(cam.quaternion).multiply(roll)
      const span = BAT_SPAN[i] * k * wpp
      scl.set(span, span, span)
      mat.compose(pos, quat, scl)
      mesh.setMatrixAt(shown, mat)
      flap.setX(shown, Math.sin((t * FLAP_HZ + i * 0.37) * Math.PI * 2))
      shown++
    }
    mesh.count = shown
    mesh.instanceMatrix.needsUpdate = true
    flap.needsUpdate = true
  }, -0.4)

  return <instancedMesh ref={bats} args={[geo, material, BATS]} frustumCulled={false} renderOrder={10} raycast={() => null} />
}
