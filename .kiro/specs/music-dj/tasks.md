# Tasks: The music

Shipped: step 1 (the speaker and its dance floor). Steps 2 and 3 are below, not started.

- [x] 1. Speaker in the sim
  - `'speaker'` yard prop; `SPEAKER_*`, `DANCE_*` tuning; `PURPOSE.dance`, `speakerIdx`, `hasDanced`, `guests.dance`.
  - `danceCall`, `stepDance`, mood lift, `dancing` / `danced` in the summary, the story beat and the card's thought.
  - Headless check: no speaker = the old night exactly; same seed + same speaker = identical; ~0.01 ms a step.
  - _Requirements: 2.1, 2.2, 2.3, 2.5, 3.4, 5.1_
- [x] 2. Speaker in the scene
  - `scene/Speaker.tsx` (cabinet, gold reach ring, ripples on the beat, drag with the lavender refusal), drawn
    from `YardProps.tsx`; the hop in `Crowd.tsx`.
  - _Requirements: 1.2, 1.3, 2.1, 2.4, 3.1_
- [x] 3. The tray, the tag and the beat
  - `toy-speaker` in the Yard tray (generated clay icon, prompt in `prompts.json`); `ui/SpeakerTag.tsx`;
    `state/musicBeat.ts` replays the same seed after a move.
  - _Requirements: 1.1, 3.2, 3.3_
- [x] 4. Shop stays honest: speakers skipped in `countsFor`, no invented product. _Requirements: 4.1_
- [x] 5. Look and measure: east lawn vs back lawn on the same seed at 9:55 pm, bob frames, `?perf` before and after.
- [x] 6. `npm run check` with zero warnings; `npm run unused` adds nothing; commit.
- [ ] 7. Step 2: a second bar (per-bar queues, joins the shorter line, a draggable second drinks table). _Requirement 6_
- [ ] 8. Step 3: the `dj` preset and its booth at the speaker. _Requirement 7_
