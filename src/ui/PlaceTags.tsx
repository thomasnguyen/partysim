// A tag over every room and both yards while the host is decorating (the Decor or Looks tray open): the place's name
// and what is in it, or a hollow ring when nothing is. A room's tag frames it close up with its panel; a yard's opens its panel.
import { useLayoutEffect, useRef } from 'react'
import { useToy } from '../state/store'
import { roomPlaceId, type PlaceGroup } from '../shop/places'
import { dollars } from '../shop/catalog'
import { usePlaces } from '../state/placeDecor'
import { useScareBox } from '../state/scareActions'
import { registerAnchor, type Anchor } from './anchorBridge'
import { useShopByPlace } from './placeLines'
import { PHONE, useMedia } from './media'
import './tags.css'
import './place.css'

/** one anchor per place id, kept across renders so the frame loop holds a stable object */
const anchors = new Map<string, Anchor>()
const anchorOf = (id: string) => {
  let a = anchors.get(id)
  if (!a) anchors.set(id, (a = { el: null, point: null, height: 1.15, under: true }))
  return a
}

function PlaceTag({ g, open, onTap }: { g: PlaceGroup; open: boolean; onTap: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const x = g.place?.point[0] ?? 0
  const y = g.place?.point[1] ?? 0
  const yard = !!g.place?.side
  useLayoutEffect(() => {
    const a = anchorOf(g.id)
    const off = registerAnchor(a)
    a.el = ref.current
    a.point = [x, y]
    // yard tags stand a little higher, clear of the fence, tables and guests
    a.height = yard ? 1.6 : 1.15
    return () => {
      a.el = null
      a.point = null
      off()
    }
  }, [g.id, x, y, yard])
  const bare = g.rows.length === 0
  return (
    <div ref={ref} className="tag-anchor tag-anchor--place" style={{ opacity: 0 }}>
      <button
        className={`tag tag--place${open ? ' open' : ''}${bare ? ' is-bare' : ''}`}
        onClick={onTap}
        aria-pressed={open}
        title={bare ? 'Nothing here yet' : undefined}
        data-testid={`place-tag-${g.id.replace(':', '-')}`}
      >
        {bare && <span className="tag__bare" aria-label="Nothing here yet" />}
        {g.name}
        {!bare && <small>{dollars(g.dollars)}</small>}
      </button>
    </div>
  )
}

/** mounted beside RoomTags in the HUD */
export function PlaceTags() {
  const tags = usePlaces((s) => s.tags)
  const open = usePlaces((s) => s.open)
  const setOpen = usePlaces((s) => s.setOpen)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const heldToy = useToy((s) => s.activeProp)
  // a scare in hand needs the floor clear to aim at, the same as a toy
  const heldScare = useScareBox((s) => s.held)
  const held = heldToy || heldScare
  const closeUp = useToy((s) => s.closeUpRoomId)
  const closeUpRoom = useToy((s) => s.closeUpRoom)
  const { groups } = useShopByPlace()
  // a phone's house is too small for a tag on every room: there the yards keep theirs and a room is one tap on its floor
  const phone = useMedia(PHONE)
  if (phase !== 'live' || cinematic || editing || held || closeUp) return null
  // decorating: every place; otherwise only the yard whose panel is open, so the panel keeps its place in the scene
  const shown = groups.filter((g) => g.place && (tags || g.id === open) && !(phone && g.place.room))
  return (
    <>
      {shown.map((g) => (
        <PlaceTag
          key={g.id}
          g={g}
          open={g.id === open}
          onTap={() => {
            const room = g.place?.room
            if (room) {
              setOpen(null)
              closeUpRoom(room.id)
            } else setOpen(open === g.id ? null : g.id)
          }}
        />
      ))}
    </>
  )
}

/** is this room bare (nothing on the list stands in it)? For the room tag's own hollow ring. */
export const useRoomBare = (roomId: string | undefined) => {
  const { groups } = useShopByPlace()
  return !!roomId && (groups.find((g) => g.id === roomPlaceId(roomId))?.rows.length ?? 0) === 0
}
