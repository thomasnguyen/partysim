// The room tag over the selected room (else the living room), the close-up's veil, and the mount for the photo lightbox.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { roomLight, useToy } from '../state/store'
import { roomAnchor } from './anchorBridge'
import { roomCenter } from '../layout/derive'
import { closeUpTagHeight, roomVeil } from '../scene/roomVeil'
import { homeAz } from '../trailer/framing'
import { Back, Broom, Jump, Lamp, Plus, X as XIcon } from './icons'
import { PhotoPreview } from './PhotoPreview'
import { useRoomBare } from './PlaceTags'
import { usePlaces } from '../state/placeDecor'
import './tags.css'

/**
 * HUD room tag, positioned over the room's centre by RoomAnchor (inside the Canvas).
 * Closed: one inviting "Living room +" pill; a tap frames that room close up. Open: the selected room's controls, with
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
  const toggleLight = useToy((s) => s.toggleRoomLight)
  const clearRoom = useToy((s) => s.clearRoom)
  const props = useToy((s) => s.props)
  const lit = closeUp ?? selected
  // while the host decorates, every place has its own tag (PlaceTags); this one only stays to hold a room's controls
  const placeTags = usePlaces((s) => s.tags)
  const light = useToy((s) => (lit ? roomLight(s, lit) : 'warm'))
  const ref = useRef<HTMLDivElement>(null)
  const veil = useRef<SVGPathElement>(null)

  const invite = layout.rooms.find((r) => r.kind === 'living') ?? [...layout.rooms].sort((a, b) => b.w * b.d - a.w * a.d)[0]
  const framed = closeUp ? layout.rooms.find((r) => r.id === closeUp) : undefined
  const room = framed ?? (selected ? layout.rooms.find((r) => r.id === selected) : invite)
  const show = phase === 'live' && !cinematic && !active && !!room
  const inside = !!framed
  const bare = useRoomBare(room?.id)

  useLayoutEffect(() => {
    roomAnchor.el = show ? ref.current : null
    roomAnchor.point = show && room ? roomCenter(room) : null
    // in a close-up the tag rides just over the room's back wall, off the floor the viewer came to look at
    roomAnchor.height = inside && room ? closeUpTagHeight(room, homeAz(layout, innerWidth / innerHeight)) : 1.15
    return () => {
      roomAnchor.el = null
      roomAnchor.point = null
      roomAnchor.height = 1.15
    }
  }, [show, room, inside, layout])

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
  if (!show || !room || (placeTags && !open)) return <>{veilEl}<PhotoPreview /></>

  return (
    <>
      {veilEl}
      <PhotoPreview />
      <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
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
          <button className={`tag__btn${light === 'warm' ? ' on' : ''}`} onClick={() => toggleLight(room.id)} data-testid="room-light">
            <Lamp on={light === 'warm'} /> {light === 'warm' ? 'Lights on' : 'Lights off'}
          </button>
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
