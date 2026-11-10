# Requirements Document

## Introduction

The flip is the first of the four moments: the same house, daylight to haunted night. Today the sky in stage 2's
stepper pill (`sky-clock`, `src/ui/SkyClock.tsx`) is a read-out, not a control. The house darkens only as the
party's first 50 minutes pass, and the only way to show the flip is to scrub the timeline back to the left edge
and forward again.

This feature makes the sky a control. One tap flips the same house between daylight and haunted night, and each
room's lamp catches at its own moment. The party clock, the seed and every guest carry on untouched. Moving through
the night (a seek, a restart, a stage change) hands the sky back to the clock.

Out of scope: a draggable sun, a day or night setting saved with the party, the trailer (always night), the guest
page (always night) and stage 1's near-day light.

## Glossary

- **Hauntplan**: the web app in this repository.
- **Host**: the person planning the party on a laptop.
- **Sky_Control**: the sun and moon glyph at the end of stage 2's stepper pill, made a button by this feature
  (`data-testid="sky-flip"`).
- **Sky_Status**: the read-out in the same pill: party time and phase (`data-testid="sky-clock"`).
- **Haunt**: the day-to-night dial, 0 day to 1 night (`useToy.haunt`); `env.haunt` is the eased value the scene
  draws.
- **Party_Clock**: the party minute (`useToy.party.minute`) and its playback.
- **Clock_Haunt**: the Haunt the Party_Clock asks for: `smoothstep(min(1, minute / DARK_BY))`, with `DARK_BY` = 50.
- **Sky_Hold**: a Haunt of 0 or 1 set by the Sky_Control that takes precedence over Clock_Haunt until it is
  cleared (`useToy.skyHold`).
- **Flip**: the timed change of `env.haunt` from its current value to a new Sky_Hold.
- **Room_Lamp**: a room's lamp, which switches at its own Haunt (`lampThreshold` in `src/scene/env.ts`) with the
  existing stutter (`switchOn`).

## Requirements

### Requirement 1

**User Story:** As a host, I want to tap the sky and watch my house go from daylight to haunted night or back, so
that I can show the flip at any moment of the night.

#### Acceptance Criteria

1. WHEN the Host activates the Sky_Control while Haunt is below 0.5, THE Hauntplan SHALL set Sky_Hold to 1
2. WHEN the Host activates the Sky_Control while Haunt is 0.5 or above, THE Hauntplan SHALL set Sky_Hold to 0
3. WHILE Sky_Hold is set, THE Hauntplan SHALL keep Haunt equal to Sky_Hold at every Party_Clock minute
4. WHEN Sky_Hold is set, THE Hauntplan SHALL move `env.haunt` from its current value to Sky_Hold over 2.8 s on an
   ease-in-out curve
5. WHEN a Flip passes a Room_Lamp's threshold, THE Hauntplan SHALL switch that Room_Lamp with its existing stutter,
   so that the rooms catch one after another and not together
6. WHEN a Flip starts at least 1.2 s after the previous flip sound, THE Hauntplan SHALL play the existing flip
   sound (`foley.flip`) once
7. WHERE the viewer's system requests reduced motion, THE Hauntplan SHALL set `env.haunt` to Sky_Hold in one frame
   and play the flip sound without its whoosh

### Requirement 2

**User Story:** As a host, I want the party to carry on while I flip the sky, so that the flip shows my real night
and does not reset it.

#### Acceptance Criteria

1. THE Sky_Control SHALL leave the Party_Clock minute, its playing state, the seed and the generation unchanged
2. WHILE the party plays with Sky_Hold set, THE Sky_Status SHALL advance the party time as it does without a hold
3. THE Sky_Control SHALL leave every guest's state unchanged

### Requirement 3

**User Story:** As a host, I want the sky to follow the clock again as soon as I move through the night, so that
the timeline and the sky never disagree for long.

#### Acceptance Criteria

1. WHEN the Host seeks the party (`timeline-track` or `seekParty`), THE Hauntplan SHALL clear Sky_Hold
2. WHEN the party restarts or reseeds, including the insight fix's replay, THE Hauntplan SHALL clear Sky_Hold
3. WHEN the stage changes, THE Hauntplan SHALL clear Sky_Hold
4. WHEN Sky_Hold is cleared, THE Hauntplan SHALL return Haunt to Clock_Haunt with the easing used today

### Requirement 4

**User Story:** As a host, I want the sky to look and behave like a control, so that I find the flip without being
told.

#### Acceptance Criteria

1. THE Sky_Control SHALL be its own `<button>` with `data-testid="sky-flip"`, outside the stage button
2. THE Sky_Control SHALL carry the accessible name "Flip to night" while Haunt is below 0.5 and "Flip to day"
   otherwise, and `aria-pressed="true"` while Sky_Hold is set
3. WHILE Sky_Hold is 0, THE Sky_Status SHALL show the phase "daylight"; WHILE Sky_Hold is 1, it SHALL show
   "after dark"
4. THE Sky_Control SHALL have a hit area of at least 32 by 32 px at 1440x900 and at 390x844
5. WHEN the pointer hovers the Sky_Control, THE Hauntplan SHALL lift the glyph with a transform only, timed by the
   motion tokens in `src/index.css`
6. THE Sky_Control SHALL add no saturated orange fill, so that "Preview my invite" stays the one bright thing
7. WHILE the trailer plays, THE Hauntplan SHALL hold full night whatever Sky_Hold is
