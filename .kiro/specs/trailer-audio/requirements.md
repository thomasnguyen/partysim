# Trailer audio: card-synced cues in the exported MP4

## Requirements

### R1. Low hit under the date card
**When** the date card appears on screen (at 4.6 s),
**the system shall** play a low, subtle hit sound in the trailer's audio mix,
**so that** the visual arrival has an audio punctuation.

**Acceptance:** The exported MP4 contains the low hit beginning within 100 ms of the date card's appearance.

### R2. Riser into the scare
**When** the scare beat begins (at 15.0 s),
**the system shall** play a rising tension sound that builds toward the reaper's fire,
**so that** the scare moment has audio momentum matching the visual tightening.

**Acceptance:** The exported MP4 contains a riser that begins within 100 ms of the scare beat start and peaks at or just after the reaper fires (15.45 s).

### R3. Cues are audible in the exported video
**When** the host saves the trailer,
**the system shall** include both card-synced cues in the audio track,
**so that** the video file plays the same sounds the live preview played.

**Acceptance:** Playing the downloaded MP4 in a media player produces audible low hit and riser cues at the correct times.

### R4. No music in the export
**The system shall not** include the licensed background music in the trailer's record tap,
**so that** the exported video avoids Content ID claims.

**Acceptance:** The exported MP4 does not contain the music track, only synthesized cues.

### R5. Cues respect the audio engine's voice budget
**When** multiple cues would play simultaneously,
**the system shall** respect the engine's voice limit,
**so that** the audio does not clip or distort.

**Acceptance:** The low hit and riser each acquire voices from the budget and are skipped if the budget is full.
