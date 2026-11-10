# Design: trailer audio cues

## Overview

Add two synthesized audio cues to the trailer export, timed to the title cards:
1. A low hit when the date card appears (4.6 s)
2. A riser that builds into the scare beat (15.0 s → 15.45 s)

Both cues play through the existing audio engine and are captured by the `record` tap that already feeds the MediaRecorder in `trailer/recorder.ts`.

## Architecture

The trailer already has a recording tap: `liveEngine()?.record` in `recorder.ts` captures the engine's output after the mute gain. The existing party cues (doorbell, scare, toast, etc.) use `src/audio/cues.ts` and go through `e.sfx` → `master` → `out` → `record`.

The new cues follow the same path:
- Add two new cue functions to `src/audio/cues.ts`: `lowHit` and `riser`
- Call them from the trailer playback path at the correct times

## Timing

From `trailer/timeline.ts`:
- `BEATS.scare = [15, 18]` — the scare beat runs from 15.0 to 18.0 s
- `SCARE_FIRE_AT = 15.45` — the reaper fires 0.45 s into the scare beat
- The date card: `at: 4.6, dur: 4.2`

The low hit plays at 4.6 s. The riser plays at 15.0 s and peaks around 15.45 s.

## Where the cues are triggered

The trailer has two renderers:
1. `src/ui/Cinematic.tsx` — the HTML layer for on-screen playback
2. `src/trailer/recorder.ts` — the canvas renderer for MP4 export

Both need the same audio. The recorder already captures the engine's output, so we only need to schedule the cues once. The natural place is the trailer playback code that both renderers share: `src/trailer/timeline.ts` provides the card times, and the trailer's playback is driven by `src/trailer/store.ts` and `src/trailer/TrailerSim.tsx`.

**Decision:** Fire the cues off the trailer clock, the same `trailerTime()` the cards and camera read. `src/audio/trailer.ts` exposes `tickTrailerCues(now, cards)`; `Cinematic`'s frame loop calls it, and each cue fires once per take when the clock comes within 0.12 s of its time, booked on the audio clock at the exact remaining offset. A cue missed by more than 0.25 s (hidden tab, sound turned on mid-take) is dropped, never played late. The loop's cleanup calls `endTrailerCues()`, which cuts a riser still building and re-arms both cues for the next take.

(The first version scheduled both cues at `ctx.currentTime + 4.6 / + 15.0` when the take started. Measured in an export, the hit was +1.1 dB in the sub band and inaudible; scheduling up front also cannot follow a restart or a skip.)

## Cue design

### Low hit (date card)

At the date card's `at` (4.6 s): a sub sine falling 72 -> 44 Hz (peak 0.45, ~0.35 s time constant) on a new `stinger` bus that joins at `out`, past the limiter, so the boom is not flattened by the drone it lands on; a 110 -> 70 Hz body and a lowpassed noise knock on `sfx` so laptop speakers, which drop the sub, still hear the hit. Measured: +6.4 / +7.0 dB below 120 Hz in the two 0.25 s windows after the card lands.

### Riser (scare beat)

Starts 2.4 s before `SCARE_FIRE_AT` (15.45 s, the reaper fires) and peaks on it: noise through a band sweeping 260 -> 4200 Hz plus two detuned saws gliding up two octaves under an opening lowpass, both swelling exponentially, then cut dead in 80 ms so the reaper's own scream lands in the gap. Measured: the >2 kHz band climbs from 14.5 s and peaks in the 15.4 to 15.5 s window, +16 dB over main.

## Integration

1. `lowHit(e, at)` and `riser(e, peak, rise)` in `src/audio/cues.ts`; `stinger` bus in `src/audio/engine.ts` (into `out`, so mute and the record tap hear it)
2. `src/audio/trailer.ts`: `tickTrailerCues` and `endTrailerCues`, called from `Cinematic`'s frame loop
3. Card times come from `buildCards` (the date card) and `SCARE_FIRE_AT` in `src/trailer/timeline.ts`; nothing is retyped

## Constraints

- No music: the music track bypasses `out` and goes directly to `destination`, so `record` never captures it. This is already the case.
- Voice budget: both cues book a voice with `e.acquire()` so the party's cues make room, but never skip themselves.
- Reduced motion: the cues play regardless of reduced motion (audio is not motion).

## Testing

1. Play the trailer in the app: listen for the low hit at 4.6 s and the riser at 15.0 s
2. Save the trailer: open the MP4 in a media player and verify both cues are present
3. Check timing: use a video editor or Audacity to confirm the cues align with the cards

## Files touched

- `src/audio/cues.ts`: `lowHit` and `riser`
- `src/audio/engine.ts`: the `stinger` bus
- `src/audio/trailer.ts`: firing the cues off the trailer clock
- `src/ui/Cinematic.tsx`: two calls in the frame loop
