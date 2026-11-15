# Design Document

## Overview

Two code changes and one measured pass over every moment. Each scene component already reads
`useToy.getState().reducedMotion` inside its `useFrame`; the two gaps follow the same pattern: the reduced branch
substitutes a constant for the time-varying term.

## Architecture

```
prefers-reduced-motion (boot) ─▶ useToy.reducedMotion
                                     │  read in useFrame via getState()
   ┌──────────────┬──────────────────┼─────────────────┬──────────────┐
   ▼              ▼                  ▼                 ▼              ▼
EnvDriver     ArrivalWave        DjBooth/Speaker    TrailerBeats    TwistFx
(flip snap,   (car parked at     /Crowd (no spin,   (no lightning,  (still: no
 no pumpkin    DRIVE.to, no       ripples, hop)      no bats)        flash, dip)
 stare glow)   brake)
```

## Components and Interfaces

- `EnvDriver` (`src/scene/Scene.tsx`): passes `stare = 0` to `updatePropMaterials` under Reduced_Motion, so the carved
  faces neither turn nor run hot on the scare. Today it passes `pumpkinStare(trailerTime())` with `turn = false`, which
  stops the turn but keeps the emissive surge (`propMats.carved.emissiveIntensity × (1 + 0.9 stare)` in
  `src/scene/props/shared.ts`) rising over 120 ms: a Flash.
- `ArrivalWave` (`src/scene/ArrivalWave.tsx`): under Reduced_Motion, `carAt(route, DRIVE.to)` places the car at its
  stop from minute 0 (`at.brake` is 0 there, `at.turn` 0), so it stands parked with its lights; the lights still
  follow the real minute (`LIGHTS_OFF`) and fade, a 0.8 party-minute fade, not a Flash.
- No change needed (audited): `DjBooth` (`pulse = 0.5`, no spin, `appear = 1`), `Speaker` (`pulse = 0`, ripples 0),
  `Crowd` (dance hop, sync hop, winner hop gated), `RsvpWalkIns` (stride 0, no grow), `Fog` (`t = 0`), `InkDriver`
  (no cut), `CameraRig` focus and trailer branches (`u = 1`, hero hold), `TrailerBeats` (`lightning(t, true) = 0`, no
  bats, rooms switch straight off), `TwistFx` (`still`), `powerDip` / `powerSag` (`twistFx.still`).

## Data Models

None. No new store field; no sim change.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` cannot decide motion, camera, or luminance properties. Properties
1–4 are checked by the reduced-motion recordings and samples named below; inspect those frames and keep the readout
with the task.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Held still

*For any* Moment, with Reduced_Motion on and the party paused, two frames 1 s apart differ by a Still_Drift under 0.5.

**Validates: Requirements 1.2, 1.5, 2.4**

### Property 2: No camera move

*For any* Moment, with Reduced_Motion on, the camera's position and zoom (`__rig.camera`) sampled every 100 ms for
2 s change only on the first frame of the moment (a cut), never across later frames.

**Validates: Requirements 1.1, 2.2**

### Property 3: No flash

*For any* trailer time t, with Reduced_Motion on, the frame's mean luminance sampled every 100 ms across the scare
(14.8 s to 17 s) never rises by more than 15 % between samples.

**Validates: Requirements 1.3**

### Property 4: Parked car

*For any* party minute below 5, with Reduced_Motion on, the arrival car stands at the same position and heading.

**Validates: Requirements 1.4, 2.3**

## Error Handling

Reduced motion is read once at boot (FEATURES.md). A change of the OS setting mid-session takes effect on reload;
this spec does not change that.

## Testing Strategy

No test framework. A playwright-core script (`docs/local/evidence/reduced-motion/film.mjs`) boots `/?stage=plan` on
the owner's house twice, `reducedMotion: 'reduce'` and `'no-preference'`, drives each Moment through the dev handles
in `docs/FEATURES.md`, keeps a still of each, records a clip, and writes Still_Drift, camera samples and luminance
samples to `docs/local/evidence/reduced-motion/readout.json`. Requirements 2.1, 2.3 and 2.5 are checked by looking at the stills and clips at 1440x900.
`npm run check` passes after each task and `npm run unused` reports nothing new.
