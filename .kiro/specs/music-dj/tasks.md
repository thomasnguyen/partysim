# Tasks: The music

Shipped: step 1 (the speaker and its dance floor), step 2 (a second, movable bar) and step 3 (the DJ set and its booth).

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
  - `toy-speaker` in the Yard tray (generated clay icon, prompt in `prompts.json`); `ui/YardTag.tsx` (`SpeakerTag`);
    `state/musicBeat.ts` replays the same seed after a move.
  - _Requirements: 1.1, 3.2, 3.3_
- [x] 4. Shop stays honest: speakers skipped in `countsFor`, no invented product. _Requirements: 4.1_
- [x] 5. Look and measure: east lawn vs back lawn on the same seed at 9:55 pm, bob frames, `?perf` before and after.
- [x] 6. `npm run check` with zero warnings; `npm run unused` adds nothing; commit.
- [x] 7. Step 2: a second bar
  - `'bar'` yard prop; `queues`, `barIdx`, `headForBar`, `reslot`; `barLine` / `served` / `waited` in the summary.
  - Headless: no props and speaker-only nights unchanged; longhouse seed 1031 by 2 am, average wait 18.8 → 9.8
    min and mean line 5.6 → 2.2; cottage 13.3 → 8.3 and 2.7 → 1.6. Same seed + same table replays identically.
  - `SecondBar.tsx`, the shared `yardDrag.ts`, `toy-bar` (the generated punch-station icon), `BarTag` in `YardTag.tsx`.
  - Browser, longhouse 10:20 pm: line of 8, average wait 16 min → with the second table 8 min.
  - _Requirements: 6.1 to 6.5_
- [x] 8. Step 3: the `dj` preset and its booth at the speaker (needs the event spot to know the speaker:
  `resolveEvents` gets the yard props). _Requirement 7_
  - `dj` in `EVENT_PRESETS` (Moments, style `dj`, glyph `disc`), its sheet in `DETAILS`, "at the DJ booth".
  - `eventSpotOf` / `resolveEvents` / `boothSpotsOf` take the yard props; `djSpot` stands the booth against the speaker
    (side, other side, behind, front: the first clear one) or on the back lawn's most open middle.
  - The floor: `ringSlots` from `DJ_FLOOR_R0`, five rows; the world blocks each booth's `BOOTH_R` circle while a set is
    on the timeline (`placeBooths`); its guests dance (`guests.dance`) with the event's lift; `host.setYardProps`
    re-resolves the events, so moving the speaker moves the booth and re-gathers.
  - `scene/DjBooth.tsx` (three instanced draws), mounted from `EventStage.tsx`; the speaker's caption steps aside
    during a set at it; the editor's glyph row takes any count.
  - Headless: no DJ set = the old night exactly on both samples (none, speaker, speaker + bar; seed 1031, minutes 150
    and 330); same seed + DJ set replays identically; 29 to 32 guests at the set; the booth follows a moved speaker.
  - Browser, the default house, 10:13 pm: 31 dancing round the booth with and without a speaker; the punch-in; the
    Events tray; `?perf` with the set live +5 draw calls, +6k triangles, simMs flat.
