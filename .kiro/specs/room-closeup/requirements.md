# Requirements: Room close-up

Roadmap row: tap a room tag and the camera punches in, the rest of the house dims, the room's furniture, props and
guests read at toy scale; tap again to come back.

## Requirements (EARS)

1. **When** the host taps the closed room tag ("Living room +"), the system **shall** glide the camera in to frame
   that room, select it, and open its controls with Back first.
2. **When** a room's controls are open outside a close-up, the system **shall** offer "Look in", which frames that
   room the same way.
3. **While** a room is framed, the system **shall** dim everything on screen outside the room's box (floor to wall
   tops) and keep the room itself at full brightness.
4. **While** a room is framed, the system **shall** hold the room in the free band of the screen at between 1.5x and
   2.55x the home zoom, so its furniture, props and guests read at toy scale.
5. **While** a room is framed, the system **shall** float the room's tag above its back wall, clear of the floor.
6. **When** the host taps Back, presses Escape, or wheels, pinches or drags the view, the system **shall** glide back
   to the view before (or hand the camera to the gesture) and lift the dim.
7. **When** the host picks another room (a floor click or a toy dropped in it) during a close-up, the system **shall**
   glide to that room.
8. **When** the host changes house, opens the editor, changes stage, starts the trailer, picks the reaper, or asks
   for an event's punch-in, the system **shall** end the close-up.
9. **While** a room is framed, the system **shall not** let follow lean in to events.
10. **Where** reduced motion is set, the system **shall** cut to the shot and the dim without a glide.

## Acceptance

Every room in both samples (Corner Cottage: 4 rooms, Long Bungalow: 6) has a framed close-up at 1440x900, and the
tap-again return is visible. The frame budget holds while in close-up: renderMs at or under home, no new draw
calls, no new material or pass.

## Out of scope

Phone tuning (it has a band, unverified), per-guest highlighting, zoom or pan inside the close-up, saving the
close-up across reloads.
