// The shopping list for what is in the toy right now, shared by the shop sheet (ShopList) and the budget chip (BudgetChip).
import { useMemo } from 'react'
import { useToy } from '../state/store'
import { shoppingList } from '../shop/shopList'

/** memoised on the six inputs it reads; the night's games bring their supplies, its fog rolls their machines */
export function useShopLines() {
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const layout = useToy((s) => s.layout)
  const lookId = useToy((s) => s.lookId)
  const events = useToy((s) => s.party.events)
  const cues = useToy((s) => s.party.cues)
  return useMemo(() => shoppingList({ props, yardProps, layout, lookId, events, cues }), [props, yardProps, layout, lookId, events, cues])
}
