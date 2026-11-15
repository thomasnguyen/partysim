# Design: phone render tier

`src/App.tsx` decides the tier once at boot through the shared `PHONE` media query. `PHONE_TIER` sets `DPR_MAX` to
1.5; desktop keeps 2. The Canvas receives `shadows={!PHONE_TIER}` directly, so the renderer does not allocate a
shadow map for a phone. No scene component needs a phone-only lighting prop.

The existing `PerformanceMonitor` can lower DPR to 1 or restore it, but all changes clamp to `DPR_MAX`. It stops
watching during a cinematic take, so the trailer does not change sharpness mid-flight.

## Verification

`node scripts/sim-props.mjs` does not measure WebGL. Requirements 1 and 2 are code-reviewed below. Requirement 3
remains open until a fresh 390×844 probe and screenshot are taken in this worktree; headless Chrome is emulated, not a
phone result.
