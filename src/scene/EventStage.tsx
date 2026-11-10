// Ground marker under the active / focused / selected event (inside the Canvas):
// one soft pumpkin ring and one faint warm light, plus the ground raycast the HUD tag drags with.
// The costume contest's reveal: the voted winner's photo in a Polaroid frame, standing over the ring. The DJ set's
// booth: ./DjBooth.tsx.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { toPlan, toWorld } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { clamp01, easeOutCubic, env, lerp, smoothstep, twistFx } from './env'
import { RING_R, eventDrag, shownEvent } from './eventSpot'
import { DjBooths } from './DjBooth'
import { eventSpotOf } from '../sim/places'
import { YARD_Y } from '../layout/heights'
import type { Layout, PlacedYardProp } from '../layout/types'
import type { Leader } from '../party/contest'
import type { PartyEvent } from '../sim/types'
import type { PartyState } from '../state/store'

type Attraction = PartyState['attraction']

const PUMPKIN = new THREE.Color('#ff8a3d')
const MOON = new THREE.Color('#cfbaff')
/** the twist's own light: the spotlight's peach, the brew's sick green (moss, lifted), the glow balls' pale green */
const BEAM_PEACH = new THREE.Color('#ffc49a')
const BEAM_BREW = new THREE.Color('#8fd14a')
const BEAM_GLOW = new THREE.Color('#a8ff9a')
const IN_S = 0.36
const OUT_S = 0.22
const PULSE_S = 2.4
const RING_LIGHT_D = 4
/** the reveal: from this many party minutes before the contest ends, held this long after it */
const REVEAL_BEFORE = 5
const REVEAL_HOLD = 10
/** the framed photo's height: at least this many metres (a guest is about 1.2 m) and never under PHOTO_MIN_PX on screen */
const PHOTO_H = 2.8
const PHOTO_MIN_PX = 210
/** it is placed from the event tag's anchor (eventAnchor.height in ui/anchorBridge.ts), clear of the tag's pill */
const TAG_ANCHOR_H = 1.6
const TAG_CLEAR_PX = 64
const TAG_HALF_W_PX = 180
const HOP_HALF_W_PX = 60
/** screen px the HUD keeps: the stepper across the top, the timeline bar along the bottom */
const SAFE_TOP_PX = 96
const SAFE_BOTTOM_PX = 130
const GAP_PX = 14
/** the reveal fades in slower than the ring and rises a little as it does */
const PHOTO_IN_S = 0.7
const PHOTO_RISE_PX = 16
/** --polaroid and --polaroid-ink in src/index.css (a canvas cannot read CSS variables) */
const POLAROID = '#f3e4d6'
const POLAROID_INK = '#4a2640'
const FONT = "'Nunito Variable', ui-rounded, system-ui, sans-serif"

/** the photo in a Polaroid: a cream frame, a deeper bottom band with the winner's name and costume */
function polaroid(img: HTMLImageElement, leader: Leader) {
  const P = 512
  const b = 28
  const band = 150
  const cv = document.createElement('canvas')
  cv.width = P + b * 2
  cv.height = P + b + band
  const g = cv.getContext('2d')!
  g.fillStyle = POLAROID
  g.fillRect(0, 0, cv.width, cv.height)
  const w = img.naturalWidth || img.width
  const h = img.naturalHeight || img.height
  const side = Math.min(w, h)
  g.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, b, b, P, P)
  g.textAlign = 'center'
  g.fillStyle = POLAROID_INK
  g.font = `800 56px ${FONT}`
  g.fillText(leader.name, cv.width / 2, P + b + 64, P)
  g.globalAlpha = 0.7
  g.font = `700 38px ${FONT}`
  g.fillText(leader.costume, cv.width / 2, P + b + 116, P)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** the costume contest whose reveal window holds `minute`, or null */
function revealOf(events: readonly PartyEvent[], minute: number): PartyEvent | null {
  for (const e of events) {
    if (e.kind !== 'costume') continue
    const end = e.at + e.duration
    if (minute >= end - REVEAL_BEFORE && minute < end + REVEAL_HOLD) return e
  }
  return null
}

/** white disc whose alpha is a soft ring: a faint wash inside, a bright band near the rim, a quick fall-off */
function ringTexture() {
  const n = 256
  const cv = document.createElement('canvas')
  cv.width = cv.height = n
  const g = cv.getContext('2d')!
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2)
  grad.addColorStop(0, 'rgba(255,255,255,0)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.12)')
  grad.addColorStop(0.78, 'rgba(255,255,255,0.4)')
  grad.addColorStop(0.88, 'rgba(255,255,255,1)')
  grad.addColorStop(0.93, 'rgba(255,255,255,0.85)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, n, n)
  const t = new THREE.CanvasTexture(cv)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -YARD_Y)
const hit = new THREE.Vector3()
const onScreen = new THREE.Vector3()
const ndc = new THREE.Vector2()

/**
 * The ring's light, retuned for a twist: high over the spot and peach for the spotlight, low and green for the brew,
 * and for the glow twists a pale green hovering where the balls fly or the sticks wave, so the nearest faces catch it.
 */
function twistLight(l: THREE.PointLight) {
  const kind = twistFx.kind
  const k = twistFx.beam
  if (kind === 'blackout' || kind === 'glow-only') {
    const balls = kind === 'blackout'
    l.position.set(twistFx.wx, twistFx.wy + (balls ? 1.1 : 1.7), twistFx.wz)
    l.color.copy(BEAM_GLOW)
    l.distance = balls ? 4.2 : 4.6
    l.intensity = k * 2.2
    return
  }
  const brew = kind === 'brew'
  l.position.set(twistFx.wx, twistFx.wy + (brew ? 0.7 : 2.6), twistFx.wz)
  l.color.copy(brew ? BEAM_BREW : BEAM_PEACH)
  l.distance = brew ? 4.5 : 6
  l.intensity = k * (brew ? 1.6 : 1.4)
}

export function EventStage() {
  const mesh = useRef<THREE.Mesh>(null)
  const light = useRef<THREE.PointLight>(null)
  const photoSprite = useRef<THREE.Sprite>(null)
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.CircleGeometry(1, 64)
    geo.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshBasicMaterial({ map: ringTexture(), color: PUMPKIN.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    return { geo, mat }
  }, [])
  // the winner's photo: one sprite, one material; one texture per winner change, disposed on change
  const photoMat = useMemo(() => new THREE.SpriteMaterial({ map: null, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }), [])
  useEffect(() => () => {
    geo.dispose()
    mat.map?.dispose()
    mat.dispose()
    photoMat.map?.dispose()
    photoMat.dispose()
  }, [geo, mat, photoMat])
  // the leader being loaded, the one the texture shows, the one whose photo would not decode (never retried), the frame's aspect, its fade
  const photo = useRef({ lead: null as Leader | null, ready: null as Leader | null, failed: null as Leader | null, aspect: 1, vis: 0 })

  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const raycaster = useThree((s) => s.raycaster)
  useEffect(() => {
    eventDrag.planAt = (cx, cy) => {
      const box = gl.domElement.getBoundingClientRect()
      ndc.set(((cx - box.left) / box.width) * 2 - 1, -((cy - box.top) / box.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      if (!raycaster.ray.intersectPlane(plane, hit)) return null
      return toPlan(useToy.getState().layout, hit.x, hit.z)
    }
    return () => {
      eventDrag.planAt = null
    }
  }, [gl, camera, raycaster])

  // what the ring is showing now (it fades out before it moves to another event)
  const st = useRef({ id: null as string | null, x: 0, y: 0, gy: 0, r: 1.4, live: false, vis: 0, bad: 0, events: null as PartyEvent[] | null, layout: null as Layout | null, attraction: null as Attraction | null, yard: null as readonly PlacedYardProp[] | null })

  useFrame((_, dt) => {
    const m = mesh.current
    const l = light.current
    const ps = photoSprite.current
    if (!m || !l || !ps) return
    const s = st.current
    const store = useToy.getState()
    const { party, layout, cinematic, reducedMotion, phase, yardProps } = store
    const quiet = cinematic || phase !== 'live'
    const shown = quiet ? null : shownEvent(party.events, eventDrag.id, party.selectedEventId, party.focusEventId, party.summary)
    // the reveal: the voted leader's photo, from the contest's last minutes until a while after it ends
    const lead = party.contestLeader
    const ph = photo.current
    const reveal = quiet || !lead?.photo || lead === ph.failed ? null : revealOf(party.events, party.summary?.minute ?? -1)
    // with nothing else on show, the reveal keeps the contest's ring lit under the photo
    const ev = shown ? shown.ev : reveal
    const want = ev?.id ?? null

    // a different event: fade out first, then move
    if (want !== s.id && s.vis <= 0.001) {
      s.id = want
      s.events = null
    }
    const same = want !== null && want === s.id
    if (same && ev && (s.events !== party.events || s.layout !== layout || s.attraction !== party.attraction || s.yard !== yardProps)) {
      s.events = party.events
      s.layout = layout
      s.attraction = party.attraction
      s.yard = yardProps
      const p = eventSpotOf(ev, layout, party.attraction, yardProps)
      s.x = p.x
      s.y = p.y
      s.gy = groundY(layout, p.x, p.y)
      s.r = RING_R[ev.style]
    }
    s.live = same && (shown ? shown.live : !!reveal)

    // the leader lost their photo (or the crown was turned off): drop the texture now, not at unmount
    if (!lead?.photo && ph.ready && ph.vis <= 0) {
      photoMat.map?.dispose()
      photoMat.map = null
      ph.ready = null
      ph.lead = null
    }
    // a new leader (or a new photo): load it once and frame it; the old texture is disposed when the new one lands
    if (reveal && lead && lead !== ph.lead) {
      ph.lead = lead
      const img = new Image()
      img.crossOrigin = 'anonymous'
      img.onload = () => {
        if (photo.current.lead !== lead) return
        photoMat.map?.dispose()
        const t = polaroid(img, lead)
        photoMat.map = t
        photoMat.needsUpdate = true
        photo.current.aspect = t.image.width / t.image.height
        photo.current.ready = lead
      }
      // a photo that will not decode keeps today's behaviour and is not retried every frame
      img.onerror = () => {
        if (photo.current.lead !== lead) return
        photo.current.failed = lead
        photo.current.lead = null
      }
      img.src = lead.photo ?? ''
    }

    const dragging = same && eventDrag.id === want
    let x = s.x, y = s.y, gy = s.gy
    if (dragging) {
      x = eventDrag.x
      y = eventDrag.y
      gy = groundY(layout, x, y)
    }
    // live: full; only selected (planned for later): dimmer; dragging: full so the drop spot reads
    const level = !same ? 0 : s.live || dragging ? 1 : 0.8
    const step = dt / (level > s.vis ? IN_S : OUT_S)
    s.vis = reducedMotion ? level : level > s.vis ? Math.min(level, s.vis + step) : Math.max(level, s.vis - step)
    s.bad = dragging && !eventDrag.ok ? Math.min(1, s.bad + dt * 8) : Math.max(0, s.bad - dt * 8)

    const vis = easeOutCubic(clamp01(s.vis))
    m.visible = vis > 0.002
    l.intensity = 0
    if (twistFx.beam > 0.002) twistLight(l)
    else l.distance = RING_LIGHT_D

    // the framed photo stands on the contest's spot, over the guests' heads, facing the camera (a sprite)
    const showPhoto = !!reveal && same && ev === reveal && !!photoMat.map && ph.ready === lead
    const pStep = dt / (showPhoto ? PHOTO_IN_S : OUT_S)
    ph.vis = reducedMotion ? (showPhoto ? 1 : 0) : showPhoto ? Math.min(1, ph.vis + pStep) : Math.max(0, ph.vis - pStep)
    ps.visible = ph.vis > 0.002 && !!photoMat.map
    if (ps.visible) {
      const pv = easeOutCubic(ph.vis)
      const [PX, PZ] = toWorld(layout, s.x, s.y)
      ps.position.set(PX, s.gy + TAG_ANCHOR_H, PZ)
      // laid out in screen px around the tag's anchor (the camera is orthographic, so px map linearly to metres)
      const cam = camera as THREE.OrthographicCamera
      const W = Math.max(1, size.width)
      const H = Math.max(1, size.height)
      const wpp = (cam.top - cam.bottom || H) / ((cam.zoom || 1) * H)
      const hPx = Math.max(PHOTO_MIN_PX, PHOTO_H / wpp)
      const wPx = hPx * ph.aspect
      onScreen.copy(ps.position).project(cam)
      const ax = ((onScreen.x + 1) / 2) * W
      const ay = ((1 - onScreen.y) / 2) * H
      // above the tag when it fits under the stepper, else beside the tag on the roomier side, kept off the HUD
      let left = -wPx / 2
      let top = -TAG_CLEAR_PX - hPx
      if (ay + top < SAFE_TOP_PX) {
        // with the tag down (the reveal's hold), only the winner's hop needs the room
        const side = (shown ? TAG_HALF_W_PX : HOP_HALF_W_PX) + GAP_PX
        left = ax > W / 2 ? -side - wPx : side
        top = Math.min(Math.max(SAFE_TOP_PX - ay, -TAG_CLEAR_PX / 2 - hPx / 2), H - SAFE_BOTTOM_PX - ay - hPx)
      }
      if (!reducedMotion) top += PHOTO_RISE_PX * (1 - pv)
      ps.scale.set(wPx * wpp, hPx * wpp, 1)
      ps.center.set(-left / wPx, (top + hPx) / hPx)
      photoMat.opacity = pv
    }

    if (!m.visible) return
    let pulse = s.live && !dragging && !reducedMotion ? 0.5 - 0.5 * Math.cos((env.time / PULSE_S) * Math.PI * 2) : 0
    // the sync twist: the ring thumps on the crowd's beat instead of breathing on its own
    const sync = s.live && !dragging ? twistFx.sync : 0
    if (sync > 0) pulse = lerp(pulse, Math.abs(Math.sin(twistFx.beat)) * 5, sync)
    // the ring grows into place as it fades in
    const scale = s.r * (1 + 0.04 * pulse) * (0.86 + 0.14 * vis)
    const [X, Z] = toWorld(layout, x, y)
    m.position.set(X, gy + 0.03, Z)
    m.scale.set(scale, 1, scale)
    mat.color.copy(PUMPKIN).lerp(MOON, s.bad)
    // a dark twist dims the ring with the game's lamps, never all the way: the spot still reads
    mat.opacity = vis * (0.38 + 0.05 * pulse) * (0.45 + 0.55 * twistFx.lamp)
    const night = smoothstep(0.15, 0.85, env.haunt)
    const ring = Math.min(0.6, 0.6 * vis * (0.35 + 0.65 * night) * (1 - 0.6 * s.bad)) * twistFx.lamp
    if (twistFx.beam > 0.002) {
      twistLight(l)
      l.intensity = Math.max(l.intensity, ring)
      return
    }
    l.position.set(X, gy + 0.9, Z)
    l.color.copy(mat.color)
    l.distance = RING_LIGHT_D
    l.intensity = ring
  })

  return (
    <>
      <mesh ref={mesh} geometry={geo} material={mat} visible={false} renderOrder={2} raycast={() => null} />
      {/* the contest's reveal: the winner's framed photo, a sprite so it always faces the orthographic camera */}
      <sprite ref={photoSprite} material={photoMat} visible={false} renderOrder={3} raycast={() => null} />
      {/* the DJ set's booth, all night while one is on the timeline */}
      <DjBooths />
      {/* always mounted (intensity 0 when idle) so the light count never changes and no shader recompiles */}
      <pointLight ref={light} color="#ffa25a" intensity={0} distance={RING_LIGHT_D} decay={1.6} />
    </>
  )
}
