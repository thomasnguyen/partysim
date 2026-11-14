// Orthographic three-quarter camera, constrained orbit, viewport-fit zoom, and the trailer flight.
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, OrthographicCamera } from '@react-three/drei'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import * as THREE from 'three'
import { WALL_DEFAULTS, type Layout, type Room } from '../layout/types'
import { FLOOR_Y } from '../layout/heights'
import { siteOf, toWorld } from '../layout/derive'
import { useToy } from '../state/store'
import { exposeDev } from '../dev'
import { simFrame } from '../sim/host'
import { groundY } from '../sim/elevation'
import type { PartyEvent } from '../sim/types'
import { clamp01, crownArc, damp, easeInOutSine, easeOutCubic, env, lerp } from './env'
import { findEvent, winnerOf } from './eventSpot'
import { eventSpotOf } from '../sim/places'
import { arrivalClock, WALLS } from './arrival'
import { AZ0, POL0, extents, frameBox, homeAz, isDeep, place, targetOf, type Band } from '../trailer/framing'
import { planFlight, type Flight, type Shot } from '../trailer/flight'
import { glide, headlineSet, SCARE_FIRE_AT } from '../trailer/timeline'
import { fireTrailerScare, trailerScare, trailerTime, useTrailer } from '../trailer/store'
import { TrailerSim } from '../trailer/TrailerSim'
import { drawRoomVeil, ROOM_POL } from './roomVeil'
import { inkRun } from './PlanInk'
import { frontDoorSpot } from './doorSpot'
import { SWING_MS, useDoor } from '../state/door'

export { AZ0 }
const AZ_RANGE = THREE.MathUtils.degToRad(42)
const POL_MIN = THREE.MathUtils.degToRad(35)
const POL_MAX = THREE.MathUtils.degToRad(65)

/**
 * Pick azimuth, zoom and orbit pivot so the site sits in the band the overlay UI leaves free.
 * Home (desktop): the house and its backyard fill the right of the frame, large; the street and most of the front
 * lawn run off the bottom under the timeline. A deep, narrow lot swings round (up to 40°) so its long axis runs
 * along the screen's diagonal, and frames the house and the backyard up to the bar rather than the whole yard, on
 * the phone too. The editor keeps the whole site in view beside its panel.
 */
function fit(layout: Layout, w: number, h: number, editing = false) {
  const phone = w <= 720
  const deep = isDeep(layout)
  const az = homeAz(layout, w / h)
  // while the correction editor is open its panel covers the left ~46 % (desktop) or the bottom 58 % (phone)
  const band: Band = editing
    ? phone
      ? { x0: 16 / w, x1: 1 - 16 / w, y0: 0.1, y1: 0.41 }
      : { x0: Math.min(0.46, 640 / w) + 0.03, x1: 0.97, y0: 0.1, y1: 0.92 }
    : deep
      ? phone
        ? PHONE_DEEP_BAND(w)
        : GUEST
          ? guestBand(w)
          : DEEP_BAND
      : homeBand(w)
  const e = extents(layout, az, POL0, editing ? 'site' : deep ? 'deep' : phone || GUEST ? 'site' : 'home', HOME_FRONT)
  const { zoom, target } = frameBox(e, az, POL0, w, h, band)
  return { zoom, target, az, deep }
}
/** the desktop home band: right of the headline, under the clock, the house's front edge just above the timeline */
const HOME_BAND: Band = { x0: 0.125, x1: 0.965, y0: 0.11, y1: 0.8 }
/** metres of front yard the home view keeps below the house (the steps and the porch) */
const HOME_FRONT = 1.6
/** the part of the screen the HUD leaves free outside the editor */
const homeBand = (w: number): Band => (w <= 720 ? { x0: 16 / w, x1: 1 - 16 / w, y0: 0.32, y1: 0.68 } : GUEST ? guestBand(w) : HOME_BAND)
/** `?invite=1`: the guest page, with no HUD; on desktop its invite pane holds the left */
const GUEST = typeof location !== 'undefined' && new URLSearchParams(location.search).get('invite') === '1'
/**
 * the guest page's desktop band: everything right of the invite pane (24 px inset + 440 px, or 400 px under 900 px
 * wide, as in stages.css) plus a gutter, so no part of the house sits behind it; no timeline, so it runs nearly
 * to the bottom. The phone keeps its own band and the CSS lift.
 */
const guestBand = (w: number): Band => ({ x0: (w < 900 ? 430 : 470) / w + 0.03, x1: 0.97, y0: 0.08, y1: 0.92 })
/**
 * the phone's whole free strip, between the build rail and the sky clock: a deep lot's home is a diagonal that
 * leaves the band's corners empty, so it can use all of it
 */
const PHONE_DEEP_BAND = (w: number): Band => ({ x0: 16 / w, x1: 1 - 16 / w, y0: 0.25, y1: 0.73 })
/**
 * HOME_BAND for a deep lot's diagonal: the bar and its crowd make the box's top-right corner, which HOME_BAND
 * would tuck under the vibe pill and the event chip, so the band drops 4 % and slides 4 % left; its
 * bottom-left corner (the front walk) runs a little further toward the timeline, which it clears
 */
const DEEP_BAND: Band = { x0: 0.07, x1: 0.9, y0: 0.15, y1: 0.86 }

const vRight = new THREE.Vector3()
const vUp = new THREE.Vector3()
const vShift = new THREE.Vector3()

/* ---------- the event punch-in ---------- */
const FOCUS_IN_S = 1.1
const FOCUS_OUT_S = 1.4
/** seconds after a wheel, pinch or drag before the camera may lean in again */
const COOL_OFF_S = 1.5
/** metres round the spot the shot holds */
const FOCUS_RADIUS = 3.5
const FOCUS_ZOOM = 1.7
/** the phone home view holds the whole site small, so its punch-in goes further (still inside the orbit's 2.6x limit);
 * a deep lot's phone home is already close, so it leans in like the desktop */
const FOCUS_ZOOM_PHONE = 2.4
const FOCUS_AZ_NUDGE = THREE.MathUtils.degToRad(8)
const FOCUS_POL = POL0 - THREE.MathUtils.degToRad(4)
/** the framed point sits this far above the ground: between the ring and the tag over it */
const FOCUS_LIFT = 0.8

/**
 * How much the trees near a spot stand between it and a camera at azimuth `az`: each tree within 5 m counts by
 * how close its bearing from the spot is to the camera's (0 beyond 60°) and how near it is. Plan space; the
 * camera sits along (sin az, cos az) from what it looks at.
 */
function treesInTheWay(layout: Layout, sx: number, sy: number, az: number) {
  let n = 0
  for (const f of layout.features) {
    if (f.kind !== 'tree') continue
    const dx = f.x - sx
    const dy = f.y - sy
    const dist = Math.hypot(dx, dy)
    if (dist > 5 || dist < 0.01) continue
    let d = Math.atan2(dx, dy) - az
    d = Math.abs(Math.atan2(Math.sin(d), Math.cos(d)))
    n += Math.max(0, 1 - d / THREE.MathUtils.degToRad(60)) * (1 - dist / 5)
  }
  return n
}

/**
 * The shot that frames an event's spot: the spot centred in the free band at ~1.7x home (never so close that a
 * 3.5 m circle round it leaves the band), the orbit swung 8° to the open side (away from the house, or from a
 * tree that would hide the gathering), and the camera a little higher.
 */
function focusShot(out: Shot, layout: Layout, spot: { x: number; y: number }, home: { zoom: number; az: number; deep: boolean }, w: number, h: number) {
  const homeZoom = home.zoom
  const az0 = home.az
  const [X, Z] = toWorld(layout, spot.x, spot.y)
  const Y = groundY(layout, spot.x, spot.y) + FOCUS_LIFT
  const pol = FOCUS_POL
  // swing 8° away from the house (it sits round the origin), unless a tree canopy would hide the gathering from
  // that side and less so from the other
  let d = Math.atan2(-X, -Z) - az0
  d = Math.atan2(Math.sin(d), Math.cos(d))
  const away = -Math.sign(d || 1)
  const keep = treesInTheWay(layout, spot.x, spot.y, az0 + away * FOCUS_AZ_NUDGE)
  const swap = treesInTheWay(layout, spot.x, spot.y, az0 - away * FOCUS_AZ_NUDGE)
  const az = az0 + (swap + 0.05 < keep ? -away : away) * FOCUS_AZ_NUDGE
  // phone: the strip between the build rail and the sky clock, a little higher than the home view's band
  const band: Band = w <= 720 ? { x0: 16 / w, x1: 1 - 16 / w, y0: 0.22, y1: 0.66 } : homeBand(w)
  const bw = (band.x1 - band.x0) * w
  const bh = (band.y1 - band.y0) * h
  const zoom = Math.max(homeZoom * 1.15, Math.min(homeZoom * (w <= 720 && !home.deep ? FOCUS_ZOOM_PHONE : FOCUS_ZOOM), Math.min(bw, bh) / (FOCUS_RADIUS * 2)))
  const sx = ((band.x0 + band.x1) / 2 - 0.5) * w
  const sy = ((band.y0 + band.y1) / 2 - 0.5) * h
  // screen right and up at (az, pol); offset the pivot so the spot lands on the band's centre
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  const a = -sx / zoom
  const b = sy / zoom
  out.target.set(X + rx * a + ux * b, Y + uy * b, Z + rz * a + uz * b)
  out.az = az
  out.pol = pol
  out.zoom = zoom
  return out
}

/* ---------- the room close-up ---------- */
/** never less than this over home (it has to read as a move in), never past the orbit's own 2.6x limit */
const ROOM_ZOOM_MIN = 1.5
const ROOM_ZOOM_MAX = 2.55
/** where the room sits: centred, clear of the rail, the clock, the vibe pill and the timeline, with headroom for its tag */
const ROOM_BAND: Band = { x0: 0.2, x1: 0.86, y0: 0.24, y1: 0.8 }
const ROOM_BAND_PHONE: Band = { x0: 0.04, x1: 0.96, y0: 0.3, y1: 0.66 }

const roomById = (layout: Layout, id: string | null): Room | null => {
  if (!id) return null
  for (const r of layout.rooms) if (r.id === id) return r
  return null
}

/**
 * The shot that frames one room: its box (floor to wall tops) as large as the band allows, between 1.5x and 2.55x
 * home, so a guest stands about twice as tall as at home and the room's furniture reads as toys.
 */
function roomShot(out: Shot, layout: Layout, room: Room, home: { zoom: number; az: number }, w: number, h: number) {
  const az = home.az
  const pol = ROOM_POL
  const t = WALL_DEFAULTS.thickness / 2
  const [x0, z0] = toWorld(layout, room.x - t, room.y - t)
  const x1 = x0 + room.w + 2 * t
  const z1 = z0 + room.d + 2 * t
  const rx = Math.cos(az), rz = -Math.sin(az)
  const ux = -Math.cos(pol) * Math.sin(az), uy = Math.sin(pol), uz = -Math.cos(pol) * Math.cos(az)
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? x1 : x0, y = i & 4 ? WALL_DEFAULTS.height : FLOOR_Y, z = i & 2 ? z1 : z0
    const u = x * rx + z * rz
    const v = x * ux + y * uy + z * uz
    minU = Math.min(minU, u); maxU = Math.max(maxU, u)
    minV = Math.min(minV, v); maxV = Math.max(maxV, v)
  }
  const band = w <= 720 ? ROOM_BAND_PHONE : ROOM_BAND
  const fitZoom = Math.min(((band.x1 - band.x0) * w) / (maxU - minU), ((band.y1 - band.y0) * h) / (maxV - minV))
  const zoom = Math.min(home.zoom * ROOM_ZOOM_MAX, Math.max(home.zoom * ROOM_ZOOM_MIN, fitZoom))
  const sx = ((band.x0 + band.x1) / 2 - 0.5) * w
  const sy = ((band.y0 + band.y1) / 2 - 0.5) * h
  targetOf(az, pol, (minU + maxU) / 2 - sx / zoom, (minV + maxV) / 2 + sy / zoom, out.target)
  out.az = az
  out.pol = pol
  out.zoom = zoom
  return out
}

/* ---------- the guest's front door ---------- */
/** the door and its porch fill the middle of a screen: this many times the home zoom */
const DOOR_ZOOM = 3.4
/** the aim sits this high above the threshold, so the door's middle is near the centre */
const DOOR_LIFT = 0.9
/** the swing walks the camera this far through the doorway, and zooms this far in */
const THROUGH_M = 1.2
const THROUGH_ZOOM = 1.6

/**
 * The shot that frames the front door at the home view's angle. Returns the door's outward yaw, or null when the
 * house has no front door. The pivot is the door's threshold lifted DOOR_LIFT, so the caller sees the door, not the house.
 */
function doorShot(out: Shot, layout: Layout, home: { zoom: number; az: number; pol: number }): number | null {
  const spot = frontDoorSpot(layout)
  if (!spot) return null
  out.target.set(spot.x, spot.y + DOOR_LIFT, spot.z)
  out.az = home.az
  out.pol = home.pol
  out.zoom = home.zoom * DOOR_ZOOM
  return spot.yaw
}

const copyTo = (o: Shot, s: Shot) => {
  o.target.copy(s.target)
  o.az = s.az
  o.pol = s.pol
  o.zoom = s.zoom
}

/** a gathering the camera should lean in to (anything with a place people stand) */
const leansIn = (ev: PartyEvent | null) => !!ev && ev.style !== 'none'

export function CameraRig({ layout }: { layout: Layout }) {
  const site = siteOf(layout)
  const siteSpan = Math.max(site.w, site.d) * 0.6
  const cam = useRef<THREE.OrthographicCamera>(null)
  const controls = useRef<OrbitControlsImpl>(null)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  // drei rebuilds its controls when our camera becomes the default, so the setup effect keys on it too
  const activeCamera = useThree((s) => s.camera)
  const editing = useToy((s) => s.editing)
  const f = useMemo(() => fit(layout, width, height, editing), [layout, width, height, editing])
  const homeTarget = f.target

  // the guest's front door: its shot, and the shot after the swing (through the doorway); null on a house with no door
  const doorView = useMemo(() => {
    const view: Shot = { target: new THREE.Vector3(), az: f.az, pol: POL0, zoom: f.zoom }
    const yaw = doorShot(view, layout, { zoom: f.zoom, az: f.az, pol: POL0 })
    if (yaw === null) return null
    const through: Shot = { target: view.target.clone(), az: view.az, pol: view.pol, zoom: view.zoom * THROUGH_ZOOM }
    through.target.x -= Math.sin(yaw) * THROUGH_M
    through.target.z -= Math.cos(yaw) * THROUGH_M
    return { view, through }
  }, [layout, f])

  useLayoutEffect(() => {
    const c = cam.current
    if (!c) return
    place(c.position, homeTarget, f.az, POL0)
    c.zoom = f.zoom
    st.current.shownZoom = f.zoom
    st.current.zoomTarget = f.zoom
    c.lookAt(homeTarget)
    c.updateProjectionMatrix()
    const o = controls.current
    if (o) {
      o.target.copy(homeTarget)
      o.update()
    }
  }, [f, homeTarget, activeCamera])

  const st = useRef({
    /** 'focus' leans in to an event and holds; 'out' eases back to `home` (after the trailer or a focus) */
    mode: 'orbit',
    t: 0,
    /** the view the take began from, and returns to */
    home: { target: new THREE.Vector3(), az: AZ0, pol: POL0, zoom: 1 },
    /** where the return starts */
    from: { target: new THREE.Vector3(), az: AZ0, pol: POL0, zoom: 1 },
    cur: { target: new THREE.Vector3(), az: AZ0, pol: POL0, zoom: 1 },
    flight: null as Flight | null,
    take: -1,
    scared: false,
    // wheel and pinch: OrbitControls writes camera.zoom, this eases it and keeps the point under the pointer fixed
    shownZoom: 0,
    zoomTarget: 0,
    anchorX: 0,
    anchorY: 0,
    /** the arrival push-in is driving the zoom (until it settles or the viewer zooms) */
    push: true,
    /* the event punch-in */
    clock: 0,
    /** rig clock of the last wheel, pinch or drag */
    touched: -Infinity,
    /** the event being framed, and whether follow picked it (vs focusEventId) */
    focusId: null as string | null,
    /** the room being framed close up (closeUpRoomId); a focus frames a room or an event, never both */
    roomId: null as string | null,
    focusAuto: false,
    /** the last event follow leaned in to (or the viewer pulled away from): never grabbed twice */
    done: null as string | null,
    /** the 'out' in progress is the way back from a focus (the viewer may cut it short) */
    outFromFocus: false,
    /** a pointer is down on the canvas (the orbit stays armed for it during a focus) */
    pressing: false,
    shot: { target: new THREE.Vector3(), az: AZ0, pol: POL0, zoom: 1 },
    /** what the framed shot was computed from; a change re-aims with a fresh glide */
    shotKey: [null, null, null, 0, 0] as unknown[],
    /** the plan-ink cut this rig last took up (PlanInk.tsx), and the trailer take that opens on the sheet */
    inkRun: 0,
    opener: null as Shot | null,
    /** the take began from the guest's door: its first frame is doorFrom (the camera where the door left it) */
    fromDoor: false,
    doorFrom: { target: new THREE.Vector3(), az: AZ0, pol: POL0, zoom: 1 },
  })

  // every arrival (first load, layout switch, plan apply) opens with a gentle 6% push-in; a focus gives way to it
  const arrival = useToy((s) => s.arrival)
  useLayoutEffect(() => {
    const s = st.current
    s.push = true
    if (s.mode === 'focus' || (s.mode === 'out' && s.outFromFocus)) {
      s.mode = 'orbit'
      s.focusId = null
      s.roomId = null
      if (controls.current) controls.current.enabled = true
    }
  }, [arrival])

  const gl = useThree((s) => s.gl)
  useEffect(() => {
    const el = gl.domElement
    const anchor = (x: number, y: number) => {
      const b = el.getBoundingClientRect()
      st.current.anchorX = x - b.left - b.width / 2
      st.current.anchorY = y - b.top - b.height / 2
    }
    /**
     * A wheel, pinch or drag: the viewer takes the camera. A punch-in (or its way home) lets go at once and the
     * orbit picks up from exactly where the camera is, inside this same gesture. Follow then waits COOL_OFF_S.
     */
    const take = (enable: boolean) => {
      const s = st.current
      s.touched = s.clock
      const c = cam.current
      const o = controls.current
      if (!c || !o || !(s.mode === 'focus' || (s.mode === 'out' && s.outFromFocus))) return
      if (s.focusId) s.done = s.focusId
      s.focusId = null
      s.roomId = null
      s.mode = 'orbit'
      s.outFromFocus = false
      s.shownZoom = s.zoomTarget = c.zoom
      o.target.copy(s.cur.target)
      // a drag already armed the orbit at its press; if something else claimed that press (the reaper drag), leave it be
      if (enable) o.enabled = true
      o.update()
      const store = useToy.getState()
      if (store.party.focusEventId) store.focusEvent(null)
      if (store.closeUpRoomId) store.closeUpRoom(null)
    }
    const onWheel = (e: WheelEvent) => {
      take(true)
      anchor(e.clientX, e.clientY)
    }
    const onTouch = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        take(true)
        anchor((e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2)
      }
    }
    // a press only counts once it moves: a click on a room or the reaper is not a camera move
    let down: { x: number; y: number; id: number } | null = null
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, id: e.pointerId }
      // the orbit has to be live before OrbitControls sees this press, or the drag that follows will not turn it
      const s = st.current
      s.pressing = true
      if ((s.mode === 'focus' || (s.mode === 'out' && s.outFromFocus)) && controls.current) controls.current.enabled = true
    }
    const onMove = (e: PointerEvent) => {
      if (!down || down.id !== e.pointerId || !e.buttons) return
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return
      down = null
      take(false)
    }
    const onUp = () => {
      // a click that never moved: the punch-in carries on (the frame loop turns the orbit back off)
      down = null
      st.current.pressing = false
    }
    // capture so the anchor is set before OrbitControls handles the same event
    el.addEventListener('wheel', onWheel, { passive: true, capture: true })
    el.addEventListener('touchmove', onTouch, { passive: true, capture: true })
    el.addEventListener('pointerdown', onDown, { capture: true })
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      el.removeEventListener('wheel', onWheel, { capture: true })
      el.removeEventListener('touchmove', onTouch, { capture: true })
      el.removeEventListener('pointerdown', onDown, { capture: true })
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
  }, [gl])

  useEffect(() => {
    exposeDev('__rig', { camera: cam, fit: f, state: st })
  }, [f])

  /** one frame of the camera: the orbit, the trailer flight, or a punch-in (an event or a room) and its way home */
  const aim = (dt: number) => {
    const c = cam.current
    const o = controls.current
    if (!c || !o) return
    env.fitZoom = f.zoom
    const s = st.current
    const { cinematic, reducedMotion } = useToy.getState()
    if (cinematic && s.mode !== 'trailer') {
      // take off from wherever the viewer left the orbit, and come back to it after
      if (s.mode === 'orbit') {
        s.home.az = o.getAzimuthalAngle()
        s.home.pol = o.getPolarAngle()
        s.home.zoom = s.zoomTarget
        s.home.target.copy(o.target)
        s.fromDoor = false
      } else if (s.mode === 'door' && doorView) {
        // the take leaves from the doorway: the swing's end once it has gone through, else where the camera is now
        if (useDoor.getState().phase === 'open') copyTo(s.cur, doorView.through)
        copyTo(s.doorFrom, s.cur)
        s.fromDoor = true
      }
      s.mode = 'trailer'
      s.take = -1
      s.focusId = null
      s.roomId = null
      s.outFromFocus = false
      o.enabled = false
    } else if (!cinematic && s.mode === 'trailer') {
      s.mode = 'out'
      s.t = 0
      s.fromDoor = false
      s.from.target.copy(s.cur.target)
      s.from.az = s.cur.az
      s.from.pol = s.cur.pol
      s.from.zoom = s.cur.zoom
    }

    // ---- the guest's front door: hold its shot until the tap; the swing then walks the camera through the doorway ----
    if (doorView && !cinematic && s.mode !== 'trailer' && s.mode !== 'ink' && s.mode !== 'door' && useToy.getState().doorShot && useDoor.getState().phase !== 'open') {
      s.home.target.copy(homeTarget)
      s.home.az = f.az
      s.home.pol = POL0
      s.home.zoom = f.zoom
      s.focusId = null
      s.roomId = null
      s.outFromFocus = false
      s.push = false
      s.mode = 'door'
      o.enabled = false
    }

    // ---- the plan-ink cut: from the sheet, top-down, to the night's home view ----
    if (s.mode !== 'trailer' && inkRun.active && !inkRun.trailer && s.inkRun !== inkRun.run) {
      s.inkRun = inkRun.run
      s.mode = 'ink'
      s.push = false
      s.focusId = null
      s.roomId = null
      s.outFromFocus = false
      o.enabled = false
      s.from.target.copy(inkRun.shot.target)
      s.from.az = inkRun.shot.az
      s.from.pol = inkRun.shot.pol
      s.from.zoom = inkRun.shot.zoom
      s.home.target.copy(homeTarget)
      s.home.az = f.az
      s.home.pol = POL0
      s.home.zoom = f.zoom
    }

    // ---- the event punch-in: lean in when a gathering starts (or one is asked for), hold, then come home ----
    s.clock += dt
    if (s.mode !== 'trailer' && s.mode !== 'ink' && s.mode !== 'door' && !cinematic) {
      const store = useToy.getState()
      const { party } = store
      const focusing = s.mode === 'focus' || (s.mode === 'out' && s.outFromFocus)
      if (store.editing && focusing) {
        // the editor re-fits the camera itself; just let go
        s.mode = 'orbit'
        s.focusId = null
        s.roomId = null
        s.outFromFocus = false
        o.enabled = true
      }
      let want: string | null = null
      let wantRoom: Room | null = null
      let auto = false
      // the arrival push-in keeps precedence; the editor and the intro never lean in
      if (!store.editing && store.phase === 'live' && !(s.mode === 'orbit' && s.push)) {
        const asked = findEvent(party.events, party.focusEventId)
        // a room close-up is always asked for, and holds over follow
        wantRoom = roomById(layout, store.closeUpRoomId)
        if (!wantRoom && asked) want = asked.id
        else if (!wantRoom && party.follow) {
          const sum = party.summary
          const act = sum?.activeEvent ?? null
          const actEv = findEvent(party.events, act)
          if (act && act !== s.done && leansIn(actEv) && party.playing && !party.seeking && s.clock - s.touched >= COOL_OFF_S) {
            want = act
            auto = true
          } else if (s.mode === 'focus' && s.focusAuto && s.focusId && (s.focusId === act || winnerOf(party.events, sum)?.id === s.focusId)) {
            // hold while it runs, and through the costume winner's hop
            want = s.focusId
            auto = true
          }
        }
      }
      const wantId = wantRoom ? wantRoom.id : want
      if (wantId && (s.mode !== 'focus' || (wantRoom ? wantRoom.id !== s.roomId : want !== s.focusId))) {
        if (s.mode === 'orbit') {
          // come back to wherever the viewer left the orbit
          s.home.az = o.getAzimuthalAngle()
          s.home.pol = o.getPolarAngle()
          s.home.zoom = s.zoomTarget
          s.home.target.copy(o.target)
          s.cur.target.copy(o.target)
          s.cur.az = s.home.az
          s.cur.pol = s.home.pol
          s.cur.zoom = c.zoom
        }
        s.from.target.copy(s.cur.target)
        s.from.az = s.cur.az
        s.from.pol = s.cur.pol
        s.from.zoom = s.cur.zoom
        s.mode = 'focus'
        s.t = 0
        s.focusId = want
        s.roomId = wantRoom ? wantRoom.id : null
        s.focusAuto = auto
        if (auto && want) s.done = want
        s.outFromFocus = false
        s.shotKey[0] = null
      } else if (!wantId && s.mode === 'focus') {
        if (s.focusId) s.done = s.focusId
        s.focusId = null
        s.roomId = null
        s.mode = 'out'
        s.outFromFocus = true
        s.t = 0
        s.from.target.copy(s.cur.target)
        s.from.az = s.cur.az
        s.from.pol = s.cur.pol
        s.from.zoom = s.cur.zoom
      }
      if (s.mode === 'focus' || (s.mode === 'out' && s.outFromFocus)) o.enabled = s.pressing
    }

    if (s.mode === 'orbit' && s.push) {
      if (c.zoom !== s.shownZoom) s.push = false
      else {
        // settles with the walls: 0.94 → 1 of the home zoom by the end of the wall stage
        const k = reducedMotion ? 1 : easeOutCubic(clamp01(arrivalClock.t / WALLS.end))
        const z = f.zoom * (0.94 + 0.06 * k)
        s.shownZoom = s.zoomTarget = z
        s.anchorX = s.anchorY = 0
        if (c.zoom !== z) {
          c.zoom = z
          c.updateProjectionMatrix()
        }
        if (k >= 1) s.push = false
        return
      }
    }
    if (s.mode === 'orbit') {
      if (c.zoom !== s.shownZoom) s.zoomTarget = c.zoom
      const next = reducedMotion ? s.zoomTarget : damp(s.shownZoom, s.zoomTarget, 13, dt)
      if (next !== s.shownZoom) {
        const k = 1 / s.shownZoom - 1 / next
        vRight.setFromMatrixColumn(c.matrixWorld, 0)
        vUp.setFromMatrixColumn(c.matrixWorld, 1)
        vShift.copy(vRight).multiplyScalar(s.anchorX * k).addScaledVector(vUp, -s.anchorY * k)
        c.position.add(vShift)
        o.target.add(vShift)
        s.shownZoom = Math.abs(next - s.zoomTarget) < 1e-3 ? s.zoomTarget : next
        // the further out, the less the view may stray from home, so zooming out always recentres the site
        const limit = siteSpan * Math.max(0, 1 - f.zoom / s.shownZoom)
        vShift.copy(o.target).sub(homeTarget)
        const off = vShift.length()
        if (off > limit) {
          vShift.multiplyScalar(limit / off - 1)
          c.position.add(vShift)
          o.target.add(vShift)
        }
      }
      if (c.zoom !== s.shownZoom) {
        c.zoom = s.shownZoom
        c.updateProjectionMatrix()
      }
      return
    }
    if (s.mode === 'trailer') {
      const tr = useTrailer.getState()
      if (s.take !== tr.take) {
        // a new take (or a restart into record mode): plan the flight from the house as it stands now
        s.take = tr.take
        s.scared = false
        const { party, yardProps } = useToy.getState()
        const a = party.attraction
        const set = headlineSet(party.events)
        const dj = set ? eventSpotOf(set, layout, a, yardProps) : null
        s.flight = planFlight({ layout, grid: simFrame.world?.grid ?? null, homeZoom: f.zoom, homeAz: f.az, w: width, h: height, attraction: a, dj, scare: trailerScare() })
        // the take opens on the plan's sheet (PlanInk.tsx starts it a step before this frame) and eases into the first beat
        s.opener = inkRun.active && inkRun.trailer ? { ...inkRun.shot, target: inkRun.shot.target.clone() } : s.fromDoor ? s.doorFrom : null
      }
      const t = trailerTime()
      if (!s.scared && t >= SCARE_FIRE_AT && simFrame.world) {
        s.scared = true
        fireTrailerScare(simFrame.world.minute)
      }
      if (s.flight) {
        if (reducedMotion) {
          // reduced motion: hold the hero; only the cards move
          const h = s.flight.hero
          s.cur.target.copy(h.target)
          s.cur.az = h.az
          s.cur.pol = h.pol
          s.cur.zoom = h.zoom
        } else s.flight.at(t, s.opener ?? s.home, s.cur)
      }
    } else if (s.mode === 'focus') {
      const { party, yardProps } = useToy.getState()
      const room = roomById(layout, s.roomId)
      const ev = room ? null : findEvent(party.events, s.focusId)
      const key = s.shotKey
      if ((room || ev) && (key[0] !== (room ?? party.events) || key[1] !== layout || key[2] !== party.attraction || key[3] !== f || key[4] !== yardProps)) {
        const first = key[0] === null
        key[0] = room ?? party.events
        key[1] = layout
        key[2] = party.attraction
        key[3] = f
        key[4] = yardProps
        if (room) roomShot(s.shot, layout, room, f, width, height)
        else if (ev) focusShot(s.shot, layout, eventSpotOf(ev, layout, party.attraction, yardProps), f, width, height)
        if (!first) {
          // the spot moved (a pin, a resize): re-aim from where the camera is
          s.from.target.copy(s.cur.target)
          s.from.az = s.cur.az
          s.from.pol = s.cur.pol
          s.from.zoom = s.cur.zoom
          s.t = 0
        }
      }
      s.t += dt
      const u = reducedMotion ? 1 : Math.min(1, s.t / FOCUS_IN_S)
      const k = easeInOutSine(u)
      // the zoom runs 90 % of the way on the same curve, then the last 10 % lands quickly: a lens settling, no overshoot
      const kz = reducedMotion ? 1 : 0.9 * easeInOutSine(Math.min(1, u / 0.82)) + 0.1 * easeOutCubic(clamp01((u - 0.74) / 0.26))
      s.cur.target.lerpVectors(s.from.target, s.shot.target, k)
      s.cur.az = lerp(s.from.az, s.shot.az, k)
      s.cur.pol = lerp(s.from.pol, s.shot.pol, k)
      s.cur.zoom = Math.exp(lerp(Math.log(s.from.zoom), Math.log(s.shot.zoom), kz))
    } else if (s.mode === 'ink') {
      // hold the match, then glide: the tilt and the turn are mostly done as the walls come up, the zoom settles last
      const { hold, fly } = inkRun.timing
      const u = reducedMotion || !inkRun.active ? 1 : clamp01((inkRun.t - hold) / fly)
      const k = glide(u)
      s.cur.target.lerpVectors(s.from.target, s.home.target, k)
      s.cur.az = lerp(s.from.az, s.home.az, k)
      s.cur.pol = lerp(s.from.pol, s.home.pol, k)
      s.cur.zoom = Math.exp(lerp(Math.log(s.from.zoom), Math.log(s.home.zoom), k))
      if (u >= 1) {
        s.mode = 'orbit'
        o.enabled = true
        s.shownZoom = s.home.zoom
        s.zoomTarget = s.home.zoom
      }
    } else if (s.mode === 'door' && doorView) {
      const ph = useDoor.getState()
      const { view, through } = doorView
      if (ph.phase === 'open') {
        // the trailer did not take the doorway: ease home from where the camera stands
        s.mode = 'out'
        s.t = 0
        s.from.target.copy(s.cur.target)
        s.from.az = s.cur.az
        s.from.pol = s.cur.pol
        s.from.zoom = s.cur.zoom
      } else if (ph.phase === 'opening') {
        const u = reducedMotion ? 1 : clamp01((performance.now() - ph.openedAt) / SWING_MS)
        const k = easeInOutSine(u)
        s.cur.target.lerpVectors(view.target, through.target, k)
        s.cur.az = view.az
        s.cur.pol = view.pol
        s.cur.zoom = lerp(view.zoom, through.zoom, k)
      } else {
        copyTo(s.cur, view)
      }
    } else {
      s.t += dt
      const k = reducedMotion ? 1 : easeInOutSine(Math.min(1, s.t / FOCUS_OUT_S))
      s.cur.target.lerpVectors(s.from.target, s.home.target, k)
      s.cur.az = lerp(s.from.az, s.home.az, k)
      s.cur.pol = lerp(s.from.pol, s.home.pol, k)
      s.cur.zoom = Math.exp(lerp(Math.log(s.from.zoom), Math.log(s.home.zoom), k))
      if (k >= 1) {
        s.mode = 'orbit'
        s.outFromFocus = false
        o.enabled = true
        s.shownZoom = s.home.zoom
        s.zoomTarget = s.home.zoom
      }
    }
    // the crowning arc: a few degrees round the winner's contest while the camera frames it; nothing is stored, so it returns to the framing
    let swing = 0
    if (s.mode === 'focus' && s.focusId) {
      const { party } = useToy.getState()
      if (winnerOf(party.events, party.summary)?.id === s.focusId) swing = crownArc()
    }
    place(c.position, s.cur.target, s.cur.az + swing, s.cur.pol)
    o.target.copy(s.cur.target)
    c.lookAt(s.cur.target)
    if (c.zoom !== s.cur.zoom) {
      c.zoom = s.cur.zoom
      c.updateProjectionMatrix()
    }
  }
  useFrame((_, dt) => {
    aim(dt)
    const c = cam.current
    if (!c) return
    // the veil reads this frame's camera, not the one the renderer last drew
    c.updateMatrixWorld()
    drawRoomVeil(c, layout, st.current.roomId, dt, width, height, useToy.getState().reducedMotion)
  })

  return (
    <>
      <TrailerSim />
      <OrthographicCamera ref={cam} makeDefault near={0.1} far={160} position={[10, 30, 30]} />
      <OrbitControls
        ref={controls}
        makeDefault
        enablePan={false}
        enableDamping
        dampingFactor={0.08}
        minAzimuthAngle={f.az - AZ_RANGE}
        maxAzimuthAngle={f.az + AZ_RANGE}
        minPolarAngle={POL_MIN}
        maxPolarAngle={POL_MAX}
        minZoom={f.zoom * 0.85}
        maxZoom={f.zoom * 2.6}
        enableZoom
      />
    </>
  )
}
