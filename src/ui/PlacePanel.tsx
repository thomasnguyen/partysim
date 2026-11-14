// The place panel: what is in one room or yard, priced from the catalog, one more or one fewer of each thing, the
// place's subtotal, and one tap to dress it from a look (a second tap puts it back).
import { useEffect, useMemo, useState } from 'react'
import { useToy } from '../state/store'
import type { PropKind } from '../layout/types'
import { about, dollars, totalFor } from '../shop/catalog'
import { lookById } from '../shop/looks'
import { roomPlaceId, rowCount, type PlaceRow } from '../shop/places'
import { addOne, lookForDress, previewDress, removeOne, toggleDress, usePlaces } from '../state/placeDecor'
import { useShopByPlace } from './placeLines'
import { ShopPicture } from './shopArt'
import { Back, Minus, Plus, X } from './icons'
import { cssVars } from './cssVars'
import pumpkinPng from '../assets/icons/pumpkin.webp'
import candlesPng from '../assets/icons/candles.webp'
import ghostPng from '../assets/icons/ghost.webp'
import fogPng from '../assets/icons/fog.webp'
import './place.css'

/** the toys a place can take one more of from its panel; fog is a room's alone */
const ADD: { kind: PropKind; label: string; src: string; inside: boolean }[] = [
  { kind: 'pumpkin', label: 'Pumpkin', src: pumpkinPng, inside: false },
  { kind: 'candle', label: 'Candles', src: candlesPng, inside: false },
  { kind: 'ghost', label: 'Ghost', src: ghostPng, inside: false },
  { kind: 'fog', label: 'Fog', src: fogPng, inside: true },
]

/** the toy a row's product is, when one more can be placed by hand */
const kindOf = (r: PlaceRow): PropKind | null => {
  const m = /^prop:(pumpkin|candle|ghost)$/.exec(r.item.mapsTo)
  return m ? (m[1] as PropKind) : null
}

/** a fixed row's reason it has no buttons */
const fixedNote = (r: PlaceRow) => (r.item.mapsTo === 'reaper' ? '' : r.item.mapsTo === 'supply:fogfluid' ? 'for the fog here' : 'with the look')

function Row({ r, i, id }: { r: PlaceRow; i: number; id: string }) {
  const kind = kindOf(r)
  const fog = r.item.mapsTo === 'prop:fog'
  const removable = r.props.length > 0 || r.yard.length > 0
  return (
    <li className="place__row" style={cssVars({ '--i': i })} data-testid={`place-row-${r.key}`}>
      <span className="place__art">
        <ShopPicture to={r.item.mapsTo} />
      </span>
      <span className="place__what">
        <b>{rowCount(r)}</b>
        <small>{removable || kind || !fixedNote(r) ? r.item.name : `${fixedNote(r)} · ${r.item.name}`}</small>
      </span>
      <span className="place__cost" key={r.dollars}>
        {dollars(r.dollars)}
      </span>
      {(removable || kind) && (
        <span className="place__step">
          <button
            className="place__btn"
            disabled={!removable}
            onClick={() => removeOne(r.props.map((p) => p.id), r.yard, fog)}
            aria-label={`One fewer: ${r.item.noun[0]}`}
            data-testid={`place-less-${r.key}`}
            data-sfx="remove"
          >
            <Minus />
          </button>
          <button
            className="place__btn"
            disabled={!kind}
            onClick={() => kind && addOne(id, kind)}
            aria-label={`One more: ${r.item.noun[0]}`}
            data-testid={`place-more-${r.key}`}
          >
            <Plus />
          </button>
        </span>
      )}
    </li>
  )
}

/**
 * A glass side panel for the place in view: the room in close-up, or the yard whose tag was tapped. Right of the
 * stage under the Vibe readout; beside the shop sheet when that is open, so a change shows on the list at once.
 */
export function PlacePanel() {
  const closeUp = useToy((s) => s.closeUpRoomId)
  const open = usePlaces((s) => s.open)
  const setOpen = usePlaces((s) => s.setOpen)
  const closeUpRoom = useToy((s) => s.closeUpRoom)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const editing = useToy((s) => s.editing)
  const held = useToy((s) => s.activeProp)
  const shopOpen = useToy((s) => s.shopOpen)
  const id = closeUp ? roomPlaceId(closeUp) : open
  const dressedWith = usePlaces((s) => (id ? s.dressed[id] : undefined))
  const byPlace = useShopByPlace()
  const group = byPlace.groups.find((g) => g.id === id)

  // the look a tap dresses with, and what it would add to the whole list (packs shared with other places included)
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const layout = useToy((s) => s.layout)
  const lookId = useToy((s) => s.lookId)
  const budget = useToy((s) => s.budget)
  const events = useToy((s) => s.party.events)
  const offer = useMemo(() => {
    if (!id || dressedWith) return null
    void budget
    const look = lookForDress()
    const r = previewDress(id, look)
    if (!r) return null
    const s = useToy.getState()
    const others = byPlace.groups.find((g) => g.id === id)
    const gone = new Set(others?.rows.flatMap((x) => x.props.map((p) => p.id)) ?? [])
    const goneYard = new Set(others?.rows.flatMap((x) => x.yard) ?? [])
    const next = { props: [...props.filter((p) => !gone.has(p.id)), ...r.props], yardProps: [...yardProps.filter((y) => !goneYard.has(y.id)), ...r.yardProps], layout, lookId, events, cues: s.party.cues }
    const delta = Math.round(totalFor(next)) - Math.round(totalFor({ props: s.props, yardProps: s.yardProps, layout, lookId, events, cues: s.party.cues }))
    return { look, name: lookById(look)?.name ?? '', count: r.props.length + r.yardProps.length, delta }
  }, [id, dressedWith, props, yardProps, layout, lookId, events, budget, byPlace])

  // Escape closes a yard's panel (a room's close-up has its own Escape in RoomTags)
  useEffect(() => {
    if (!open || closeUp) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !useToy.getState().activeProp) setOpen(null)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, closeUp, setOpen])

  // a "no room left" note after a + that found no free floor
  const [full, setFull] = useState<string | null>(null)
  useEffect(() => {
    if (!full) return
    const t = setTimeout(() => setFull(null), 2200)
    return () => clearTimeout(t)
  }, [full])

  if (!id || !group || phase !== 'live' || cinematic || editing || held) return null
  const place = group.place
  const inside = !!place?.room
  const bare = group.rows.length === 0
  const more = (kind: PropKind) => {
    if (!addOne(id, kind)) setFull(inside ? 'No free floor left in here' : 'No clear lawn left out here')
  }
  return (
    <aside className={`place${shopOpen ? ' place--beside' : ''}`} aria-label={`Decor in the ${group.name.toLowerCase()}`} data-testid="place-panel" data-place={id} key={id}>
      <div className="place__head">
        <span className="place__name">{group.name}</span>
        <span className="place__sub" data-testid="place-subtotal">
          {bare ? 'Nothing here yet' : about(group.dollars)}
        </span>
        <button className="place__x" onClick={() => (closeUp ? closeUpRoom(null) : setOpen(null))} aria-label="Close" data-testid="place-close">
          <X />
        </button>
      </div>
      {bare ? (
        <p className="place__empty" data-testid="place-empty">
          <i aria-hidden="true" /> Bare. Dress it in one tap, or add a toy.
        </p>
      ) : (
        <ul className="place__rows">
          {group.rows.map((r, i) => (
            <Row key={r.key} r={r} i={i} id={id} />
          ))}
        </ul>
      )}
      <div className="place__add">
        <span className="place__label">{full ?? 'Add'}</span>
        {ADD.filter((t) => inside || !t.inside).map((t) => (
          <button key={t.kind} className="place__toy" onClick={() => more(t.kind)} title={`Add a ${t.label.toLowerCase()}`} aria-label={`Add a ${t.label.toLowerCase()}`} data-testid={`place-add-${t.kind}`}>
            <img src={t.src} alt="" draggable={false} />
          </button>
        ))}
      </div>
      {dressedWith ? (
        <button className="place__dress on" onClick={() => toggleDress(id)} aria-pressed="true" data-testid="place-dress">
          <Back /> Put back what was here
        </button>
      ) : (
        offer &&
        offer.count > 0 && (
          <button className="place__dress" onClick={() => toggleDress(id)} aria-pressed="false" data-testid="place-dress">
            <span>
              Dress it: <b>{offer.name}</b>
            </span>
            <small>{offer.delta > 0 ? `+${dollars(offer.delta)}` : offer.delta < 0 ? `−${dollars(-offer.delta)}` : 'no change'}</small>
          </button>
        )
      )}
    </aside>
  )
}
