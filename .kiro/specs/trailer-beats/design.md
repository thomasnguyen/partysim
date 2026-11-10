# Design: trailer beats

## One rule: draw it in the scene

All three beats are drawn into the WebGL canvas. The recorder copies that canvas every frame, so the MP4 carries them
with no second drawing path (the title cards are the only thing drawn twice, per ARCHITECTURE.md).

## Timing (pure, `src/trailer/timeline.ts`)

- `lightning(t, reduced)`: 0..1. A faint pre-strike 50 ms before `SCARE_FIRE_AT`, full for 80 ms, an exponential fall
  (90 ms), one return stroke at +0.26 s. Two strokes in under a second, never a strobe.
- `BATS_AT = 4.8`, `BATS_DUR = 2.3`: the flock's window inside the date card (4.6 to 8.8 s).
- `LIGHTS_OUT_AT = BEATS.night[0]` and `trailerSimRate(t)`: 1x until the night beat, then a 0.7 s ramp to 18x.

## The sim side (`src/trailer/store.ts`, `TrailerSim.tsx`)

The sim is untouched. `fireTrailerLastCall(minute)` adds a last-call event that has just ended, so `leaveAt()` is now
and the world's own leaving path runs: one guest every 0.3 to 0.7 simulated seconds heads for the street.
`TrailerSim` fires it once per take at `LIGHTS_OUT_AT` and multiplies its accumulator by `trailerSimRate` (up to 16
steps a frame). The session marks the party for a rewind (`restoreMinute`), and a restart after last call seeks back
to the take's starting minute. The trailer's events are removed on exit and restart.

## The scene side (`src/scene/TrailerBeats.tsx`, `env.ts`)

`trailerFx` in `env.ts` is the shared per-frame value (flash, a lamp per room index, house, yard, porch); at rest every
lamp is 1 and the flash 0. `TrailerBeats` writes it at priority -0.4, after the take's sim step (-0.5) and before every
reader (0).

- **Attribution.** At last call each present guest (not already leaving) is bound by stable id to the room they stand
  in, or the nearest room by rectangle distance (most guests are in the yard). Per frame, a guest counts while
  `world.inspect` says they are not leaving or gone. A room's lamp is `0.55 + 0.45 * remaining / at last call`, and
  when the last one goes the switch is thrown with two stutters (`switchOff`). A room nobody was in goes dark at its own
  point of the whole house's emptying (its hash). No allocation per frame: typed arrays and one reused readout.
- **Readers.** `House.tsx` multiplies each room's point light and floor pool, and each window's glass and halo, by
  `trailerLamp(roomId)`; a dark pane falls to 22 % (cool, moonlit glass). `Features.tsx` (open door), `YardProps.tsx`
  (path lights) and `Decor.tsx` (strings) multiply by `trailerFx.yard`, which follows the share still at the party.
  The porch light takes `trailerFx.porch` (1 to 1.6): opacity, a hotter bulb for the bloom and a larger halo.
- **Lightning.** `Post.tsx`'s grade (already one merged pass) gains `uFlash`: the frame is mixed toward a cold
  white-blue built from its own luminance, brighter toward the sky. No light, no extra pass.
- **Bats.** One `InstancedMesh` of 7, a flat bat silhouette (`ShapeGeometry`, span 1) facing the camera, placed in
  screen pixels converted to world units of the orthographic view, 1.5 m in front of the camera so nothing hides
  them. Wings beat in the vertex shader from a per-instance `aFlap` attribute. Kept visible with `count = 0` outside
  the window, so the arrival gate compiles its program and the first bat never stalls a frame.

## A fix the flash exposed

The scare's vignette tighten scales `.cine__vignette` under 1 and uncovered a band at each side of the screen; the
recorder fills it with the gradient's rim. The layer now carries a box shadow in the rim colour, so screen and MP4
agree, and the lightning frame has no bright edges.

## Cost

Measured with `?perf` in headless Chrome at 1440x900 (vsync-capped; read the ms columns): simMs 0.43 during the
fast-forward against 0.03 before, renderMs 1.4 to 1.7, calls within 385 to 447 (the bats add one call).
