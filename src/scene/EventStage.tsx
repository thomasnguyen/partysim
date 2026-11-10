// Ground marker under the active / focused / selected event (inside the Canvas):
// one soft pumpkin ring and one faint warm light, plus the ground raycast the HUD tag drags with.
// For the costume contest, also shows the winner's photo as a billboard above the ring.
import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useToy } from '../state/store'
import { toPlan, toWorld } from '../layout/derive'
import { groundY } from '../sim/elevation'
import { clamp01, easeOutCubic, env, lerp, smoothstep, twistFx } from './env'
import { RING_R, eventDrag, shownEvent } from './eventSpot'
import { eventSpotOf } from '../sim/places'
import { YARD_Y } from '../layout/heights'
import type { Layout } from '../layout/types'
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
  const photoMesh = useRef<THREE.Mesh>(null)
  const { geo, mat } = useMemo(() => {
    const geo = new THREE.CircleGeometry(1, 64)
    geo.rotateX(-Math.PI / 2)
    const mat = new THREE.MeshBasicMaterial({ map: ringTexture(), color: PUMPKIN.clone(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
    return { geo, mat }
  }, [])
  const photoGeo = useMemo(() => new THREE.PlaneGeometry(1, 1), [])
  const photoMat = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: true }), [])
  const texLoader = useMemo(() => new THREE.TextureLoader(), [])
  useEffect(() => () => {
    geo.dispose()
    mat.map?.dispose()
    mat.dispose()
    photoGeo.dispose()
    photoMat.map?.dispose()
    photoMat.dispose()
  }, [geo, mat, photoGeo, photoMat])
  // the winner's photo: loaded once per leader change, disposed on change
  const photoSt = useRef({ url: '' })

  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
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
  const st = useRef({ id: null as string | null, x: 0, y: 0, gy: 0, r: 1.4, live: false, vis: 0, bad: 0, events: null as PartyEvent[] | null, layout: null as Layout | null, attraction: null as Attraction | null })

  useFrame((_, dt) => {
    const m = mesh.current
    const l = light.current
    const pm = photoMesh.current
    if (!m || !l || !pm) return
    const s = st.current
    const store = useToy.getState()
    const { party, layout, cinematic, reducedMotion, phase } = store
    const shown = cinematic || phase !== 'live' ? null : shownEvent(party.events, eventDrag.id, party.selectedEventId, party.focusEventId, party.summary)
    const want = shown?.ev.id ?? null

    // a different event: fade out first, then move
    if (want !== s.id && s.vis <= 0.001) {
      s.id = want
      s.events = null
    }
    const same = want !== null && want === s.id
    if (same && shown && (s.events !== party.events || s.layout !== layout || s.attraction !== party.attraction)) {
      s.events = party.events
      s.layout = layout
      s.attraction = party.attraction
      const p = eventSpotOf(shown.ev, layout, party.attraction)
      s.x = p.x
      s.y = p.y
      s.gy = groundY(layout, p.x, p.y)
      s.r = RING_R[shown.ev.style]
    }
    s.live = same && !!shown?.live

    // the winner's photo: show when the costume contest is live and there's a leader with a photo
    const isCostume = same && shown?.ev.preset === 'costume'
    const photoUrl = s.live && isCostume && party.contestLeader?.photo ? party.contestLeader.photo : ''
    if (photoUrl !== photoSt.current.url) {
      // dispose old texture
      if (photoMat.map) {
        photoMat.map.dispose()
        photoMat.map = null
      }
      photoSt.current.url = photoUrl
      if (photoUrl) {
        texLoader.load(
          photoUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace
            // only apply if the url is still current
            if (photoSt.current.url === photoUrl) {
              photoMat.map = tex
              photoMat.needsUpdate = true
            } else {
              tex.dispose()
            }
          },
          undefined,
          () => {
            if (photoSt.current.url === photoUrl) photoSt.current.url = ''
          },
        )
      }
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

    // photo mesh: 1 m square, 1.5 m above ground at the ring center, facing slightly toward the camera
    const showPhoto = m.visible && s.live && isCostume && photoMat.map
    pm.visible = !!showPhoto
    if (showPhoto) {
      const [X, Z] = toWorld(layout, x, y)
      pm.position.set(X, gy + 1.5, Z)
      // face the camera: the orthographic camera looks down at a 45-degree angle, so tilt back
      pm.rotation.x = -Math.PI / 4
      pm.scale.set(1, 1, 1)
      photoMat.opacity = vis * 0.95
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
      {/* winner's photo on the costume contest stage */}
      <mesh ref={photoMesh} geometry={photoGeo} material={photoMat} visible={false} renderOrder={3} raycast={() => null} />
      {/* always mounted (intensity 0 when idle) so the light count never changes and no shader recompiles */}
      <pointLight ref={light} color="#ffa25a" intensity={0} distance={RING_LIGHT_D} decay={1.6} />
    </>
  )
}
