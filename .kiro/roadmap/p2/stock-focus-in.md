# stock-focus-in: opening the stock check from the keyboard puts the focus in it, and closing it hands it back to Shop
- **Why:** "Check stock" in the shop sheet closes the shop and opens the Stock check, so the button that had the focus disappears: the focus drops to the page (`document.activeElement` is `BODY`). A keyboard host is now nowhere: the next Tab starts again at the top of the page, and after Escape closes the sheet the focus is still on the page. The focus should land on the sheet's close button when it opens, and go back to the Shop tile in the rail when it closes, the way `jack-focus-back` did for Jack.
- **Size:** S · **After:** none · **Overlaps lane:** stock-none-priced (same file `src/ui/StockDashboard.tsx`, other lines; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `rail-shop`, focus `stock-open` and press Enter: the Stock check opens and `document.activeElement` is `BODY`; press Escape: the sheet closes and `document.activeElement` is still `BODY`. The rail trays and the Vibe readout, closed with Escape, keep the focus on their own button.
- **Read first:**
  - `src/ui/ShopList.tsx` lines 457-466 (read only): Check stock runs `setOpen(false)` (closes the shop) then `openStock(true)`.
  - `src/ui/StockDashboard.tsx` line 2: `import { useEffect } from 'react'`.
  - `src/ui/StockDashboard.tsx` lines 27-40, the sheet: `function StockSheet() {`, then its Escape listener in a `useEffect`, then line 40 `const over = summary.total > summary.budget`. The component mounts only while the sheet is open (`StockDashboard` returns `null` otherwise, lines 21-25), so a mount effect runs once per opening and its cleanup once per closing.
  - `src/ui/StockDashboard.tsx` line 48, the close button: `<button className="stock__close" onClick={() => setOpen(false)} aria-label="Close the stock check" data-testid="stock-close">`.
  - `src/ui/BuildRail.tsx` line 186 (read only, do not edit): the Shop tile is the button with `data-testid="rail-shop"`.
  - `src/index.css` line 102 (read only): `:focus-visible { outline: 2px solid var(--sun); outline-offset: 3px; }`, the gold ring a keyboard focus shows.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click rail-shop --eval "document.querySelector('[data-testid=stock-open]').focus()" --press Enter --focus stock-close --note "opened from the keyboard, the close button wears the gold focus ring" --only before`
- **Steps:**
1. `src/ui/StockDashboard.tsx`. Find:
```tsx
import { useEffect } from 'react'
```
Replace with:
```tsx
import { useEffect, useRef } from 'react'
```
2. `src/ui/StockDashboard.tsx`. Find:
```tsx
  const over = summary.total > summary.budget
```
Replace with:
```tsx
  // Check stock closes the shop sheet, so the button that opened this is gone: put the keyboard on the close button. When
  // the sheet closes and the focus fell to the page (it was inside), hand it to the Shop tile so the next Tab picks up there
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      const f = document.activeElement
      if (!f || f === document.body) document.querySelector<HTMLElement>('[data-testid="rail-shop"]')?.focus({ preventScroll: true })
    }
  }, [])

  const over = summary.total > summary.budget
```
3. `src/ui/StockDashboard.tsx`. Find:
```tsx
<button className="stock__close" onClick={() => setOpen(false)}
```
Replace with:
```tsx
<button ref={closeRef} className="stock__close" onClick={() => setOpen(false)}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag back --url "/?stage=plan" --wait 14000 --click rail-shop --eval "document.querySelector('[data-testid=stock-open]').focus()" --press Enter --press Escape --focus rail-shop --note "after Escape the Shop tile wears the gold ring"`
  - `node scripts/shots.mjs --tag mouse --url "/?stage=plan" --wait 14000 --click rail-shop --click stock-open --focus stock-close --same --note "opened with the mouse, no ring shows"`
  Open `docs/local/evidence/stock-focus-in/compare.png`: after, the × at the Stock check's top right has a 2 px gold ring; before, no ring. `compare-back.png`: after, the sheet is closed and the Shop tile (the purple bag in the rail) has the gold ring; before, no ring anywhere. `compare-mouse.png` (`--same`): no ring on the × on either side (focus moved after a mouse click does not show the ring).
- **Watch out:**
  - The effect's dependency list is `[]`: it must run once when the sheet opens and clean up once when it closes. Do not add `setOpen` or anything else to it.
  - The cleanup runs after the sheet has left the page, so the focus that was inside it is already on `document.body`; that is the test. If the host clicked another rail tile to close it, the focus is on that tile and is left alone.
  - In dev, React mounts the sheet twice on open (Strict Mode); the first cleanup sees the focus on the × (not the page) and does nothing, so the result is the same.
  - Put the new code after the Escape `useEffect` and before `const over`, inside `StockSheet`, not inside `StockDashboard`.
- **Do not touch:** `src/ui/BuildRail.tsx`, `src/ui/ShopList.tsx`, `src/ui/stockView.ts`, `src/ui/stock.css`, `src/index.css`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; or the after shot shows no ring on the ×.
- **Done when:** after Enter on `stock-open`, the focused element is `stock-close` with its gold ring, and after Escape it is `rail-shop`.
- **Report:** row id `stock-focus-in`; lane `lane/stock-focus-in`; commit hash; evidence `docs/local/evidence/stock-focus-in/` (compare.png, compare-back.png, compare-mouse.png); not verified: a screen reader's announcement on open.
