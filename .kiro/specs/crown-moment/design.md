# Design Document: crown-moment

## Overview

The costume contest's winner already hops under a crown while confetti bursts. This design adds one short, visual-only
moment on top of that. A small driver watches for a live crown, waits for the winner's next hop peak, and then runs three
parts over 2.9 s at most: a 1.0 s hang (the winner and the confetti hold), a 1.4 s arc (the camera swings up to 8 degrees
and the nearby crowd raises cups in a ripple), and then the normal scene resumes. The winner window is 3 party minutes, which
is 3 real seconds, so the moment always ends before the winner disappears from the simulation.

Nothing in `src/sim/**` changes. The moment reads the world's winner and guest arrays and writes only render state in the scene
(`src/scene/**`). That keeps the same seed replaying the same night.

## Current code (verified)

| What | Where |
|---|---|
| Contest at minute 150 for 25 minutes, ends at 175 (10:55 pm) | `src/sim/types.ts`, `PARTY_*`, the contest event |
| `MINUTES_PER_SECOND = 1` | `src/sim/types.ts:18` |
| `WINNER_MINUTES = 3` | `src/sim/types.ts:373` |
| `winner()` returns `{ index, id, name, variant }` or null | `src/sim/world.ts:1812`, proxied in `src/sim/host.ts:132` |
| Crown edge, confetti seeding, `st.confettiAge = 0` | `src/scene/Crowd.tsx:427-455` |
| Hop: `Math.abs(Math.sin(env.time * 6.2))`, `lift += hop * 0.3`, `lean = -0.12 * hop` | `src/scene/Crowd.tsx:541-546` |
| Confetti: 90 pieces, `CONFETTI_LIFE = 2.6` | `src/scene/Crowd.tsx:160-162`; points built in `fx` at `:306-323` |
| Confetti integration, `dt = Math.min(frameDt, 0.05)`, `st.confettiAge += dt` | `src/scene/Crowd.tsx:666-687` |
| One instanced cup mesh; cup placed at the hand only when `g.cup[i]` is set | `src/scene/Crowd.tsx:64`, `:723`, placed at `:590-597` |
| Hand offset per pawn | `src/scene/pawns.ts:21` (`hand`) |
| Camera: contest focus held through the winner's hop | `src/scene/CameraRig.tsx:459-461` |
| Camera placed in every non-orbit mode | `src/scene/CameraRig.tsx:640`, `place(c.position, s.cur.target, s.cur.az, s.cur.pol)` |
| Reduced motion snaps the camera | `src/scene/CameraRig.tsx:602`, `:627` |
| Shared per-frame effect objects and a driver at priority -2 | `src/scene/env.ts:69` (`twistFx`), `src/scene/TwistFx.tsx` (`TwistDriver`) |
| Easing helpers | `src/scene/env.ts`: `clamp01`, `lerp`, `damp`, `smoothstep`, `easeOutCubic`, `easeInOutSine` |
| Store fields used: `party.playing`, `party.seeking`, `useToy.reducedMotion`, `useToy.cinematic` | `src/state/store.ts` (`seeking` at `:53`, `reducedMotion` at `:150`) |

Timing check against the code: the hop peaks every pi / 6.2 = 0.507 s, so the wait for the next Hop_Peak is at most 0.507 s.
Wait (0.507) + Hang (1.0) + Arc (1.4) = 2.907 s, which is under the 3.0 s winner window and under 4 s.

## Architecture

```mermaid
flowchart LR
  SIM[simFrame.world: winner(), guests] -->|read only| DRV[CrownDriver<br/>useFrame -2]
  DRV -->|phase, t, still| FX[crownFx<br/>src/scene/env.ts]
  FX --> CROWD[Crowd.tsx<br/>hang: hop + confetti hold<br/>ripple: cups]
  FX --> CAM[CameraRig.tsx<br/>azimuth offset in arc]
  STORE[useToy: playing, seeking, reducedMotion, cinematic] --> DRV
```

Nothing writes to the simulation. `CrownDriver` runs at priority -2, after `SimDriver` (-1) has pushed the world, the same
place `TwistDriver` runs. Crowd and the camera rig run at priority 0 and read `crownFx`, so each frame sees one phase.

## Components and Interfaces

### 1. `crownFx` (src/scene/env.ts)

A module-level object, like `twistFx`. It holds only numbers and a flag. Fields:

```ts
export type CrownPhase = 'idle' | 'wait' | 'hang' | 'arc'
export const crownFx = {
  phase: 'idle' as CrownPhase,   // current phase
  t: 0,                          // seconds into the current phase (wall clock, uncapped)
  arc: 0,                        // 0..1 progress through the arc, drives the camera offset and ripple
  still: false,                  // reduced motion: hold still, no hang, no arc
  winnerId: -1,                  // the winner the moment belongs to, -1 when none
}
```

Phase sequence: `idle` -> `wait` (until the next Hop_Peak) -> `hang` (1.0 s) -> `arc` (1.4 s) -> `idle`. Reduced motion
skips the hang: `wait` -> `arc`, with `still = true`. The `arc` phase then runs for the 3.0 s winner window and only drives
the raised cups (no camera offset, no ripple delay). Exposed on `window.__crown` through `exposeDev` (`src/dev.ts`) so the film script can read the
phase and the timing. Dev only.

Numbers live in one place: `CROWN_HANG_S = 1.0`, `CROWN_ARC_S = 1.4`, `CROWN_ARC_DEG = 8`, `CROWN_RIPPLE_M = 4` (radius),
`CROWN_RIPPLE_MPS = 4` (speed), `CROWN_CUP_RISE_S = 0.25`, all exported from `src/scene/env.ts`. They are not repeated
in the components.

### 2. `CrownDriver` (new, src/scene/CrownFx.tsx)

A component with `useFrame((state, delta) => ..., -2)`. Mounted beside `TwistDriver`. It reads `simFrame.world.winner()`,
`useToy.getState()` for `party.playing`, `party.seeking`, `reducedMotion`, `cinematic`. It writes only `crownFx`.

Logic per frame:

1. `win = simFrame.world.winner()`. If `win` is null, set idle, `winnerId = -1`, and cancel any running moment
   (Requirement 8.1).
2. If `win.id !== crownFx.winnerId` and the party is playing and not seeking and not `cinematic`: set `winnerId = win.id`,
   phase `wait`. If the party is seeking or not playing, set `winnerId = win.id` and stay idle (Requirement 1.2).
3. In `wait`: when `Math.abs(Math.sin(env.time * 6.2))` is at its peak, enter `hang` with `t = 0`. A peak is the first
   frame where the value starts to fall from a value near 1. Use the same formula as Crowd to find it.
4. In `hang`: `t += delta`. At `t >= 1.0`, enter `arc` with `t = 0`, `arc = 0`.
5. In `arc`: `t += delta`, `arc = clamp01(t / 1.4)`. At `arc >= 1`, enter `idle`.
6. If `reducedMotion` flips on, set `still = true`, and end the moment at once (`idle`). Cups go down (Requirement 6.5).

Reduced motion (`still = true`) skips `hang` and the arc. It goes straight from `wait` to `arc`, with `arc` running for the
3.0 s winner window so the raised cups hold for that window (Requirement 6.3). The camera offset is zero because the
camera rig checks `still` first.

`delta` is the real frame time. It is not capped, so the moment lasts the same wall time even after a long stall.

### 3. Crowd (src/scene/Crowd.tsx)

Three edits, all in the existing per-guest loop and the confetti block. No allocation, no new array.

- **Hang.** Where `hop` is set at lines 541 to 546: when `crownFx.phase === 'hang'`, use `hop = 1` (the Hop_Peak pose)
  and keep the winner's `lift` and `lean` from that value. Under reduced motion `hop` stays 0, as it is today.
- **Frozen confetti.** In the confetti block at lines 666 to 687: when `crownFx.phase === 'hang'`, skip the velocity and
  position loop and the `st.confettiAge += dt` step. Keep the material opacity from the last age so it does not flicker.
- **Ripple cups.** In the per-guest loop, around the cup placement at lines 590 to 597: when `crownFx.phase === 'arc'` and
  the winner index is valid, compute the guest's distance from the winner's render position (`px`, `py` against the
  winner's `px`, `py`, plain math). If distance is at most `CROWN_RIPPLE_M`, let `delay = distance / CROWN_RIPPLE_MPS`
  and `k = clamp01((crownFx.t - delay) / CROWN_CUP_RISE_S)`. The cup is drawn raised by `k` (the hand moves to the mouth
  pose the sip code already uses, `headY`), and it stays raised for the rest of the arc. It is set down as the arc ends.
  Under reduced motion (`still`), `k = 1` for every guest within the radius: no delay, no rise.
- The cup mesh capacity is the existing instanced count (`cups++`). Nearby guests can add cups. Check the instance count
  does not exceed the mesh's capacity (`MAX_GUESTS`).

Crowd keeps `st.winnerId` as it is. The crown edge code (lines 427 to 455) does not change. The moment does not reseed confetti.

### 4. CameraRig (src/scene/CameraRig.tsx)

Just before `place(c.position, s.cur.target, s.cur.az, s.cur.pol)` at line 640, add:

```
const arcOffset = crownArc(s)   // 0 unless the focus is the winner, the phase is arc and still is false
place(c.position, s.cur.target, s.cur.az + arcOffset, s.cur.pol)
```

`crownArc` is a small pure function in `env.ts` (or next to `CrownDriver`):
`CROWN_ARC_DEG * DEG * Math.sin(Math.PI * crownFx.arc)`. It is zero at the start and end of the arc, so the camera returns
to its framing with no jump. It is only applied when the rig's focus is the winner (the Follow state that holds the contest
focus at lines 459 to 461) and when `crownFx.still` is false. The camera rig never writes `s.cur.az` itself, so the offset
does not accumulate.

### 5. Reduced motion

Covered above. The contract: `crownFx.still` is set from `useToy.reducedMotion` by `CrownDriver`. Under still, Crowd shows
cups raised for the nearby guests for the winner window with no motion, the winner holds its reduced pose (no hop, as
today), confetti keeps today's reduced behaviour, and the camera does not move.

## Data Models

No new store fields. `crownFx` is render-only state. No new fields on `World`, `GuestBuffers`, `party.summary`, or the party
record. The sim's `winner()` is read as it is.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` establishes the pure world's repeatable replay that Property 1
depends on, but it does not mount the Crown scene and therefore does not prove the moment leaves that world alone.
Compare the same seed with and without the mounted moment for Property 1. Properties 2–7 are checked by the filmed
moment, reduced-motion take, and frame-path inspection described below.

1. **Same seed, same night.** The sim is not written to and the rng is not drawn from. Check: the summary at minute 180 is
   equal with and without the moment (task 6).
2. **Bounded moment.** Wait ≤ 0.507 s, Hang 1.0 s, Arc 1.4 s. Total ≤ 2.907 s, which fits inside the 3.0 s winner window and
   under 4 s.
3. **Frozen hang.** While `phase === 'hang'`, the winner's pose and the confetti positions do not change between frames.
4. **Bounded arc.** The camera offset is `8° · sin(π · arc)`, always within ±8° and zero at both ends.
5. **Reduced motion never moves the camera.** With `still`, the offset is zero and the camera's pose is unchanged.
6. **Ripple bounded.** A cup is raised only within 4 m, delayed by at most 1.0 s (4 m / 4 m/s).
7. **No allocation in the frame.** No `new`, array literal or closure inside `CrownDriver`'s `useFrame` or the Crowd loop.
   No `setState` in `useFrame`. No new light.

## Error Handling

- **Winner disappears mid-moment** (seek, restart, house change, new generation): `CrownDriver` ends the moment at once. The
  cups go down on the next frame, the camera offset is zero, and confetti resumes its normal life.
- **Index invalid**: Crowd checks the winner index is in range (`winIdx >= 0`) before reading its position. Otherwise it draws no
  ripple.
- **Trailer playing**: `useToy.cinematic` keeps the driver idle. The trailer owns its own camera and sim stepping.
- **Reduced motion switched on or off mid-moment**: on ends the moment at once (Requirement 6.5). Off takes effect at the next
  crown edge.
- **Seek into the winner window**: no Live_Crown, so no moment. The winner shows normally.
- **Stall in a frame**: the driver uses uncapped wall time, so a long stall ends the moment sooner rather than stretching it.

## Testing Strategy

The repository has no test framework and none is wanted (`.kiro/steering/tech.md`). Verification is by build, lint, looking,
and the same-seed summary check.

- **Build and lint.** `npm run check` after every task (`tsc -b && vite build`, then oxlint with zero warnings). `npm run unused`
  before the final commit.
- **Timing.** The film script reads `window.__crown` (phase, t, arc, still) every 50 ms during a live crown and writes the log next
  to the film. The check: the log shows wait ≤ 0.51 s, hang 1.0 s, arc 1.4 s, idle by 2.91 s after the crown edge.
- **Look (full motion).** One take at 1440x900 on the Owner_House: `seekParty(168)`, `playParty()`, capture the frames from 174.5 to 178.5
  minutes. Screenshots show the hang (confetti in the air, the winner at the top), the arc (the camera off its framing, see the
  angle in the log), and the ripple (cups up in rings from the winner).
- **Look (reduced motion).** The same take with `prefers-reduced-motion: reduce`. Screenshots show cups raised and the camera not moving
  (the camera pose in the log is constant).
- **Same seed.** Run seed S with the moment present and absent (a dev flag disables `CrownDriver` only for the run); compare
  `party.summary` at minute 180. Record both values in REPORT.md.
- **Evidence.** Screenshots and logs go to `docs/local/evidence/crown-moment/` (gitignored). Nothing is committed as an image.
