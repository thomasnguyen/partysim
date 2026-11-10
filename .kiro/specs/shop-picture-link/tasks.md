# Tasks: Shop–prop link

## 1. Store fields for highlight and focus ✅

Add to `ToyState` in `src/state/store.ts`:

- `highlightProductId: string | null` — the product id whose props glow (shop line hover)
- `focusProductId: string | null` — the product id to scroll to when the sheet opens (prop click)
- `setHighlightProduct(id: string | null): void`
- `setFocusProduct(id: string | null): void`

Initial values: `null`. No persistence.

_Requirements: WHEN the host hovers a shop line / clicks a prop, THE SYSTEM SHALL track the product._

## 2. Shop line hover sets highlight ✅

In `src/ui/ShopList.tsx`:

- Import `useToy` and the setter.
- In `LineRow`, add `onPointerEnter` and `onPointerLeave` to the `<li>`:
  - Enter: `setHighlightProduct(l.item.id)`
  - Leave: `setHighlightProduct(null)`

_Requirements: WHEN the host hovers a shop line, THE SYSTEM SHALL highlight its props._

## 3. Prop click opens and focuses the shop sheet ✅

In `src/scene/props/PropsLayer.tsx`:

- Import `CATALOG` and `MapsTo`.
- In `Placed`, add an `onClick` handler to the `<group>`:
  1. Compute `mapsTo = \`prop:${prop.kind}\``.
  2. Find the product: `CATALOG.find(p => p.mapsTo === mapsTo)`.
  3. If found, call `setShopOpen(true)` and `setFocusProduct(product.id)`.
- The handler uses R3F's `onClick` on the group. The group needs `raycast` to be hit (already true for child meshes).

Test id on the clickable: not needed (props are visual, not automation targets).

_Requirements: WHEN the host clicks a placed prop, THE SYSTEM SHALL open the shop sheet scrolled to its line._

## 4. Shop sheet scrolls to focused product ✅

In `src/ui/ShopList.tsx`:

- Read `focusProductId` from store.
- In a `useLayoutEffect`, when `focusProductId` is set and the sheet is open:
  - Find the line element: `sheet.current?.querySelector(\`[data-flip="\${focusProductId}"]\`)`.
  - Call `el?.scrollIntoView({ behavior: 'smooth', block: 'center' })`.
  - Clear `focusProductId` after scroll (one-shot).

_Requirements: WHEN the shop opens for a prop click, THE SYSTEM SHALL scroll to its line._

## 5. Props lift and glow when highlighted ✅

In `src/scene/props/PropsLayer.tsx`:

- In `Placed`'s `useFrame`:
  1. Get `highlightProductId` from `useToy.getState()`.
  2. Compute `mapsTo = \`prop:${prop.kind}\``.
  3. Find product id via `CATALOG`.
  4. `highlighted = product?.id === highlightProductId`.
  5. Damp `position.y` toward `floor + (highlighted ? 0.15 : 0)`.
  6. Skip lift if `reducedMotion`.

For glow: pass `highlighted` to each prop component as a prop.

In `Pumpkin.tsx`, `Candles.tsx`, `Ghost.tsx`, `Fog.tsx`:
- Accept `highlighted?: boolean` prop.
- When highlighted, tint the halo gold (`#ffc93f`) and boost opacity.
- Use a ref to track the previous value and animate over 220ms (or instant for reduced motion).

_Requirements: WHEN the host hovers a shop line, THE SYSTEM SHALL lift and glow the props. Reduced motion skips lift._

## 6. Verify by looking

1. Run `npm run dev`.
2. Open `/?stage=plan` (stage 2).
3. Apply a look with pumpkins (Graveyard or Full haunt).
4. Open the shop sheet, hover "Jack-o'-lanterns" — pumpkins lift and glow.
5. Click a pumpkin — shop scrolls to its line (or opens and scrolls).
6. Enable reduced motion in OS, reload, hover — glow without lift.
7. Screenshots to `docs/local/evidence/shop-prop-link/`.
8. Run `npm run check`.

_Requirements: All acceptance criteria verified._
