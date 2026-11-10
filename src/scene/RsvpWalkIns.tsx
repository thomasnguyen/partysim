// Your RSVP walks into the house: a Going reply that reaches the host while they watch sends one painted pawn, in the
// look the guest picked (else the look their name always wears), from the gate up the front path and in at the front
// door, under a small flag with their name. Presentational only: the seeded sim never hears of it, so a seed replays
// the same party. Replies already in the record at load never walk; several live ones queue and leave the gate in turn.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import type { Layout } from '../layout/types'
import { frontDoor, frontPathOf, openingPoint, siteOf, streetYOf } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { variantForName } from '../sim/names'
import { COSTUMES, VARIANTS } from '../sim/types'
import { partyDb } from '../party/db'
import type { Answer, ReplyDoc } from '../party/seed'
import { useToy } from '../state/store'
import { exposeDev } from '../dev'
import { clamp01, damp, easeOutBack, env, smoothstep } from './env'
import { buildPawns } from './pawns'
import { FACE, faceCell, faceMaterial, facePatch } from './faces'
import { contactTexture, toonRamp } from './Crowd'

/** walkers on the path at once; the rest wait at the kerb in the queue */
const SLOTS = 3
/** seconds between two walkers leaving the gate */
const SPACING = 1.6
/** metres a second up the path: an unhurried arrival, four to five seconds gate to door */
const SPEED = 1.4
/** the grow-in at the gate, seconds; the walk starts partway through it */
const GROW = 0.36
const WALK_DELAY = 0.18
/** metres before the end of the route where the figure starts to shrink into the doorway */
const VANISH = 0.95
/** a reply this much older than now is a seeded first night arriving, not a tap */
const FRESH_MS = 10 * 60_000
/** the flag's whole height on screen (CSS px), at any zoom */
const FLAG_PX = 50
/** route ground heights are sampled this far apart, so the frame reads a table instead of calling groundY */
const SAMPLE = 0.1

interface Walker {
  name: string
  look: number
  /** Date.now() when the reply was heard, for the latency probe */
  heard: number
}

/** the queue the subscription fills and the frame drains; the log is what the dev probe reports */
const queue: Walker[] = []
const log: { name: string; look: number; heard: number; shown: number }[] = []
/** the route on screen now, for the dev probe (plan x, y pairs) */
let shownRoute: Float32Array | null = null
const firstName = (by: string) => (by.trim().split(/\s+/)[0] ?? '').slice(0, 14)

/**
 * Listen to the replies and queue every Going that is news: a new reply written in the last few minutes, or an
 * existing one that turned to Going. The baseline is the record as the backend first reports it.
 */
function useReplyWatch() {
  useEffect(() => {
    let known: Map<string, Answer> | null = null
    const take = () => {
      if (partyDb.loaded && !partyDb.loaded('replies')) return
      const rows = partyDb.list<ReplyDoc>('replies')
      if (!known) {
        known = new Map(rows.map((r) => [r.id, r.answer] as const))
        return
      }
      const now = Date.now()
      for (const r of rows) {
        const was = known.get(r.id)
        known.set(r.id, r.answer)
        if (r.answer !== 'going' || was === 'going') continue
        if (was === undefined && now - Date.parse(r.at) > FRESH_MS) continue
        const name = firstName(r.by)
        if (!name) continue
        const look = typeof r.look === 'number' && Number.isInteger(r.look) && r.look >= 0 && r.look < VARIANTS ? r.look : variantForName(name)
        queue.push({ name, look, heard: now })
      }
    }
    take()
    return partyDb.subscribe('replies', take)
  }, [])
}

interface Route {
  /** plan points x, y: the kerb outside the gate, up the path, the doorstep, a step inside */
  pts: Float32Array
  /** distance along the route at each point */
  at: Float32Array
  total: number
  /** ground height every SAMPLE metres along the route */
  ground: Float32Array
}

function routeOf(layout: Layout): Route | null {
  const site = siteOf(layout)
  const path = frontPathOf(layout, site)
  const streetY = streetYOf(site)
  const gx = path ? path.x + path.w / 2 : site.arrival.x
  const p: number[] = [gx, streetY + 0.7]
  const door = openingPoint(layout, 'front')
  const wall = frontDoor(layout)?.wall
  // a door on the street face: up the path, across to the doorstep, one step inside; else stop at the top of the path
  if (door && wall && Math.abs(wall.from[1] - wall.to[1]) < 1e-3 && door[1] > layout.depth * 0.5) {
    const [dx, dy] = door
    if (Math.abs(gx - dx) > 0.05) p.push(gx, dy + 1.7)
    p.push(dx, dy + 0.5, dx, dy - 0.75)
  } else if (path) p.push(gx, path.y + 0.2)
  else return null
  const n = p.length / 2
  const at = new Float32Array(n)
  for (let i = 1; i < n; i++) at[i] = at[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1])
  const total = at[n - 1]
  const pts = new Float32Array(p)
  const ground = new Float32Array(Math.ceil(total / SAMPLE) + 2)
  const r: Route = { pts, at, total, ground }
  for (let k = 0; k < ground.length; k++) {
    pointAt(r, k * SAMPLE)
    ground[k] = groundY(layout, here.x, here.y)
  }
  return r
}

/** where a distance along the route lands, written to `here` (plan x, y and the heading's sin/cos) */
const here = { x: 0, y: 0, dx: 0, dy: -1 }
function pointAt(r: Route, s: number) {
  const n = r.at.length
  let i = 1
  while (i < n - 1 && r.at[i] < s) i++
  const a = r.at[i - 1]
  const len = r.at[i] - a || 1
  const t = clamp01((s - a) / len)
  const x0 = r.pts[i * 2 - 2]
  const y0 = r.pts[i * 2 - 1]
  const x1 = r.pts[i * 2]
  const y1 = r.pts[i * 2 + 1]
  here.x = x0 + (x1 - x0) * t
  here.y = y0 + (y1 - y0) * t
  here.dx = (x1 - x0) / len
  here.dy = (y1 - y0) / len
}
const groundAt = (r: Route, s: number) => {
  const k = Math.max(0, Math.min(r.ground.length - 1, s / SAMPLE))
  const i = Math.floor(k)
  const j = Math.min(r.ground.length - 1, i + 1)
  return r.ground[i] + (r.ground[j] - r.ground[i]) * (k - i)
}

/* ---------- the flag: a pole with a swallowtail pennant and the name, drawn once per walker ---------- */

const FLAG_H = 132
const POLE_X = 10
/** the pennant's own height on the canvas, the part that carries the name */
const CLOTH_H = 74
function drawFlag(canvas: HTMLCanvasElement, name: string): number {
  const x = canvas.getContext('2d')!
  const family = getComputedStyle(document.body).fontFamily
  const font = `800 50px ${family}`
  x.font = font
  const textW = Math.ceil(x.measureText(name).width)
  const clothW = textW + 70
  const w = Math.min(1024, POLE_X + 6 + clothW + 4)
  canvas.width = w
  canvas.height = FLAG_H
  x.clearRect(0, 0, w, FLAG_H)
  // the pole, cream, from the finial to the hand
  x.fillStyle = '#f3e4d6'
  x.fillRect(POLE_X - 3, 10, 6, FLAG_H - 10)
  // a gold finial: an arrival is good news
  x.fillStyle = '#ffc93f'
  x.beginPath()
  x.arc(POLE_X, 10, 8, 0, Math.PI * 2)
  x.fill()
  // the pennant: plum, a swallowtail cut on the fly end
  const x0 = POLE_X + 3
  const x1 = x0 + clothW
  const y0 = 14
  const y1 = y0 + CLOTH_H
  x.fillStyle = 'rgba(28, 12, 24, 0.9)'
  x.beginPath()
  x.moveTo(x0, y0)
  x.lineTo(x1, y0)
  x.lineTo(x1 - 20, (y0 + y1) / 2)
  x.lineTo(x1, y1)
  x.lineTo(x0, y1)
  x.closePath()
  x.fill()
  x.strokeStyle = 'rgba(255, 227, 207, 0.32)'
  x.lineWidth = 3
  x.stroke()
  x.font = font
  x.fillStyle = '#ffe3cf'
  x.textBaseline = 'middle'
  x.fillText(name, x0 + 18, (y0 + y1) / 2 + 3)
  return w
}

// shared scratch: nothing in the frame allocates
const dummy = new THREE.Object3D()
dummy.rotation.order = 'YXZ'
const bodyM = new THREE.Matrix4()
const partM = new THREE.Matrix4()
const faceM = new THREE.Matrix4()
const groundM = new THREE.Matrix4()

export function RsvpWalkIns({ layout }: { layout: Layout }) {
  useReplyWatch()
  const camera = useThree((s) => s.camera)
  const viewH = useThree((s) => s.size.height)
  const route = useMemo(() => routeOf(layout), [layout])
  useEffect(() => {
    shownRoute = route?.pts ?? null
  }, [route])

  const parts = useMemo(() => {
    const pawns = buildPawns()
    // the crowd's paint exactly, so the walk-ins reuse the crowd's compiled programs and never hitch a frame
    const skin = new THREE.MeshToonMaterial({ color: '#ffffff', vertexColors: true, gradientMap: toonRamp(), emissive: '#a07a72', emissiveIntensity: 0, side: THREE.DoubleSide })
    const face = facePatch()
    const faceData = new Float32Array(SLOTS * 2)
    const faceAttr = new THREE.InstancedBufferAttribute(faceData, 2)
    const eyeData = new Float32Array(SLOTS * 3)
    const eyeAttr = new THREE.InstancedBufferAttribute(eyeData, 3)
    face.setAttribute('aFace', faceAttr)
    face.setAttribute('aEye', eyeAttr)
    const faceMat = faceMaterial()
    const contact = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    const contactMat = new THREE.MeshBasicMaterial({ map: contactTexture(), color: '#1a0c1c', transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    const headLocal = pawns.map((p) => new THREE.Matrix4().makeTranslation(0, p.headY, 0))
    const faceLocal = pawns.map((p) => new THREE.Matrix4().makeScale(p.headR, p.headR, p.headR))
    const eyes = COSTUMES.map((c) => new THREE.Color(c.eye))
    const flags = Array.from({ length: SLOTS }, () => {
      const canvas = document.createElement('canvas')
      const tex = new THREE.CanvasTexture(canvas)
      tex.colorSpace = THREE.SRGBColorSpace
      const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 })
      return { canvas, tex, mat, aspect: 1, pole: 0 }
    })
    return { pawns, skin, face, faceData, faceAttr, eyeData, eyeAttr, faceMat, contact, contactMat, headLocal, faceLocal, eyes, flags }
  }, [])

  /** per slot: on the path or free, the walker's look, seconds since the gate, the stride phase, the eased ground */
  const st = useMemo(
    () => ({
      live: new Uint8Array(SLOTS),
      look: new Uint8Array(SLOTS),
      t: new Float32Array(SLOTS),
      stride: new Float32Array(SLOTS),
      y: new Float32Array(SLOTS),
      logAt: new Int32Array(SLOTS).fill(-1),
      lastSpawn: -Infinity,
      clock: 0,
      perCostume: new Int32Array(VARIANTS),
    }),
    [],
  )

  const bodyRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const headRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const faceRef = useRef<THREE.InstancedMesh>(null)
  const contactRef = useRef<THREE.InstancedMesh>(null)
  const flagRefs = useRef<(THREE.Sprite | null)[]>([])

  useLayoutEffect(() => {
    for (const m of [...bodyRefs.current, ...headRefs.current, faceRef.current, contactRef.current]) {
      if (!m) continue
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.count = 0
      m.visible = false
    }
  }, [])

  useFrame((_, frameDt) => {
    const face = faceRef.current
    const contact = contactRef.current
    if (!face || !contact) return
    const s0 = useToy.getState()
    const dt = Math.min(frameDt, 0.1)
    st.clock += dt
    const hold = s0.cinematic || !route
    const reduced = s0.reducedMotion

    // the next in the queue leaves the gate once the last one has a head start; nothing leaves during the trailer
    if (!hold && queue.length && st.clock - st.lastSpawn >= SPACING) {
      const slot = st.live.indexOf(0)
      if (slot >= 0) {
        const w = queue.shift()!
        st.live[slot] = 1
        st.look[slot] = w.look
        st.t[slot] = 0
        st.stride[slot] = 0
        st.y[slot] = route.ground[0]
        st.lastSpawn = st.clock
        const f = parts.flags[slot]
        const width = drawFlag(f.canvas, w.name)
        // the canvas changed size: three keeps immutable texture storage, so drop it and upload afresh
        f.tex.dispose()
        f.tex.needsUpdate = true
        f.aspect = width / FLAG_H
        flagRefs.current[slot]?.center.set(POLE_X / width, 0)
        log.push({ name: w.name, look: w.look, heard: w.heard, shown: 0 })
        st.logAt[slot] = log.length - 1
      }
    }

    const ortho = camera as THREE.OrthographicCamera
    const worldPerPx = (ortho.top - ortho.bottom || viewH) / ((ortho.zoom || 1) * Math.max(1, viewH))
    const flagH = FLAG_PX * worldPerPx
    const hx = layout.width / 2
    const hz = layout.depth / 2
    const bodies = bodyRefs.current
    const heads = headRefs.current
    st.perCostume.fill(0)
    let n = 0

    for (let i = 0; i < SLOTS; i++) {
      const flag = flagRefs.current[i]
      const fm = parts.flags[i].mat
      if (!st.live[i] || !route || s0.cinematic) {
        if (flag) flag.visible = false
        continue
      }
      st.t[i] += dt
      const t = st.t[i]
      const s = Math.max(0, t - WALK_DELAY) * SPEED
      if (s >= route.total) {
        st.live[i] = 0
        if (flag) flag.visible = false
        continue
      }
      pointAt(route, s)
      st.y[i] = damp(st.y[i], groundAt(route, s), 18, dt)
      const v = st.look[i]
      const pawn = parts.pawns[v]

      // the walk: the crowd's stride, bob, sway and footfall squash, at a walker's pace
      st.stride[i] += SPEED * dt * 6.4
      const stride = reduced ? 0 : st.stride[i]
      const step = Math.abs(Math.sin(stride))
      const impact = reduced ? 0 : (1 - step) ** 4
      const lift = step * 0.085
      const sway = Math.sin(stride) * 0.075
      const grow = reduced ? 1 : t >= GROW ? 1 : easeOutBack(t / GROW, 1.4)
      const gone = smoothstep(route.total - VANISH, route.total, s)
      const size = grow * (1 - gone)
      const yaw = Math.atan2(here.dx, here.dy)

      dummy.position.set(here.x - hx, st.y[i] + lift, here.y - hz)
      dummy.rotation.set(0.17, yaw, sway)
      const sy = 1 - 0.075 * impact
      const sxz = 1 + 0.065 * impact
      dummy.scale.set(size * sxz, size * sy, size * sxz)
      dummy.updateMatrix()
      bodyM.copy(dummy.matrix)
      const slot = st.perCostume[v]++
      bodies[v]?.setMatrixAt(slot, bodyM)
      partM.multiplyMatrices(bodyM, parts.headLocal[v])
      heads[v]?.setMatrixAt(slot, partM)
      faceM.multiplyMatrices(partM, parts.faceLocal[v])
      face.setMatrixAt(n, faceM)
      faceCell(pawn.face, FACE.happy, parts.faceData, n * 2)
      parts.eyeData[n * 3] = parts.eyes[v].r
      parts.eyeData[n * 3 + 1] = parts.eyes[v].g
      parts.eyeData[n * 3 + 2] = parts.eyes[v].b
      const r = pawn.shadow * size
      groundM.makeScale(r, 1, r).setPosition(here.x - hx, st.y[i] + 0.012, here.y - hz)
      contact.setMatrixAt(n, groundM)
      n++

      if (flag) {
        const f = parts.flags[i]
        flag.visible = true
        // the pole stands just above the head and rocks a little with each step
        flag.position.set(here.x - hx, st.y[i] + lift + (pawn.top + 0.12) * size, here.y - hz)
        flag.scale.set(flagH * f.aspect, flagH, 1)
        fm.rotation = reduced ? 0 : Math.sin(stride) * 0.05
        fm.opacity = clamp01(t / GROW) * (1 - smoothstep(route.total - VANISH * 1.4, route.total - VANISH * 0.3, s))
      }
      const li = st.logAt[i]
      if (li >= 0 && log[li].shown === 0) log[li].shown = Date.now()
    }

    for (let v = 0; v < VARIANTS; v++) {
      const c = st.perCostume[v]
      const b = bodies[v]
      const h = heads[v]
      if (b) {
        b.count = c
        b.visible = c > 0
        b.instanceMatrix.needsUpdate = true
      }
      if (h) {
        h.count = c
        h.visible = c > 0
        h.instanceMatrix.needsUpdate = true
      }
    }
    face.count = contact.count = n
    face.visible = contact.visible = n > 0
    face.instanceMatrix.needsUpdate = true
    contact.instanceMatrix.needsUpdate = true
    if (n) {
      parts.faceAttr.needsUpdate = true
      parts.eyeAttr.needsUpdate = true
      // the same night lift the crowd gets, so a walk-in matches the guests already inside
      const night = smoothstep(0.3, 1, env.haunt)
      parts.skin.emissiveIntensity = night * 0.14
      parts.faceMat.light.value = 1 - 0.32 * night
      parts.contactMat.opacity = 0.5 - 0.14 * night
    }
  })

  return (
    <group>
      {parts.pawns.map((p, v) => (
        <instancedMesh
          key={`walk-body-${COSTUMES[v].name}`}
          ref={(m) => {
            bodyRefs.current[v] = m
          }}
          args={[p.body, parts.skin, SLOTS]}
          frustumCulled={false}
          castShadow
          raycast={() => null}
        />
      ))}
      {parts.pawns.map((p, v) => (
        <instancedMesh
          key={`walk-head-${COSTUMES[v].name}`}
          ref={(m) => {
            headRefs.current[v] = m
          }}
          args={[p.head, parts.skin, SLOTS]}
          frustumCulled={false}
          castShadow
          raycast={() => null}
        />
      ))}
      <instancedMesh ref={faceRef} args={[parts.face, parts.faceMat.material, SLOTS]} frustumCulled={false} renderOrder={1} raycast={() => null} />
      <instancedMesh ref={contactRef} args={[parts.contact, parts.contactMat, SLOTS]} frustumCulled={false} renderOrder={-1} raycast={() => null} />
      {parts.flags.map((f, i) => (
        <sprite
          key={`walk-flag-${i}`}
          ref={(s) => {
            flagRefs.current[i] = s
          }}
          material={f.mat}
          renderOrder={7}
          visible={false}
          raycast={() => null}
        />
      ))}
    </group>
  )
}

// the latency probe: what is queued, who is walking, and when each was heard and first drawn (Date.now())
exposeDev('__walkIns', () => ({ queued: queue.length, log: log.slice(), route: shownRoute ? Array.from(shownRoute) : [] }))
// a script can stand in for a phone: queue a walker without a second browser
exposeDev('__walkIn', (name: string, look?: number) => {
  const n = firstName(name)
  queue.push({ name: n, look: look ?? variantForName(n), heard: Date.now() })
})
