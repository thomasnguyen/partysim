// The shop sheet's lines read against the hand-typed stock file, for today's date: the dashboard's rows and totals.
import { useMemo } from 'react'
import { useToy } from '../state/store'
import { STOCK } from '../shop/stock'
import { localDay, stockRows, stockSummary } from '../shop/stockCheck'
import { useShopLines } from './shopLines'

/** the rows and the foot's totals; "today" is read once per mount of the dashboard, not on every render */
export function useStockRows() {
  const { lines, total } = useShopLines()
  const budget = useToy((s) => s.budget)
  const today = useMemo(() => localDay(new Date()), [])
  const rows = useMemo(() => stockRows(lines, STOCK, today), [lines, today])
  const summary = useMemo(() => stockSummary(rows, total, budget), [rows, total, budget])
  return { rows, summary, today }
}
