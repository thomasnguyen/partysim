// The party guests, painted wooden pawns (src/scene/pawns.ts). One body and one head mesh per costume, one face,
// one contact shadow, one cup: instance matrices are rewritten each frame from simFrame.world.guests with shared
// scratch objects, so there is no React state per guest and no per-frame allocation in the normal path.
import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { groundY, PLINTH_MARGIN, STEPS_DEPTH } from '../sim/elevation'
import { siteOf, streetYOf } from '../layout/derive'
import { simFrame } from '../sim/host'
import { exposeDev } from '../dev'
import { COSTUMES, MAX_GUESTS, MOOD_GRUMPY, MOOD_HAPPY, S, VARIANTS, type World } from '../sim/types'
import { useToy } from '../state/store'
import { beatPhase, clamp01, CROWN_ARC_S, CROWN_CUP_RISE_S, CROWN_RIPPLE_M, CROWN_RIPPLE_MPS, crownFx, damp, easeOutBack, env, smoothstep, twistFx } from './env'
import { arrivalClock, WAVE } from './arrival'
import { emoteAtlas, emoteMaterial } from './emotes'
import { STREET_Y, YARD_Y } from '../layout/heights'
import { buildPawns } from './pawns'
import { FACE, faceCell, faceMaterial, facePatch } from './faces'
import { carry, CARRY } from '../state/pickup'

/** the crowd joins the arrival wave: nobody grows in before the furniture is landing */
const CROWD_AT = WAVE.at + WAVE.spread * 0.5

/** emote bubbles: world size, the gap above the head, the pop-in and the fade-out (seconds) */
const EMOTE_SIZE = 0.6
const EMOTE_GAP = 0.65
const EMOTE_POP = 0.18
const EMOTE_FADE = 0.3
/** never smaller than this on screen (CSS px), so a bubble reads from the overview too; a phone's scene is smaller */
const EMOTE_MIN_PX = 36
const EMOTE_MIN_PX_PHONE = 24
/** a grumpy guest's head hangs ~13 degrees */
const SULK_TILT = 0.22

const flat = (g: THREE.BufferGeometry) => {
  const out = g.index ? g.toNonIndexed() : g
  out.deleteAttribute('uv')
  out.computeVertexNormals()
  return out
}

/** three paint bands: the lit face, the turn, the shade. Nearest filtering keeps the steps hard, like brushed paint */
export const toonRamp = () => {
  const t = new THREE.DataTexture(new Uint8Array([96, 178, 255]), 3, 1, THREE.RedFormat)
  t.minFilter = t.magFilter = THREE.NearestFilter
  t.generateMipmaps = false
  t.needsUpdate = true
  return t
}

/** the soft dark under every pawn, so it sits on the lawn by day and by night */
export const contactTexture = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.75)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

const cupGeometry = () => flat(new THREE.CylinderGeometry(0.075, 0.055, 0.15, 7))
/** a paper plate with a heap of food on it, painted in vertex colours (cream rim, pumpkin-orange heap) */
const plateGeometry = () => {
  const paint = (g: THREE.BufferGeometry, hex: string) => {
    const out = flat(g)
    const c = new THREE.Color(hex)
    const n = out.attributes.position.count
    const col = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) c.toArray(col, k * 3)
    out.setAttribute('color', new THREE.BufferAttribute(col, 3))
    return out
  }
  const dish = paint(new THREE.CylinderGeometry(0.17, 0.13, 0.03, 14), '#fbf1e2')
  const heap = paint(new THREE.SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.8, 1).translate(0.03, 0.015, 0), '#f07a22')
  const bite = paint(new THREE.SphereGeometry(0.05, 6, 4).translate(-0.07, 0.025, 0.04), '#a9c47a')
  return mergeGeometries([dish, heap, bite])
}

const bangTexture = () => {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const x = c.getContext('2d')!
  x.fillStyle = '#ffb02e'
  x.strokeStyle = '#2a1228'
  x.lineWidth = 10
  x.lineJoin = 'round'
  x.beginPath()
  x.roundRect(35, 7, 28, 48, 12)
  x.stroke()
  x.fill()
  x.beginPath()
  x.arc(49, 75, 13, 0, Math.PI * 2)
  x.stroke()
  x.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

// shared scratch: nothing below allocates per frame
const dummy = new THREE.Object3D()
dummy.rotation.order = 'YXZ'
const bodyM = new THREE.Matrix4()
const partM = new THREE.Matrix4()
const headM = new THREE.Matrix4()
const tiltM = new THREE.Matrix4()
const faceM = new THREE.Matrix4()
const groundM = new THREE.Matrix4()
const cupLocal = new THREE.Matrix4()
const cupV = new THREE.Vector3()
/** the held pawn's head, to swing it from there rather than from its base */
const pivot = new THREE.Vector3()
const plateLocal = new THREE.Matrix4()
const unitQ = new THREE.Quaternion()
const oneV = new THREE.Vector3(1, 1, 1)

/** the winner's tag: a dark pill with a pumpkin crown and their name, redrawn only when the winner changes.
 *  Drawn at a constant screen height so it reads at any zoom. */
const TAG_PX = 34
function drawTag(canvas: HTMLCanvasElement, name: string, costume = ''): number {
  const x = canvas.getContext('2d')!
  const family = getComputedStyle(document.body).fontFamily
  const font = `800 54px ${family}`
  // the voted costume rides after the name, lighter, so the tag reads "Juniper · The Moth Queen"
  const small = `600 46px ${family}`
  const tail = costume ? ` · ${costume.length > 26 ? `${costume.slice(0, 25).trimEnd()}…` : costume}` : ''
  x.font = font
  const nameW = Math.ceil(x.measureText(name).width)
  x.font = small
  const tailW = tail ? Math.ceil(x.measureText(tail).width) : 0
  const w = Math.min(1024, nameW + tailW + 150)
  canvas.width = w
  canvas.height = 112
  x.font = font
  x.fillStyle = 'rgba(24, 10, 20, 0.86)'
  x.beginPath()
  x.roundRect(4, 4, w - 8, 104, 52)
  x.fill()
  x.strokeStyle = 'rgba(255, 138, 61, 0.9)'
  x.lineWidth = 5
  x.stroke()
  // crown
  x.fillStyle = '#ff8a3d'
  x.beginPath()
  x.moveTo(36, 76)
  x.lineTo(30, 40)
  x.lineTo(46, 54)
  x.lineTo(57, 32)
  x.lineTo(68, 54)
  x.lineTo(84, 40)
  x.lineTo(78, 76)
  x.closePath()
  x.fill()
  x.font = font
  x.fillStyle = '#ffe3cf'
  x.textBaseline = 'middle'
  x.fillText(name, 102, 59)
  if (tail) {
    x.font = small
    x.fillStyle = 'rgba(255, 227, 207, 0.7)'
    x.fillText(tail, 102 + nameW, 60)
  }
  return w
}

// evidence scripts find guests with a bubble up (plan x, y and emote byte)
exposeDev('__emotes', () => {
  const w = simFrame.world
  const out: number[][] = []
  if (!w) return out
  const g = w.guests
  for (let i = 0; i < g.count; i++) if (g.emote[i] && g.emoteFor[i] > 0) out.push([g.x[i], g.y[i], g.emote[i], g.mood[i]])
  return out
})

const CONFETTI = 90
const CONFETTI_LIFE = 2.6
const CONFETTI_COLORS = ['#ff8a3d', '#ffe3cf', '#cfbaff', '#ffc93f', '#e2612a']

const wrapPi = (a: number) => {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export function Crowd() {
  const camera = useThree((s) => s.camera)
  const viewH = useThree((s) => s.size.height)
  const viewW = useThree((s) => s.size.width)
  const dpr = useThree((s) => s.viewport.dpr)
  const parts = useMemo(() => {
    const pawns = buildPawns()
    const cup = cupGeometry()
    // painted wood: three hard bands of light, the paint in vertex colours, one material for every pawn
    const skin = new THREE.MeshToonMaterial({
      color: '#ffffff',
      vertexColors: true,
      gradientMap: toonRamp(),
      emissive: '#a07a72',
      emissiveIntensity: 0,
      side: THREE.DoubleSide,
    })
    const face = facePatch()
    const faceData = new Float32Array(MAX_GUESTS * 2)
    const faceAttr = new THREE.InstancedBufferAttribute(faceData, 2).setUsage(THREE.DynamicDrawUsage)
    const eyeData = new Float32Array(MAX_GUESTS * 3)
    const eyeAttr = new THREE.InstancedBufferAttribute(eyeData, 3).setUsage(THREE.DynamicDrawUsage)
    face.setAttribute('aFace', faceAttr)
    face.setAttribute('aEye', eyeAttr)
    const faceMat = faceMaterial()
    const contact = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTexture(),
      color: '#1a0c1c',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
    // where each costume's head, face and hand sit on its pawn
    const headLocal = pawns.map((p) => new THREE.Matrix4().makeTranslation(0, p.headY, 0))
    const faceLocal = pawns.map((p) => new THREE.Matrix4().makeScale(p.headR, p.headR, p.headR))
    const cupMat = new THREE.MeshStandardMaterial({ color: '#f2dcc0', roughness: 0.8, metalness: 0 })
    const bangMat = new THREE.MeshBasicMaterial({ map: bangTexture(), transparent: true, depthTest: false, depthWrite: false, toneMapped: false })
    // one plane per emote, the atlas cell and opacity ride along as an instanced attribute
    const emote = new THREE.PlaneGeometry(EMOTE_SIZE, EMOTE_SIZE)
    const emoteData = new Float32Array(MAX_GUESTS * 2)
    const emoteAttr = new THREE.InstancedBufferAttribute(emoteData, 2).setUsage(THREE.DynamicDrawUsage)
    emote.setAttribute('aEmote', emoteAttr)
    const emoteMat = emoteMaterial(emoteAtlas())
    return {
      pawns,
      headLocal,
      faceLocal,
      cup,
      skin,
      face,
      faceData,
      faceAttr,
      eyeData,
      eyeAttr,
      faceMat,
      contact,
      contactMat,
      cupMat,
      bangMat,
      bang: new THREE.PlaneGeometry(0.82, 0.82),
      emote,
      emoteData,
      emoteAttr,
      emoteMat,
      plate: plateGeometry(),
      plateMat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, flatShading: true }),
    }
  }, [])
  const plateRef = useRef<THREE.InstancedMesh>(null)
  useLayoutEffect(() => {
    const m = plateRef.current
    if (!m) return
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.count = 0
  }, [])

  // one body and one head mesh per costume, in COSTUMES order
  const bodyRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const headRefs = useRef<(THREE.InstancedMesh | null)[]>([])
  const faceRef = useRef<THREE.InstancedMesh>(null)
  const contactRef = useRef<THREE.InstancedMesh>(null)
  const cupRef = useRef<THREE.InstancedMesh>(null)
  const bangRef = useRef<THREE.InstancedMesh>(null)
  const emoteRef = useRef<THREE.InstancedMesh>(null)

  const st = useMemo(
    () => ({
      world: null as World | null,
      yaw: new Float32Array(MAX_GUESTS),
      y: new Float32Array(MAX_GUESTS),
      walk: new Float32Array(MAX_GUESTS),
      appear: new Float32Array(MAX_GUESTS),
      reactMax: new Float32Array(MAX_GUESTS),
      // idle sway phase (its rate follows mood, so it is integrated rather than read off the clock)
      idle: new Float32Array(MAX_GUESTS),
      // the emote on screen: which, how long the sim said was left last frame, and how long it has been up
      emoteKind: new Uint8Array(MAX_GUESTS),
      emoteLeft: new Float32Array(MAX_GUESTS),
      emoteAge: new Float32Array(MAX_GUESTS),
      variant: new Int8Array(MAX_GUESTS).fill(-1),
      // which guest each slot was drawing last frame; the render state follows the guest, not the slot
      id: new Int32Array(MAX_GUESTS).fill(-1),
      prev: {
        id: new Int32Array(MAX_GUESTS),
        yaw: new Float32Array(MAX_GUESTS),
        y: new Float32Array(MAX_GUESTS),
        walk: new Float32Array(MAX_GUESTS),
        appear: new Float32Array(MAX_GUESTS),
        reactMax: new Float32Array(MAX_GUESTS),
        idle: new Float32Array(MAX_GUESTS),
        emoteKind: new Uint8Array(MAX_GUESTS),
        emoteLeft: new Float32Array(MAX_GUESTS),
        emoteAge: new Float32Array(MAX_GUESTS),
      },
      winnerId: -1,
      tagOpacity: 0,
      confettiAge: CONFETTI_LIFE,
      lastClock: 0,
      // plan-space box that can differ from the yard surface: house, plinth and steps
      bx0: 0,
      bx1: 0,
      by0: 0,
      by1: 0,
      /** plan y where the street begins (guests on it stand a hair lower) */
      streetY: 0,
      /** instances written this frame per costume */
      perCostume: new Int32Array(VARIANTS),
    }),
    [],
  )

  useLayoutEffect(() => {
    for (const m of [...bodyRefs.current, ...headRefs.current, faceRef.current, contactRef.current, cupRef.current, bangRef.current, emoteRef.current]) {
      if (!m) continue
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.count = 0
    }
  }, [])

  const tagRef = useRef<THREE.Sprite>(null)
  const confettiRef = useRef<THREE.Points>(null)
  const fx = useMemo(() => {
    const canvas = document.createElement('canvas')
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    const tagMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, opacity: 0 })
    const pos = new Float32Array(CONFETTI * 3)
    const col = new Float32Array(CONFETTI * 3)
    const c = new THREE.Color()
    for (let k = 0; k < CONFETTI; k++) {
      c.set(CONFETTI_COLORS[k % CONFETTI_COLORS.length])
      col.set([c.r, c.g, c.b], k * 3)
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    const confettiMat = new THREE.PointsMaterial({ size: 0.2, vertexColors: true, transparent: true, depthWrite: false, toneMapped: false })
    return { canvas, tex, tagMat, geo, pos, vel: new Float32Array(CONFETTI * 3), confettiMat, tagAspect: 1 }
  }, [])

  /** each costume's iris colour, linear, for the face paint */
  const eyeColors = useMemo(() => COSTUMES.map((c) => new THREE.Color(c.eye)), [])

  useFrame((_, frameDt) => {
    const world = simFrame.world
    const face = faceRef.current
    const contact = contactRef.current
    const cup = cupRef.current
    const bang = bangRef.current
    const emote = emoteRef.current
    if (!world || !face || !contact || !cup || !bang || !emote) return
    const pawns = parts.pawns
    const bodies = bodyRefs.current
    const heads = headRefs.current

    const g = world.guests
    const layout = world.layout
    const fresh = st.world !== world
    if (fresh) {
      st.world = world
      st.variant.fill(-1)
      st.id.fill(-1)
      st.appear.fill(0)
      st.reactMax.fill(0)
      st.emoteKind.fill(0)
      st.emoteLeft.fill(0)
      const margin = PLINTH_MARGIN + 0.05
      st.bx0 = -margin
      st.bx1 = layout.width + margin
      st.by0 = -Math.max(margin, STEPS_DEPTH + 0.05)
      st.by1 = layout.depth + Math.max(margin, STEPS_DEPTH + 0.05)
      st.streetY = streetYOf(siteOf(layout))
      st.lastClock = simFrame.clock
    }
    const simDt = Math.max(0, simFrame.clock - st.lastClock)
    st.lastClock = simFrame.clock
    const clock = simFrame.clock
    const alpha = simFrame.alpha
    const reduced = useToy.getState().reducedMotion
    // the sync twist: guests at the game hop and sway on one shared beat (frozen at 0 under reduced motion)
    const sync = twistFx.sync
    const beatHop = Math.abs(Math.sin(twistFx.beat))
    const beatSway = Math.sin(twistFx.beat)
    const beat = beatPhase()
    const hx = layout.width / 2
    const hz = layout.depth / 2

    st.perCostume.fill(0)
    let cups = 0
    let plates = 0
    const plate = plateRef.current
    let bangs = 0
    let emotes = 0
    // the orthographic camera: world height per CSS pixel, so bubbles keep a minimum screen size
    const ortho = camera as THREE.OrthographicCamera
    const worldPerPx = (ortho.top - ortho.bottom || viewH) / ((ortho.zoom || 1) * Math.max(1, viewH))
    const eScale = Math.max(1, ((viewW < 700 ? EMOTE_MIN_PX_PHONE : EMOTE_MIN_PX) * worldPerPx) / EMOTE_SIZE)
    const eLift = EMOTE_GAP + (eScale - 1) * EMOTE_SIZE * 0.5

    // someone went home and another guest took their slot: carry that guest's render state across, so only a
    // genuinely new arrival grows in
    let shuffled = false
    for (let i = 0; i < g.count; i++) if (st.id[i] !== g.id[i]) shuffled = true
    if (shuffled) {
      const p = st.prev
      p.id.set(st.id)
      p.yaw.set(st.yaw)
      p.y.set(st.y)
      p.walk.set(st.walk)
      p.appear.set(st.appear)
      p.reactMax.set(st.reactMax)
      p.idle.set(st.idle)
      p.emoteKind.set(st.emoteKind)
      p.emoteLeft.set(st.emoteLeft)
      p.emoteAge.set(st.emoteAge)
      for (let i = 0; i < g.count; i++) {
        if (st.id[i] === g.id[i]) continue
        st.id[i] = g.id[i]
        st.variant[i] = -1
        const j = p.id.indexOf(g.id[i])
        if (j >= 0) {
          st.yaw[i] = p.yaw[j]
          st.y[i] = p.y[j]
          st.walk[i] = p.walk[j]
          st.appear[i] = p.appear[j]
          st.reactMax[i] = p.reactMax[j]
          st.idle[i] = p.idle[j]
          st.emoteKind[i] = p.emoteKind[j]
          st.emoteLeft[i] = p.emoteLeft[j]
          st.emoteAge[i] = p.emoteAge[j]
        } else {
          st.appear[i] = 0
          st.yaw[i] = g.yaw[i]
          st.y[i] = groundY(layout, g.x[i], g.y[i])
          st.walk[i] = g.id[i] * 1.37
          st.reactMax[i] = 0
          st.idle[i] = g.id[i] * 2.71
          st.emoteKind[i] = 0
          st.emoteLeft[i] = 0
        }
      }
    }

    // the costume contest winner hops and wears a name tag; confetti once when they are crowned
    const win = world.winner()
    const winIdx = win ? win.index : -1
    if (win && win.id !== st.winnerId) {
      st.winnerId = win.id
      // the costume is known when the guests' vote leader is the one crowned
      const lead = useToy.getState().party.contestLeader
      const lw = lead?.name.trim().toLowerCase() ?? ''
      const wn = win.name.trim().toLowerCase()
      const voted = !!lw && (wn === lw || wn.split(/\s+/)[0] === lw)
      const w = drawTag(fx.canvas, win.name, voted ? lead!.costume : '')
      // the canvas changed size: three keeps immutable texture storage, so drop it and upload afresh
      fx.tex.dispose()
      fx.tex.needsUpdate = true
      fx.tagAspect = w / 112
      st.confettiAge = reduced ? CONFETTI_LIFE : 0
      const wx = g.x[win.index] - hx
      const wz = g.y[win.index] - hz
      const wy = st.y[win.index] + pawns[g.variant[win.index] % VARIANTS].top + 0.1
      for (let k = 0; k < CONFETTI; k++) {
        const a = (k / CONFETTI) * Math.PI * 2 * 7.3
        const up = 2.6 + ((k * 0.618) % 1) * 2.4
        const out = 0.6 + ((k * 0.382) % 1) * 1.3
        fx.pos.set([wx, wy, wz], k * 3)
        fx.vel.set([Math.cos(a) * out, up, Math.sin(a) * out], k * 3)
      }
    }
    if (!win) {
      st.winnerId = -1
    }

    // the crowning ripple: the winner's position for this frame, and whether the cups are up (see CrownFx.tsx)
    const rippling = crownFx.phase === 'arc' && winIdx >= 0
    const wpx = winIdx >= 0 ? g.px[winIdx] + (g.x[winIdx] - g.px[winIdx]) * alpha : 0
    const wpy = winIdx >= 0 ? g.py[winIdx] + (g.y[winIdx] - g.py[winIdx]) * alpha : 0
    const rippleR2 = CROWN_RIPPLE_M * CROWN_RIPPLE_M

    for (let i = 0; i < g.count; i++) {
      const v = g.variant[i] % VARIANTS
      const pawn = pawns[v]
      if (st.variant[i] !== v) {
        // a costume (re)assignment repaints the iris; it does not replay the grow-in
        st.variant[i] = v
        const e = eyeColors[v]
        parts.eyeData[i * 3] = e.r
        parts.eyeData[i * 3 + 1] = e.g
        parts.eyeData[i * 3 + 2] = e.b
        parts.eyeAttr.needsUpdate = true
      }

      // the guest the host has in hand (state/pickup.ts) is drawn where the hand has them, not where the world does
      const held = carry.phase !== CARRY.none && g.id[i] === carry.id
      const px = held ? carry.dx : g.px[i] + (g.x[i] - g.px[i]) * alpha
      const py = held ? carry.dy : g.py[i] + (g.y[i] - g.py[i]) * alpha

      // only the box around the house needs the door lookups groundY does
      const inBox = px >= st.bx0 && px <= st.bx1 && py >= st.by0 && py <= st.by1
      const targetY = inBox ? groundY(layout, px, py) : py >= st.streetY ? STREET_Y : YARD_Y
      st.y[i] = damp(st.y[i], targetY, 18, frameDt)

      st.yaw[i] += wrapPi(g.yaw[i] - st.yaw[i]) * (1 - Math.exp(-12 * simDt))
      const speed = g.speed[i]
      const moving = smoothstep(0.05, 0.9, speed)
      // body language: a grumpy guest trudges (slower stride and sway, head down); a happy one walks with a spring
      const mood = g.mood[i]
      const sulk = 1 - smoothstep(0.26, MOOD_GRUMPY + 0.02, mood)
      const glee = smoothstep(MOOD_HAPPY, 0.86, mood)
      st.walk[i] += speed * simDt * 6.4 * (1 - 0.24 * sulk + 0.05 * glee)
      st.idle[i] += simDt * 1.5 * (1 - 0.45 * sulk)

      const seed = (i * 0.61803398875) % 1
      const stride = reduced ? 0 : st.walk[i]
      const step = Math.abs(Math.sin(stride))
      // the footfall: the pawn lands at the bottom of each step and squashes into it
      let impact = reduced ? 0 : (1 - step) ** 4 * moving
      const bob = step * 0.085 * moving * (1 - 0.35 * sulk + 0.3 * glee)
      // a grumpy walker rocks from side to side on heavy feet
      let sway = Math.sin(stride) * 0.075 * moving * (1 + 0.6 * sulk)
      let idle = reduced ? 0 : Math.sin(st.idle[i] + seed * 40) * (1 - moving)
      // leaning into the walk; a sulk hunches ~10 degrees forward
      let lean = 0.17 * moving * (1 - 0.3 * sulk) + 0.18 * sulk
      let lift = bob
      // on a speaker's dance floor: everyone on the one beat, a hop and a side-to-side (each guest a touch off-phase in sway)
      if (g.dance[i] && !reduced) {
        const ph = beat
        const hop = Math.abs(Math.sin(ph))
        lift += hop * (0.14 + 0.08 * glee)
        sway += (Math.sin(ph * 0.5 + seed * 6.28) * 0.16 - sway) * 0.9
        idle *= 0.2
        lean += 0.06 * hop
        impact = Math.max(impact, (1 - hop) ** 6 * 0.8)
      }
      // talking in a circle: leaning in a touch, nodding along now and then
      if (g.talk[i]) {
        lean += 0.06 + (reduced ? 0 : Math.max(0, Math.sin(clock * 2.3 + seed * 17)) * 0.07)
        idle *= 0.6
      }
      if (sync > 0 && g.state[i] === S.socializing) {
        const dx = px - twistFx.x, dy = py - twistFx.y
        if (dx * dx + dy * dy < twistFx.r2) {
          sway += (beatSway * 0.2 - sway) * sync
          idle *= 1 - sync
          lift += beatHop * 0.26 * sync
          lean += 0.14 * sync
        }
      }

      // a startle: jump, lean back, then settle over whatever duration the sim gave it
      let bangScale = 0
      const react = g.react[i]
      if (react > 0) {
        if (react > st.reactMax[i]) st.reactMax[i] = react
        const t = 1 - react / st.reactMax[i]
        const hop = t < 0.34 ? Math.sin((t / 0.34) * Math.PI) : 0
        lift += hop * 0.5
        lean = -0.42 * (1 - t) * (1 - t)
        // and lands with a squash
        if (!reduced && t >= 0.34 && t < 0.52) impact = Math.max(impact, 1 - (t - 0.34) / 0.18)
        bangScale = t < 0.14 ? easeOutBack(t / 0.14, 1.7) : t > 0.86 ? (1 - t) / 0.14 : 1
      } else {
        st.reactMax[i] = 0
      }
      // in hand: hanging off the floor by the head, swinging after the pointer, eyes wide
      if (held) {
        lift += carry.up
        lean = carry.swing
        sway = carry.roll
        idle *= 0.3
        impact = 0
      }

      // guests grow in as they appear so a new arrival never pops
      // (the arrival played again on a standing house, the plan-ink cut: everyone waits for the wave again)
      if (arrivalClock.t < CROWD_AT) st.appear[i] = 0
      else if (st.appear[i] < 1) st.appear[i] = reduced ? 1 : clamp01(st.appear[i] + frameDt * 3.4)
      let size = (0.94 + seed * 0.14) * (st.appear[i] >= 1 ? 1 : easeOutBack(st.appear[i], 1.2))
      if (i === winIdx) {
        // the winner bounces on the spot, a touch bigger than everyone else; during the crowning hang they hold the top
        const hop = reduced ? 0 : crownFx.phase === 'hang' ? 1 : Math.abs(Math.sin(env.time * 6.2))
        lift += hop * 0.3
        lean = -0.12 * hop
        size *= 1.14
        const tag = tagRef.current
        if (tag) {
          tag.position.set(px - hx, st.y[i] + lift + (pawn.top + 0.16) * size, py - hz)
          // the camera is orthographic: world height per screen pixel = (top - bottom) / zoom / view height
          const cam = camera as THREE.OrthographicCamera
          const hy = (TAG_PX * (cam.top - cam.bottom || viewH)) / ((cam.zoom || 1) * Math.max(1, viewH))
          tag.scale.set(hy * fx.tagAspect, hy, 1)
        }
      }

      dummy.position.set(px - hx, st.y[i] + lift, py - hz)
      dummy.rotation.set(lean + idle * 0.012, st.yaw[i], sway + idle * 0.018)
      // squash on the footfall, a slump when sulking, breathing when still, and a happy walker's spring at the top
      const spring = reduced ? 0 : glee * moving * (step - 0.5) * 0.08
      const sy = 1 + idle * 0.028 - 0.075 * impact - 0.06 * sulk + spring
      const sxz = 1 - idle * 0.014 + 0.065 * impact + 0.03 * sulk
      dummy.scale.set(size * sxz, size * sy, size * sxz)
      if (held) {
        // held by the head: the swing turns the pawn about its head, so the head stays under the hand and the base swings
        pivot.set(0, pawn.headY, 0).applyEuler(dummy.rotation)
        dummy.position.x -= pivot.x * size
        dummy.position.y -= (pivot.y - pawn.headY) * size
        dummy.position.z -= pivot.z * size
      }
      dummy.updateMatrix()
      bodyM.copy(dummy.matrix)
      const slot = st.perCostume[v]++
      bodies[v]?.setMatrixAt(slot, bodyM)

      if (sulk > 0.001) {
        tiltM.makeRotationX(SULK_TILT * sulk)
        headM.multiplyMatrices(parts.headLocal[v], tiltM)
        partM.multiplyMatrices(bodyM, headM)
      } else partM.multiplyMatrices(bodyM, parts.headLocal[v])
      heads[v]?.setMatrixAt(slot, partM)
      faceM.multiplyMatrices(partM, parts.faceLocal[v])
      face.setMatrixAt(i, faceM)

      // the painted face follows the night: startled, sipping, a blink now and then, else the mood band
      let expr: number = mood < MOOD_GRUMPY ? FACE.grumpy : mood >= MOOD_HAPPY ? FACE.happy : FACE.okay
      if (bangScale > 0 || (held && carry.up > 0.1)) expr = FACE.startled
      else if (g.cup[i] && g.state[i] === S.drinking) expr = FACE.sip
      else if (!reduced && (env.time * 0.9 + seed * 13) % 4.1 < 0.13) expr = FACE.blink
      faceCell(pawn.face, expr, parts.faceData, i * 2)

      // the contact shadow stays on the ground and tightens as the pawn leaves it
      const r = pawn.shadow * size * (1 - Math.min(0.45, lift * 0.9))
      groundM.makeScale(r, 1, r).setPosition(px - hx, st.y[i] + 0.012, py - hz)
      contact.setMatrixAt(i, groundM)

      // the crowning ripple: each guest within reach raises a cup, holder or not, on the wave's timing (0 = down, 1 = up)
      let toast = 0
      if (rippling) {
        const dx = px - wpx, dy = py - wpy
        const d2 = dx * dx + dy * dy
        if (d2 <= rippleR2) {
          toast = crownFx.still
            ? 1
            : clamp01((crownFx.t - Math.sqrt(d2) / CROWN_RIPPLE_MPS) / CROWN_CUP_RISE_S) * clamp01((CROWN_ARC_S - crownFx.t) / CROWN_CUP_RISE_S)
        }
      }
      if (g.cup[i] || toast > 0) {
        // the cup sits in the right hand; a drinker tips it up to the mouth now and then, a crowned ripple sends it above the head
        const sip = g.cup[i] && g.state[i] === S.drinking && !reduced ? smoothstep(0.55, 0.9, Math.sin(clock * 1.3 + seed * 30)) : 0
        const [hx0, hy0, hz0] = pawn.hand
        const mx = hx0 - sip * (hx0 - 0.1)
        const my = hy0 + sip * (pawn.headY - 0.14 - hy0)
        const mz = hz0 + sip * (pawn.headR + 0.06 - hz0)
        cupLocal.makeTranslation(mx + toast * (0.1 - mx), my + toast * (pawn.headY + 0.3 - my), mz - toast * mz)
        partM.multiplyMatrices(bodyM, cupLocal)
        cup.setMatrixAt(cups++, partM)
      }
      // a plate from the food table in the left hand; while filling it at the table it is held out in front
      if (plate && (g.plate[i] || g.state[i] === S.eating)) {
        const [hx0, hy0, hz0] = pawn.hand
        const serving = g.state[i] === S.eating
        // held out in front of the body so the camera sees it over the pawn's round middle
        plateLocal.makeTranslation(serving ? 0 : -hx0 * 0.8, hy0 + 0.05, hz0 + (serving ? 0.2 : 0.14))
        partM.multiplyMatrices(bodyM, plateLocal)
        plate.setMatrixAt(plates++, partM)
      }

      // the emote bubble: pops in from 0.6 with a little overshoot, bobs, fades over its last 300 ms. The winner
      // already wears a tag and a startled guest a bang, so neither gets a bubble on top; a guest not yet grown in has none.
      const ek = g.emote[i]
      const left = g.emoteFor[i]
      if (ek && left > 0 && i !== winIdx && bangScale === 0 && st.appear[i] > 0) {
        if (st.emoteKind[i] !== ek || left > st.emoteLeft[i] + 1e-3) st.emoteAge[i] = 0
        else st.emoteAge[i] += simDt
        st.emoteKind[i] = ek
        st.emoteLeft[i] = left
        const age = st.emoteAge[i]
        const pop = reduced || age >= EMOTE_POP ? 1 : 0.6 + 0.4 * easeOutBack(age / EMOTE_POP, 2.2)
        const bobE = reduced ? 0 : Math.sin(clock * 2.6 + seed * 9) * 0.02
        cupV.set(px - hx, st.y[i] + lift + pawn.top * size + eLift + bobE, py - hz)
        dummy.position.copy(cupV)
        dummy.quaternion.copy(camera.quaternion)
        dummy.scale.setScalar(pop * eScale)
        dummy.updateMatrix()
        emote.setMatrixAt(emotes, dummy.matrix)
        parts.emoteData[emotes * 2] = ek - 1
        parts.emoteData[emotes * 2 + 1] = clamp01(left / EMOTE_FADE) * (reduced ? 1 : clamp01(age / 0.05 + 0.4))
        emotes++
        dummy.quaternion.copy(unitQ)
        dummy.scale.copy(oneV)
      } else {
        st.emoteKind[i] = 0
        st.emoteLeft[i] = 0
      }

      if (bangScale > 0) {
        cupV.set(px - hx, st.y[i] + lift + (pawn.top + 0.75) * size, py - hz)
        dummy.position.copy(cupV)
        dummy.quaternion.copy(camera.quaternion)
        dummy.scale.setScalar(bangScale)
        dummy.updateMatrix()
        bang.setMatrixAt(bangs++, dummy.matrix)
        dummy.quaternion.copy(unitQ)
        dummy.scale.copy(oneV)
      }
    }

    for (let v = 0; v < VARIANTS; v++) {
      for (const m of [bodies[v], heads[v]]) {
        if (!m) continue
        m.count = st.perCostume[v]
        m.instanceMatrix.needsUpdate = true
      }
    }
    face.count = contact.count = g.count
    face.instanceMatrix.needsUpdate = true
    contact.instanceMatrix.needsUpdate = true
    if (g.count) {
      parts.faceAttr.addUpdateRange(0, g.count * 2)
      parts.faceAttr.needsUpdate = true
    }
    cup.count = cups
    cup.instanceMatrix.needsUpdate = true
    if (plate) {
      plate.count = plates
      plate.instanceMatrix.needsUpdate = true
    }
    bang.count = bangs
    bang.instanceMatrix.needsUpdate = true
    emote.count = emotes
    emote.instanceMatrix.needsUpdate = true
    if (emotes) {
      parts.emoteAttr.addUpdateRange(0, emotes * 2)
      parts.emoteAttr.needsUpdate = true
    }
    st.tagOpacity = damp(st.tagOpacity, winIdx >= 0 ? 1 : 0, winIdx >= 0 ? 8 : 5, frameDt)
    fx.tagMat.opacity = st.tagOpacity
    if (tagRef.current) tagRef.current.visible = st.tagOpacity > 0.01
    const confetti = confettiRef.current
    if (confetti) {
      const live = st.confettiAge < CONFETTI_LIFE
      confetti.visible = live
      if (live) {
        const dt = Math.min(frameDt, 0.05)
        // the crowning hang: the confetti holds where it is, neither falling nor fading, until the hang ends
        const frozen = crownFx.phase === 'hang'
        if (!frozen) {
          st.confettiAge += dt
          for (let k = 0; k < CONFETTI * 3; k += 3) {
            fx.vel[k + 1] -= 7.5 * dt
            const drag = Math.exp(-1.6 * dt)
            fx.vel[k] *= drag
            fx.vel[k + 2] *= drag
            fx.pos[k] += fx.vel[k] * dt
            fx.pos[k + 1] = Math.max(YARD_Y + 0.02, fx.pos[k + 1] + fx.vel[k + 1] * dt)
            fx.pos[k + 2] += fx.vel[k + 2] * dt
          }
          fx.geo.attributes.position.needsUpdate = true
        }
        // an orthographic camera reads point size in pixels: keep each piece ~11 cm across at any zoom
        fx.confettiMat.size = Math.max(3, 0.11 / worldPerPx) * dpr
        fx.confettiMat.opacity = 1 - smoothstep(CONFETTI_LIFE * 0.6, CONFETTI_LIFE, st.confettiAge)
      }
    }

    // a warm peach fill lifts the darkest costumes off the blue night lawn
    const night = smoothstep(0.3, 1, env.haunt)
    parts.skin.emissiveIntensity = night * 0.14
    // painted faces are unlit: dim them with the night so the eyes glint rather than glow
    parts.faceMat.light.value = 1 - 0.32 * night
    parts.contactMat.opacity = 0.5 - 0.14 * night
  })

  return (
    <group>
      {parts.pawns.map((p, v) => (
        <instancedMesh
          key={`body-${COSTUMES[v].name}`}
          ref={(m) => {
            bodyRefs.current[v] = m
          }}
          args={[p.body, parts.skin, MAX_GUESTS]}
          frustumCulled={false}
          castShadow
        />
      ))}
      {parts.pawns.map((p, v) => (
        <instancedMesh
          key={`head-${COSTUMES[v].name}`}
          ref={(m) => {
            headRefs.current[v] = m
          }}
          args={[p.head, parts.skin, MAX_GUESTS]}
          frustumCulled={false}
          castShadow
        />
      ))}
      <instancedMesh ref={faceRef} args={[parts.face, parts.faceMat.material, MAX_GUESTS]} frustumCulled={false} renderOrder={1} />
      <instancedMesh ref={contactRef} args={[parts.contact, parts.contactMat, MAX_GUESTS]} frustumCulled={false} renderOrder={-1} />
      <instancedMesh ref={cupRef} args={[parts.cup, parts.cupMat, MAX_GUESTS]} frustumCulled={false} />
      <instancedMesh ref={plateRef} args={[parts.plate, parts.plateMat, MAX_GUESTS]} frustumCulled={false} />
      <instancedMesh ref={bangRef} args={[parts.bang, parts.bangMat, MAX_GUESTS]} frustumCulled={false} renderOrder={6} />
      <instancedMesh ref={emoteRef} args={[parts.emote, parts.emoteMat, MAX_GUESTS]} frustumCulled={false} renderOrder={6} />
      <sprite ref={tagRef} material={fx.tagMat} renderOrder={7} visible={false} center={new THREE.Vector2(0.5, -0.15)} />
      <points ref={confettiRef} geometry={fx.geo} material={fx.confettiMat} frustumCulled={false} visible={false} />
    </group>
  )
}
