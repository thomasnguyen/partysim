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

**Decision:** Schedule the cues in `TrailerSim.tsx` where the trailer's world step runs. At the start of the trailer, schedule both cues on the audio context's timeline using `ctx.currentTime + delay` to hit the exact beats. This ensures both the live preview and the recording hear the cues.

## Cue design

### Low hit (date card)

A soft, low impact: a sine wave around 80-120 Hz with a quick attack and medium decay, plus a filtered noise component for texture. Similar to the scare's thud but gentler and shorter.

Parameters:
- Duration: ~0.4 s
- Frequency: fundamental ~95 Hz with a subtle octave-up partial
- Envelope: quick attack (10 ms), medium decay (300 ms)
- Level: quieter than the scare thud, sits under the date card without overpowering

### Riser (scare beat)

A noise-based sweep that rises in pitch and intensity over ~0.45 s, peaking at the reaper fire. Similar to the scare's riser but designed to land precisely at 15.45 s.

Parameters:
- Duration: ~0.5 s (15.0 to ~15.5)
- Character: bandpass-filtered noise sweeping from ~400 Hz to ~3000 Hz
- Envelope: exponential swell, peak at 15.45 s, quick decay after
- Level: builds tension without drowning the reaper's scream

## Integration

1. Add `lowHit` and `riser` functions to `src/audio/cues.ts`
2. In `src/trailer/TrailerSim.tsx`, at the start of the trailer (`reset` or initial setup), schedule both cues:
   - `lowHit(engine, contextTime + 4.6)`
   - `riser(engine, contextTime + 15.0)`
3. The cues use `e.sfx` like all other cues, so they flow to `out` → `record`

## Constraints

- No music: the music track bypasses `out` and goes directly to `destination`, so `record` never captures it. This is already the case.
- Voice budget: both cues use `e.acquire()` to reserve voices, and skip if the budget is full.
- Reduced motion: the cues play regardless of reduced motion (audio is not motion).

## Testing

1. Play the trailer in the app: listen for the low hit at 4.6 s and the riser at 15.0 s
2. Save the trailer: open the MP4 in a media player and verify both cues are present
3. Check timing: use a video editor or Audacity to confirm the cues align with the cards

## Files touched

- `src/audio/cues.ts` — add `lowHit` and `riser` cue functions
- `src/trailer/TrailerSim.tsx` — schedule the cues at trailer start
