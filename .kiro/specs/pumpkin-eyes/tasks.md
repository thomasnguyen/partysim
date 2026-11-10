# Tasks: Pumpkin eyes

- [x] 1. The curve
  - `pumpkinStare(t)` beside `SCARE_FIRE_AT` in `src/trailer/timeline.ts`.
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 2. The turn and the glow
  - `onBeforeCompile` on `propMats.carved` with the `uStare` uniform; `updatePropMaterials(h, stare, turn)`.
  - `EnvDriver` passes the stare while `cinematic`, no turn under reduced motion.
  - _Requirements: 1.4, 1.5, 1.6, 3.1, 3.2, 3.3_
- [x] 3. The watch pumpkins at the reaper's plinth
  - _Requirements: 2.1, 2.2_
- [x] 4. Look at it
  - Screen at 1440x900 (owner's house and the cottage sample) at 15.2 s, 15.6 s and 16.8 s, seeking with
    `window.__trailer`; exported MP4 frames at 15.0, 15.5, 16.0 and 16.8 s and a crop strip, in
    `docs/local/evidence/pumpkin-eyes/`.
  - _Requirements: 4.1_
- [x] 5. `npm run check` with zero warnings; commit.
