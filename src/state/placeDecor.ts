// Decorating one place at a time: which place's panel is open, whether every place shows its tag, dressing a room or a
// yard from a look (a second tap puts back what was there), and one more or one fewer of a thing in a place.
// The places and the list by place are src/shop/places.ts; whole-house looks are lookActions.ts.
// Imported for its side effect: forgets every place's undo when the house changes or a whole look is applied.
import { create } from 'zustand'
import { siteOf } from '../layout/derive'
import type { PlacedProp, PlacedYardProp, PropKind } from '../layout/types'
import { LOOKS, dressPlace, freeSpot, lookById, lookTotal, type LookId } from '../shop/looks'
import { placeAt, placesOf, type Place } from '../shop/places'
import { useToy } from './store'

/** the bought yard things a dressing may put out or take back; the speaker and the second table are the host's own */
const DECOR_YARD = new Set<PlacedYardProp['kind']>(['pathlights', 'fogmachine'])

interface PlaceState {
  /** the yard place whose panel is open (a room's opens with its close-up) */
  open: string | null
  /** every place shows its tag (the Decor or Looks tray is open) */
  tags: boolean
  /** places dressed by a tap, with the look used; a second tap undoes */
  dressed: Record<string, LookId>
  setOpen: (id: string | null) => void
  setTags: (on: boolean) => void
}

export const usePlaces = create<PlaceState>((set) => ({
  open: null,
  tags: false,
  dressed: {},
  setOpen: (open) => set({ open }),
  setTags: (tags) => set({ tags }),
}))

/** what each dressed place had before, so the second tap can put it back */
const before = new Map<string, { props: PlacedProp[]; yardProps: PlacedYardProp[] }>()

const yardMid = (y: PlacedYardProp): [number, number] => {
  const half = y.kind === 'pathlights' ? (y.length ?? 6) / 2 : 0
  return [y.x + Math.sin(y.yaw) * half, y.y + Math.cos(y.yaw) * half]
}

/** the place a placed thing is in */
const inPlace = (id: string) => {
  const { layout } = useToy.getState()
  return {
    prop: (p: PlacedProp) => placeAt(layout, p.x, p.y) === id,
    yard: (y: PlacedYardProp) => DECOR_YARD.has(y.kind) && placeAt(layout, ...yardMid(y)) === id,
  }
}

const placeById = (id: string): Place | undefined => {
  const s = useToy.getState()
  return placesOf(s.layout).find((p) => p.id === id)
}

/** everything standing outside `id` that a yard toy must not land on: the other toys, the yard things, the reaper */
const takenOutside = (id: string): [number, number][] => {
  const s = useToy.getState()
  const at = inPlace(id)
  return [
    ...s.props.filter((p) => !at.prop(p)).map((p): [number, number] => [p.x, p.y]),
    ...s.yardProps.map((y): [number, number] => [y.x, y.y]),
    [s.party.attraction.x, s.party.attraction.y],
  ]
}

/**
 * The look a place is dressed from: the one applied to the house, else the fullest look whose whole-house price
 * fits the budget, else the cheapest.
 */
export function lookForDress(): LookId {
  const s = useToy.getState()
  if (s.lookId) return s.lookId
  const site = siteOf(s.layout)
  const priced = LOOKS.map((l) => ({ id: l.id, total: lookTotal(l.build(s.layout, site), s.layout, l.id) })).sort((a, b) => a.total - b.total)
  const fits = priced.filter((l) => l.total <= s.budget)
  return (fits[fits.length - 1] ?? priced[0]).id
}

/** what dressing `id` from `look` would put there (nothing is changed) */
export function previewDress(id: string, look: LookId) {
  const s = useToy.getState()
  const place = placeById(id)
  if (!place) return null
  return dressPlace(s.layout, siteOf(s.layout), look, place.room ?? place.court ?? place.side ?? 'back', s.decorLevel, takenOutside(id), s.yardProps)
}

/** dress one place from a look: its toys (and, in a yard, its path lights and fog machine) are swapped for the look's */
function dressPlaceNow(id: string, look: LookId = lookForDress()) {
  const r = previewDress(id, look)
  if (!r || !lookById(look)) return
  const s = useToy.getState()
  const at = inPlace(id)
  if (!before.has(id)) before.set(id, { props: s.props.filter(at.prop), yardProps: s.yardProps.filter(at.yard) })
  const stamp = Date.now().toString(36)
  // fresh ids, so the toys play their drop-and-squash landing
  const props = r.props.map((p, i) => ({ ...p, id: `${id}-${p.id}-${stamp}-${i}` }))
  const yardProps = r.yardProps.map((y, i) => ({ ...y, id: `${id}-${y.id}-${stamp}-${i}` }))
  // the house keeps its look: dressing a place from the look is not a hand edit of it
  useToy.setState({
    props: [...s.props.filter((p) => !at.prop(p)), ...props],
    yardProps: [...s.yardProps.filter((y) => !at.yard(y)), ...yardProps],
    activeProp: null,
    lastPlacedId: null,
  })
  usePlaces.setState((p) => ({ dressed: { ...p.dressed, [id]: look } }))
}

/** put back what the place had before it was dressed */
function undressPlace(id: string) {
  const b = before.get(id)
  before.delete(id)
  usePlaces.setState((p) => {
    const dressed = { ...p.dressed }
    delete dressed[id]
    return { dressed }
  })
  if (!b) return
  const s = useToy.getState()
  const at = inPlace(id)
  useToy.setState({ props: [...s.props.filter((p) => !at.prop(p)), ...b.props], yardProps: [...s.yardProps.filter((y) => !at.yard(y)), ...b.yardProps] })
}

/** the place panel's one button: dress, or undo the dressing */
export function toggleDress(id: string) {
  if (usePlaces.getState().dressed[id]) undressPlace(id)
  else dressPlaceNow(id)
}

/** one more toy of `kind` in the place, on free floor or clear lawn; false when there is no room left */
export function addOne(id: string, kind: PropKind): boolean {
  const s = useToy.getState()
  const place = placeById(id)
  if (!place) return false
  const at = inPlace(id)
  const here = s.props.filter(at.prop).map((p): [number, number] => [p.x, p.y])
  const where = place.room ?? place.court ?? place.side ?? 'back'
  const spot = freeSpot(s.layout, siteOf(s.layout), kind, where, s.decorLevel, place.room ? here : [...here, ...takenOutside(id)], s.yardProps)
  if (!spot) return false
  const prop: PlacedProp = { id: `${id}-${kind}-${Date.now().toString(36)}`, kind, roomId: spot.roomId, x: +spot.at[0].toFixed(2), y: +spot.at[1].toFixed(2), seed: Math.random() }
  // a hand edit, like a toy dropped from the tray: the house no longer wears the look exactly
  useToy.setState({ props: [...s.props, prop], lastPlacedId: prop.id, lookId: null })
  return true
}

/** one fewer: the newest toy of that product here, or one bought yard thing; a foggy room loses all its fog */
export function removeOne(propIds: string[], yardIds: string[], fog = false) {
  const s = useToy.getState()
  if (fog && propIds.length) {
    const ids = new Set(propIds)
    useToy.setState({ props: s.props.filter((p) => !ids.has(p.id)), lookId: null })
    return
  }
  const last = propIds[propIds.length - 1]
  if (last) s.removeProp(last)
  else if (yardIds.length) s.removeYardProp(yardIds[yardIds.length - 1])
}

// a new house, or a whole look applied over everything, forgets every place's undo
useToy.subscribe((s, p) => {
  if ((s.layout !== p.layout && s.layout.id !== p.layout.id) || (s.lookId !== p.lookId && s.lookId !== null)) {
    before.clear()
    usePlaces.setState({ dressed: {}, open: null })
  }
})
