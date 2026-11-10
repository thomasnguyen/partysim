# Design: Shop–prop link

## Store field

One field in `ToyState` for the hovered/focused product:

```ts
/** the product id whose props are highlighted (shop line hover); null when none */
highlightProductId: string | null
setHighlightProduct: (id: string | null) => void
```

This is the single source of truth. Shop line hover writes it; props read it inside `useFrame` via `getState()`.

## Prop highlight

PropsLayer already has a `useFrame` per prop. Each prop checks:

```ts
const s = useToy.getState()
const mapsTo: MapsTo = `prop:${prop.kind}` as MapsTo
const product = CATALOG.find(p => p.mapsTo === mapsTo)
const highlighted = product && s.highlightProductId === product.id
```

When highlighted:
- Lift: `position.y = floor + 0.15` (damped over ~160ms)
- Glow: set `emissiveIntensity` on the prop's material to a gold tone (`#ffc93f` / `--sun`)

The glow uses the existing material's emissive channel, tinted gold. No new lights.

### Material approach

Each prop already has emissive materials (pumpkin: `propMats.pumpkin`, `propMats.carved`; candle: `propMats.wax`; ghost: `propMats.sheet`; fog: no glow). To highlight:

1. Cache the original emissive color and intensity when the prop mounts.
2. On highlight, lerp to gold (`#ffc93f`) and higher intensity.
3. On un-highlight, lerp back.

Since props share materials, we can't tint individual instances by material alone. Instead:

**Per-prop group scale + emissive uniform:**
- Lift is per-group transform (already per-prop).
- Glow: props already have per-frame material updates from `updatePropMaterials(haunt)`. The highlight glow adds on top.

For simplicity: a highlighted prop gets a gold point light positioned at its center, but **this violates "no per-prop lights"**.

**Better approach:** each prop already renders a halo plane (`Pumpkin`, `Candles`). Tint that halo gold and boost its opacity when highlighted. The halo is per-prop, so this works without material sharing issues.

## Shop line hover

`LineRow` in `ShopList.tsx` gets:
- `onPointerEnter={() => setHighlightProduct(l.item.id)}`
- `onPointerLeave={() => setHighlightProduct(null)}`

## Prop click

`Placed` in `PropsLayer.tsx` gets an `onClick` handler:
1. Find the product for `prop.kind` via `CATALOG.find(p => p.mapsTo === \`prop:${prop.kind}\`)`.
2. `setShopOpen(true)`.
3. Set a new store field `focusProductId: string | null` that the sheet reads.
4. The sheet, when `focusProductId` is set, scrolls that line into view via `scrollIntoView()`.

## Timing

- Lift: 160ms (`--dur-quick`).
- Glow: 220ms (`--dur-base`).
- Reduced motion: lift skips; glow is instant.

## Files changed

| File | Change |
|---|---|
| `src/state/store.ts` | Add `highlightProductId`, `focusProductId`, setters |
| `src/ui/ShopList.tsx` | Hover handlers on `LineRow`, scroll-to on `focusProductId` |
| `src/scene/props/PropsLayer.tsx` | Click handler, highlight read in `useFrame` |
| `src/scene/props/Pumpkin.tsx` | Highlight glow (halo tint) |
| `src/scene/props/Candles.tsx` | Highlight glow |
| `src/scene/props/Ghost.tsx` | Highlight glow |
| `src/scene/props/Fog.tsx` | Highlight glow (or skip—fog has no glow visual) |
