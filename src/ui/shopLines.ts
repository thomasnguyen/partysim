// The shopping list for what is in the toy right now, shared by the shop sheet (ShopList) and the budget chip (BudgetChip).
import { useMemo } from 'react'
import { useToy } from '../state/store'
import { linesFor } from '../shop/catalog'

/** memoised on the five inputs it reads; the night's games bring their supplies */
export function useShopLines() {
  const props = useToy((s) => s.props)
  const yardProps = useToy((s) => s.yardProps)
  const layout = useToy((s) => s.layout)
  const lookId = useToy((s) => s.lookId)
  const events = useToy((s) => s.party.events)
  return useMemo(() => {
    const lines = linesFor({ props, yardProps, layout, lookId, events })
    return { lines, total: lines.reduce((a, l) => a + l.cost, 0) }
  }, [props, yardProps, layout, lookId, events])
}
