# shop-take-2: "Have it" ticks and what is left to buy
- **Why:** a host who already owns something ticks it off and sees what is still to buy.
- **Size:** M · **After:** shop-take-1 · **Overlaps lane:** `src/ui/ShopList.tsx` (2 lanes), `src/ui/shop.css` (1 lane)
- **Before anything else:** this task builds on shop-take-1. Run `ls src/shop/listText.ts` in your worktree.
  - If the file is missing, shop-take-1 is not merged into your branch yet.
  - Set the row to `blocked` with the note "waiting on shop-take-1" and stop. Edit nothing.
  - shop-take-1 is merged on main, so this is satisfied; the file exists.
- **Read first:**
  - `src/shop/listText.ts` (from shop-take-1, merged; it already takes `have`): `export function shopListText(lines: Line[], budget: number, have?: Set<string>): string`.
  - `src/party/db.ts`:
    - In `export interface PartyDb {`, find `pref(key: string): string | null` and `setPref(key: string, value: string): void`. Prefs are device-local in every adapter.
    - `export const partyDb` is the one instance.
  - `src/ui/icons.tsx`: find `export const Check = ({ size = 12, strokeWidth = 2, className }`.
  - `src/ui/ShopList.tsx`:
    - `import { OutArrow, X } from './icons'`;
    - `const GROUPS: Group[] = ['Inside', 'Yard', 'Scares', 'Games']`;
    - `function LineRow({ l, i, fresh, late, live }`. It has exactly one call site, `<LineRow` inside `GROUPS.map`; this was checked today with `grep -n "<LineRow" src/ui/*.tsx`;
    - the shop-take-1 block that starts `// "Copy list": the label says what happened for a moment, then goes back`;
    - `const inside = lines.some((l) => l.group === 'Inside')`;
    - the `shop__fine` paragraph, the `<SetupSheetButton />` under it (from setup-sheet) and the `shop__actions` div that holds the `shop-copy` button and the `stock-open` (Check stock) button; step 9 edits only the `<div className="shop__actions">` line and the first button, and leaves the `stock-open` button below it untouched.
  - `src/ui/shop.css`: `.shop__line { animation: ... }` and `.shop__line a { ... }`. The grid is on the `a`, not on the `li`. `.shop__copy:active` is the last rule after shop-take-1 (a `.shop__actions` rule sits just above it).
  - `docs/FEATURES.md`, section `## Shop sheet and budget chip`, the `- **Drive it:**` line.
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --url "/?stage=plan" --click rail-shop --eval "document.querySelector('[data-testid^=\"shop-have-\"]')?.click()" --only before`
- **Steps:**
  1. Run `ls src/shop/listText.ts`. If it does not exist, stop (see Before anything else).
  2. `src/ui/ShopList.tsx`. Find:
```tsx
import { OutArrow, X } from './icons'
```
Replace with:
```tsx
import { Check, OutArrow, X } from './icons'
import { partyDb } from '../party/db'
```
  3. `src/ui/ShopList.tsx`. Find:
```tsx
const GROUPS: Group[] = ['Inside', 'Yard', 'Scares', 'Games']
```
Replace with:
```tsx
const GROUPS: Group[] = ['Inside', 'Yard', 'Scares', 'Games']

/** the lines the host already owns, by product key, kept on this device (a bad saved value reads as none) */
const HAVE_PREF = 'shop-have'
const readHave = (): Set<string> => {
  try {
    const v: unknown = JSON.parse(partyDb.pref(HAVE_PREF) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}
```
  4. `src/ui/ShopList.tsx`. Find:
```tsx
function LineRow({ l, i, fresh, late, live }: { l: Line; i: number; fresh: boolean; late: boolean; live: boolean }) {
  const setHighlightProduct = useToy((s) => s.setHighlightProduct)
  return (
    <li
      className={`shop__line${fresh ? ' shop__line--fresh' : ''}${late ? ' shop__line--late' : ''}${live ? ' shop__line--live' : ''}`}
      style={cssVars({ '--i': i })}
      data-testid={`shop-line-${l.key}`}
      data-flip={l.key}
      onPointerEnter={() => setHighlightProduct(l.item.id)}
      onPointerLeave={() => setHighlightProduct(null)}
    >
      <a href={l.item.url} target="_blank" rel="noopener" data-testid={`shop-link-${l.key}`}>
```
Replace with:
```tsx
function LineRow({ l, i, fresh, late, live, had, onHave }: { l: Line; i: number; fresh: boolean; late: boolean; live: boolean; had: boolean; onHave: () => void }) {
  const setHighlightProduct = useToy((s) => s.setHighlightProduct)
  return (
    <li
      className={`shop__line${fresh ? ' shop__line--fresh' : ''}${late ? ' shop__line--late' : ''}${live ? ' shop__line--live' : ''}${had ? ' is-had' : ''}`}
      style={cssVars({ '--i': i })}
      data-testid={`shop-line-${l.key}`}
      data-flip={l.key}
      onPointerEnter={() => setHighlightProduct(l.item.id)}
      onPointerLeave={() => setHighlightProduct(null)}
    >
      <button className="shop__have" onClick={onHave} aria-pressed={had} aria-label="Have it" title="Have it" data-testid={`shop-have-${l.key}`} data-sfx="toggle">
        <Check size={12} strokeWidth={2.4} />
      </button>
      <a href={l.item.url} target="_blank" rel="noopener" data-testid={`shop-link-${l.key}`}>
```
  5. `src/ui/ShopList.tsx`. Find:
```tsx
                        live={!!l.serves && l.serves.events.some((id) => playing.split(' ').includes(id))}
                      />
```
Replace with:
```tsx
                        live={!!l.serves && l.serves.events.some((id) => playing.split(' ').includes(id))}
                        had={have.has(l.key)}
                        onHave={() => toggleHave(l.key)}
                      />
```
  6. `src/ui/ShopList.tsx`. Find:
```tsx
  // "Copy list": the label says what happened for a moment, then goes back
  const [copied, setCopied] = useState<'done' | 'fail' | null>(null)
```
Replace with:
```tsx
  // "Have it": ticked lines stay on this device and drop out of what is left to buy
  const [have, setHave] = useState<Set<string>>(readHave)
  const toggleHave = (key: string) => {
    const next = new Set(have)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setHave(next)
    partyDb.setPref(HAVE_PREF, JSON.stringify([...next]))
  }

  // "Copy list": the label says what happened for a moment, then goes back
  const [copied, setCopied] = useState<'done' | 'fail' | null>(null)
```
  7. `src/ui/ShopList.tsx`. Find:
```tsx
      await navigator.clipboard.writeText(shopListText(lines, budget))
```
Replace with:
```tsx
      await navigator.clipboard.writeText(shopListText(lines, budget, have))
```
  8. `src/ui/ShopList.tsx`. Find:
```tsx
  const inside = lines.some((l) => l.group === 'Inside')
```
Replace with:
```tsx
  const inside = lines.some((l) => l.group === 'Inside')
  const hasHad = lines.some((l) => have.has(l.key))
  const owned = lines.filter((l) => have.has(l.key)).reduce((a, l) => a + l.cost, 0)
```
  9. `src/ui/ShopList.tsx`. Find:
```tsx
        <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
        <SetupSheetButton />
        <div className="shop__actions">
          <button className="shop__copy" onClick={() => void copyList()} data-testid="shop-copy" data-sfx="copy">
            {copied === 'done' ? 'Copied' : copied === 'fail' ? 'Could not copy' : 'Copy list'}
          </button>
```
Replace with:
```tsx
        {hasHad && (
          <p className="shop__left" data-testid="shop-to-buy">
            {about(total - owned)} still to buy · {dollars(owned)} already have
          </p>
        )}
        <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
        <SetupSheetButton />
        <div className="shop__actions">
          <button className="shop__copy" onClick={() => void copyList()} data-testid="shop-copy" data-sfx="copy">
            {copied === 'done' ? 'Copied' : copied === 'fail' ? 'Could not copy' : hasHad ? "Copy what's left" : 'Copy list'}
          </button>
```
  10. `src/ui/shop.css`: append this at the very end of the file, after the `.shop__copy:active` rule:
```css

/* "Have it": a tick before the tag; a line the host already owns dims and its price is struck. Gold is the live state */
.shop__line { display: flex; align-items: center; gap: 2px; }
.shop__line > a { flex: 1; min-width: 0; }
.shop__have {
  flex: none; display: grid; place-items: center; width: 22px; height: 22px; padding: 0; border: 0; border-radius: 50%;
  background: var(--chip); color: transparent; cursor: pointer;
  transition: color var(--dur-quick) var(--ease-glide), background var(--dur-quick) var(--ease-glide), transform var(--dur-quick) var(--ease-glide);
}
.shop__have:hover { color: var(--peach-faint); }
.shop__have[aria-pressed="true"] { color: var(--sun); }
.shop__have:active { transform: scale(.92); }
.shop__line.is-had .shop__name, .shop__line.is-had .shop__detail, .shop__line.is-had .shop__retailer { color: var(--peach-faint); }
.shop__line.is-had .shop__cost { color: var(--peach-faint); text-decoration: line-through; }
.shop__line.is-had .shop__art { opacity: .55; }
.shop__left { margin: 6px 0 0; font-size: 12.5px; font-weight: 750; color: var(--peach); font-variant-numeric: tabular-nums; }
```
  11. `docs/FEATURES.md`, section `## Shop sheet and budget chip`, in the `- **Drive it:**` line. Find:
```
`shop-over` when over; `shop-close` or Escape.
```
Replace with:
```
`shop-over` when over; `shop-close` or Escape. `shop-have-<productId>` ticks a line the host already owns (kept on this device in `partyDb.pref('shop-have')`); then `shop-to-buy` shows what is still to buy. `shop-copy` copies the list as text ("Copied" for 2.6 s; "Copy what's left" once a line is ticked).
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag reload --only after --url "/?stage=plan" --click rail-shop --eval "document.querySelector('[data-testid^=\"shop-have-\"]')?.click()" --eval "location.reload()" --eval "new Promise((r) => setTimeout(r, 5000))" --eval "new Promise((r) => setTimeout(r, 6000))" --click rail-shop`
  - `node scripts/shots.mjs --tag text --only after --url "/?stage=plan" --click rail-shop --eval "document.querySelector('[data-testid^=\"shop-have-\"]')?.click()" --eval "(() => { navigator.clipboard.writeText = async (t) => { window.__copied = t }; return 0 })()" --click shop-copy --eval "(() => { const p = document.createElement('pre'); p.textContent = String(window.__copied); p.style.cssText = 'position:fixed;left:24px;top:24px;right:24px;z-index:9999;margin:0;padding:16px;background:#fff;color:#000;font:13px/1.4 monospace;white-space:pre-wrap'; document.body.append(p); return 0 })()"`

  Open `docs/local/evidence/shop-take-2/compare.png`:
  - After half: every line has a small round chip at its left. The first line's chip shows a gold tick, its name and price are dimmed, and its price is struck through.
  - After half: the foot shows "about $N still to buy · $M already have", and N is smaller than the `shop-total` amount above it.
  - After half: the button in the foot reads "Copy what's left".
  - Unchanged: the total, the meter and "$N left" show the same numbers as the before half.

  Open `after-reload.png`:
  - The first line is still ticked and dimmed after the reload.

  Open `after-text.png`:
  - The white text box does not contain the product name of the sheet's first line.
- **Watch out:**
  - Corrections to the old brief:
    - The dry run found `src/ui/ShopList.tsx` on main without shop-take-1. That is expected, because this row runs after shop-take-1. The new "Before anything else" check makes the stop explicit.
    - `LineRow` has only the one call site, so the new required props (`had`, `onHave`) compile once step 5 is done.
    - The shot ticks the first line, because the table's acceptance says "one line"; it is not the most expensive line.
    - `shop-to-buy` shows when a line in the current list is ticked, not when the saved set is non-empty. A saved key whose product has left the list should not show "$0 already have".
    - The pref is written in the click handler, not in an effect.
  - In the `reload` shot, `shots.mjs` may log `eval location.reload() failed: Execution context was destroyed`. That is expected; the next two evals wait for the app to boot again.
  - The new `useState(readHave)` must sit above `if (!shown) return null`, or `react/rules-of-hooks` fails the lint. Pass `readHave` itself (the lazy initialiser), not `readHave()`.
  - The tick button is a sibling placed before the `<a>`, inside the `<li>`. Never put it inside the `<a>`: a button inside a link is invalid HTML, and the click would open the retailer.
  - `ui/` may import `party/db` (views may import anything below them). Do not add anything to `src/party/db.ts`; `pref` and `setPref` already exist.
  - `JSON.parse` returns `any`. Keep the `const v: unknown` annotation and the type-guard filter, or the type-aware lint may flag unsafe use.
- **Do not touch:**
  - `src/party/db.ts`, `src/shop/catalog.ts` and `src/shop/listText.ts`;
  - in `ShopList.tsx`: `data-flip`, `shop-line-*`, `shop-link-*`, the FLIP and price-flight code, `shop-total` and the meter.
- **Stop and set the row to `blocked` if:**
  - `src/shop/listText.ts` does not exist on your branch (shop-take-1 is not merged);
  - the shop-take-1 `// "Copy list"` block or the `shop-copy` button is not in `ShopList.tsx`;
  - `pref` or `setPref` is missing from `PartyDb`;
  - or `grep -n "<LineRow" src/ui/*.tsx` shows more than one call site.
- **Done when:** ticking a line's `shop-have-*` dims it, `shop-to-buy` shows an amount smaller than `shop-total`, the tick survives a reload, and the copied text leaves that product out.
- **Report:**
  - row id: shop-take-2
  - lane: lane/shop-take-2
  - commit: <sha>
  - evidence: `docs/local/evidence/shop-take-2/` (`compare.png`, `after-reload.png`, `after-text.png`)
  - not verified: the phone sheet at 390x844; unticking; a ticked product that later leaves the list.
