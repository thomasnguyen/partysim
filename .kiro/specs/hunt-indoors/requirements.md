# Requirements Document

## Introduction

The scavenger hunt (`scavenger-hunt` in `EVENT_PRESETS`, `src/sim/types.ts`) has a Lights out twist (`lights-out` in
`GAME_RULES`, `src/sim/games.ts`): the house goes dark and the hunters search it by glow stick (`src/scene/TwistFx.tsx`).
Today the hunt's walk (`huntPoint`, `goHunt` in `src/sim/world.ts`) sends each hunter to a random room, or 30 % of the
time to the yard, at a normal walk, and a crowd heading for one back door jams in it. So the dark house stays nearly
empty when the lights go out: with seed 1031 and 50 guests, 3 of 26 hunters are inside the owner's house 3 party minutes
in (Corner Cottage 2 of 27, Long Bungalow 6 of 28), and the house fills only after ten or more minutes.

This change makes the lights going out the hunt's start: every free hunter dashes into the nearest room, hunters
file through a door without jostling, and from the second clue on the hunt walks as before. Only a lights-out hunt
changes: a night with no hunt, or with a hunt with another twist or none, replays exactly as it did.

Out of scope: the twist's lighting (`TwistFx.tsx`), the clue mix after the first leg (`HUNT_INDOORS`), hunters who are
in the drinks line or at another game when the hunt begins (they join when free, as today), the trailer.

## Glossary

- **Hauntplan**: the web app in this repository.
- **Sim_World**: the party simulation, `createWorld` in `src/sim/world.ts`.
- **Lights_Out_Hunt**: a style-`none` event whose twist's `fx` is `lights-out` (today only the scavenger hunt's Lights out).
- **Hunter**: a guest the Sim_World put in on the style-`none` event under way (`noneRole` is 1); `inspect` reads `DOING.hunting` for them while free.
- **Attending_Guests**: `summary().attending` during the hunt: every Hunter not on the way home.
- **Inside**: a guest's position lies inside a ground-floor room rectangle of the Layout (`layout.rooms`).
- **First_Leg**: a Hunter's dash into the nearest room at the start of a Lights_Out_Hunt (`huntLegs` is 1).
- **Night_Fingerprint**: for one house, seed and timeline, `summary()` (attending, vibe) plus a hash of every guest's position, read at a set of party minutes.

## Requirements

### Requirement 1

**User Story:** As a host, I want the hunters to run into the dark house when the lights go out, so that the twist reads as a hunt through my rooms from its first moment.

#### Acceptance Criteria

1. WHEN a Lights_Out_Hunt begins, THE Sim_World SHALL send every Hunter who is free (socializing, wandering or walking) toward a reachable spot inside the room nearest that Hunter.
2. WHILE a Hunter is on the First_Leg of a Lights_Out_Hunt, THE Sim_World SHALL move that Hunter at `HUNT_SCRAMBLE` (2.8) times their walk speed.
3. WHILE two Hunters are both on the First_Leg of a Lights_Out_Hunt, THE Sim_World SHALL NOT push them apart or hold either back in the separation pass.
4. WHEN a Hunter's First_Leg ends, THE Sim_World SHALL pick that Hunter's next clues with `huntPoint` as before.
5. IF a Hunter first sets off more than `HUNT_DASH_WINDOW` (3 party minutes) after a Lights_Out_Hunt began, THEN THE Sim_World SHALL send that Hunter to `huntPoint` at a normal walk.
6. WHEN the host changes the twist of a hunt under way, THE Sim_World SHALL read the new twist from the next step.
7. WHEN 3 party minutes of a Lights_Out_Hunt have passed, THE Sim_World SHALL have at least one third of Attending_Guests Inside, on the owner's house, Corner Cottage and Long Bungalow, with 50 guests and seeds 1031 and 7.

### Requirement 2

**User Story:** As a host, I want every other night to stay the night I planned, so that Restart and my comparisons still mean something.

#### Acceptance Criteria

1. WHERE no style-`none` event is on the timeline, THE Sim_World SHALL produce the same Night_Fingerprint as before the change for the same house and seed.
2. WHERE the hunt has no twist or a twist other than Lights out, THE Sim_World SHALL produce the same Night_Fingerprint as before the change for the same house and seed.
3. THE Sim_World SHALL replay a Lights_Out_Hunt identically for the same house, seed and timeline.
4. THE Sim_World SHALL allocate nothing per step for the dash (no `new`, array literal or closure inside `step()`).

### Requirement 3

**User Story:** As a viewer, I want the dash to look like people hurrying into a dark house, so that it reads as a scare beat and not a glitch.

#### Acceptance Criteria

1. WHILE Hunters dash in, THE Hauntplan SHALL draw them hurrying through the doors with no guest crossing a wall, on the owner's house at 1440x900.
2. THE Hauntplan SHALL keep the change honest: the measured shares are reported as illustrative sim read-outs, never as a claim about real guests.
