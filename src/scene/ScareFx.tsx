// The host's scares on screen. While a scare is held, one invisible plane over the site takes the tap and a ring shows
// its reach. Every frame it reads world.cueLog (never the tap): a fired flicker stutters its room's lamp and a slam bangs
// its door (both through houseFx, which House.tsx reads), and a fog roll draws a low bank rolling out from its spot (one
// instanced draw for every bank). Seek or restart and the same cues play at the same minutes.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { courtAt, roomAt, siteOf, toPlan, toWorld } from '../layout/derive'
import { FLOOR_Y, YARD_Y } from '../layout/heights'
import type { Layout } from '../layout/types'
import { simFrame } from '../sim/host'
import { SCARE_FLICKER_S, SCARE_FOG_R, SCARE_FOG_S, SCARE_SLAM_R, SCARE_SLAM_S } from '../sim/tuning'
import { STEP_DT, type ScareKind } from '../sim/types'
import { placeScare, slamDoorAt, useScareBox } from '../state/scareActions'
import { useToy } from '../state/store'
import { env } from './env'
import * as houseFx from './houseFx'
import { puffTexture } from './textures'

/** fog banks drawn at once (later rolls wait for a slot), puffs in each */
const BANKS = 4
const PUFFS = 32
/** a bank thins out over this long after SCARE_FOG_S (seconds) */
const FOG_THIN_S = 1.2
const SUB: Record<ScareKind, number> = { flicker: 0, slam: 1, fog: 2 }

/* ---------- reading the cue log ---------- */

/** what the scene needs of each cue in the log, by its index there; rebuilt only when the log's cue list changes */
const log = {
  world: null as unknown,
  ids: null as readonly string[] | null,
  sub: new Int8Array(64),
  room: new Int16Array(64),
  door: [] as string[],
  /** world space: x, floor height, z, and the clip box (x0, z0, x1, z1) a fog bank fills */
  wx: new Float32Array(64),
  wy: new Float32Array(64),
  wz: new Float32Array(64),
  clip: new Float32Array(64 * 4),
}

function readLog(layout: Layout, ids: readonly string[]) {
  const cues = useToy.getState().party.cues
  const site = siteOf(layout)
  const [sx0, sz0] = toWorld(layout, site.x, site.y)
  const [sx1, sz1] = toWorld(layout, site.x + site.w, site.y + site.d)
  log.door.length = 0
  for (let k = 0; k < ids.length && k < 64; k++) {
    const q = cues.find((q) => q.id === ids[k])
    // only a scare has a place and a look here; any other cue kind reads as none
    const c = q?.kind === 'scare' ? q : undefined
    log.sub[k] = c ? SUB[c.scare] : -1
    log.door[k] = c?.door ?? ''
    const r = c?.roomId ? layout.rooms.find((q) => q.id === c.roomId) : undefined
    log.room[k] = r ? layout.rooms.indexOf(r) : -1
    const [X, Z] = toWorld(layout, c?.x ?? 0, c?.y ?? 0)
    log.wx[k] = X
    log.wz[k] = Z
    const indoors = !!r || (!!c && !!courtAt(layout, c.x, c.y))
    log.wy[k] = indoors ? FLOOR_Y : YARD_Y
    const [x0, z0] = r ? toWorld(layout, r.x, r.y) : [sx0, sz0]
    const [x1, z1] = r ? toWorld(layout, r.x + r.w, r.y + r.d) : [sx1, sz1]
    log.clip.set([x0 + 0.15, z0 + 0.15, x1 - 0.15, z1 - 0.15], k * 4)
  }
}

/** a lamp's stutter `t` seconds into a flicker, 0 (as lit) to 1 (out): ragged blinks, a dead second, a shaky return */
function stutter(t: number) {
  if (t < 1.7) {
    const slot = Math.floor(t * 13)
    const h = Math.sin(slot * 12.9898 + 4.1) * 43758.5453
    return h - Math.floor(h) > 0.42 ? 1 : 0.15
  }
  if (t < 2.5) return 1
  const u = (t - 2.5) / (SCARE_FLICKER_S - 2.5)
  return (1 - u) * (Math.sin(t * 41) > 0 ? 0.9 : 0.4)
}
/** reduced motion: the room goes steadily dim and comes back, no stutter */
const steadyDim = (t: number) => 0.7 * Math.min(1, t / 0.25, (SCARE_FLICKER_S - t) / 0.5)

/* ---------- the fog bank ---------- */

function bankGeometry() {
  const plane = new THREE.PlaneGeometry(1, 1)
  const geo = new THREE.InstancedBufferGeometry()
  geo.index = plane.index
  geo.setAttribute('position', plane.getAttribute('position'))
  geo.setAttribute('uv', plane.getAttribute('uv'))
  const n = BANKS * PUFFS
  const dir = new Float32Array(n * 2)
  const size = new Float32Array(n)
  const ph = new Float32Array(n)
  const bank = new Float32Array(n)
  for (let b = 0; b < BANKS; b++)
    for (let j = 0; j < PUFFS; j++) {
      const i = b * PUFFS + j
      // a golden-angle spiral: the bank fills its disc evenly, the outer puffs arriving last
      const a = j * 2.39996 + b
      const r = Math.sqrt((j + 0.5) / PUFFS)
      dir[i * 2] = Math.cos(a) * r
      dir[i * 2 + 1] = Math.sin(a) * r
      size[i] = 1.9 + ((j * 7) % 5) * 0.2
      ph[i] = (j * 1.618 + b * 0.7) * Math.PI
      bank[i] = b
    }
  geo.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 2))
  geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 1))
  geo.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1))
  geo.setAttribute('aBank', new THREE.InstancedBufferAttribute(bank, 1))
  geo.instanceCount = n
  plane.dispose()
  return geo
}

const bankMaterial = () =>
  new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: puffTexture() },
      uColor: { value: new THREE.Color('#d8c6ee') },
      // per bank: world x, floor y, world z, seconds since it fired (< 0: no bank)
      uBank: { value: Array.from({ length: BANKS }, () => new THREE.Vector4(0, 0, 0, -1)) },
      // per bank: the box it fills (x0, z0, x1, z1)
      uClip: { value: Array.from({ length: BANKS }, () => new THREE.Vector4()) },
      uTime: { value: 0 },
      uLevel: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform vec4 uBank[${BANKS}]; uniform vec4 uClip[${BANKS}]; uniform float uTime; uniform float uLevel;
      attribute vec2 aDir; attribute float aSize; attribute float aPh; attribute float aBank;
      varying vec2 vUv; varying float vA;
      void main() {
        vUv = uv;
        int b = int(aBank + 0.5);
        vec4 bk = uBank[b];
        vec4 cl = uClip[b];
        float e = bk.w;
        // rolls out fast then slows, reaching the scare's reach by the end of its seconds
        float u = clamp(e / ${SCARE_FOG_S.toFixed(2)}, 0.0, 1.0);
        float roll = 1.0 - pow(1.0 - u, 3.0);
        float r = length(aDir);
        float reach = ${SCARE_FOG_R.toFixed(2)} * (0.12 + 0.88 * roll);
        // a puff appears as the front passes it, so the bank visibly travels outward
        float on = smoothstep(r - 0.12, r + 0.05, roll * 1.08);
        float thin = 1.0 - smoothstep(${SCARE_FOG_S.toFixed(2)}, ${(SCARE_FOG_S + FOG_THIN_S).toFixed(2)}, e);
        float s = aSize * (0.55 + 0.45 * roll) * (e < 0.0 ? 0.0 : 1.0);
        vec3 p = vec3(bk.x + aDir.x * reach, bk.y, bk.z + aDir.y * reach);
        p.x += sin(uTime * 0.5 + aPh) * 0.14 * roll;
        p.z += cos(uTime * 0.37 + aPh) * 0.1 * roll;
        p.xz = clamp(p.xz, cl.xy, cl.zw);
        p.y += s * 0.12 + sin(uTime * 0.6 + aPh) * 0.03;
        vec4 c = modelViewMatrix * vec4(p, 1.0);
        // a low bank: each puff wider than tall
        c.xy += position.xy * vec2(s, s * 0.5);
        gl_Position = projectionMatrix * c;
        vA = uLevel * on * thin * (0.8 + 0.2 * sin(uTime * 0.9 + aPh));
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform vec3 uColor;
      varying vec2 vUv; varying float vA;
      void main() {
        gl_FragColor = vec4(uColor, texture2D(uMap, vUv).a * vA);
        #include <colorspace_fragment>
      }`,
  })

/* ---------- the catch plane and the reach ring ---------- */

/** the catch plane floats over the roofs, so it is the first thing every tap's ray meets (before a guest, a wall or a
 *  tag in the scene); where the tap lands is worked out from the ray, on the floor or the yard below */
const CATCH_Y = 4
const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y)
const yardPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const ringGeo = new THREE.RingGeometry(0.955, 1, 72)
const discGeo = new THREE.CircleGeometry(1, 48)
const rectGeo = new THREE.PlaneGeometry(1, 1)

/** the plan point under a ray: on a room or court floor if it lands on one, else on the yard; null off the ground */
function planHit(layout: Layout, ray: THREE.Ray): { x: number; y: number; floor: boolean } | null {
  if (ray.intersectPlane(floorPlane, hit)) {
    const [x, y] = toPlan(layout, hit.x, hit.z)
    if (roomAt(layout, x, y) || courtAt(layout, x, y)) return { x, y, floor: true }
  }
  if (!ray.intersectPlane(yardPlane, hit)) return null
  const [x, y] = toPlan(layout, hit.x, hit.z)
  return { x, y, floor: false }
}

function Catcher({ layout, kind }: { layout: Layout; kind: ScareKind }) {
  const site = siteOf(layout)
  const [cx, cz] = toWorld(layout, site.x + site.w / 2, site.y + site.d / 2)
  const ring = useRef<THREE.Group>(null)
  const room = useRef<THREE.Mesh>(null)
  const mats = useMemo(
    () => ({
      ring: new THREE.MeshBasicMaterial({ color: '#ffb25a', transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false }),
      disc: new THREE.MeshBasicMaterial({ color: '#ffb25a', transparent: true, opacity: 0.07, depthWrite: false, toneMapped: false }),
      room: new THREE.MeshBasicMaterial({ color: '#ffb25a', transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }),
    }),
    [],
  )
  useLayoutEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])
  useEffect(() => () => void (document.body.style.cursor = ''), [])

  // what the scare would reach from here: a fog roll's ring, the slammed door's ring, or the flickered room
  const preview = (e: ThreeEvent<PointerEvent>) => {
    const p = planHit(layout, e.ray)
    const g = ring.current
    const m = room.current
    if (!g || !m) return
    g.visible = false
    m.visible = false
    if (!p) return
    const r = roomAt(layout, p.x, p.y)
    if (kind === 'flicker' && r) {
      const [x0, z0] = toWorld(layout, r.x, r.y)
      m.position.set(x0 + r.w / 2, FLOOR_Y + 0.02, z0 + r.d / 2)
      m.scale.set(r.w, r.d, 1)
      m.visible = true
    } else if (kind === 'fog') {
      const [X, Z] = toWorld(layout, p.x, p.y)
      g.position.set(X, (p.floor ? FLOOR_Y : YARD_Y) + 0.03, Z)
      g.scale.setScalar(SCARE_FOG_R)
      g.visible = true
    } else if (kind === 'slam') {
      const d = slamDoorAt(layout, p.x, p.y)
      if (!d) return
      const [X, Z] = toWorld(layout, d.x, d.y)
      g.position.set(X, FLOOR_Y + 0.03, Z)
      g.scale.setScalar(SCARE_SLAM_R)
      g.visible = true
    }
  }

  return (
    <group>
      <mesh
        position={[cx, CATCH_Y, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'copy'
          preview(e)
        }}
        onPointerOut={() => {
          document.body.style.cursor = ''
          if (ring.current) ring.current.visible = false
          if (room.current) room.current.visible = false
        }}
        onClick={(e) => {
          if (e.delta > 5) return
          e.stopPropagation()
          // the reach steps aside so the scare itself is what you see; the next pointer move brings it back
          if (ring.current) ring.current.visible = false
          if (room.current) room.current.visible = false
          const p = planHit(layout, e.ray)
          if (p) placeScare(kind, p.x, p.y)
        }}
      >
        <planeGeometry args={[site.w + 16, site.d + 16]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      <group ref={ring} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh geometry={ringGeo} material={mats.ring} raycast={() => null} renderOrder={4} />
        <mesh geometry={discGeo} material={mats.disc} raycast={() => null} renderOrder={4} />
      </group>
      <mesh ref={room} geometry={rectGeo} material={mats.room} visible={false} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null} renderOrder={4} />
    </group>
  )
}

/* ---------- the effects ---------- */

export function ScareFx({ layout }: { layout: Layout }) {
  const held = useScareBox((s) => s.held)
  const cinematic = useToy((s) => s.cinematic)
  const fog = useRef<THREE.Mesh>(null)
  const geo = useMemo(bankGeometry, [])
  const mat = useMemo(bankMaterial, [])
  useLayoutEffect(() => () => geo.dispose(), [geo])
  useLayoutEffect(() => () => mat.dispose(), [mat])
  // a house change leaves no lamp down or door mid-slam behind
  useEffect(
    () => () => {
      houseFx.roomFlicker.fill(0)
      houseFx.doorSlam.clear()
    },
    [layout],
  )

  useFrame(() => {
    const world = simFrame.world
    houseFx.roomFlicker.fill(0)
    if (houseFx.doorSlam.size) houseFx.doorSlam.clear()
    const banks = mat.uniforms.uBank.value as THREE.Vector4[]
    for (let b = 0; b < BANKS; b++) banks[b].w = -1
    if (fog.current) fog.current.visible = false
    if (!world) return
    const cl = world.cueLog
    if (world !== log.world || cl.ids !== log.ids) {
      log.world = world
      log.ids = cl.ids
      readLog(world.layout, cl.ids)
    }
    const reduced = useToy.getState().reducedMotion
    // the world's time between its last two steps, so a bank grows smoothly between steps
    const now = world.time - (1 - simFrame.alpha) * STEP_DT
    let nb = 0
    for (let k = 0; k < cl.n && k < 64; k++) {
      const at = cl.firedAt[k]
      if (at < 0) continue
      const t = now - at
      if (t < 0) continue
      const sub = log.sub[k]
      if (sub === SUB.flicker) {
        const r = log.room[k]
        if (r >= 0 && t < SCARE_FLICKER_S) houseFx.roomFlicker[r] = Math.max(houseFx.roomFlicker[r], reduced ? steadyDim(t) : stutter(t))
      } else if (sub === SUB.slam) {
        if (t < SCARE_SLAM_S && log.door[k]) houseFx.doorSlam.set(log.door[k], simFrame.clock - t)
      } else if (sub === SUB.fog && t < SCARE_FOG_S + FOG_THIN_S && nb < BANKS) {
        banks[nb].set(log.wx[k], log.wy[k], log.wz[k], t)
        const clip = (mat.uniforms.uClip.value as THREE.Vector4[])[nb]
        clip.fromArray(log.clip, k * 4)
        nb++
      }
    }
    if (nb && fog.current) {
      fog.current.visible = true
      mat.uniforms.uTime.value = reduced ? 0 : env.time
      mat.uniforms.uLevel.value = 0.42 + 0.26 * env.haunt
    }
  })

  return (
    <>
      <mesh ref={fog} geometry={geo} material={mat} visible={false} frustumCulled={false} renderOrder={3} raycast={() => null} />
      {held && !cinematic && <Catcher layout={layout} kind={held} />}
    </>
  )
}
