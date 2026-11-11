// The shopping list and its total for what is in the house: one derivation for the shop sheet and the setup sheet.
import { linesFor, type Line, type ShopState } from './catalog'

export function shoppingList(s: ShopState): { lines: Line[]; total: number } {
  const lines = linesFor(s)
  return { lines, total: lines.reduce((a, l) => a + l.cost, 0) }
}
