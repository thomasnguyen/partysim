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

- [x]* 2. Check Property 1 and Property 2 with measure.mjs
  - **Property 1: The house fills as the lights go out** · **Property 2: Other nights replay unchanged**
  - Acceptance: all six house/seed rows at least a third at +3; every no-hunt and classic fingerprint equal to `ebdc76b`'s.
  - Result (hunters Inside / attending at +3, before -> after): seed 1031 owner 3/26 -> 9/26, cottage 2/27 -> 20/27,
    longhouse 6/28 -> 19/28; seed 7 owner 6/29 -> 14/29, cottage 4/29 -> 18/29, longhouse 3/29 -> 19/29. All 12
    no-hunt and classic-hunt fingerprints equal (`docs/local/evidence/hunt-indoors/before-*.json`, `after-*.json`).
  - **Validates: Requirements 1.7, 2.1, 2.2**

- [x]* 3. Check Property 3: run the lane twice, fingerprints equal
  - **Property 3: Same seed, same dash**
  - Result: two runs of seed 1031 on all three houses wrote byte-identical JSON in the local evidence folder.
  - **Validates: Requirements 2.3**

- [x] 4. Look at the dash on the owner's house
  - A clip at 1440x900 from the hunt's start to +4, and stills at +0.5 and +3; no wall-walkers; `?perf` simMs.
  - Acceptance: hunters hurry in through the back door and spread over the rooms; simMs under 1 ms.
  - Result: the local stills, clip and strip show the house going dark and the
    hunters cross the patio into the dining room and kitchen through the back door with glow sticks; no wall-walkers
    seen. `?perf` during the dash at 50 guests: 60 fps, simMs 0.03.
  - _Requirements: 3.1, 3.2_

- [x] 5. Docs and evidence
  - `docs/FEATURES.md` (the Lights out twist line), `.design/decisions.md` (the dash), `docs/local/evidence/hunt-indoors/`.
  - _Requirements: 3.2_

- [x] 6. Fixes from the spec check (a fresh read of the code)
  - `HUNT_DASH_WINDOW`: only hunters setting off in the hunt's first 3 party minutes dash; `noneEv` re-reads the twist when the event object changes.
  - Result: the same +3 counts on all six rows, all 12 fingerprints still equal to `ebdc76b`'s, seed 7 rerun byte-identical.
  - _Requirements: 1.5, 1.6, 2.3_

- [x] 7. Checkpoint - `npm run check` passes and `npm run unused` reports nothing new
  - Ensure the build and lint pass, ask the user if questions arise.
  - Result: `npm run check` clean (zero warnings). `npm run unused` lists the same pre-existing types and knip hints as before; none in this change.

- [ ] 8. Re-run the six hunt rows and baseline comparison.
  - Open because the prior evidence is not available in this worktree. Recreate the lights-out counts and the no-hunt
    and classic-hunt fingerprints before marking the checks done.
  - _Requirements: 1.7, 2.1, 2.2_
