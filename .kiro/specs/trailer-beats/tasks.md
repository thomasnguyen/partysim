# Tasks

## 1. Timing
_Requirements: R1, R2, R3, R6_
- [x] `lightning(t, reduced)`, `BATS_AT`, `BATS_DUR`, `LIGHTS_OUT_AT`, `trailerSimRate` in `src/trailer/timeline.ts`

## 2. Last call and the rewind
_Requirements: R3, R5_
- [x] `fireTrailerLastCall` in `src/trailer/store.ts`; trailer events removed on end and restart
- [x] restart after last call seeks back to the take's minute; end restores the party minute
- [x] `TrailerSim` fires last call once per take and runs the fast-forward (cap 16 steps a frame)

## 3. Lights-out in the scene
_Requirements: R3, R4_
- [x] `trailerFx` and `trailerLamp` in `src/scene/env.ts`
- [x] attribution and per-room lamps in `src/scene/TrailerBeats.tsx`
- [x] room light, floor pool, window glass and halo in `House.tsx`; door, path lights, strings follow `trailerFx.yard`
- [x] porch light brighter and larger as the rest goes out

## 4. Lightning
_Requirements: R1, R6_
- [x] `uFlash` in the grade (`Post.tsx`)
- [x] vignette edge band fixed in `cinematic.css`

## 5. Bats
_Requirements: R2, R6_
- [x] instanced flock with vertex-shader wingbeats, mounted under the arrival gate in `Scene.tsx`

## 6. Verify
- [x] `npm run check` passes with zero warnings; `npm run unused` reports nothing new
- [x] MP4 frames at the date card, the scare and the ending opened and checked
- [x] screen captures at the same moments opened and checked
- [x] the party is back at its minute with its own events after the take
