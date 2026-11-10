# shop-take-1: a "Copy list" button on the shop sheet
- **Why:** one tap gives the host the shopping list as text, grouped by store, ready to paste into a chat.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/ShopList.tsx` (2 lanes), `src/ui/shop.css` (1 lane): added lines only
- **Read first:**
  - `src/shop/catalog.ts`:
    - Find `export interface Line {`. It has `key`, `group`, `item: Product`, `qty`, `packs` and `cost`.
    - Find `export interface Product {`. It has `name`, `retailer` and `url`.
    - Find `export const about = (dollars: number) =>` and `export const dollars = (n: number) =>`. `about` already prints the word "about".
    - Find `export const PRICES_CHECKED = 'Nov 7–8, 2026'`.
  - `src/ui/ShopList.tsx`:
    - The catalog import line is `import { PRICES_CHECKED, about, dollars, lineDetail, type Group, type Line } from '../shop/catalog'`.
    - In `export function ShopList()`, `budget` already exists (`const budget = useToy((s) => s.budget)`), and so does `lines` (`const { lines, total } = useShopLines()`).
    - Find the effect after `// scroll to the focused product line when a prop is clicked`, then `if (!shown) return null`.
    - Find `<p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>` inside ``<div className={`shop__foot${over ? ' over' : ''}`}>``.
  - `src/ui/shop.css`: the end of the file. The `@media (prefers-reduced-motion: reduce)` block is last.
  - `src/audio/sfx.ts`: `data-sfx="copy"` is a valid value there.
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --url "/?stage=plan" --click rail-shop --eval "(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; return 0 })()" --click shop-copy --only before`
- **Steps:**
  1. Create `src/shop/listText.ts` with exactly:
```ts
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
```
  2. `src/ui/ShopList.tsx`. Find:
```tsx
import { useShopLines } from './shopLines'
```
Replace with:
```tsx
import { useShopLines } from './shopLines'
import { shopListText } from '../shop/listText'
```
  3. `src/ui/ShopList.tsx`. Find:
```tsx
  if (!shown) return null
  const shownTotal = held ?? total
```
Replace with:
```tsx
  // "Copy list": the label says what happened for a moment, then goes back
  const [copied, setCopied] = useState<'done' | 'fail' | null>(null)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(null), 2600)
    return () => clearTimeout(t)
  }, [copied])
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(shopListText(lines, budget))
      setCopied('done')
    } catch {
      setCopied('fail')
    }
  }

  if (!shown) return null
  const shownTotal = held ?? total
```
  4. `src/ui/ShopList.tsx`. Find:
```tsx
        <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
```
Replace with:
```tsx
        <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
        <button className="shop__copy" onClick={() => void copyList()} data-testid="shop-copy" data-sfx="copy">
          {copied === 'done' ? 'Copied' : copied === 'fail' ? 'Could not copy' : 'Copy list'}
        </button>
```
  5. `src/ui/shop.css`: append this at the very end of the file, after the last `}`:
```css

/* "Copy list": the list as text for a group chat; a chip, never a second orange */
.shop__copy {
  display: inline-flex; align-items: center; margin: 10px 0 0; padding: 7px 14px; border: 0; border-radius: 999px;
  background: var(--chip); color: var(--peach); font: inherit; font-size: 13px; font-weight: 800; cursor: pointer;
  transition: background var(--dur-quick) var(--ease-glide), transform var(--dur-quick) var(--ease-glide);
}
.shop__copy:hover { background: var(--chip-hover); }
.shop__copy:active { transform: scale(.97); }
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag text --only after --url "/?stage=plan" --click rail-shop --eval "(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; return 0 })()" --click shop-copy --eval "(() => { const p = document.createElement('pre'); p.textContent = String(window.__copied); p.style.cssText = 'position:fixed;left:24px;top:24px;right:24px;z-index:9999;margin:0;padding:16px;background:#fff;color:#000;font:13px/1.4 monospace;white-space:pre-wrap'; document.body.append(p); return 0 })()"`

  Open `docs/local/evidence/shop-take-1/compare.png`:
  - After half: at the foot of the "What to buy" sheet, under "Prices checked ... · they change", a peach-on-chip pill reads "Copied".
  - Unchanged: the lines, the total ("about $N of $N budget"), the meter and "$N left" look the same as before.

  Open `after-text.png`:
  - A white box whose first line starts "Hauntplan shopping list · about $".
  - Below it come a blank line, then a store heading like "<Retailer> · about $N", then lines that start with "- " and end with an https link.
- **Watch out:**
  - Corrections to the old brief:
    - The line cost uses `dollars(cost)`, not `about(cost)`, so the word "about" appears only on the totals, not on every line.
    - The clipboard text is not saved as `list.txt`. `shots.mjs` cannot read the clipboard, so the `text` shot (`after-text.png`) shows it instead.
  - The new `useState` and `useEffect` must sit above `if (!shown) return null`, or `react/rules-of-hooks` fails the lint.
  - Write `onClick={() => void copyList()}`. The `void` is required by `typescript/no-misused-promises`. Do not pass `copyList` directly.
  - The shots stub `navigator.clipboard.writeText` because headless Chrome may refuse clipboard writes. Do not add any stub or fallback to the app code.
  - Knip will not flag `shopListText`, because `ShopList.tsx` uses it. Its third parameter `have` is unused for now on purpose; shop-take-2 uses it.
- **Do not touch:**
  - `src/shop/catalog.ts`;
  - in `ShopList.tsx`: every existing `<a>`, `data-flip`, `shop-line-*` and `shop-link-*`, and the FLIP and price-flight code;
  - `docs/FEATURES.md` (shop-take-2 adds the ids).
- **Stop and set the row to `blocked` if:**
  - `about`, `dollars`, `PRICES_CHECKED` or `Line` is not exported from `src/shop/catalog.ts`;
  - the find texts are not in `ShopList.tsx`, even after `grep -n "shop__fine\|if (!shown) return null" src/ui/ShopList.tsx`;
  - or the change seems to need a new package.
- **Done when:** clicking `shop-copy` shows "Copied", and the copied text starts with "Hauntplan shopping list" and has a retailer heading with a subtotal.
- **Report:**
  - row id: shop-take-1
  - lane: lane/shop-take-1
  - commit: <sha>
  - evidence: `docs/local/evidence/shop-take-1/` (`compare.png`, `after-text.png`)
  - not verified: a real clipboard write (the shots stub it); the "Could not copy" label; the phone sheet.
