# Implementation plan: decision beat

- [x] 1. Feed the flow field on every sim step
  - `src/scene/SimDriver.tsx`: `accumulate(world)` after each `world.step()` in the seek loop and the live loop
  - Check: at `seekParty(75)` on a sample, `__insight.getState().analyze()` names a place
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Count stuck guests per cell
  - `src/insight/field.ts`: `stuck` id sets, `heldFor`, `STUCK_MIN`, reset with the field; `stuckNear(x, y, r)`
  - _Requirements: 2.2_

- [x] 3. Give the insight its count
  - `src/insight/analyze.ts`: `STUCK_RADIUS`, `InsightResult.stuck`, `EVEN.stuck = 0`
  - `src/insight/store.ts`: `stuck`, `stuckAt`
  - _Requirements: 2.1, 2.3_

- [x] 4. The fix and the replay
  - `src/insight/store.ts`: `FIXES` / `fixOf`, `Beat`, `fix()`, the `replay()` loop (2.6 s, reduced motion jumps)
  - Remove the earlier Vibe-score before/after (`beforeScore`, `afterScore`, `captureBefore`) and its popover chip
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 4.2, 4.6_

- [x] 5. The tag
  - `src/ui/InsightTag.tsx`: count caption, generic chip, the beat's verdict, count row and caption; when the beat stands
  - `src/ui/insight.css`: caption, count row, gold / lavender, tick and land
  - _Requirements: 2.1, 2.4, 4.1, 4.3, 4.4, 4.5, 5.1, 5.2_

- [x] 6. Look at it
  - One local capture run on Corner Cottage at 9:15 pm, seed 1031: `1-problem.png` (22 stuck), `2-tap.png` (replaying,
    8:17 pm, 22 → 0), `3-replayed.png` (22 → 4), in `docs/local/evidence/decision-beat/`
  - Also read on Long Bungalow (27 → 21) and the default house (11 → 6)
  - `npm run check` passes with zero warnings
