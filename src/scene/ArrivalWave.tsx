// The arrival wave, the party's first minutes: a car drives in along the street, swings to the kerb with its
// headlights sweeping across the fence and the facade, and stops at the gate; the first guests walk up the front
// path holding phone lights. No light rig: the headlight pool, the washes and the phone glows are painted quads
// (one additive material per kind), and the car is a function of the party clock, so a seek lands it in place.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { fenceRect, frontPathOf, siteOf, streetYOf, wallHeight, wallLevel, wallThickness } from '../layout/derive'
import { EXTERIOR_GROW, FLOOR_Y, STREET_Y, YARD_Y } from '../layout/heights'
import { groundY } from '../sim/elevation'
import { simFrame } from '../sim/host'
import { MINUTES_PER_SECOND, STEP_DT } from '../sim/types'
import { clamp01, env, lerp, smoothstep } from './env'
import { glowTexture, wedgeTexture } from './textures'
import { Kit, car as carKit, xf } from './decor/kit'
import { useArrival, WAVE } from './arrival'
import { decorMat } from './decor/Decor'
import { useToy } from '../state/store'

/** party minutes (a second each while playing): the car rolls in from the far end of the street, stops at the gate */
const DRIVE = { from: 0, to: 5 }
/** metres into the drive where it swings in from the far lane to the kerb, and how long the swing is: the sweep */
const SWING = { at: 0.6, len: 3.2 }
/** party minutes: the engine goes off and the headlights fade */
const LIGHTS_OFF = { from: 7, to: 7.8 }
/** the first this-many guests carry a phone light, until the wave fades out (party minutes) */
const PHONE_GROUP = 8
const PHONE_FADE = { from: 10, to: 14 }

const CAR_SCALE = 0.85
const CAR_HALF = 1.73 * CAR_SCALE
/** the lamps, in the car's frame: metres ahead of its centre, either side, up */
const LAMP = { ahead: 1.47 * CAR_SCALE, side: 0.48 * CAR_SCALE, up: 0.5 * CAR_SCALE }
/** the painted pool on the ground ahead of the car */
const BEAM = { len: 7.2, wide: 4.2 }
/** half-angle of the beam's near edge: where its spill first reaches the fence and the house */
const SPILL = 0.3
/** the painted beam leads the car's turn by this much more, so a swing across a narrow street reads as a sweep */
const LEAD = 1.5

const BODY = new THREE.Color('#8f74ae')
const BODY_DARK = new THREE.Color('#6a5287')
const HEAD = new THREE.Color('#ffd9a0')
const PHONE = new THREE.Color('#d6e4ff')

/** instance slots in the one glow mesh */
const FENCE = 0
const FACADE = 1
const LAMPS = 2
const FLARES = 4
const GLOWS = FLARES + PHONE_GROUP
/** a phone's pool on the ground: metres long and wide, starting this far ahead of the guest */
const CONE = { len: 1.7, wide: 1.2, ahead: 0.12 }

const glowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
const beamMat = new THREE.MeshBasicMaterial({ map: wedgeTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
const coneMat = new THREE.MeshBasicMaterial({ map: wedgeTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
const shadowMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: '#000000', transparent: true, opacity: 0.5, depthWrite: false })

const m4 = new THREE.Matrix4()
const pos = new THREE.Vector3()
const quat = new THREE.Quaternion()
const scl = new THREE.Vector3()
const qYaw = new THREE.Quaternion()
const UP = new THREE.Vector3(0, 1, 0)
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)
const ID = new THREE.Quaternion()
const col = new THREE.Color()
/** the car's centre and heading in plan metres, written by carAt; `turn` is its angle in toward the house */
const at = { x: 0, y: 0, hx: 1, hy: 0, turn: 0, brake: 0 }

interface Route {
  x0: number
  x1: number
  dir: number
  near: number
  far: number
  fence: number
  /** front faces of the ground floor's exterior walls along x: x0, x1, face y, top */
  faces: Float32Array
}

function routeOf(layout: Layout): Route | null {
  const site = siteOf(layout)
  const street = site.zones.find((z) => z.kind === 'street')
  if (!street || street.w < 8) return null
  const sy = streetYOf(site)
  const path = frontPathOf(layout, site)
  const gate = path ? path.x + path.w / 2 : site.arrival.x
  // from the end with the longer run, so the car is seen driving and has room to swing in
  const dir = gate - street.x > street.x + street.w - gate ? 1 : -1
  const start = dir > 0 ? street.x + CAR_HALF + 0.2 : street.x + street.w - CAR_HALF - 0.2
  // it stops with its bumper short of the gate, so the guests stepping off at the gate walk out in front of it
  const stop = gate - dir * (CAR_HALF + 0.55)
  const near = sy + 0.72
  const far = Math.max(near, sy + street.d - 0.7)
  const faces: number[] = []
  for (const w of layout.walls) {
    if (!w.exterior || wallLevel(w) !== 0 || Math.abs(w.from[1] - w.to[1]) > 1e-3 || w.from[1] < layout.depth * 0.5) continue
    faces.push(Math.min(w.from[0], w.to[0]), Math.max(w.from[0], w.to[0]), w.from[1] + wallThickness(w) / 2 + EXTERIOR_GROW + 0.03, wallHeight(w))
  }
  return { x0: start, x1: stop, dir, near, far, fence: fenceRect(site).y1 + 0.06, faces: new Float32Array(faces) }
}

/** where the car is at a party minute: an S-swing in from the far lane early on, then a braking roll along the kerb */
function carAt(r: Route, minute: number) {
  const u = clamp01((minute - DRIVE.from) / (DRIVE.to - DRIVE.from))
  const L = Math.abs(r.x1 - r.x0)
  // speed falls linearly to zero: s = L (1 - (1 - u)^2)
  const s = L * (1 - (1 - u) * (1 - u))
  // early, so the near edge of the beam crosses the front of the house ahead of it rather than past its end
  const a = Math.min(SWING.at, L * 0.2)
  const b = Math.min(L - 0.2, a + SWING.len)
  const k = clamp01((s - a) / (b - a))
  const dy = r.near - r.far
  at.x = r.x0 + r.dir * s
  at.y = r.far + dy * k * k * (3 - 2 * k)
  // heading from the S-curve's slope; at rest it settles straight
  const slope = s > a && s < b ? (dy * 6 * k * (1 - k)) / (b - a) : 0
  const n = Math.hypot(1, slope)
  at.hx = r.dir / n
  at.hy = slope / n
  at.turn = Math.atan(Math.abs(slope))
  // the nose dips as it brakes over the last metres, then rocks back
  at.brake = u < 1 ? smoothstep(0.55, 0.92, u) * (1 - smoothstep(0.96, 1, u)) : 0
}

/**
 * The first hit of a plan ray (ox, oy) + t (dx, dy) on a front face, toward the house (dy < 0). Writes hit.x, hit.t,
 * hit.y (the face) and hit.h (its height); false when it misses every face.
 */
const hit = { x: 0, t: 0, y: 0, h: 0 }
function hitFace(faces: Float32Array, ox: number, oy: number, dx: number, dy: number) {
  if (dy > -0.02) return false
  let best = Infinity
  for (let i = 0; i < faces.length; i += 4) {
    const t = (faces[i + 2] - oy) / dy
    if (t <= 0 || t >= best) continue
    const x = ox + dx * t
    if (x < faces[i] || x > faces[i + 1]) continue
    best = t
    hit.x = x
    hit.t = t
    hit.y = faces[i + 2]
    hit.h = faces[i + 3]
  }
  return best < Infinity
}

const setGlow = (mesh: THREE.InstancedMesh, i: number, X: number, Y: number, Z: number, q: THREE.Quaternion, sx: number, sy: number, c: THREE.Color, k: number) => {
  if (k <= 0.002) {
    m4.makeScale(0, 0, 0)
    mesh.setMatrixAt(i, m4)
    return
  }
  mesh.setMatrixAt(i, m4.compose(pos.set(X, Y, Z), q, scl.set(sx, sy, 1)))
  mesh.setColorAt(i, col.copy(c).multiplyScalar(k))
}

export function ArrivalWave({ layout }: { layout: Layout }) {
  const camera = useThree((s) => s.camera)
  const route = useMemo(() => routeOf(layout), [layout])
  const built = useMemo(() => {
    const k = new Kit()
    carKit(k, xf(0, 0, 0, 0, 0, 0, CAR_SCALE), BODY, BODY_DARK)
    const body = k.build()!
    // the pool: apex at the lamps (v = 1), out ahead along +X, a hair above the lawn so it reads over the fence line
    const beam = new THREE.BufferGeometry()
    const y = YARD_Y + 0.03 - STREET_Y
    const x0 = -0.15
    const x1 = x0 + BEAM.len
    const h = BEAM.wide / 2
    beam.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, h, x0, y, -h, x1, y, h, x1, y, -h], 3))
    beam.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, 0, 1, 0], 2))
    beam.setIndex([0, 2, 1, 1, 2, 3])
    const quad = new THREE.PlaneGeometry(1, 1)
    const shadow = new THREE.PlaneGeometry(CAR_HALF * 2 + 0.7, 1.9 * CAR_SCALE + 0.5).rotateX(-Math.PI / 2).translate(0, 0.012, 0)
    return { body, beam, quad, shadow }
  }, [])

  const popRef = useRef<THREE.Group>(null)
  // the car lands with the last of the arrival wave, after the street it stands on
  useArrival(popRef, 'pop', WAVE.at + WAVE.spread, WAVE.dur)
  const carRef = useRef<THREE.Group>(null)
  const tiltRef = useRef<THREE.Group>(null)
  const beamRef = useRef<THREE.Group>(null)
  const glowRef = useRef<THREE.InstancedMesh>(null)
  const coneRef = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    // colour from the first frame, so the program the gate compiles is the one that draws
    m4.makeScale(0, 0, 0)
    for (const mesh of [glowRef.current, coneRef.current]) {
      if (!mesh) continue
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(mesh.count * 3), 3)
      for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, m4)
      mesh.instanceMatrix.needsUpdate = true
    }
  }, [route])

  useFrame(() => {
    const car = carRef.current
    const tilt = tiltRef.current
    const glow = glowRef.current
    const beam = beamRef.current
    const cone = coneRef.current
    const world = simFrame.world
    if (!car || !tilt || !glow || !beam || !cone || !route || !world) return
    const hx = layout.width / 2
    const hz = layout.depth / 2
    // the rendered moment: guests draw between the last two steps, so the car does too
    const minute = Math.max(0, (world.time - (1 - simFrame.alpha) * STEP_DT) * MINUTES_PER_SECOND)

    // reduced motion: the car stands parked at the gate from the first minute, no swing and no nose dip
    const reduced = useToy.getState().reducedMotion
    carAt(route, reduced ? DRIVE.to : minute)
    car.position.set(at.x - hx, STREET_Y, at.y - hz)
    car.rotation.y = Math.atan2(-at.hy, at.hx)
    tilt.rotation.z = -0.05 * at.brake
    // local +X is the heading; a positive turn about Y swings it toward -Z (the house) when heading +X
    beam.rotation.y = route.dir * LEAD * at.turn

    // at 8 pm the sun is still up, so the paint is strong; after dark the ground is dark and the bloom wakes
    const gain = lerp(1, 0.6, env.haunt)
    const lights = 1 - smoothstep(LIGHTS_OFF.from, LIGHTS_OFF.to, minute)
    beamMat.color.copy(HEAD).multiplyScalar(2.2 * gain * lights)
    beamMat.opacity = lights > 0.002 ? 1 : 0

    // the lamps
    const px = -at.hy
    const py = at.hx
    const lx = at.x + at.hx * LAMP.ahead
    const ly = at.y + at.hy * LAMP.ahead
    for (let s = 0; s < 2; s++) {
      const side = s === 0 ? -LAMP.side : LAMP.side
      setGlow(glow, LAMPS + s, lx + px * side - hx, STREET_Y + LAMP.up, ly + py * side - hz, camera.quaternion, 0.5, 0.5, HEAD, 4 * lights)
    }

    // the spill edge nearest the house: the street's direction turned toward the house by the car's turn, the
    // beam's lead on it and the beam's half-angle
    const spill = (1 + LEAD) * at.turn + SPILL
    const ex = route.dir * Math.cos(spill)
    const ey = -Math.sin(spill)
    // the fence: where the spill meets the fence line, fading with distance
    if (ey < -0.02) {
      const t = (route.fence - ly) / ey
      const k = lights * gain * clamp01(1 - t / 8)
      setGlow(glow, FENCE, lx + ex * t - hx, YARD_Y + 0.3, route.fence - hz, ID, 1.6 + 0.4 * t, 1.2, HEAD, 3 * k)
    } else setGlow(glow, FENCE, 0, 0, 0, ID, 0, 0, HEAD, 0)
    // the facade: the swing toward the kerb throws the pool across the front of the house
    if (hitFace(route.faces, lx, ly, ex, ey)) {
      const k = lights * gain * clamp01(1 - hit.t / 18)
      // a low cut-away wall still gets a wash as tall as the door, or the sweep reads as a smudge on the sill
      const h = Math.min(Math.max(hit.h, 1.7), 2.5) + 0.4
      setGlow(glow, FACADE, hit.x - hx, FLOOR_Y + h * 0.42, hit.y - hz, ID, Math.min(5, 2 + 0.25 * hit.t), h * 1.4, HEAD, 3.6 * k)
    } else setGlow(glow, FACADE, 0, 0, 0, ID, 0, 0, HEAD, 0)

    // the first guests' phone lights, while they cross the front yard
    const g = world.guests
    const wave = 1 - smoothstep(PHONE_FADE.from, PHONE_FADE.to, minute)
    const D = layout.depth
    let n = 0
    if (wave > 0) {
      const alpha = simFrame.alpha
      for (let i = 0; i < g.count && n < PHONE_GROUP; i++) {
        if (g.id[i] >= PHONE_GROUP) continue
        const gx = g.px[i] + (g.x[i] - g.px[i]) * alpha
        const gy = g.py[i] + (g.y[i] - g.py[i]) * alpha
        const k = wave * smoothstep(D + 0.5, D + 1.7, gy)
        if (k <= 0.002) continue
        const yaw = g.yaw[i]
        const fx = Math.sin(yaw)
        const fy = Math.cos(yaw)
        const ground = gy < D + 2 ? groundY(layout, gx, gy) : gy >= route.fence ? STREET_Y : YARD_Y
        const bob = reduced ? 0 : 0.02 * Math.sin(env.time * 9 + g.id[i] * 1.9)
        setGlow(glow, FLARES + n, gx + fx * 0.22 - hx, ground + 0.8 + bob, gy + fy * 0.22 - hz, camera.quaternion, 0.32, 0.32, PHONE, 6 * k)
        // the pool: the wedge's apex (v = 1, local -Z once laid flat) at the phone, opening ahead along the yaw
        qYaw.setFromAxisAngle(UP, yaw)
        quat.multiplyQuaternions(qYaw, FLAT)
        const d = CONE.ahead + CONE.len / 2
        setGlow(cone, n, gx + fx * d - hx, ground + 0.035, gy + fy * d - hz, quat, CONE.wide, CONE.len, PHONE, 2.8 * gain * k)
        n++
      }
    }
    for (let j = n; j < PHONE_GROUP; j++) {
      setGlow(glow, FLARES + j, 0, 0, 0, ID, 0, 0, PHONE, 0)
      setGlow(cone, j, 0, 0, 0, ID, 0, 0, PHONE, 0)
    }
    glow.instanceMatrix.needsUpdate = true
    cone.instanceMatrix.needsUpdate = true
    if (glow.instanceColor) glow.instanceColor.needsUpdate = true
    if (cone.instanceColor) cone.instanceColor.needsUpdate = true
  })

  if (!route) return null
  return (
    <group ref={popRef}>
      <group ref={carRef}>
        <mesh geometry={built.shadow} material={shadowMat} renderOrder={1} raycast={() => null} />
        {/* the body pitches from its rear axle, so braking dips the nose */}
        <group position={[-0.9, 0, 0]}>
          <group ref={tiltRef}>
            <mesh geometry={built.body} material={decorMat} position={[0.9, 0, 0]} receiveShadow raycast={() => null} />
          </group>
        </group>
        <group ref={beamRef} position={[LAMP.ahead, 0, 0]}>
          <mesh geometry={built.beam} material={beamMat} renderOrder={2} raycast={() => null} />
        </group>
      </group>
      <instancedMesh ref={coneRef} args={[built.quad, coneMat, PHONE_GROUP]} renderOrder={2} frustumCulled={false} raycast={() => null} />
      <instancedMesh ref={glowRef} args={[built.quad, glowMat, GLOWS]} renderOrder={3} frustumCulled={false} raycast={() => null} />
    </group>
  )
}
