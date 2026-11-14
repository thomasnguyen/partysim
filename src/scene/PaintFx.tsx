// The light brush on the house. While the host holds a light (state/lightBrush.ts), one invisible plane over the site takes
// the pointer: a soft disc in that light follows it on the floor, and every room floor carries a wash of its own light so
// the map of lights reads by day. A press starts a stroke with the orbit held still; each room the brush crosses takes the
// light at once (its lamp and windows ease in House.tsx), blooming its wash; the release commits them as one replay.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { roomAt, siteOf, toPlan, toWorld } from '../layout/derive'
import { FLOOR_Y, YARD_Y } from '../layout/heights'
import type { Layout, RoomLight } from '../layout/types'
import { beginStroke, endStroke, paintedAt, paintRoom, stroking, useLightBrush } from '../state/lightBrush'
import { roomLight, useToy } from '../state/store'
import { damp, env } from './env'
import { glowTexture } from './textures'

/** the washes and the mark take their colours from the room pill's lights (src/index.css, ui/tags.css): bright the sun's
 *  core, cozy the candle amber of the pill's thumb, dark the late-night sky (the mark: the moon, so it shows on it) */
const WASH: Record<RoomLight, THREE.Color> = {
  bright: new THREE.Color('#ffe08a'),
  cozy: new THREE.Color('#f2a35e'),
  dark: new THREE.Color('#1f1b4a'),
}
const MARK: Record<RoomLight, THREE.Color> = {
  bright: new THREE.Color('#ffe08a'),
  cozy: new THREE.Color('#f2a35e'),
  dark: new THREE.Color('#cfbaff'),
}
/** how strongly each light's wash tints a floor by day; the night's own lamps carry most of it after dark */
const WASH_LEVEL: Record<RoomLight, number> = { bright: 0.2, cozy: 0.3, dark: 0.42 }
/** a room the brush just took blooms for --dur-arrive */
const BLOOM_MS = 360
/** the brush samples its path this often (metres), so a fast sweep skips no room */
const STEP_M = 0.25
/** the mark's radius on the floor (metres) */
const MARK_R = 0.75
/** over the roofs, so the brush's ray meets it before a guest, a wall or a door */
const CATCH_Y = 4
/** the wash rides over the rugs (their tops reach FLOOR_Y + 0.04), just above the Flow heatmap's floor height */
const WASH_Y = FLOOR_Y + 0.05
const MARK_LIFT = 0.06

const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y)
const yardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const ndc = new THREE.Vector2()
const rectGeo = new THREE.PlaneGeometry(1, 1)
const discGeo = new THREE.CircleGeometry(1, 48)
const ringGeo = new THREE.RingGeometry(0.93, 1, 64)

/** where the pointer is (plan metres) and whether it is over a room floor; the mark reads it each frame */
const pointer = { x: 0, y: 0, floor: false, over: false, lastX: 0, lastY: 0 }

/** the plan point under a ray: on a room floor if it lands on one, else on the yard */
function aimAt(layout: Layout, ray: THREE.Ray) {
  if (ray.intersectPlane(floorPlane, hit)) {
    const [x, y] = toPlan(layout, hit.x, hit.z)
    if (roomAt(layout, x, y)) {
      pointer.x = x
      pointer.y = y
      pointer.floor = true
      return true
    }
  }
  if (!ray.intersectPlane(yardPlane, hit)) return false
  const [x, y] = toPlan(layout, hit.x, hit.z)
  pointer.x = x
  pointer.y = y
  pointer.floor = false
  return true
}

/** paint every room along the segment from the last point to this one */
function sweep(layout: Layout) {
  const dx = pointer.x - pointer.lastX
  const dy = pointer.y - pointer.lastY
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / STEP_M))
  for (let i = 1; i <= n; i++) {
    const r = roomAt(layout, pointer.lastX + (dx * i) / n, pointer.lastY + (dy * i) / n)
    if (r) paintRoom(r.id)
  }
  pointer.lastX = pointer.x
  pointer.lastY = pointer.y
}

function Brush({ layout, light }: { layout: Layout; light: RoomLight }) {
  const site = siteOf(layout)
  const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const raycaster = useThree((s) => s.raycaster)
  const controls = useThree((s) => s.controls) as unknown as { enabled: boolean } | null
  const mark = useRef<THREE.Group>(null)
  const mats = useMemo(
    () => ({
      glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      ring: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
    }),
    [],
  )
  const press = useRef(0)
  useLayoutEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  useEffect(() => {
    pointer.over = false
    return () => {
      document.body.style.cursor = ''
      pointer.over = false
      // the brush put down mid-stroke (Escape, the tray closing): the stroke still commits, the orbit comes back
      if (stroking()) {
        endStroke()
        if (controls) controls.enabled = true
      }
    }
  }, [controls])

  // the stroke owns the pointer until it comes up: window listeners, so a sweep off the canvas still ends it
  const onDown = (e: ThreeEvent<PointerEvent>) => {
    if (e.nativeEvent.button !== 0) return
    e.stopPropagation()
    if (!aimAt(layout, e.ray) || !beginStroke()) return
    if (controls) controls.enabled = false
    pointer.over = true
    pointer.lastX = pointer.x
    pointer.lastY = pointer.y
    const r = roomAt(layout, pointer.x, pointer.y)
    if (r) paintRoom(r.id)
    const move = (ev: PointerEvent) => {
      const box = gl.domElement.getBoundingClientRect()
      ndc.set(((ev.clientX - box.left) / box.width) * 2 - 1, -((ev.clientY - box.top) / box.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      if (aimAt(layout, raycaster.ray)) sweep(layout)
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      if (controls) controls.enabled = true
      endStroke()
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }

  useFrame((_, dt) => {
    const down = stroking()
    // a room close-up turns the orbit on for every press; a stroke keeps it off until the release
    if (down && controls) controls.enabled = false
    press.current = damp(press.current, down ? 1 : 0, 14, dt)
    const g = mark.current
    if (!g) return
    g.visible = pointer.over
    const [X, Z] = toWorld(layout, pointer.x, pointer.y)
    g.position.set(X, (pointer.floor ? FLOOR_Y : YARD_Y) + MARK_LIFT, Z)
    g.scale.setScalar(MARK_R * (1 + 0.18 * press.current))
    const c = MARK[light]
    mats.glow.color.copy(c)
    mats.ring.color.copy(c)
    // off the house the mark dims: the brush only takes rooms
    const on = pointer.floor ? 1 : 0.4
    mats.glow.opacity = on * (0.5 + 0.3 * press.current)
    mats.ring.opacity = on * (0.8 + 0.2 * press.current)
  })

  return (
    <group>
      <mesh
        position={[cx, CATCH_Y, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerDown={onDown}
        onPointerMove={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'crosshair'
          if (!stroking()) pointer.over = aimAt(layout, e.ray)
        }}
        onPointerOut={() => {
          if (stroking()) return
          document.body.style.cursor = ''
          pointer.over = false
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <planeGeometry args={[site.w + 16, site.d + 16]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <group ref={mark} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={discGeo} material={mats.glow} raycast={() => null} renderOrder={5} />
        <mesh geometry={ringGeo} material={mats.ring} raycast={() => null} renderOrder={5} />
      </group>
    </group>
  )
}

/** one room's wash: its light's colour on the floor while the brush is held, blooming when the brush takes it */
function Wash({ layout, index }: { layout: Layout; index: number }) {
  const room = layout.rooms[index]
  const mesh = useRef<THREE.Mesh>(null)
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), [])
  useLayoutEffect(() => () => mat.dispose(), [mat])
  const [x0, z0] = toWorld(layout, room.x, room.y)
  const level = useRef(0)
  useFrame((_, dt) => {
    const s = useToy.getState()
    const light = roomLight(s, room.id)
    const held = useLightBrush.getState().held !== null && !s.cinematic
    // in at --dur-arrive, out over --dur-stage
    level.current = damp(level.current, held ? 1 : 0, held ? 9 : 6, dt)
    mat.color.lerp(WASH[light], 1 - Math.exp(-10 * dt))
    const at = paintedAt.get(room.id)
    const t = at === undefined ? 1 : Math.min(1, (performance.now() - at) / BLOOM_MS)
    // the bloom: up fast, settling back by the end of --dur-arrive
    const bloom = t < 1 ? Math.sin(Math.PI * Math.sqrt(t)) * 0.32 : 0
    // the night's lamps carry the light after dark: the wash steps back
    mat.opacity = level.current * (WASH_LEVEL[light] * (1 - 0.4 * env.haunt) + bloom)
    if (mesh.current) mesh.current.visible = mat.opacity > 0.004
  })
  return (
    <mesh
      ref={mesh}
      visible={false}
      geometry={rectGeo}
      material={mat}
      position={[x0 + room.w / 2, WASH_Y, z0 + room.d / 2]}
      rotation={[-Math.PI / 2, 0, 0]}
      scale={[room.w - 0.2, room.d - 0.2, 1]}
      raycast={() => null}
      renderOrder={4}
    />
  )
}

export function PaintFx({ layout }: { layout: Layout }) {
  const held = useLightBrush((s) => s.held)
  const cinematic = useToy((s) => s.cinematic)
  // a house change ends any stroke and forgets the blooms
  useEffect(() => () => paintedAt.clear(), [layout])
  return (
    <>
      {layout.rooms.map((r, i) => (
        <Wash key={r.id} layout={layout} index={i} />
      ))}
      {held && !cinematic && <Brush layout={layout} light={held} />}
    </>
  )
}
