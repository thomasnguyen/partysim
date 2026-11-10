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

## 3. Fire cues off the trailer clock
_Requirements: R1, R2, R3_

- [x] `src/audio/trailer.ts`: `tickTrailerCues(now, cards)` fires each cue once per take as the clock reaches it, booked at the exact offset on the audio clock
- [x] `Cinematic`'s frame loop ticks it; its cleanup calls `endTrailerCues()` (cuts a building riser, re-arms on restart)
- [x] Low hit on a `stinger` bus past the limiter, so it reads over the drone

## 4. Verify no music in export
_Requirements: R4_

- [x] Confirm the music track bypasses `out` and is not captured by `record`
- [x] This is already the case; verified by inspection of `src/audio/music.ts`

## 5. Test and evidence
_Requirements: R1, R2, R3_

- [x] Export the trailer and compare its sub (<120 Hz) and air (>2 kHz) bands with main's export in 0.25 s windows
- [x] Low hit: at least +6 dB below 120 Hz in the 0.5 s after the date card lands (measured +6.4 / +7.0)
- [x] Riser: builds into the reaper and peaks within 0.3 s of 15.45 s (measured peak window 15.4 to 15.5 s)
- [x] Numbers and screenshots in `docs/local/evidence/trailer-audio/` (private)
