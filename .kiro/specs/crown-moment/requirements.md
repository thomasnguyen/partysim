# Requirements Document

## Introduction

The costume contest ends at party minute 175 (10:55 pm). Its winner then hops under a crown while confetti bursts
(`src/scene/Crowd.tsx`, the crown edge at lines 427 to 455). This spec makes that moment the night's signature frame.
At the winner's highest hop, time seems to stop for about one second: the confetti hangs in the air and the winner
holds at the top. The camera arcs a few degrees around the winner. The crowd around the stage raises cups in a ripple
that spreads outward from the winner. Then everything resumes. The whole moment ends within 4 seconds of the crown.

The moment is visual only. The simulation (`src/sim/**`) does not change, so the same seed replays the same night.
Under reduced motion the moment is a held still: no arc, no hang animation, no ripple motion, with cups shown raised.

Out of scope: any change to the simulation, the winner rules, the contest vote, the winner's sound (`src/audio/foley.ts`
`winner(e)` stays as it is), the trailer (`src/trailer/**`, owned by another session), and the HUD.

## Glossary

- **Hauntplan**: the web app in this repository.
- **Party_Clock**: the simulated night's clock in party minutes. `MINUTES_PER_SECOND = 1` (`src/sim/types.ts`), so one
  party minute is one real second.
- **Contest_Winner**: the guest `simFrame.world.winner()` returns (`src/sim/world.ts`, proxied by `src/sim/host.ts`), or
  null. It is non-null for `WINNER_MINUTES = 3` party minutes after the crown (`src/sim/types.ts`).
- **Crown_Edge**: the frame where the Contest_Winner's id first differs from the id the scene last saw. Crowd already
  detects it at `Crowd.tsx` lines 427 to 455.
- **Live_Crown**: a Crown_Edge that happens while the party is playing and not seeking (`party.playing` true,
  `party.seeking` false, `src/state/store.ts`). A seek or a restart never starts the moment.
- **Hop_Peak**: an instant where the winner's hop is at its maximum. The hop is `Math.abs(Math.sin(env.time * 6.2))`
  (`Crowd.tsx` around line 544), so peaks come every 0.507 s.
- **Crown_Moment**: the whole effect: wait for a Hop_Peak, Hang, Arc and Ripple, then resume.
- **Hang**: a 1.0 s window after a Hop_Peak. The winner holds at the top of the hop and the confetti stops moving.
- **Arc**: a 1.4 s camera move that swings the camera's azimuth by at most 8 degrees around the winner and returns it.
- **Ripple**: cups raised on guests near the winner, each delayed by its distance from the winner at 4 m/s.
- **Ripple_Radius**: 4 m. Only guests within this distance from the winner raise a cup.
- **Crown_Fx**: the shared per-frame object in `src/scene/env.ts` that carries the moment's phase to the scene.
- **Reduced_Motion**: the browser reports `prefers-reduced-motion: reduce` at boot; `useToy.reducedMotion` is true.
- **Owner_House**: the owner's floor plan, which the app boots from `convex/homeHouse.ts`.

## Requirements

### Requirement 1: The moment starts on a live crown

**User Story:** As a host watching the contest, I want the winner's crowning to have a moment of its own, so that the
night has one frame to remember.

#### Acceptance Criteria

1. WHEN a Live_Crown happens, THE Crown_Fx SHALL enter the wait phase and start the Crown_Moment at the next Hop_Peak.
2. WHEN a Crown_Edge happens while the party is seeking or not playing, THE Crown_Fx SHALL stay idle and no Hang, Arc or
   Ripple SHALL run.
3. THE Crown_Moment SHALL start within 0.51 s of the Crown_Edge, the time to the next Hop_Peak.

### Requirement 2: The hang

**User Story:** As a viewer, I want the winner and the confetti to hold for a beat at the top of the hop, so that the
crowning feels like time stopped.

#### Acceptance Criteria

1. WHILE the Crown_Fx is in the hang phase, THE Crowd SHALL draw the Contest_Winner at the Hop_Peak pose and SHALL hold it
   there for the whole Hang.
2. WHILE the Crown_Fx is in the hang phase, THE Crowd SHALL keep every confetti piece at the position it had when the Hang
   began, and SHALL not advance the confetti's age, so that the confetti neither falls nor fades.
3. THE Hang SHALL last 1.0 s.
4. WHEN the Hang ends, THE Crowd SHALL resume the winner's hop and the confetti from the same positions and age, with no jump.

### Requirement 3: The arc

**User Story:** As a viewer, I want the camera to swing a little around the winner, so that the frame feels alive without
losing the winner.

#### Acceptance Criteria

1. WHILE the Crown_Fx is in the arc phase and the camera is framing the Contest_Winner, THE camera rig SHALL add an
   azimuth offset to the camera, eased, that peaks at no more than 8 degrees and returns to zero by the end of the Arc.
2. WHILE the camera is not framing the Contest_Winner, THE camera rig SHALL NOT add an azimuth offset.
3. THE Arc SHALL last 1.4 s.
4. WHEN the Arc ends, THE camera SHALL be at the azimuth it would have had without the moment, with no jump.

### Requirement 4: The ripple

**User Story:** As a viewer, I want the cups to rise in a wave that spreads outward from the winner, so that the crowd
seems to react to the crown.

#### Acceptance Criteria

1. WHILE the Crown_Fx is in the arc phase, THE Crowd SHALL show a raised cup on each guest within the Ripple_Radius of the
   Contest_Winner, whether or not that guest holds a cup in the party.
2. THE Ripple SHALL delay each guest's cup by that guest's distance from the Contest_Winner divided by 4 m/s, so the
   nearest guests raise first and the guests at the Ripple_Radius raise last.
3. THE cup raise for one guest SHALL take 0.25 s and SHALL lower again as the moment ends, so every cup is down when the
   moment is over.
4. THE Ripple SHALL not raise a cup for any guest outside the Ripple_Radius, and SHALL not change any guest's position.

### Requirement 5: The whole moment is short

**User Story:** As a host, I want the moment to be over before the viewer loses the thread, so that it never drags.

#### Acceptance Criteria

1. THE Crown_Moment, from the Crown_Edge to the end of the Arc and Ripple, SHALL last under 4 s.
2. THE Crown_Moment SHALL end no later than the end of the Contest_Winner window (3.0 s after the Crown_Edge), so the
   moment never outlives the winner it shows.
3. WHEN the Crown_Moment ends, THE Crown_Fx SHALL return to idle and the scene SHALL draw the winner and the crowd as it would
   without the moment.

### Requirement 6: Reduced motion holds a still

**User Story:** As a viewer who asked for reduced motion, I want the crowning to be a still frame with the cups raised,
so that nothing swings, hangs or ripples.

#### Acceptance Criteria

1. WHILE Reduced_Motion is on, THE Crown_Fx SHALL set its still flag and SHALL not run a Hang or an Arc.
2. WHILE the still flag is set, THE camera rig SHALL NOT move the camera for the moment.
3. WHILE the still flag is set, THE Crowd SHALL draw the Contest_Winner at its reduced-motion pose (no hop) and SHALL show a
   raised cup on each guest within the Ripple_Radius, with no delay and no motion, for the 3.0 s Contest_Winner window.
4. WHILE the still flag is set, THE Crowd SHALL NOT change confetti (it keeps the reduced-motion behaviour of
   `Crowd.tsx` today).
5. WHEN Reduced_Motion is turned on during a moment, THE Crown_Fx SHALL end the moment at once and the cups SHALL be set down.

### Requirement 7: Same seed, same night

**User Story:** As the host, I want a replay of a seed to be the same night, so that the moment never changes what happens.

#### Acceptance Criteria

1. THE Crown_Moment SHALL NOT write to the simulation, SHALL NOT draw from its random number generator, and SHALL NOT add
   any field to `World` or to the party summary.
2. WHEN the party is run with the same seed with the Crown_Moment present and absent, THE `party.summary` at party minute 180
   SHALL be the same.
3. THE Crown_Moment SHALL NOT change the sound of the winner (`src/audio/foley.ts` `winner(e)`).

### Requirement 8: The moment stops when its night stops

**User Story:** As the host, I want the moment to end cleanly when I restart, seek or change the house, so that no cup or
arc is left behind.

#### Acceptance Criteria

1. WHEN the Contest_Winner disappears during the moment (a seek, a restart, a house change or a new generation), THE
   Crown_Fx SHALL end the moment at once, and the cups SHALL be set down.
2. WHILE the trailer is playing (`useToy.cinematic`), THE Crown_Fx SHALL stay idle.
3. WHEN the moment is over, THE Crown_Fx SHALL leave no offset on the camera and no raised cup.

## Correctness Properties

These are the properties the design and the checks rely on.

- **Property 1: Same seed, same night.** The summary at minute 180 is equal with and without the moment (Requirement 7.2).
- **Property 2: Bounded moment.** From the Crown_Edge to idle, the moment lasts at most 0.507 + 1.0 + 1.4 = 2.91 s, under the
  3.0 s winner window and under 4 s (Requirements 5.1, 5.2).
- **Property 3: Frozen hang.** During the Hang, the winner's pose and every confetti position are equal from frame to frame
  (Requirement 2.1, 2.2).
- **Property 4: Bounded arc.** |camera azimuth offset| ≤ 8 degrees, and the offset is zero at the start and the end
  (Requirements 3.1, 3.4).
- **Property 5: Reduced motion never moves the camera.** With the still flag set, the camera's pose is the same across the
  moment (Requirement 6.2).
- **Property 6: Ripple bounded.** A guest raises a cup only if its distance is at most 4 m, and its delay is at most 1.0 s
  (Requirements 4.1, 4.2).

## Requirements traced to the roadmap row

- At the contest's end on the Owner_House, one take at 1440x900 shows the hang, the arc and the ripple in under 4 s
  (Requirements 1, 2, 3, 4, 5).
- Under reduced motion the take shows a held still (Requirement 6).
- The same seed replays the same night (Requirement 7).
