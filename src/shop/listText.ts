// The shopping list as plain text, for the shop sheet's "Copy list": one block per store, biggest spend first.
import { PRICES_CHECKED, about, dollars, type Line } from './catalog'

const sum = (ls: Line[]) => ls.reduce((a, l) => a + l.cost, 0)

/** "Hauntplan shopping list · about $212 of $400", then each store with its lines and links; lines whose key is in `have` are left out */
export function shopListText(lines: Line[], budget: number, have?: Set<string>): string {
  const left = lines.filter((l) => !have?.has(l.key))
  const stores = new Map<string, Line[]>()
  for (const l of left) stores.set(l.item.retailer, [...(stores.get(l.item.retailer) ?? []), l])
  const out = [`Hauntplan shopping list · ${about(sum(left))} of ${dollars(budget)}`]
  for (const [retailer, ls] of [...stores].sort((a, b) => sum(b[1]) - sum(a[1]))) {
    out.push('', `${retailer} · ${about(sum(ls))}`)
    for (const l of ls) out.push(`- ${l.item.name} x${l.packs} · ${dollars(l.cost)} · ${l.item.url}`)
  }
  out.push('', `Prices checked ${PRICES_CHECKED} · they change`)
  return out.join('\n')
}
