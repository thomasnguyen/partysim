# Tasks

## 1. Add low hit cue to audio/cues.ts
_Requirements: R1, R5_

- [x] Add `lowHit(e: Engine, at?: number)` function to `src/audio/cues.ts`
- [x] Use a low sine fundamental (~82 Hz) with a quick attack and medium decay
- [x] Add a filtered noise texture for impact
- [x] Use `e.acquire()` for voice budget
- [x] Connect to `e.sfx`

## 2. Add riser cue to audio/cues.ts
_Requirements: R2, R5_

- [x] Add `riser(e: Engine, at?: number)` function to `src/audio/cues.ts`
- [x] Use bandpass-filtered noise sweeping from ~380 Hz to ~3400 Hz over 0.48 s
- [x] Peak intensity at the end of the sweep
- [x] Use `e.acquire()` for voice budget
- [x] Connect to `e.sfx`

## 3. Schedule cues in trailer store
_Requirements: R1, R2, R3_

- [x] Import `lowHit` and `riser` from `audio/cues.ts`
- [x] Import `play` from `audio/party.ts`
- [x] At trailer start (`session.begin()`), schedule `lowHit` at 4.6 s and `riser` at 15.0 s
- [x] At trailer restart (`session.restart()`), reschedule both cues

## 4. Verify no music in export
_Requirements: R4_

- [x] Confirm the music track bypasses `out` and is not captured by `record`
- [x] This is already the case; verified by inspection of `src/audio/music.ts`

## 5. Test and evidence
_Requirements: R1, R2, R3_

- [ ] Play the trailer in the app, listen for cues at correct times
- [ ] Export the trailer, open MP4 in a media player
- [ ] Confirm both cues are audible and synced to the cards
- [ ] Save screenshot/recording to `docs/local/evidence/trailer-audio/`
