# Implementation Plan

- [x] 1. Hold the jack-o'-lanterns' stare glow under reduced motion
  - `EnvDriver` in `src/scene/Scene.tsx`: pass `stare = 0` to `updatePropMaterials` when `reducedMotion`.
  - Acceptance: with reduced motion, the carved faces' glow at trailer 15.6 s matches 15.0 s.
  - Checked: trailer clock pinned 14.8 to 17 s, reduced: frame luminance 28.2 to 29.3, largest rise 0.4 % (full motion: 29 %, the lightning); camera still (0 of 20 samples moved).
  - _Requirements: 1.3_

- [x] 2. Park the arrival car under reduced motion
  - `src/scene/ArrivalWave.tsx`: `carAt(route, reduced ? DRIVE.to : minute)`; lights keep the real minute.
  - Acceptance: with reduced motion, the car stands at the gate with its lights on at minutes 1 and 4.
  - Checked: stills at 8:01 and 8:04 pm show the car parked at the gate, lights on, in the same place (full motion: mid-swing at 8:01); paused, held Still_Drift 0.
  - Found by /spec check: the first guests' phone lights still bobbed on `env.time`; held under reduced motion. Paused at 8:08 pm with guests on the path: Still_Drift 0 (full motion 0.205).
  - _Requirements: 1.4, 2.3_

- [x] 3. Film every moment with and without reduced motion
  - [x] 3.1 Write `docs/local/evidence/reduced-motion/film.mjs`: both modes, each Moment, a still, a clip, the read-out.
    - Acceptance: `docs/local/evidence/reduced-motion/readout.json` with Still_Drift, camera and luminance samples per Moment per mode.
    - _Requirements: 1.1, 1.2, 1.3, 1.5, 2.1, 2.2, 2.4, 2.5_
  - [x]* 3.2 Check Properties 1 to 4 against the read-out
    - **Property 1: Held still** **Property 2: No camera move** **Property 3: No flash** **Property 4: Parked car**
    - **Validates: Requirements 1.1, 1.2, 1.3, 1.4, 1.5, 2.2, 2.4**
    - Checked (reduced / full): camera samples that moved: close-up 0/9, plan ink 0/9, trailer 0/18, flip 0/0. Paused
      Still_Drift: speaker 0.014/0.99, DJ set 0.03/2.7, arrival 0.001/0.08. Largest luminance jump: flash twist 6 %/28 %,
      flicker 6 %/40 %, lights-out 6 %/6 %, trailer scare (clock pinned) 3.4 %/63 %. Flip: lands by 300 ms / eases over
      2.8 s. Read-outs `docs/local/evidence/reduced-motion/all/readout.json`, `docs/local/evidence/reduced-motion/all2/readout.json`.
      - Tried 24 frames at 60 ms on the twists: full motion showed no flash, because the pop comes every 3 to 5 s; 60
        frames caught it. Tried seekParty(116) after addEvent(…, 110): the twist was not live, because the timeline
        placed the game at 11:30 pm; the script now seeks to the event's own `at`.
  - [x] 3.3 Fix anything the read-out shows moving under reduced motion, inside `src/scene/**` and `src/ui/**` CSS
    - Nothing moved under reduced motion beyond the two gaps fixed in tasks 1 and 2; `src/index.css`'s global reduced-motion rule
      already clamps every CSS animation to 1 ms. No change.
    - _Requirements: 1.1, 1.2, 1.3_

- [x] 4. Update `docs/FEATURES.md` (the arrival wave's and the pumpkin eyes' reduced-motion lines) and log the calls in
  `.design/decisions.md`
  - _Requirements: 1.3, 1.4_

- [x] 5. Checkpoint - `npm run check` passes, `npm run unused` reports nothing new, evidence under
  `docs/local/evidence/reduced-motion/`
  - Ensure the build and lint pass, ask the user if questions arise.
  - Checked: `npm run check` passes (zero warnings); `npm run unused` lists the same 59 items as before the spec (diffed against 60b9b42).
