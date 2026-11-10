// The room tag over the selected room (else the living room), and the mount for the photo lightbox.
import { useLayoutEffect, useRef } from 'react'
import { roomLight, useToy } from '../state/store'
import { roomAnchor } from './anchorBridge'
import { roomCenter } from '../layout/derive'
import { Broom, Lamp, Plus, X as XIcon } from './icons'
import { PhotoPreview } from './PhotoPreview'
import './tags.css'

/**
 * HUD room tag, positioned over the room's centre by RoomAnchor (inside the Canvas).
 * Closed: one inviting "Living room +" pill. Open: the selected room's controls.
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
  const toggleLight = useToy((s) => s.toggleRoomLight)
  const clearRoom = useToy((s) => s.clearRoom)
  const props = useToy((s) => s.props)
  const light = useToy((s) => (selected ? roomLight(s, selected) : 'warm'))
  const ref = useRef<HTMLDivElement>(null)

  const invite = layout.rooms.find((r) => r.kind === 'living') ?? [...layout.rooms].sort((a, b) => b.w * b.d - a.w * a.d)[0]
  const room = selected ? layout.rooms.find((r) => r.id === selected) : invite
  const show = phase === 'live' && !cinematic && !active && !!room

  useLayoutEffect(() => {
    roomAnchor.el = show ? ref.current : null
    roomAnchor.point = show && room ? roomCenter(room) : null
    return () => {
      roomAnchor.el = null
      roomAnchor.point = null
    }
  }, [show, room])

  if (!show || !room) return <PhotoPreview />
  const count = props.filter((p) => p.roomId === room.id).length
  const open = !!selected

  return (
    <>
      <PhotoPreview />
      <div ref={ref} className="tag-anchor" style={{ opacity: 0 }}>
      {open ? (
        <div className="tag open" data-testid="room-controls" key={room.id}>
          <span className="tag__name">{room.name}</span>
          <button className={`tag__btn${light === 'warm' ? ' on' : ''}`} onClick={() => toggleLight(room.id)} data-testid="room-light">
            <Lamp on={light === 'warm'} /> {light === 'warm' ? 'Lights on' : 'Lights off'}
          </button>
          {count > 0 && (
            <button className="tag__btn" onClick={() => clearRoom(room.id)} data-testid="room-clear">
              <Broom /> Clear {count}
            </button>
          )}
          <button className="tag__x" onClick={() => selectRoom(null)} aria-label="Close">
            <XIcon />
          </button>
        </div>
      ) : (
        <button className="tag" onClick={() => selectRoom(room.id)} data-testid="room-tag" key={room.id}>
          {room.name} <span className="tag__plus"><Plus /></span>
        </button>
      )}
      </div>
    </>
  )
}
