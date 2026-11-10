# Implementation Plan

- [x] 1. The dash into the house on a lights-out hunt
  - [x] 1.1 First leg to the nearest room
    - `huntLegs` row in `FIELDS`; `noneDark` set in `evalEvents` from `twistOf(none)?.fx`; `nearestRoomPoint(i)`; `goHunt` uses it on the first leg.
    - _Requirements: 1.1, 1.4_
  - [x] 1.2 The scramble
    - `HUNT_SCRAMBLE` in `src/sim/tuning.ts`; `scrambling(i)`; the speed in `followPath`; the skip in `separate`.
    - Acceptance: owner's house seed 1031, hunters Inside at +3 go from 3/26 to at least 9/26.
    - Result: 9/26 (35 %) on the owner's house, seed 1031; `npm run check` clean.
    - Tried a goal at the room's nearest edge: 2/26, because the first in stood in the one back door and plugged it.
    - Tried `HUNT_SCRAMBLE` 1.8 then 2.4 with the door stream: 6/26 then 8/26; the owner's back-yard guests are 6 to 11 m from the door.
    - _Requirements: 1.2, 1.3, 2.4_

- [ ]* 2. Check Property 1 and Property 2 with measure.mjs
  - **Property 1: The house fills as the lights go out** · **Property 2: Other nights replay unchanged**
  - Acceptance: all six house/seed rows at least a third at +3; every no-hunt and classic fingerprint equal to `ebdc76b`'s.
  - **Validates: Requirements 1.5, 2.1, 2.2**

- [ ]* 3. Check Property 3: run the lane twice, fingerprints equal
  - **Property 3: Same seed, same dash**
  - **Validates: Requirements 2.3**

- [ ] 4. Look at the dash on the owner's house
  - A clip at 1440x900 from the hunt's start to +4, and stills at +0.5 and +3; no wall-walkers; `?perf` simMs.
  - Acceptance: hunters hurry in through the back door and spread over the rooms; simMs under 1 ms.
  - _Requirements: 3.1, 3.2_

- [ ] 5. Docs and evidence
  - `docs/FEATURES.md` (the Lights out twist line), `.design/decisions.md` (the dash), `docs/local/evidence/hunt-indoors/`.
  - _Requirements: 3.2_

- [ ] 6. Checkpoint - `npm run check` passes and `npm run unused` reports nothing new
  - Ensure the build and lint pass, ask the user if questions arise.
