# Requirements: Pumpkin eyes

## Introduction

Roadmap row: "Pumpkin eyes: on the trailer's scare beat every step pumpkin's eyes snap to the camera for one
beat." Acceptance: visible in the MP4 at 1440x900 without a punch-in.

The scare beat cuts to the reaper at 15 s and the reaper fires at 15.45 s (`SCARE_FIRE_AT`). In a house where
the host has moved the reaper to the backyard, the step pumpkins are off frame for the whole beat, so the effect
would never reach the MP4. This spec therefore turns every jack-o'-lantern in the house (step pumpkins, toy
pumpkins in rooms, gate pumpkins) and puts two jack-o'-lanterns at the reaper's plinth, which the scare cut always
frames.

## Glossary

- **Stare**: 0 to 1 on the trailer clock; 0 is each pumpkin facing where it was placed, 1 is every carved face
  turned to the camera.
- **Carved face**: the eyes, nose and mouth mesh of a jack-o'-lantern, drawn with `propMats.carved`.
- **Watch pumpkins**: the two jack-o'-lanterns at the front corners of the reaper's plinth.

## Requirements

### 1. The stare

1.1 WHEN the trailer clock reaches 0.1 s before the reaper fires, THE scene SHALL turn every carved face to
the camera within 0.12 s.
1.2 WHILE the stare holds (0.6 s after the snap), THE carved faces SHALL stay on the camera as it moves.
1.3 WHEN the hold ends, THE carved faces SHALL turn back to where each pumpkin was placed within 0.45 s.
1.4 WHILE the carved faces stare, THE eyes SHALL glow hotter (brighter and yellower) and return to their night
glow after.
1.5 WHILE the trailer is not playing, THE stare SHALL be 0, so the planner never shows it.
1.6 WHERE reduced motion is on, THE faces SHALL NOT turn; the glow alone marks the beat.

### 2. A pumpkin in the scare frame

2.1 THE reaper SHALL have two jack-o'-lanterns at its plinth's front corners, looking out to either side, that
move, pop in and light up with it.
2.2 THE watch pumpkins SHALL use the shared pumpkin geometry and materials.
2.3 WHILE the trailer is not playing, THE watch pumpkins SHALL be hidden, so the planning view shows only what the
shop sheet lists.

### 3. Cost

3.1 THE stare SHALL cost no draw call and no per-pumpkin JavaScript: one uniform on the shared carved material,
written once a frame by the env driver.
3.2 THE frame loop SHALL NOT allocate or call `setState` for the stare.
3.3 THE stare SHALL add no light.

### 4. Evidence

4.1 WHEN the trailer is exported, THE MP4 frames at 15.0 s, 15.5 s, 16.0 s and 16.8 s SHALL show the faces
averted, on the lens, on the lens, and averted again.
