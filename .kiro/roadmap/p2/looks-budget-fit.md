# looks-budget-fit: each look says if it fits the budget
- **Why:** the host picks a look knowing whether it fits their money.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/LooksTray.tsx`: the imports (`import { LOOKS, lookTotal, type LookId } from '../shop/looks'`, line 5), `const lookId = useToy((s) => s.lookId)` (line 65), and the price line `<span className="look__price">about ${totals[l.id].toLocaleString('en-US')}</span>` (line 95).
  - `src/shop/catalog.ts` (read only): `export const dollars = (n: number) => \`$${Math.round(n).toLocaleString('en-US')}\`` (line 354), and `add('reaper', 1)` (line 267), which means every look total includes the $249.99 reaper.
  - `src/shop/looks.ts` (read only): `lookTotal` (about line 455) rounds each total to the nearest $5.
  - `src/state/store.ts` (read only): `budget: 400,` and `setBudget: (dollars) => set({ budget: Math.max(0, Math.round(dollars)) }),`.
  - `src/ui/looks.css`: `.look__price { ... }` (line 74).
  - `src/ui/shop.css` (read only): `.shop__over b { color: var(--pumpkin); font-weight: 800; }`, the token this brief reuses.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click rail-looks --only before`
- **Steps:**
1. `src/ui/LooksTray.tsx`. Find:
```ts
import { LOOKS, lookTotal, type LookId } from '../shop/looks'
```
Replace with:
```ts
import { LOOKS, lookTotal, type LookId } from '../shop/looks'
import { dollars } from '../shop/catalog'
```
2. `src/ui/LooksTray.tsx`. Find:
```ts
  const lookId = useToy((s) => s.lookId)
```
Replace with:
```ts
  const lookId = useToy((s) => s.lookId)
  const budget = useToy((s) => s.budget)
```
3. `src/ui/LooksTray.tsx`. Find:
```tsx
                  <span className="look__price">about ${totals[l.id].toLocaleString('en-US')}</span>
```
Replace with:
```tsx
                  <span className="look__price">about ${totals[l.id].toLocaleString('en-US')}</span>
                  <span className={`look__fit${totals[l.id] > budget ? ' over' : ''}`} data-testid={`look-fit-${l.id}`} title="The look with the reaper, before game supplies">
                    {totals[l.id] > budget ? `${dollars(totals[l.id] - budget)} over your ${dollars(budget)}` : `fits your ${dollars(budget)}`}
                  </span>
```
4. `src/ui/looks.css`. Find:
```css
.look__price { display: inline-block; font-size: 12px; font-weight: 650; line-height: 16px; color: var(--peach-dim); font-variant-numeric: tabular-nums; }
```
Replace with:
```css
.look__price { display: inline-block; font-size: 12px; font-weight: 650; line-height: 16px; color: var(--peach-dim); font-variant-numeric: tabular-nums; }
/* against the host's budget: a quiet caption that fits, the overrun in pumpkin text like the shop sheet's (shop.css .shop__over b) */
.look__fit { display: block; font-size: 11.5px; font-weight: 700; line-height: 15px; color: var(--peach-dim); font-variant-numeric: tabular-nums; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.look__fit.over { color: var(--pumpkin); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs`, then the over-budget shot: `node scripts/shots.mjs --tag over --url "/?stage=plan" --eval "__toyStore.getState().setBudget(150)" --click rail-looks`. Open docs/local/evidence/looks-budget-fit/compare.png and check:
  - after: each of the three look cards has a new caption line under "about $N" ("fits your $400" or "$N over your $400").
  - after: no card text is cut off and no "…" shows on the new line.
  - unchanged: the look stills, names, one-line descriptions and the Clear button sit where they were.
  - In `compare-over.png`, after side: the captions read "$N over your $150" in pumpkin text. Because every look includes the reaper, all three will be over.
- **Watch out:**
  - Correction: the old title text "before game supplies and the reaper" was false. `lookTotal` → `totalFor` → `countsFor` always adds the reaper (`add('reaper', 1)`) and passes no events, so the total includes the reaper and excludes game supplies. Use the title given in step 3.
  - `lookTotal` rounds each total to the nearest $5, so the "over" amount is the rounded total minus the budget. It can differ from the shop sheet's exact sum by up to $2.50. This is intended: the card already says "about $N", and the caption uses the same rounded number. Do not switch to an unrounded total.
  - The `over` test is `totals[l.id] > budget`. A total equal to the budget "fits".
  - Pumpkin is allowed here as text only. Add no background or fill colour. `src/ui/` may import `src/shop/catalog.ts` (views import anything below).
- **Do not touch:** `src/shop/looks.ts`, `src/shop/catalog.ts`, `src/state/store.ts`, the `.look__price` rule and its landing animation.
- **Stop and set the row to `blocked` if:** the `look__price` span is not found after `grep -n "look__price" src/ui/LooksTray.tsx`; `dollars` is not exported from `src/shop/catalog.ts`; or the caption only fits by changing the card width.
- **Done when:** every look card shows a `look-fit-*` caption, and with budget 150 at least one reads "$N over your $150".
- **Report:** row id `looks-budget-fit`; lane `lane/looks-budget-fit`; commit hash; evidence `docs/local/evidence/looks-budget-fit/` (compare.png, compare-over.png); not verified: the phone layout of the looks tray (row cards).
