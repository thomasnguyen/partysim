// The shopping list split by place (shop/places.ts), shared by the place panel and the shop sheet's "By place" view.
import { useMemo } from 'react'
import { useToy } from '../state/store'
import { shopByPlace } from '../shop/places'
import { useShopLines } from './shopLines'

/** memoised on the same inputs as the flat list, plus where the reaper stands */
export function useShopByPlace() {
  const { lines } = useShopLines()
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const layout = useToy((s) => s.layout)
  const lookId = useToy((s) => s.lookId)
  const events = useToy((s) => s.party.events)
  const cues = useToy((s) => s.party.cues)
  const ax = useToy((s) => s.party.attraction.x)
  const ay = useToy((s) => s.party.attraction.y)
  return useMemo(() => shopByPlace({ props, yardProps, layout, lookId, events, cues }, [ax, ay], lines), [props, yardProps, layout, lookId, events, cues, ax, ay, lines])
}
