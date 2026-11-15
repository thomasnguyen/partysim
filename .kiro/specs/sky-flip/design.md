# Design Document

## Overview

Three small changes, one per layer:

1. **The store holds the sky.** `useToy` gains `skyHold: 0 | 1 | null` and `flipSky()`. The four actions that move
   through the night (`seekParty`, `restartParty`, `reseedParty`, `setStage`) clear it.
2. **The glyph becomes a button.** `SkyStatus` already writes `useToy.haunt` from the party minute. It now writes
   `skyHold ?? Clock_Haunt`. The sun and moon glyph moves out of the stage button, because a button cannot hold a
   button, into a sibling `SkyFlip` button at the pill's end.
3. **The scene times the flip.** `EnvDriver` eases `env.haunt` with `damp(…, 7, dt)`, which reaches its target in
   about 0.4 s and lights every room at once. When `skyHold` changes it runs a timed ease-in-out over `FLIP_S`
   (2.8 s) instead. Haunt then crosses the lamp thresholds (0.22 to 0.60) over about 0.7 s, so the rooms catch one
   by one. Measured in the code: a real house's rooms hash into a narrower band, so the owner's 7 rooms catch over
   0.33 s, the longhouse's 6 over 0.42 s and the cottage's 4 over 0.15 s (two on one frame).

Nothing else changes. The flip sound already plays on any Haunt step of 0.35 or more (`FLIP_STEP` in
`src/audio/sfx.ts`), and a flip is always a step of at least 0.5. The simulation never reads Haunt.

## Architecture

```
SkyFlip click ──▶ useToy.flipSky() ──▶ skyHold = haunt < 0.5 ? 1 : 0
seekParty · restartParty · reseedParty · setStage ──▶ skyHold = null
                                        │
SkyStatus effect [minute, skyHold] ──▶ setHaunt(skyHold ?? smoothstep(min(1, minute / DARK_BY)))
                                        │
                     ┌──────────────────┴────────────────────┐
                     ▼                                       ▼
EnvDriver (useFrame −2)                          audio/sfx.ts onStore
  skyHold just became 0|1 ─▶ timed flip:           |Δhaunt| ≥ FLIP_STEP ─▶ foley.flip
    lerp(from, to, easeInOutSine(t / FLIP_S))       (rate-limited by FLIP_GAP_MS)
  reduced motion ─▶ snap
  cinematic ─▶ 1, as today
  otherwise ─▶ damp(env.haunt, haunt, 7, dt), as today
                     │
                     ▼
  env.haunt ─▶ lamps (lampThreshold, switchOn), sky, grade, props, audio beds
```

## Components and Interfaces

### `src/state/store.ts`

- `skyHold: 0 | 1 | null`, initially `null`.
- `flipSky: () => set((s) => ({ skyHold: (s.skyHold ?? s.haunt) < 0.5 ? 1 : 0 }))`. Each tap is decided by the sky
  on screen now, so the taps alternate: night, day, night. It reads the hold first because `haunt` only takes the
  hold after `SkyStatus`'s effect runs, and two taps must alternate even before it has.
- `seekParty`, `restartParty`, `reseedParty` and `setStage` add `skyHold: null` to the state they already set.
  `setStage` clears it only when the stage really changes: pressing the pill already on is not moving through the
  night. `houseReset` (a sample picked, a plan loaded or applied) clears it too, because it restarts the night at
  minute 0 like `restartParty`.
- `setHaunt` is unchanged. Stage 1 (0.12) and stage 3 (1) keep writing Haunt as before, and the stage change that
  brings them about has already cleared the hold. The trailer writes 1 and restores the saved Haunt afterwards,
  as before.
- `src/audio/sfx.ts`: `sky-flip` joins `BY_TESTID` as `'none'`. Its `aria-pressed` would otherwise give it the toggle
  sound on top of the flip sound the store change already plays.

### `src/ui/SkyClock.tsx`

- The haunt effect becomes
  `useEffect(() => { setHaunt(hold ?? smoothstep(clamp01(minute / DARK_BY))) }, [minute, hold, setHaunt])`.
- The phase comes from the hold when there is one: `hold === 0 ? 'daylight' : hold === 1 ? 'after dark' : phaseOf(minute)`.
- `SkyFlip` (new export): the `.stepper__sky` glyph pair (sun and moon images, `--sun-k` and `--moon-k` weights as
  today) inside `<button className="stepper__flip" data-testid="sky-flip" aria-pressed={hold !== null}
  aria-label={haunt < 0.5 ? 'Flip to night' : 'Flip to day'} onClick={flipSky}>`, with the same words as its
  `title`, the tooltip the twist dice already use.
- `SkyStatus` keeps the time and the phase and drops the glyph. Its `aria-label` is unchanged.
- The file's header comment stops calling the sky "a read-out, not a control".

### `src/ui/Stages.tsx`

- While stage 2 is on, render `<SkyFlip />` right after the `stage-plan` button, inside the `<nav>`. A negative
  left margin lets the glyph sit inside the pill's right end, so the pill reads "2 · The night · 8:27 pm · dusk ☾".
  The pill's right padding grows by the glyph's width to make room for it (`has-sky` on the pill: 37 px, phone 36 px;
  the button's margin is `0 2px 0 -40px`, phone `0 0 0 -37px`, so the gaps to the next pill stay 6 and 5 px).
- `useStepperGlide` measures every child of the `<nav>`, so the button slides with the pill's end like any sibling
  (it is `position: relative` for that). It is new on a stage change, so it pops in (`--dur-arrive`, `--ease-pop`,
  after `--dur-quick`) once the pill's glass has grown to hold it, instead of hanging outside the glass.

### `src/ui/stages.css`

- `.stepper__flip`: button reset, a 32 by 32 px hit area around the 22 px glyph, `cursor: pointer`.
- Hover: the glyph lifts `translateY(-1px) scale(1.08)` over `var(--dur-quick)` `var(--ease-glide)`, not
  `--ease-pop`: DESIGN.md and eye-candy keep overshoot off hover. Transform only. Press: `scale(.9)` at
  `--dur-instant`.
- `:focus-visible`: the app's global ring (`index.css`, `--sun`), the one the pills beside it already show, drawn
  inside the button (`outline-offset: -2px`) so it clears the phase text. The stepper had a focus style after all.
- No fill. The sun and moon tokens and the existing halo carry the colour. The sun, the moon and the sun's halo
  cross over at `--dur-hero`, because a flip hands `haunt` from one side to the other in a single step.
- Phone (the phone block already in `stages.css`): same 32 px hit area. The halo breathes on phone as it did before;
  only reduced motion stops it. The status gets `line-height: 22px`: without the glyph, a phase that wraps onto the
  hidden line ("after dark") left the time riding 3 px high.

### `src/scene/env.ts`

- `export const FLIP_S = 2.8`: the flip's length in seconds. It is the scene's own motion, so it lives beside
  `lampThreshold` and not in `ui/motion.ts`, which the scene cannot import.

### `src/scene/Scene.tsx` (`EnvDriver`)

Module-level state, so nothing is allocated inside `useFrame`:

```ts
const flip = { from: 0, to: 0, t: -1, hold: null as 0 | 1 | null }
```

Per frame, before the existing damp:

- `s.skyHold !== flip.hold`: store it in `flip.hold`. If it is 0 or 1, set `flip.from = env.haunt`,
  `flip.to = s.skyHold` and `flip.t = 0`. If it is `null`, set `flip.t = -1`, and the damp carries Haunt back to
  the clock.
- `s.cinematic`: as today (target 1, damp 2.2); any running flip ends (`flip.t = -1`).
- `s.reducedMotion`: `env.haunt = target`, as today.
- `flip.t >= 0`: `flip.t += dt`, `u = min(1, flip.t / FLIP_S)`,
  `env.haunt = lerp(flip.from, flip.to, easeInOutSine(u))`, and `flip.t = -1` when `u` reaches 1.
- Otherwise: `damp(env.haunt, target, 7, dt)`, as today.

A tap during a running flip starts a new one from wherever `env.haunt` is, so the light never jumps.

## Data Models

```ts
// src/state/store.ts, in ToyState
/** the sky the host flipped to (0 day, 1 night), held over the party clock until a seek, restart, reseed, house
 *  change or stage change; null = the clock's own sky */
skyHold: 0 | 1 | null
flipSky: () => void
```

Nothing is persisted. The hold is a way of looking at the night, not part of the party record.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` does not mount the store, scene, or audio engine, so it does not
prove Properties 1–6. The state, lamp, and sound checks remain the dev-console and filmed checks below.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The night is untouched

*For any* party minute, playing state and sequence of Sky_Control taps, `party.playing`, `party.seed` and
`party.generation` are the same after the taps as before, and `party.minute` differs only by playback.

**Validates: Requirements 2.1, 2.3**

### Property 2: The hold wins over the clock

*For any* Sky_Hold `h` and any minute the clock reaches while it is set, `useToy.haunt === h`.

**Validates: Requirements 1.3, 2.2**

### Property 3: Taps alternate

*For any* sequence of taps with no seek, restart, reseed or stage change between them, the holds alternate, and
the first one is the opposite side of 0.5 from the Haunt before it.

**Validates: Requirements 1.1, 1.2**

### Property 4: Moving through the night releases the sky

*For any* minute `m`: after `seekParty(m)`, `restartParty()`, `reseedParty()` or a return to stage 2, `skyHold` is
`null` and `haunt === smoothstep(min(1, minute / 50))`.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

### Property 5: Rooms catch in order

*For any* day-to-night flip, each Room_Lamp switches on exactly once, on the first frame `env.haunt` passes its
`lampThreshold`, so the lamps light in rising threshold order over about 0.7 s.

**Validates: Requirements 1.4, 1.5**

### Property 6: One flip, one sound

*For any* tap at least 1.2 s after the previous flip sound, `foley.flip` plays exactly once.

**Validates: Requirements 1.6, 1.7**

## Error Handling

- **Taps faster than the flip:** each tap retargets from the current `env.haunt`. The light never jumps, and sound
  rate-limiting (`FLIP_GAP_MS` = 1200) keeps a burst of taps to one sound.
- **A tap, then the trailer:** "Preview my invite" can start the trailer from stage 2 with a hold set. `EnvDriver`
  forces full night during the cinematic regardless, and ends any running flip. Afterwards the trailer store
  restores the saved Haunt, which is the held value, so the hold outlives the trailer. Measured: that is true while
  the party clock is inside the trailer's window (minute 50 to 320). Before minute 50 the trailer moves the clock
  itself (`seekParty`), which clears the hold like any seek, so after it the sky follows the clock again.
- **A tap while the insight fix is replaying:** the replay is a restart, so it clears the hold. The house returns
  to the clock's daylight at minute 0, and the fix's own sound plays, not a second flip sound (`sfx.ts` already
  suppresses that).
- **Stage 2 is not on:** `SkyFlip` is not rendered, so there is nothing to tap.

## Testing Strategy

This repository has no test framework (AGENTS.md). Each property is checked by hand:

- **Properties 1 to 4:** in the dev console on `/?stage=plan`, read `__toyStore.getState()` before and after
  `flipSky()`, `seekParty(20)`, `restartParty()` and a stage round trip, on both sample houses. The read-out is
  pasted into `docs/local/evidence/sky-flip/notes.md`.
- **Property 5:** a clip at 1440x900 of a day-to-night flip from the street view, stepped frame by frame. The rooms
  catch one by one and none flicker back.
- **Property 6:** heard on the same clip, recorded with sound. One flip sound per tap. In practice the headless
  recording has no audio track, so the count comes from the dev cue log (`_cueLog` in `src/audio/party.ts`, which
  records every sound that actually played).
- **Requirement 4:** stills of the pill at 1440x900 and 390x844 (resting, hover, held), plus a keyboard pass
  (Tab to `sky-flip`, Enter flips).
- **Gates:** `npm run check` (build and lint, zero warnings) and `npm run unused` report nothing new.
