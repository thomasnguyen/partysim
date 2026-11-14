// The shell: plinth, floors, walls, trim, windows. All from layout data.
import { useMemo, useRef, useLayoutEffect } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { WALL_DEFAULTS, type Layout, type Room } from '../layout/types'
import { clampToRoom, toPlan, toWorld } from '../layout/derive'
import { roomLight, useToy } from '../state/store'
import { simFrame } from '../sim/host'
import { GROUND, useArrival, WALLS } from './arrival'
import { buildHouse, type BuiltWall, type DoorSpec, type WindowSpec } from './buildHouse'
import { bevelPrism, roundedRect, rect } from './geometry'
import { damp, env, lampFlicker, lampThreshold, roomFlicker, roomOut, smoothstep, switchOn, trailerLamp, twistFx } from './env'
import { hash01 } from '../sim/rng'
import { floorFinish, mats, type FloorStyle } from './materials'
import { glowTexture } from './textures'
import { interaction } from './interaction'
import { EXTERIOR_GROW, FLOOR_Y, GROUND_Y, STAGE_Y } from '../layout/heights'
import * as houseFx from './houseFx'
import { SCARE_SLAM_S } from '../sim/tuning'
import { toggleDoor, useDoorNote } from '../state/doorActions'

function Rising({ wall, delay, dur }: { wall: BuiltWall; delay: number; dur: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useArrival(ref, 'rise', delay, dur, 0)
  return <mesh ref={ref} geometry={wall.geometry} material={mats.wall} castShadow receiveShadow />
}

function Plinth({ layout }: { layout: Layout }) {
  const ref = useRef<THREE.Group>(null)
  useArrival(ref, 'lift', GROUND.at, GROUND.dur, GROUND_Y)
  const { upper, lower } = useMemo(() => {
    const g = EXTERIOR_GROW * 2
    const upper = bevelPrism(roundedRect(0, 0, layout.width + g + 0.42, layout.depth + g + 0.42, 0.3), {
      y0: -0.2,
      top: 0,
      bevel: 0.07,
    })
    const lower = bevelPrism(roundedRect(0, 0, layout.width + g + 0.84, layout.depth + g + 0.84, 0.48), {
      y0: STAGE_Y,
      top: -0.17,
      bevel: 0.1,
    })
    return { upper, lower }
  }, [layout])
  return (
    <group ref={ref}>
      <mesh geometry={lower} material={mats.plinthLow} castShadow receiveShadow />
      <mesh geometry={upper} material={mats.plinth} castShadow receiveShadow />
    </group>
  )
}

/** what each room is floored with; anything not listed is boards */
const FLOOR_STYLE: Partial<Record<Room['kind'], FloorStyle>> = { kitchen: 'checker', bath: 'tile', laundry: 'tile' }
/** plum-stained boards and tiles: the rooms stay the dark half of the house's colour split, but read as floors */
const FLOOR_COLOR: Record<FloorStyle, string> = { planks: '#5c3350', checker: '#6b4160', tile: '#5f4468' }

/** One floor slab: hit target for clicks, hover lift, selection tint and outline, night lamp glow. */
function Floor({ layout, room }: { layout: Layout; room: Room }) {
  const ref = useRef<THREE.Group>(null)
  const slab = useRef<THREE.Group>(null)
  // floors ride up with the plinth as one ground body
  useArrival(ref, 'lift', GROUND.at, GROUND.dur, GROUND_Y)

  const [cx, cz] = toWorld(layout, room.x + room.w / 2, room.y + room.d / 2)
  const { geo, ring, mat, ringMat } = useMemo(() => {
    // run the slab to the wall centre lines so door thresholds stay floored
    const geo = bevelPrism(rect(cx, cz, room.w + WALL_DEFAULTS.thickness, room.d + WALL_DEFAULTS.thickness), { y0: -0.03, top: FLOOR_Y, bevel: 0.012 })
    const style = FLOOR_STYLE[room.kind] ?? 'planks'
    const mat = floorFinish(
      new THREE.MeshStandardMaterial({
        color: FLOOR_COLOR[style],
        roughness: 0.82,
        metalness: 0,
        emissive: '#ff9a5a',
        emissiveIntensity: 0,
      }),
      style,
    )
    const shape = new THREE.Shape()
    const hw = room.w / 2 - 0.05, hd = room.d / 2 - 0.05, r = 0.22
    const outline = (s: THREE.Shape | THREE.Path, hw: number, hd: number, r: number) => {
      s.moveTo(-hw + r, -hd)
      s.lineTo(hw - r, -hd)
      s.quadraticCurveTo(hw, -hd, hw, -hd + r)
      s.lineTo(hw, hd - r)
      s.quadraticCurveTo(hw, hd, hw - r, hd)
      s.lineTo(-hw + r, hd)
      s.quadraticCurveTo(-hw, hd, -hw, hd - r)
      s.lineTo(-hw, -hd + r)
      s.quadraticCurveTo(-hw, -hd, -hw + r, -hd)
    }
    outline(shape, hw, hd, r)
    const hole = new THREE.Path()
    outline(hole, hw - 0.07, hd - 0.07, r * 0.75)
    shape.holes.push(hole)
    const ring = new THREE.ShapeGeometry(shape, 6)
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffc08a',
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
    })
    return { geo, ring, mat, ringMat }
  }, [cx, cz, room.w, room.d, room.kind])

  const k = useRef({ hover: 0, sel: 0 })
  useFrame((_, dt) => {
    const s = useToy.getState()
    const hovered = interaction.hoverRoomId === room.id
    const selected = s.selectedRoomId === room.id
    k.current.hover = damp(k.current.hover, hovered ? 1 : 0, 14, dt)
    k.current.sel = damp(k.current.sel, selected ? 1 : 0, 10, dt)
    mat.emissiveIntensity = k.current.hover * 0.1 + k.current.sel * 0.13
    ringMat.opacity = k.current.sel * 0.85
    if (slab.current) slab.current.position.y = k.current.hover * 0.025
  })

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    interaction.hoverRoomId = room.id
    interaction.x = e.point.x
    interaction.z = e.point.z
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    if (interaction.hoverRoomId === room.id) interaction.hoverRoomId = null
    document.body.style.cursor = ''
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5) return
    e.stopPropagation()
    const s = useToy.getState()
    if (s.cinematic) return
    if (s.activeProp) {
      const [px, py] = toPlan(layout, e.point.x, e.point.z)
      const [x, y] = clampToRoom(room, px, py)
      s.placeProp(room.id, x, y)
    } else {
      s.selectRoom(room.id)
    }
  }

  return (
    <group ref={ref}>
      <group ref={slab}>
        <mesh
          geometry={geo}
          material={mat}
          receiveShadow
          onPointerMove={onMove}
          onPointerOut={onOut}
          onClick={onClick}
        />
        <mesh
          geometry={ring}
          material={ringMat}
          position={[cx, FLOOR_Y + 0.006, cz]}
          rotation={[-Math.PI / 2, 0, 0]}
          raycast={() => null}
        />
      </group>
      <RoomGlow room={room} cx={cx} cz={cz} />
    </group>
  )
}

/**
 * Tracks a lamp's switch: the moment its strength crosses half, the switch is thrown and the next 0.3 s run the
 * stutter in `switchOn`. The first frame only records where the lamp already is, so a page that opens at night
 * does not flicker on load. Reduced motion skips the stutter.
 */
function catchOn(sw: { lit: number; at: number }, k: number, reduced: boolean) {
  const lit = k > 0.5 ? 1 : 0
  if (sw.lit < 0) sw.lit = lit
  else if (lit && !sw.lit) sw.at = env.time
  sw.lit = lit
  return reduced ? 1 : switchOn(env.time - sw.at)
}

/** a cozy room's lamp: this much of a bright one, warmer, with a candle's deeper flicker and a pool that carries more of it */
const COZY_LAMP = 0.36
const COZY_POOL = 0.72
const COZY_FLICKER = 0.16
/** how deep a dark room's floor shadow goes at full night */
const DARK_SHADE = 0.55
const brightLight = new THREE.Color('#ff9a4a')
const cozyLight = new THREE.Color('#ff7a26')
const brightPool = new THREE.Color('#ff8f3e')
const cozyPool = new THREE.Color('#ff5a1a')

/** Warm room light: a point light near the ceiling and a soft pool on the floor. Bright, cozy (low, ember-warm, a candle's
 *  flicker) or dark (off: the moon through the windows is all). */
function RoomGlow({ room, cx, cz }: { room: Room; cx: number; cz: number }) {
  const light = useRef<THREE.PointLight>(null)
  const pool = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#ff8f3e',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  )
  // a dark room's floor falls into cool shadow at night, so it reads as dark beside its lit neighbours
  const shade = useMemo(() => new THREE.MeshBasicMaterial({ color: '#0b0a26', transparent: true, opacity: 0, depthWrite: false }), [])
  const shadeMesh = useRef<THREE.Mesh>(null)
  const on = useRef(1)
  const level = useRef(1)
  const warm = useRef(0)
  const sw = useRef({ lit: -1, at: -10 })
  const area = Math.sqrt(room.w * room.d)
  const ph = hash01(room.id)
  const th = lampThreshold(ph)
  // the room's index in the house the guests walk: a scare's flicker dims it through houseFx
  const roomIdx = useToy((s) => s.layout.rooms.findIndex((r) => r.id === room.id))
  useFrame((_, dt) => {
    const s = useToy.getState()
    const mode = roomLight(s, room.id)
    on.current = damp(on.current, mode === 'dark' ? 0 : 1, 6, dt)
    level.current = damp(level.current, mode === 'cozy' ? COZY_LAMP : 1, 4, dt)
    warm.current = damp(warm.current, mode === 'cozy' ? 1 : 0, 4, dt)
    // the switch: this room's lamp comes on at its own moment in the flip, then deepens with the night
    // a lights-out twist throws each room's switch off in turn, a blackout turns every room down; coming back, the
    // switch catches like the flip's
    const k = smoothstep(th - 0.05, th + 0.03, env.haunt) * (0.7 + 0.3 * smoothstep(0.55, 0.95, env.haunt)) * on.current * roomOut(ph) * twistFx.rooms * trailerLamp(room.id)
    const catching = catchOn(sw.current, k, s.reducedMotion)
    // the same lamp breath as this room's windows, a little gentler on the walls it lights; a flicker twist stutters it;
    // a cozy room's flame breathes deeper
    const w = warm.current
    const scare = roomIdx >= 0 ? houseFx.roomFlicker[roomIdx] : 0
    const f = (s.reducedMotion ? 1 : lampFlicker(env.time * (1 + w), ph, 0.045 + (COZY_FLICKER - 0.045) * w)) * catching * roomFlicker(ph) * (1 - 0.8 * scare)
    if (light.current) {
      light.current.intensity = k * level.current * area * 2.1 * f
      light.current.color.copy(brightLight).lerp(cozyLight, w)
    }
    pool.color.copy(brightPool).lerp(cozyPool, w)
    pool.opacity = k * 0.34 * (1 + (COZY_POOL - 1) * w) * f
    shade.opacity = (1 - on.current) * smoothstep(0.3, 0.8, env.haunt) * DARK_SHADE
    if (shadeMesh.current) shadeMesh.current.visible = shade.opacity > 0.004
  })
  return (
    <>
      <pointLight
        ref={light}
        position={[cx, 1.9, cz]}
        color="#ff9a4a"
        intensity={0}
        distance={area * 1.5}
        decay={1.6}
      />
      <mesh
        position={[cx, FLOOR_Y + 0.012, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={pool}
        raycast={() => null}
      >
        <planeGeometry args={[room.w * 1.05, room.d * 1.05]} />
      </mesh>
      <mesh ref={shadeMesh} visible={false} position={[cx, FLOOR_Y + 0.016, cz]} rotation={[-Math.PI / 2, 0, 0]} material={shade} raycast={() => null}>
        <planeGeometry args={[room.w - WALL_DEFAULTS.thickness, room.d - WALL_DEFAULTS.thickness]} />
      </mesh>
    </>
  )
}

const dayPane = new THREE.Color('#ab9dbf')
/** amber with a gold heart: the bloom carries the warmth out onto the sill */
const warmPane = new THREE.Color('#ffa036').multiplyScalar(2.2)
const coolPane = new THREE.Color('#a48cf0')
/** a cozy room's window: ember, lower */
const cozyPane = new THREE.Color('#ff6a1e').multiplyScalar(1.3)
const tmp = new THREE.Color()
const tmpLit = new THREE.Color()

/** A pane sits in every real window hole; day = pale sky, night = amber (or lavender if the room is off). */
function WindowPane({ spec }: { spec: WindowSpec }) {
  const paneMat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: '#cfc2dc', side: THREE.DoubleSide, toneMapped: false }),
    [],
  )
  const haloMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map: glowTexture(),
        color: '#ff9a3c',
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    [],
  )
  const on = useRef(1)
  const warm = useRef(0)
  const sw = useRef({ lit: -1, at: -10 })
  const ph = hash01(spec.roomId ?? spec.id)
  const th = lampThreshold(ph)
  useFrame((_, dt) => {
    const s = useToy.getState()
    const mode = spec.roomId ? roomLight(s, spec.roomId) : 'bright'
    on.current = damp(on.current, mode === 'dark' ? 0 : 1, 6, dt)
    warm.current = damp(warm.current, mode === 'cozy' ? 1 : 0, 4, dt)
    // the twists: lights-out throws the switch, a blackout turns the lamp down (the pane cools with it)
    // the trailer's lights-out: the room's guests have gone home, so its window goes dark, glass and halo
    const out = trailerLamp(spec.roomId)
    const lamp = on.current * roomOut(ph) * twistFx.rooms * out
    // the pane goes from sky to lamp when its room throws the switch (the same threshold as the room's lamp)
    const k = smoothstep(th - 0.05, th + 0.03, env.haunt)
    const catching = catchOn(sw.current, k * lamp, s.reducedMotion)
    // a lit window breathes with its room's lamp; a dark one holds still
    const f = (s.reducedMotion ? 1 : 1 + (lampFlicker(env.time, ph, 0.07) - 1) * lamp * k) * (1 - (1 - catching) * lamp) * (1 - (1 - roomFlicker(ph)) * lamp)
    tmpLit.copy(warmPane).lerp(cozyPane, warm.current)
    tmp.copy(coolPane).lerp(tmpLit, lamp)
    paneMat.color.copy(dayPane).lerp(tmp, k).multiplyScalar(f * (0.22 + 0.78 * out))
    haloMat.color.copy(tmp).multiplyScalar(0.45 * f)
    haloMat.opacity = k * 0.46 * (0.75 + 0.25 * smoothstep(0.55, 0.95, env.haunt)) * out * (1 - 0.35 * warm.current * lamp)
  })
  return (
    <group position={spec.position} rotation={[0, spec.yaw, 0]}>
      <mesh material={paneMat} raycast={() => null}>
        <planeGeometry args={[spec.width * 0.98, spec.height * 0.98]} />
      </mesh>
      <mesh position={[0, 0, 0.2]} material={haloMat} raycast={() => null}>
        <planeGeometry args={[spec.width * 2.2, spec.height * 2.2]} />
      </mesh>
      <mesh position={[0, 0, -0.2]} material={haloMat} raycast={() => null}>
        <planeGeometry args={[spec.width * 2.2, spec.height * 2.2]} />
      </mesh>
    </group>
  )
}

/** a slammed leaf `t` seconds in: thrown from ajar to shut in 0.12 s, a shudder, then back to where it would be */
function slamPose(t: number, open: number, dir: number, reduced: boolean) {
  if (reduced) return 0
  if (t < 0.12) return dir * 0.9 * (1 - t / 0.12)
  const tail = SCARE_SLAM_S - 0.12
  const k = (t - 0.12) / tail
  const shudder = dir * 0.06 * Math.exp(-6 * k) * Math.sin(k * 40)
  return shudder + open * smoothstep(0.6, 1, k)
}

/** a shut leaf swings home over this, seconds (Requirement 3.1); a refused one shakes for REFUSE_S */
const SHUT_S = 0.4
const REFUSE_S = 0.5
/** a shut leaf's paint: the closed-door icon's plum, so a shut door reads apart from one merely closed */
const LEAF_WOOD = new THREE.Color('#5c3a21')
const LEAF_SHUT = new THREE.Color('#7a3a6a')

/**
 * A door's leaf: it opens when a guest comes near and closes after they pass. An interior door is the host's to shut for
 * the night (state/doorActions.ts): clicked, it swings home and stays shut whoever stands at it; a refused click shakes it.
 */
function Door({ spec, shut }: { spec: DoorSpec; shut: boolean }) {
  const doorRef = useRef<THREE.Group>(null)
  const openRef = useRef(0) // 0 = closed, 1 = fully open
  const leafMat = useMemo(() => new THREE.MeshStandardMaterial({ color: LEAF_WOOD, roughness: 0.8, metalness: 0.1 }), [])
  useLayoutEffect(() => () => leafMat.dispose(), [leafMat])
  // where the leaf stood when the host shut it and the seconds since (-1: no swing; it was shut on load); a frame's step
  // is capped so the replay's rebuild hitch, which lands right after the click, cannot swallow the swing
  const swing = useRef({ from: 0, t: -1, paint: shut ? 1 : 0 })
  const wasShut = useRef(shut)
  useLayoutEffect(() => {
    if (wasShut.current === shut) return
    wasShut.current = shut
    // shutting a leaf already closed still shows the swing: it starts from ajar
    if (shut) Object.assign(swing.current, { from: Math.max(openRef.current, 0.6), t: 0 })
  }, [shut])
  const [doorX, doorY] = spec.plan

  useFrame((_, dt) => {
    const world = simFrame.world
    if (!world || !doorRef.current) return

    const reduced = useToy.getState().reducedMotion
    const sw = swing.current
    if (sw.t >= 0) sw.t += Math.min(dt, 1 / 30)
    sw.paint = damp(sw.paint, shut ? 1 : 0, 6, dt)
    leafMat.color.copy(LEAF_WOOD).lerp(LEAF_SHUT, sw.paint)

    if (shut) {
      // the host's shut: swung home over SHUT_S, a small latch bump, then held whoever stands near
      const k = reduced || sw.t < 0 ? 1 : Math.min(1, sw.t / SHUT_S)
      const ease = 1 - (1 - k) ** 3
      openRef.current = sw.from * (1 - ease)
    } else {
      // find the guest nearest the door, both in plan space
      const g = world.guests
      const alpha = simFrame.alpha
      let nearestDist = Infinity
      for (let i = 0; i < g.count; i++) {
        const px = g.px[i] + (g.x[i] - g.px[i]) * alpha
        const py = g.py[i] + (g.y[i] - g.py[i]) * alpha
        const dist = Math.hypot(px - doorX, py - doorY)
        if (dist < nearestDist) nearestDist = dist
      }
      // open threshold: 2m, close threshold: 3m
      const target = nearestDist < 2.0 ? 1 : nearestDist > 3.0 ? 0 : openRef.current
      openRef.current = damp(openRef.current, target, reduced ? 8 : 4, dt)
    }

    // swingDir determines which side swings open (1 = outward, -1 = inward)
    let swingAngle = openRef.current * (Math.PI / 2) * spec.swingDir
    // the latch: a shut leaf knocks a hair past the frame as it lands
    if (shut && !reduced && sw.t >= 0) {
      const t = sw.t - SHUT_S
      if (t > 0 && t < 0.25) swingAngle -= spec.swingDir * 0.05 * Math.sin((t / 0.25) * Math.PI)
    }
    // a refused shut: the leaf shakes against the frame and settles where it was
    const note = useDoorNote.getState().note
    if (note && note.refused && note.key === spec.id && !reduced) {
      const t = (performance.now() - note.t) / 1000
      if (t >= 0 && t < REFUSE_S) swingAngle += spec.swingDir * 0.09 * Math.sin(t * 46) * (1 - t / REFUSE_S)
    }
    // a scare's slam: the leaf bangs shut from ajar and shudders against the frame, then lets go
    const slammed = houseFx.doorSlam.get(spec.id)
    const since = slammed === undefined ? -1 : simFrame.clock - slammed
    doorRef.current.rotation.y = since >= 0 && since < SCARE_SLAM_S ? slamPose(since, swingAngle, spec.swingDir, reduced) : swingAngle
  })

  const thickness = 0.04
  const doorGeom = useMemo(
    () => new THREE.BoxGeometry(spec.width * 0.95, spec.height, thickness),
    [spec.width, spec.height],
  )

  // the leaf is 4 cm thin: the click lands on a box the size of the whole doorway, a little deep, and never reaches the
  // floor under it. Only in stage 2, only for interior doors, and not while a toy is held (that click places the toy).
  const takes = () => {
    const s = useToy.getState()
    return spec.interior && s.stage === 'plan' && s.phase === 'live' && !s.cinematic && !s.editing && !s.activeProp
  }
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 5 || !takes()) return
    e.stopPropagation()
    toggleDoor(spec.id)
  }
  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (!takes()) return
    e.stopPropagation()
    interaction.hoverRoomId = null
    document.body.style.cursor = 'pointer'
  }
  const onOut = () => {
    document.body.style.cursor = ''
  }

  // spec.position is the opening's mid-height; the door stands on the floor (its leaf used to hang half a door up)
  return (
    <group position={[spec.position[0], FLOOR_Y, spec.position[2]]} rotation={[0, spec.yaw, 0]}>
      {/* Door frame (static) */}
      <mesh position={[0, spec.height, 0]} castShadow receiveShadow>
        <boxGeometry args={[spec.width + 0.1, 0.08, 0.1]} />
        <primitive object={mats.trim} attach="material" />
      </mesh>
      {spec.interior && (
        <mesh position={[0, spec.height / 2, 0]} visible={false} onClick={onClick} onPointerMove={onMove} onPointerOut={onOut}>
          <boxGeometry args={[spec.width + 0.2, spec.height, 0.9]} />
        </mesh>
      )}
      {/* Animated door panel */}
      <group ref={doorRef} position={[-spec.width / 2 + 0.02, 0, 0]}>
        <mesh
          geometry={doorGeom}
          material={leafMat}
          position={[spec.width / 2 - 0.02, spec.height / 2, 0]}
          castShadow
          receiveShadow
          raycast={() => null}
        />
        {/* Door handle */}
        <mesh position={[spec.width * 0.35, spec.height * 0.45, thickness / 2 + 0.01]} raycast={() => null}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshStandardMaterial color="#c9a868" roughness={0.3} metalness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

export function House({ layout }: { layout: Layout }) {
  const built = useMemo(() => buildHouse(layout), [layout])
  useLayoutEffect(
    () => () => {
      for (const w of built.walls) w.geometry.dispose()
      built.trim?.dispose()
    },
    [built],
  )

  // Walls rise as one body, 60 ms apart by room along the house (left to right as the camera sees it, back
  // rooms a touch ahead); each wall takes the slot of the room it borders. Trim and windows ride with the
  // body's middle slot.
  const { order, step, dur } = useMemo(() => {
    const along = (r: Room) => r.x + r.w / 2 + 0.35 * (r.y + r.d / 2)
    const sorted = [...layout.rooms].sort((a, b) => along(a) - along(b))
    const order = new Map(sorted.map((r, i) => [r.id, i]))
    const n = Math.max(1, sorted.length - 1)
    const span = WALLS.end - WALLS.at
    // keep 60 ms between rooms while each wall still gets ≥ 0.36 s to rise; big plans tighten the step
    const step = Math.min(WALLS.step, (span - 0.36) / n)
    return { order, step, dur: span - step * n }
  }, [layout])
  const wallDelay = (mid: [number, number]) => {
    let best = layout.rooms[0]?.id
    let bestD = Infinity
    for (const r of layout.rooms) {
      const dx = Math.max(r.x - mid[0], 0, mid[0] - (r.x + r.w))
      const dy = Math.max(r.y - mid[1], 0, mid[1] - (r.y + r.d))
      const d = Math.hypot(dx, dy)
      if (d < bestD - 0.01) {
        bestD = d
        best = r.id
      }
    }
    return WALLS.at + (order.get(best) ?? 0) * step
  }

  const trimRef = useRef<THREE.Group>(null)
  useArrival(trimRef, 'rise', WALLS.at + step * Math.floor(layout.rooms.length / 2), dur, 0)

  return (
    <group>
      <Plinth layout={layout} />
      {layout.rooms.map((r) => (
        <Floor key={r.id} layout={layout} room={r} />
      ))}
      {built.walls.map((w) => (
        <Rising key={w.id} wall={w} delay={wallDelay(w.mid)} dur={dur} />
      ))}
      <group ref={trimRef}>
        {built.trim && <mesh geometry={built.trim} material={mats.trim} castShadow />}
        {built.windows.map((w) => (
          <WindowPane key={w.id} spec={w} />
        ))}
      </group>
      {/* Animated doors */}
      {built.doors.map((d) => (
        <Door key={d.id} spec={d} shut={!!layout.arrangement?.doorsShut?.includes(d.id)} />
      ))}
    </group>
  )
}
