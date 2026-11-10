# Implementation Plan

- [x] 1. Start the take inside the DJ set
  - `headlineSet` and `djTakeMinute` in `src/trailer/timeline.ts`; `session.begin` in `src/trailer/store.ts` seeks to it when there is a set
  - Acceptance: with a 40 min set at minute 110, the world minute reads 116 to 117 at trailer second 9 and the clock is back after the take
  - Checked: set at 110 → take starts at minute 107; 26 of 50 guests within 3.4 m of the booth at 9.2 s, 30 at 14 s; no-set take still starts at 68.3 (old branch). The clock after a played-out preview reads 151.8 in both runs: stage 3's own invite seek (`Stages.tsx`), not the session.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [x] 2. Frame the dance floor in the backyard beat
  - [x] 2.1 `ringBox` in `src/trailer/framing.ts`; `FlightInput.dj` and the backyard beat's focal and zoom in `src/trailer/flight.ts`
    - Tried a 3.4 m frame radius: the floor filled under half the band, because the outer dancers stand about 2.5 m out; 2.8 m kept.
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 2.2 `src/scene/CameraRig.tsx` passes the headline set's `eventSpotOf` spot to `planFlight`
    - Acceptance: a 1440x900 still at trailer second 12 shows the booth and a packed floor round it, mid-frame, above the events card
    - _Requirements: 2.1, 2.4_
  - [x]* 2.3 Check Property 3 with the live camera at t = 12 s
    - **Property 3: The booth is in the band**
    - **Validates: Requirements 2.1**
    - Checked: booth projects to (720, 354) at 12.0 s and (749, 353) at 14.0 s, inside x 288-1152, y 126-558; 33 of 50 guests within 3.4 m of it.

- [x] 3. Prove the MP4 and the no-set trailer
  - Save a trailer with a DJ set (`trailer-export`), pull frames at 10, 12 and 14 s with ffmpeg; shoot a no-set take at 12 s
  - Acceptance: the booth and the floor read in the MP4 frames; the no-set still frames the bar and patio as before
  - Checked: `export.mp4` (h264 1280x720, aac, 22.0 s); frames at 10, 12, 14 s show the booth and the packed floor (`strip-mp4.png`). No-set take at 12 s frames as before (`nodj-compare.png`, before/after side by side). Reduced motion: the booth holds at (966, 473) through the take, the hero frame.
  - _Requirements: 3.1, 2.3, 1.4_

- [x] 4. Checkpoint - `npm run check` and `npm run unused` pass; FEATURES.md and decisions.md updated; evidence under `docs/local/evidence/dj-in-trailer/`
  - Fixed in the check: a Save trailer pressed mid-take restarted without rewinding (session.restart only rewound after last call), so the recorded party beat could miss a short set. `restart()` now seeks back to `djTakeMinute` when there is a set; pressed at 12.1 s (minute 118.8) the new take reads minute 107.3 at 0.5 s and 119 at 12.3 s, floor packed (`restart-t12.png`).
  - `npm run check` passes; `npm run unused` lists nothing in the new code (59 entries, all there before).
  - _Requirements: 1.3, 2.5_
