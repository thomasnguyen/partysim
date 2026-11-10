# Requirements Document

## Introduction

Hauntplan reads `prefers-reduced-motion` once at boot into `useToy.reducedMotion` (`src/state/store.ts`), and most
scene moments already branch on it: the sky flip snaps (`EnvDriver` in `src/scene/Scene.tsx`), the DJ booth holds its
records and its beat glow (`src/scene/DjBooth.tsx`), the speaker's ripples and cone stop (`src/scene/Speaker.tsx`), the
dance hop stops (`src/scene/Crowd.tsx`), path fog stops drifting (`src/scene/props/Fog.tsx`), the plan-ink cut is
skipped (`InkDriver` in `src/scene/PlanInk.tsx`), the room close-up cuts instead of gliding (`CameraRig.tsx` focus
branch), the trailer holds the hero shot with no lightning and no bats (`src/scene/TrailerBeats.tsx`,
`lightning(t, reduced)`), and the twists keep their darkness without flashes or stutters (`src/scene/TwistFx.tsx`).

This spec audits every moment added in the last passes with reduced motion on, films each with and without it, and
closes the gaps the audit found: the trailer's jack-o'-lanterns still flare hot on the scare (a flash), and the arrival
wave's car still drives in, swings and rocks its nose on the brakes (`src/scene/ArrivalWave.tsx`). Under reduced
motion the viewer sees held stills that still read what each moment shows.

Out of scope: the simulation (`src/sim/**`): guests still walk from place to place, since the party itself is the
content; the trailer modules (`src/trailer/**`), owned by another session; the stage chrome (`Stages.tsx`, `Hud.tsx`).

## Glossary

- **Hauntplan**: the web app in this repository.
- **Reduced_Motion**: the browser reports `prefers-reduced-motion: reduce` at boot; `useToy.reducedMotion` is true.
- **Scene**: the three.js world in `src/scene/`.
- **Moment**: one of the sky flip, the DJ set, the speaker dance floor, RSVP walk-ins, the arrival wave, path fog,
  the room close-up, the plan-ink cut, the trailer beats (lightning, bats, lights-out, pumpkin eyes) and the twists.
- **Camera_Move**: the camera's position, target or zoom changing across frames without a drag or wheel by the viewer.
- **Hop**: a guest, pawn or prop rising and falling on a beat or a step, or growing in with an overshoot.
- **Flash**: a scene light or emissive value rising by more than half its level within 250 ms and falling again.
- **Still_Drift**: the mean per-pixel difference between two frames 1 s apart with the party paused, 0 to 255.

## Requirements

### Requirement 1

**User Story:** As a viewer who asked their system for reduced motion, I want every moment to hold still, so that
nothing on the screen moves the camera, hops or flashes.

#### Acceptance Criteria

1. WHILE Reduced_Motion is on, THE Scene SHALL make no Camera_Move during the sky flip, the room close-up, the
   plan-ink cut or the trailer.
2. WHILE Reduced_Motion is on, THE Scene SHALL show no Hop at the DJ set, the speaker dance floor, the RSVP walk-ins
   or the arrival wave.
3. WHILE Reduced_Motion is on, THE Scene SHALL show no Flash in the trailer (lightning, the pumpkins' stare glow) or
   in any twist (flash, power-cut dip, flicker stutter).
4. WHILE Reduced_Motion is on, THE arrival wave's car SHALL stand parked at the kerb by the gate from minute 0, with
   no swing and no nose dip.
5. WHILE Reduced_Motion is on AND the party is paused, THE Scene SHALL show a Still_Drift under 0.5 at the sky flip,
   the DJ set, the speaker dance floor and the arrival wave (the RSVP walk-ins walk on real time and the trailer runs on
   its own clock; Properties 2 and 3 cover them).

### Requirement 2

**User Story:** As a viewer with reduced motion on, I want each held still to read what the moment shows, so that
I lose the movement and not the meaning.

#### Acceptance Criteria

1. WHILE Reduced_Motion is on AND a DJ set is live, THE Scene SHALL show the booth lit and its crowd gathered round it.
2. WHILE Reduced_Motion is on, THE sky flip SHALL land the house in its night (or day) look on the next frame.
3. WHILE Reduced_Motion is on AND the arrival wave runs, THE Scene SHALL show the parked car with its headlight pool
   lit until the engine goes off.
4. WHILE Reduced_Motion is on AND a twist is live, THE Scene SHALL keep the twist's darkness and glows.
5. WHILE Reduced_Motion is off, THE Scene SHALL play every Moment as before this change.
