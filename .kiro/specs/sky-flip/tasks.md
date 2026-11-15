# Implementation Plan

- [x] 1. Hold the sky in the store
  - Add `skyHold: 0 | 1 | null` (initially `null`) and `flipSky()` to `ToyState` in `src/state/store.ts`;
    `flipSky` sets `s.haunt < 0.5 ? 1 : 0`
  - Clear `skyHold` in `seekParty`, `restartParty`, `reseedParty` and `setStage`
  - _Requirements: 1.1, 1.2, 2.1, 3.1, 3.2, 3.3_

- [x] 2. Make the sky a control
  - [x] 2.1 Drive Haunt from the hold in `src/ui/SkyClock.tsx`
    - The effect writes `skyHold ?? smoothstep(clamp01(minute / DARK_BY))`, with deps `[minute, hold, setHaunt]`
    - The held phase reads "daylight" for 0 and "after dark" for 1; the header comment drops "a read-out, not a
      control"
    - _Requirements: 1.3, 2.2, 3.4, 4.3_
  - [x] 2.2 Split out `SkyFlip`: the sun and moon glyph as
    `<button className="stepper__flip" data-testid="sky-flip">`
    - `aria-label` "Flip to night" / "Flip to day" from Haunt, `aria-pressed` while held, `onClick={flipSky}`
    - `SkyStatus` keeps the time and phase only
    - _Requirements: 4.1, 4.2_
  - [x] 2.3 Render `SkyFlip` in `src/ui/Stages.tsx` right after the `stage-plan` button while stage 2 is on, sitting
    inside the pill's right end
    - _Requirements: 4.1_
  - [x] 2.4 Style `.stepper__flip` in `src/ui/stages.css`
    - Button reset, 32 by 32 px hit area, hover lift by transform with `--dur-quick` and `--ease-pop`, a peach
      focus ring like `.photo__knob`'s, no fill; the same hit area in the phone block
    - _Requirements: 4.4, 4.5, 4.6_
  - [x]* 2.5 Check Property 2 and Property 3 in the dev console
    - **Property 2: The hold wins over the clock**
    - **Property 3: Taps alternate**
    - **Validates: Requirements 1.1, 1.2, 1.3, 2.2**

- [x] 3. Time the flip in the scene
  - [x] 3.1 Add `export const FLIP_S = 2.8` to `src/scene/env.ts` beside `lampThreshold`
    - _Requirements: 1.4_
  - [x] 3.2 Run the timed flip in `EnvDriver` (`src/scene/Scene.tsx`)
    - Module-level `flip` state; when `skyHold` changes to 0 or 1, ease `env.haunt` from its current value along
      `easeInOutSine` over `FLIP_S`; `null` hands back to the existing damp
    - Reduced motion snaps; the cinematic still forces 1 and ends any running flip; no allocation in `useFrame`
    - _Requirements: 1.4, 1.5, 1.7, 4.7_
  - [x]* 3.3 Film a day-to-night flip at 1440x900 from the street and step through it
    - **Property 5: Rooms catch in order**
    - **Validates: Requirements 1.4, 1.5**

- [x] 4. Checkpoint - `npm run check` passes and the change is filmed
  - Ensure the build and lint pass with zero warnings and `npm run unused` reports nothing new, ask the user if
    questions arise.

- [x] 5. Prove the night is untouched and the clock takes the sky back
  - [x]* 5.1 Dev console on both sample houses: party state before and after taps, then `seekParty(20)`,
    `restartParty()`, `reseedParty()` and a stage round trip
    - **Property 1: The night is untouched**
    - **Property 4: Moving through the night releases the sky**
    - **Validates: Requirements 2.1, 2.3, 3.1, 3.2, 3.3, 3.4**
  - [x]* 5.2 Listen to the clip from 3.3 with sound: one flip sound per tap, none for a burst inside 1.2 s
    - Counted in the dev cue log instead: the headless clip has no audio track (see design.md, Testing Strategy)
    - **Property 6: One flip, one sound**
    - **Validates: Requirements 1.6, 1.7**

- [x] 6. Keep the docs true
  - `docs/FEATURES.md` "Day to night": tap `sky-flip` under Drive it; the held state under States; under Gotchas,
    that a seek, restart, reseed or stage change clears the hold
  - `.kiro/steering/product.md` "The flip": the sky in the stepper is now a control
  - The glyph's place at the pill's end in `.design/decisions.md`; the roadmap row to `in review`; one line in
    `docs/local/status.md`; stills and the clip under `docs/local/evidence/sky-flip/`
  - The `docs/local/status.md` line is the lead's to write when the lane merges
  - _Requirements: 4.1, 4.3_

- [ ] 7. Recheck the sound gap and guest-state boundary.
  - Open because this requires a fresh filmed tap sequence and a state read while the party is live. Confirm one
    rate-limited flip sound and unchanged guest state before ticking.
  - _Requirements: 1.6, 2.3_
