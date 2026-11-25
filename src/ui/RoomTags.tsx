// The room tag over the selected room (else the living room), the close-up's veil, and the mount for the photo lightbox.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { roomLight, useToy } from '../state/store'
import { roomAnchor } from './anchorBridge'
import { roomCenter } from '../layout/derive'
import { closeUpTagHeight, roomVeil } from '../scene/roomVeil'
import { homeAz } from '../trailer/framing'
import { Back, Broom, Jump, LightGlyph, Plus, Swap, X as XIcon } from './icons'
import { PhotoPreview } from './PhotoPreview'
import { useRoomBare } from './PlaceTags'
import { usePlaces } from '../state/placeDecor'
import { setRoomLight, useRoomLight } from '../state/roomLightBeat'
import type { RoomLight } from '../layout/types'
import { clockLabel } from '../sim/clock'
import { cssVars } from './cssVars'
import { useNear } from './near'
import { canPushBack, isPushed } from '../layout/pushBack'
import { togglePushBack } from '../state/pushBackActions'
import { PHONE, useMedia } from './media'
import './tags.css'

const LIGHTS: { id: RoomLight; label: string }[] = [
  { id: 'bright', label: 'Bright' },
  { id: 'cozy', label: 'Cozy' },
  { id: 'dark', label: 'Dark' },
]
/** the closed tag shows while the pointer is this near it (px), or anywhere over its room */
const NEAR = 64
/** a finished comparison stands this many party minutes while the night plays on */
const BEAT_STANDS = 20
/** the tag stays between the stepper and the timeline: when the camera frames an event low on the screen, the room's
    point can fall behind the timeline or the house card in the corner, and AnchorFrame holds the tag above them */
const ROOM_BAND = { top: 96, bottom: 132, height: 0.1, lift: 12, stay: true }
/** on a phone the build rail runs across the screen under the stepper and ends 178 px down: the tag stays below it */
const ROOM_BAND_PHONE = { ...ROOM_BAND, top: 190 }

/** the room's light as three stops on one sunken pill, and under it, after a change, the same night's count before and after */
function LightControl({ roomId }: { roomId: string }) {
  const light = useToy((s) => roomLight(s, roomId))
  const beatNow = useRoomLight((s) => s.beat)
  const generation = useToy((s) => s.party.generation)
  const minute = useToy((s) => s.party.minute)
  const startMin = useToy((s) => s.party.startMin)
  const beat =
    beatNow && beatNow.roomId === roomId && beatNow.generation === generation && (!beatNow.done || (minute >= beatNow.minute - 1 && minute <= beatNow.minute + BEAT_STANDS))
      ? beatNow
      : null
  const on = LIGHTS.findIndex((l) => l.id === light)
  return (
    <span className="tag__light">
      <span className={`tag__seg is-${light}`} role="radiogroup" aria-label="Light" style={cssVars({ '--on': on })}>
        <span className="tag__thumb" aria-hidden="true" />
        {LIGHTS.map((l) => (
          <button
            key={l.id}
            className={l.id === light ? 'on' : ''}
            role="radio"
            aria-checked={l.id === light}
            aria-label={l.label}
            onClick={() => setRoomLight(roomId, l.id)}
            data-testid={`room-light-${l.id}`}
          >
            <LightGlyph light={l.id} /> <span className="tag__seglabel">{l.label}</span>
          </button>
        ))}
      </span>
      {beat && (
        <span className="tag__beat" data-testid="room-light-beat" data-done={beat.done} role="status">
          {beat.done ? (
            <>
              talked in here by {clockLabel(beat.minute, startMin)} <b className="tag__was">{beat.before}</b>
              <i aria-hidden="true">→</i>
              <b key={beat.after} className={`tag__now${beat.after > beat.before ? ' up' : beat.after < beat.before ? ' down' : ''}`}>{beat.after}</b> · same seed, illustrative
            </>
          ) : (
            <>replaying the same night…</>
          )}
        </span>
      )}
    </span>
  )
}

/**
 * HUD room tag, positioned over the room's centre by RoomAnchor (inside the Canvas).
 * Closed: one inviting "Living room +" pill, shown while the pointer is over that room or near the tag (always on a
 * touch screen); a tap frames that room close up. Open: the selected room's controls, with
 * a way in to its close-up. In a close-up the tag rides over the room's back wall and leads with Back.
 * Also hosts the photo lightbox, which anything can open with openPreview(roomKind); the way in
 * is the photo pins on the map (PhotoPins).
 */
export function RoomTags() {
  const layout = useToy((s) => s.layout)
  const selected = useToy((s) => s.selectedRoomId)
  const active = useToy((s) => s.activeProp)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const selectRoom = useToy((s) => s.selectRoom)
  const closeUp = useToy((s) => s.closeUpRoomId)
  const closeUpRoom = useToy((s) => s.closeUpRoom)
  const clearRoom = useToy((s) => s.clearRoom)
  const props = useToy((s) => s.props)
  // while the host decorates, every place has its own tag (PlaceTags); this one only stays to hold a room's controls
  const placeTags = usePlaces((s) => s.tags)
  const ref = useRef<HTMLDivElement>(null)
  const veil = useRef<SVGPathElement>(null)
  const phone = useMedia(PHONE)

  const invite = layout.rooms.find((r) => r.kind === 'living') ?? [...layout.rooms].sort((a, b) => b.w * b.d - a.w * a.d)[0]
  const framed = closeUp ? layout.rooms.find((r) => r.id === closeUp) : undefined
  const room = framed ?? (selected ? layout.rooms.find((r) => r.id === selected) : invite)
  const show = phase === 'live' && !cinematic && !active && !!room
  const inside = !!framed
  const bare = useRoomBare(room?.id)
  // a close-up offers to push the room's centre pieces to its south wall when they fit there
  const pushable = inside && !!room && canPushBack(layout, room)
  const pushed = pushable && isPushed(layout, room.id)

  useLayoutEffect(() => {
    roomAnchor.el = show ? ref.current : null
    roomAnchor.point = show && room ? roomCenter(room) : null
    roomAnchor.flip = phone ? ROOM_BAND_PHONE : ROOM_BAND
    // in a close-up the tag rides just over the room's back wall, off the floor the viewer came to look at
    roomAnchor.height = inside && room ? closeUpTagHeight(room, homeAz(layout, innerWidth / innerHeight)) : 1.15
    return () => {
      roomAnchor.el = null
      roomAnchor.point = null
      roomAnchor.height = 1.15
    }
  }, [show, room, inside, layout, phone])

  // the scene writes the veil's hole round the framed room each frame (scene/roomVeil.ts)
  useLayoutEffect(() => {
    roomVeil.el = veil.current
    return () => {
      roomVeil.el = null
    }
  }, [])

  // Escape steps out of the close-up first (Hud's own Escape then puts a toy down or closes the room)
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const s = useToy.getState()
      if (e.key === 'Escape' && s.closeUpRoomId && !s.editing && !s.activeProp) s.closeUpRoom(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [])

  const veilEl = (
    <svg className="closeup-veil" aria-hidden="true">
      <path ref={veil} fillRule="evenodd" style={{ display: 'none' }} />
    </svg>
  )
  const count = room ? props.filter((p) => p.roomId === room.id).length : 0
  const open = !!selected || inside
  // the closed tag is an invitation, not news: it waits until the pointer comes to its room (always there on touch)
  const near = useNear(ref, NEAR, room?.id)
  if (!show || !room || (placeTags && !open)) return <>{veilEl}<PhotoPreview /></>

  return (
    <>
      {veilEl}
      <PhotoPreview />
      <div ref={ref} className={`tag-anchor${open ? '' : ' shy'}${near ? ' is-near' : ''}`} style={{ opacity: 0 }}>
      {open ? (
        <div className={`tag open${inside ? ' inside' : ''}`} data-testid="room-controls" key={room.id}>
          {inside && (
            <button className="tag__btn tag__back" onClick={() => closeUpRoom(null)} data-testid="room-back">
              <Back /> Back
            </button>
          )}
          <span className="tag__name">
            {bare && <span className="tag__bare" title="Nothing here yet" data-testid="room-bare" />}
            {room.name}
          </span>
          {!inside && (
            <button className="tag__btn" onClick={() => closeUpRoom(room.id)} data-testid="room-closeup">
              <Jump /> Look in
            </button>
          )}
          <LightControl roomId={room.id} />
          {pushable && (
            <button
              className={`tag__btn${pushed ? ' on' : ''}`}
              onClick={() => togglePushBack(room.id)}
              aria-pressed={pushed}
              aria-label={pushed ? 'Put it back' : 'Push it back'}
              data-testid={pushed ? 'room-put-back' : 'room-push-back'}
            >
              <Swap /> <span className="tag__pushlabel">{pushed ? 'Put it back' : 'Push it back'}</span>
            </button>
          )}
          {count > 0 && (
            <button className="tag__btn" onClick={() => clearRoom(room.id)} data-testid="room-clear">
              <Broom /> Clear {count}
            </button>
          )}
          {!inside && (
            <button className="tag__x" onClick={() => selectRoom(null)} aria-label="Close">
              <XIcon />
            </button>
          )}
        </div>
      ) : (
        <button className="tag" onClick={() => closeUpRoom(room.id)} data-testid="room-tag" key={room.id}>
          {bare && <span className="tag__bare" title="Nothing here yet" data-testid="room-bare" />}
          {room.name} <span className="tag__plus"><Plus /></span>
        </button>
      )}
      </div>
    </>
  )
}
