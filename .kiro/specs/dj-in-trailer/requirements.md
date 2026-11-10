# Requirements Document

## Introduction

A DJ set on the night (`dj` preset, `src/sim/types.ts`) stands a booth at the speaker (`src/scene/DjBooth.tsx`) and packs
its share of the crowd round it. The trailer (`src/trailer/`) does not know about it: the take starts at whatever party
minute is current (fast-forwarded to minute 68 when the party is early or over), so the set is usually not playing, and the
backyard beat (9 to 15 s) frames the bar, the patio and the long table, wherever the booth stands.

With this change, a night that has a DJ set plays its trailer from inside the set, and the camera's party beat orbits the
booth and the packed dance floor round it, on screen and in the saved MP4. The roadmap row names "the night beat"; the
trailer's own night beat (18 to 22 s) is lights-out, where last call empties the house, so the party beat in the backyard
is the one that shows the floor (logged in `.design/decisions.md`). A night without a DJ set plays exactly as before.

Out of scope: the sim (`src/sim/**`), the title cards' text and timing, the guest page.

## Glossary

- **Hauntplan**: the web app in this repository.
- **Trailer**: the 22 s cinematic (`useToy.cinematic`), its camera flight (`src/trailer/flight.ts`), its cards and its MP4 export.
- **Trailer_Session**: `session` in `src/trailer/store.ts`: what the take borrows from the party (haunt, minute) and gives back.
- **Flight**: `planFlight` in `src/trailer/flight.ts`, flown by `src/scene/CameraRig.tsx` in trailer mode.
- **Backyard_Beat**: `BEATS.backyard` in `src/trailer/timeline.ts`, 9 to 15 s.
- **Headline_Set**: the DJ set the trailer shows: the earliest event on the timeline whose style is `dj`.
- **Booth_Spot**: `eventSpotOf(set, layout, attraction, yardProps)` for the Headline_Set, the spot the booth, ring and guests use.
- **Dance_Floor**: the Headline_Set's gathering: guests in rings from `DJ_FLOOR_R0` (1.5 m) round the Booth_Spot.

## Requirements

### Requirement 1

**User Story:** As a host, I want the trailer to play while my DJ set is on, so that the dance floor is full when the camera gets there.

#### Acceptance Criteria

1. WHEN the Trailer starts and the timeline has a Headline_Set, THE Trailer_Session SHALL seek the party to the minute that puts the Backyard_Beat's start 6 party minutes into the set (fewer when the set is shorter than 13 minutes), never below minute 0.
2. WHEN a Trailer with a Headline_Set ends, THE Trailer_Session SHALL put the party clock back where it was before the take.
3. WHEN a Trailer is restarted in record mode, THE Trailer_Session SHALL start the new take from the same party minute as the first.
4. IF the timeline has no DJ set, THEN THE Trailer_Session SHALL choose the take's starting minute exactly as before (minute 68 outside 50 to 320, else the current minute).

### Requirement 2

**User Story:** As a guest watching the trailer, I want to see the packed dance floor round the booth, so that the night looks like a party worth coming to.

#### Acceptance Criteria

1. WHILE the Backyard_Beat plays and the timeline has a Headline_Set, THE Flight SHALL centre the Booth_Spot and frame the Dance_Floor (a 3.4 m radius round the booth) inside the band from 20 % to 80 % of the viewport's width and 14 % to 62 % of its height, at 1440x900.
2. WHILE the Backyard_Beat plays with a Headline_Set, THE Flight SHALL keep the beat's slow 12 degree orbit and its ease-in from the inside beat.
3. IF the timeline has no DJ set, THEN THE Flight SHALL fly every beat exactly as before.
4. WHILE `prefers-reduced-motion` is on, THE Flight SHALL hold the hero frame as before (the booth and floor show only where the hero frame holds them).
5. THE Trailer SHALL show no loudness or dance count for the set; the cards are unchanged.

### Requirement 3

**User Story:** As a host, I want the saved trailer to match what I watched, so that the file I send shows the dance floor too.

#### Acceptance Criteria

1. WHEN the host saves the trailer (`trailer-export`) with a Headline_Set on the night, THE Trailer SHALL record the booth and the Dance_Floor in the MP4 during the Backyard_Beat.
