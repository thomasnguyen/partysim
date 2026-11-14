# Requirements Document

## Introduction

Stage 2 ("The night") today lets the host place decor toys, the reaper, a speaker, a second drinks table and food
tables, set each room's light, add timed events, and replay the same seed to compare a change (`compare()` in
`src/state/musicBeat.ts`, `setRoomLight` in `src/state/roomLightBeat.ts`). The house itself cannot be touched: doors
are always open, the furniture is fixed, the drinks table, the yard party tables and the fire pit stand where the
layout put them, and the only scare is the reaper.

This spec makes stage 2 play like a dollhouse: touch something and the guests react within seconds. Seventeen
features in three groups (hands on the house, the Halloween toy box, the loop), built in two phases. **Phase 1**
(requirements 1 to 7) is two foundations and five features: shut a door, push a room's furniture back, move a placed
toy, move the house's drinks table, party tables and fire pit, and the scare box. **Phase 2 (not started)**
(requirements 8 to 19) waits; its requirements are kept here so Phase 1's contracts leave room for them.

Out of scope for both phases: missions, scores, fail states, phone tuning of the new gestures beyond "does not break",
any new product, URL or price not already in `src/shop/catalog.ts`.

## Glossary

- **Hauntplan**: the web app in this repository (PartySim).
- **Host**: the person planning the party at stage 2, `/?stage=plan`, on a 1440x900 desktop.
- **World**: one simulated party, `src/sim/world.ts`, for a (layout, seed, generation).
- **Cue**: a timed host intervention stored with the party (`party.cues`), fed to the World through `HostInputs`, fired
  inside `step()` at its party minute. A seek or restart replays it.
- **Cue_Pin**: the mark a Cue leaves on the timeline track.
- **Arrangement**: untimed house state the host changed (doors shut all night, rooms pushed back, the drinks table,
  party tables and fire pit moved), stored as `useToy.arrangement` and applied to the Layout the scene and the World read.
- **Same_Seed_Replay**: rebuilding the World on the same seed after a change and seeking back to the minute the host
  was at, reading one number before and after (the pattern of `compare()` in `state/musicBeat.ts`).
- **Replay_Note**: the caption a Same_Seed_Replay shows: "<what> by <clock> <before> → <after> · same seed, illustrative".
- **Interior_Door**: an `Opening` of kind `door` on a wall that is not `exterior` and not the `front` door.
- **Door_Key**: the stable id of a door, `${wall.id}:${opening.at}` (today's `DoorSpec.id` in `scene/buildHouse.ts`).
- **Centre_Piece**: furniture that stands in a room's middle rather than on a wall: the ottoman (living, family), the
  dining table with its chairs (dining room, a kitchen that is not a galley).
- **Placed_Toy**: a decor toy in `useToy.props` (pumpkin, candle, ghost, fog).
- **Scare_Box**: the Scares section of the decor tray: Flicker, Door slam, Fog roll.
- **Startle**: the World putting a guest in `S.startled` with the existing fright-then-thrill mood change.
- **Shop_Sheet**: the "What to buy" sheet and its running total (`src/shop/catalog.ts` `linesFor`).

## Requirements

### Requirement 1: The cue contract (Phase 1, foundation)

**User Story:** As a host, I want what I do during the night to be part of the night, so that a seek or a restart
shows me the same party with my interventions in it.

#### Acceptance Criteria

1. WHEN the host adds a Cue at party minute `m`, THE World SHALL fire it on the first step whose minute passes `m`.
2. WHEN the host seeks backwards or restarts on the same seed, THE World SHALL fire every Cue again at the same step
   with the same effect.
3. WHILE a Cue is stored, THE Hauntplan SHALL draw one Cue_Pin for it on the timeline track at its minute.
4. WHEN the host clicks a Cue_Pin and then its remove control, THE Hauntplan SHALL delete the Cue and replay from the
   minute the host was at on the same seed.
5. IF the party already holds 64 Cues, THEN THE Hauntplan SHALL refuse a new Cue and say so in the control that made it.
6. THE World SHALL fire Cues without allocating inside `step()`.
7. WHEN the host reloads the page, THE Hauntplan SHALL restore the Cues with the rest of the night.
8. WHEN the house changes (another sample, an import, an edited plan), THE Hauntplan SHALL clear the Cues.

### Requirement 2: Arrangement and the same-seed replay (Phase 1, foundation)

**User Story:** As a host, I want a change to the house to show me what it did to the night, so that I can judge it.

#### Acceptance Criteria

1. WHEN the host changes the Arrangement, THE Hauntplan SHALL rebuild the World on the same seed with the change in
   it and seek back to the party minute the host was at.
2. WHILE the party minute at the change is 20 or later, THE Hauntplan SHALL show a Replay_Note with the number before
   and after, both read from the simulation.
3. THE Replay_Note SHALL carry the words "same seed" and "illustrative" and SHALL show no percentage or forecast.
4. THE scene and the World SHALL read the same arranged Layout, so that what is drawn is what guests walk round.
5. WHEN the host reloads the page, THE Hauntplan SHALL restore the Arrangement with the decor.
6. WHEN the house changes, THE Hauntplan SHALL drop Arrangement entries whose room, door or table no longer exists.

### Requirement 3: Shut the door (Phase 1, feature 1)

**User Story:** As a host, I want to click an interior door to shut it, so that I can close off a room and see where
the crowd goes instead.

#### Acceptance Criteria

1. WHEN the host clicks an open Interior_Door, THE Hauntplan SHALL shut it for the whole night, swing its leaf closed
   over 0.4 s, and start a Same_Seed_Replay.
2. WHEN the host clicks a shut Interior_Door, THE Hauntplan SHALL open it and start a Same_Seed_Replay.
3. WHILE a door is shut, THE World SHALL treat its opening as wall, and guests SHALL path round it.
4. IF shutting a door would cut the walkable route from the street to anything the night needs (a drinks table, a food
   table in effect, the reaper, an event's gathering spot, a lawn, the speaker), THEN THE Hauntplan SHALL refuse it,
   shake the leaf, and name what would be cut off ("Shutting this cuts the party off from the reaper").
4a. WHEN a shut door leaves a room with no walkable route from the street, THE Hauntplan SHALL accept it, say the room
   is off limits ("The garage is off limits tonight"), and THE World SHALL send no guest into that room all night.
5. WHILE a door is shut, THE door's leaf SHALL stay closed whatever guests stand near it.
6. THE front door, exterior doors and arches SHALL not be clickable as Interior_Doors.
7. THE Replay_Note for a door SHALL count the guests standing, at the minute, in the rooms the door closes off, else in
   the two rooms it joins and any it opens up. A room closed off that no guest stood in at the minute SHALL get the
   door's tag alone, with no Replay_Note.

### Requirement 4: Push it back (Phase 1, feature 2)

**User Story:** As a host, I want one tap to push a room's furniture to the walls, so that the room has floor to
gather on.

#### Acceptance Criteria

1. WHILE a room with a Centre_Piece is framed in its close-up, THE room controls SHALL offer "Push it back".
2. WHEN the host taps "Push it back", THE Hauntplan SHALL slide the room's Centre_Pieces against the wall span `pushedPieces()` chooses (any wall or corner that is clear of doors and wall furniture and stays in view at the default camera)
   over 0.6 s and start a Same_Seed_Replay.
3. WHEN the host taps "Put it back" in a pushed room, THE Hauntplan SHALL return the Centre_Pieces and start a
   Same_Seed_Replay.
4. WHILE a room is pushed back, THE walk grid SHALL block exactly the footprints of the pushed Centre_Pieces as drawn,
   and SHALL no longer block the room's middle.
5. IF a room has no Centre_Piece or no wall has a clear, in-view span long enough for them, THEN THE room controls
   SHALL not offer "Push it back".
6. WHILE a room is pushed back, THE looks and the place panel SHALL keep toys clear of the pushed Centre_Pieces.
7. THE Replay_Note for a push SHALL count guests who talked in the room by the minute.

### Requirement 5: Move anything you placed (Phase 1, feature 3)

**User Story:** As a host, I want to drag a toy I placed to another spot or room, or off the house to bin it, so that
decorating is play, not a form.

#### Acceptance Criteria

1. WHEN the host drags a Placed_Toy and releases it over a room floor, THE Hauntplan SHALL move it there with the
   existing landing squash, in that room.
2. WHILE a Placed_Toy is held, THE Hauntplan SHALL draw it lifted under the pointer and SHALL keep the camera still.
3. WHEN the host releases a Placed_Toy outside every room, THE Hauntplan SHALL remove it and show "Binned · Undo" for 4 s.
4. WHEN the host taps Undo, THE Hauntplan SHALL put the toy back where it was.
5. WHEN a toy moves rooms or is binned, THE place subtotals and the Shop_Sheet total SHALL change to match within one frame.
6. THE move SHALL not start a Same_Seed_Replay (decor toys do not change the simulation).

### Requirement 6: Move the drinks table, the party tables and the fire pit (Phase 1, feature 4)

**User Story:** As a host, I want to drag the house's own drinks table, the yard party tables and the fire pit, so that
I can lay out the yard myself.

#### Acceptance Criteria

1. WHEN the host drags the house's drinks table, a yard party table or the fire pit and releases it on a spot it can
   stand, THE Hauntplan SHALL leave it there and start a Same_Seed_Replay.
2. WHILE one is dragged over a spot it cannot stand, THE Hauntplan SHALL show its ring in the refusal colour and hold
   it at the last good spot.
3. THE drinks line, the hangout ring round a party table, the long table's gatherings, the decor's keep-out and the
   fire pit's no-circle ring SHALL follow the moved item.
4. THE Replay_Note SHALL count the average minutes per drink for the drinks table, and guests talking at the minute
   for a party table or the fire pit.
5. WHEN a look is applied, THE moved items SHALL stay where the host put them.

### Requirement 7: Scare box (Phase 1, feature 6)

**User Story:** As a host, I want to pick a scare and tap a room or a yard spot, so that I can see who it frightens.

#### Acceptance Criteria

1. WHEN the host picks Flicker, Door slam or Fog roll and taps a room or a yard spot, THE Hauntplan SHALL add a scare
   Cue at the playhead's minute and draw its Cue_Pin.
2. WHEN a Flicker Cue fires, THE room's lamps SHALL stutter for 3 s and THE World SHALL Startle every guest inside that room.
3. WHEN a Door slam Cue fires, THE room's nearest Interior_Door SHALL swing shut hard and back open over 1.2 s and THE
   World SHALL Startle every guest within 2.5 m of it.
4. WHEN a Fog roll Cue fires, a fog bank SHALL roll out over 4 s and THE World SHALL Startle every guest within 3 m of its spot.
5. IF the host taps a yard spot with Door slam, or a room with no Interior_Door, THEN THE Hauntplan SHALL refuse it and
   say "Door slam needs a room with an inside door".
6. WHERE a scare's prop has a product in `src/shop/catalog.ts`, THE Shop_Sheet SHALL list it for that scare; a Fog roll
   in a room counts one foggy room (`fog-400`), a Fog roll in the yard counts one yard fog machine (`fog-1200`), each
   only where no fog toy or fog machine already covers that place.
7. WHERE a scare has no product in `src/shop/catalog.ts` (Flicker, Door slam), THE Scare_Box SHALL say "Not on the
   shopping list yet" and THE Shop_Sheet SHALL list nothing for it.
8. THE scares SHALL be scary, not graphic: light, sound and fog only; no blood, no injury, no faces.
9. WHILE the party is playing, THE Startle a scare causes SHALL be visible within 1 s of the tap (the startle bang over
   the guests' heads).

### Requirement 8: Free furniture (Phase 2, not started; feature 5)

**User Story:** As a host, I want to drag and turn single sofas, chairs and tables, so that I can lay a room out myself.

#### Acceptance Criteria

1. WHEN the host drags a movable furniture piece inside its room and releases it, THE Hauntplan SHALL leave it there
   and start a Same_Seed_Replay.
2. THE walk grid, the scene and the looks SHALL read one pure furniture module, so that guests walk round exactly what is drawn.
3. WHEN the host rotates a selected piece, THE Hauntplan SHALL turn it 45 degrees per tap.

### Requirement 9: Your scare is in the trailer (Phase 2, not started; feature 7)

**User Story:** As a host, I want the trailer's scare beat to show my best scare, so that the invite shows my night.

#### Acceptance Criteria

1. WHEN the trailer plays and a scare Cue has startled guests, THE trailer SHALL fly its scare beat to the scare Cue
   that startled the most guests.
2. IF no scare Cue has startled anyone, THEN THE trailer SHALL fly to the reaper as today.

### Requirement 10: Pick up a guest (Phase 2, not started; feature 8)

**User Story:** As a host, I want to lift a pawn and drop it elsewhere, so that I can move a guest.

#### Acceptance Criteria

1. WHEN the host holds a pawn for 300 ms, THE Hauntplan SHALL lift it and pause the night.
2. WHEN the host drops it on a walkable spot, THE World SHALL place the guest there, Startle them and let them rejoin,
   stored as a Cue.

### Requirement 11: Paint the night (Phase 2, not started; feature 9)

**User Story:** As a host, I want to brush bright, cozy or dark across room floors, so that lighting is one gesture.

#### Acceptance Criteria

1. WHILE the host drags the light brush, THE rooms under it SHALL take the brush's light.
2. WHEN the host releases the brush, THE Hauntplan SHALL run one Same_Seed_Replay for every room it changed.

### Requirement 12: Guest traits (Phase 2, not started; feature 10)

**User Story:** As a host, I want to read a guest's temperament and mark a named guest easily scared.

#### Acceptance Criteria

1. THE guest card SHALL show the words "timid" or "curious" when the guest's trait passes 0.5, and never a number.
2. WHEN the host marks a named guest "easily scared", THE World SHALL treat that guest as timid on every replay.

### Requirement 13: Play the ghost (Phase 2, not started; feature 11)

**User Story:** As a host, I want to steer a sheet-ghost pawn, so that I can haunt the party myself.

#### Acceptance Criteria

1. WHILE the host steers the ghost, THE World SHALL Startle guests within its reach, and the path SHALL be stored as a Cue track.

### Requirement 14: The host pawn (Phase 2, not started; feature 12)

**User Story:** As a host, I want to place myself as a lantern pawn, so that I can see who I would meet.

#### Acceptance Criteria

1. WHEN a guest passes within 1.5 m of the host pawn, THE guest SHALL greet it with an emote, stored as a Cue track.

### Requirement 15: Conga line (Phase 2, not started; feature 13)

**User Story:** As a host, I want a conga event, so that the party snakes through the house.

#### Acceptance Criteria

1. WHILE a conga event is under the clock, its guests SHALL follow a leader through the rooms in single file on the beat.

### Requirement 16: The last take as a picture (Phase 2, not started; feature 14)

**User Story:** As a host, I want to see where the guests stood last take, so that a change reads at a glance.

#### Acceptance Criteria

1. WHEN a Same_Seed_Replay arrives at its minute, THE previous take's guests SHALL stand as faint pawns beside the live
   ones for 4 s.

### Requirement 17: Trouble pins (Phase 2, not started; feature 15)

**User Story:** As a host, I want to drop trouble on the timeline (the ice runs out, the power trips, a neighbour
complains, rain on the yard, gatecrashers), so that I can rehearse a bad moment.

#### Acceptance Criteria

1. WHEN the host drops a trouble pin, THE World SHALL play that incident at its minute as a Cue.
2. THE Hauntplan SHALL offer no mission, score or fail state for a trouble pin.

### Requirement 18: Host's wishes (Phase 2, not started; feature 16)

**User Story:** As a host, I want up to three soft wishes for the night shown as rings, so that I can see what held.

#### Acceptance Criteria

1. THE Hauntplan SHALL let the host pick at most three wishes from a fixed list of soft sentences.
2. WHEN a wish breaks, its ring SHALL crack and name the minute, with the word "illustrative".

### Requirement 19: Find my limit (Phase 2, not started; feature 17)

**User Story:** As a host, I want to see where my house gives first as the guest count rises.

#### Acceptance Criteria

1. WHEN the host asks for the limit, THE Flow tag SHALL name the place that jams first and the guest count, worded
   "on this rehearsal", and SHALL never call it a capacity.
