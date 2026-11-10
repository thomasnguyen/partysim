# Trailer beats: lightning, bats, lights-out

Roadmap row: three trailer beats. A lightning frame on the scare beat, a bat flock across the date card, and a
lights-out ending driven by departures with one porch light left on. Each shows on screen and in the exported MP4.

## Requirements

### R1. Lightning on the scare
**When** the reaper fires (`SCARE_FIRE_AT`, 15.45 s),
**the system shall** turn the frame cold and bright for one strike (held at least 80 ms, so a 30 fps file keeps it),
then let it fall within about 0.3 s with one fainter return stroke,
**so that** the scare lands as a strike of light, not a cut.

**Acceptance:** a frame of the exported MP4 at about 15.47 s and a screen capture at the same moment both show the
yard washed white-blue; frames before 15.4 s and after 15.8 s are unchanged.

### R2. Bats across the date card
**While** the date card is up (from 4.8 s for 2.3 s),
**the system shall** fly a flock of seven bats across the frame, right to left and rising through the card, wings
beating,
**so that** the date arrives with something moving through the house.

**Acceptance:** MP4 frames between 5.3 and 6.1 s and a screen capture at 5.7 s show the flock crossing the card.

### R3. Lights-out driven by departures
**When** the night beat starts (18 s),
**the system shall** call last call in the simulated party and run it fast enough that the guests head home before
the iris closes, and
**while** guests leave, **the system shall** dim each room's lamp and windows by the share of the guests who were in
(or nearest to) that room at last call, switching the room off when its last one has gone,
**so that** the house goes dark because the party has ended, not on a timer.

**Acceptance:** MP4 frames from 18.6 to 20.9 s show rooms lit, then going dark room by room while guests walk out
the front path; a room stays lit while its guests are still there.

### R4. One porch light left on
**While** the house goes dark, **the system shall** turn the party's outdoor lights (strings, path lights, the open
door) down with the last guests and keep the porch light on, a little larger and warmer,
**so that** the last frame before the iris is a dark house with one light at the door.

### R5. The party is put back
**When** the take ends or restarts after last call, **the system shall** remove the trailer's last call and rewind
the party to the minute the take began, so the host's night is not left emptied.

### R6. Reduced motion
**While** reduced motion is on, **the system shall** show no lightning and no bats; the lights-out still runs.
