# Phone Tier Design

## Approach

### 1. Phone Detection

Reuse the existing `PHONE` media query constant from `src/ui/media.ts`:
```typescript
export const PHONE = '(max-width: 720px)'
```

The `matches()` function can be used to detect phone at boot time. For the Canvas dpr prop, we need a static value at render time.

### 2. DPR Capping

The Canvas `dpr` prop accepts:
- A single number (fixed DPR)
- An array `[min, max]` (clamped between min and max)

Current code: `dpr={[1, 2]}`

For phone tier, we want `[1, 1.5]`. The simplest approach:
```typescript
dpr={matches(PHONE) ? [1, 1.5] : [1, 2]}
```

This evaluates once at component render. If the viewport changes after boot, the user would need to reload. This is acceptable for our use case (guest page on phone, host page on desktop).

### 3. Shadow Disable

The key directional light in `Lighting.tsx` has `castShadow` set as a JSX prop. We need to conditionally disable it for phone tier.

Approach: Pass a `shadows` boolean prop to the `Canvas` from `App.tsx`, and read it in `Lighting.tsx`.

### 4. Shadow Receiver

The Stage mesh (`Lighting.tsx`) has `receiveShadow` set. This should also be conditional.

### 5. Shadow Map

The key light has:
```typescript
shadow-mapSize={[2048, 2048]}
shadow-camera-left={...}
// ... other shadow props
```

When `castShadow={false}`, these props are ignored. We still pass them but they have no cost.

## Files Changed

| File | Change |
|------|--------|
| `src/App.tsx` | Detect phone, pass shadows prop, cap DPR |
| `src/scene/Lighting.tsx` | Conditionally disable castShadow and receiveShadow |

## Trade-offs

- **Static detection only**: Viewport changes after boot require reload. Acceptable for phone (guest page) vs desktop (host page) split.
- **No guest count change**: The phone tier targets 20 guests, but the store controls the count. We don't change the default; the measurement will use 20 guests explicitly.
- **Shadows fully disabled**: A phone user won't see any shadows. This matches the perf skill guidance.

## Alternative Approaches Considered

1. **Dynamic viewport detection with useMedia**: Would require re-rendering the Canvas on viewport change, which could cause context loss. Not worth the complexity.

2. **Reduce shadow map size instead of disabling**: Would save memory but draw calls remain. The perf skill says "no shadows" for phone tier, so we follow that.

3. **CSS-based responsive approach**: The Canvas is WebGL, not CSS. We can't use CSS media queries for its internal settings.

## Implementation Order

1. Measure baseline (current state at 390×844, 20 guests)
2. Implement DPR cap and shadow disable
3. Measure after
4. Compare and document
