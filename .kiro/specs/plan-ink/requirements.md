# Plan ink becomes the house

Roadmap row: a match cut from the confirmed plan to the same geometry at night, as the stage 1 to 2 transition and
the trailer's opener. Acceptance: walls rise out of the plan's lines with no visible offset on both sample houses and
an imported plan.

## Requirements

### R1. The cut opens on the sheet
**When** the host leaves stage 1 for stage 2 (the `stage-plan` pill or "Next: plan the night"),
**the system shall** draw the first frame of the night as the sheet stage 1 was showing: top-down, the same scale and
the same place on screen, the paper, the grid, the rooms' wash, their names and the plan's lines,
**so that** the plan the host confirmed is visibly the thing that becomes the house.

**Acceptance:** a screenshot of stage 1 and the first frame after the click, overlaid, agree on every wall line to
within 1 px (measured across each wall, away from junctions).

### R2. The walls rise out of the lines
**While** the cut runs,
**the system shall** lay the house's own lines on its floor where the sheet drew them, fade the paper, raise the ground,
the walls and the wave as on first load, and ease the camera from top-down to the night's home view,
**so that** the walls come up out of the same lines, with no jump.

**Acceptance:** the house's own lines, shot under the sheet on the first frame, agree with the sheet to within 1 px;
held frames at 0.15, 0.4, 0.9 and 1.6 s show the paper going, the lines on the floor, the walls rising, the house settled.

### R3. Every house
**The system shall** draw the lines from the same plan data for every house: both samples and an imported plan.

**Acceptance:** R1 and R2 hold on Corner Cottage, Long Bungalow and the default imported house.

### R4. The trailer's opener
**When** a trailer take starts (or restarts),
**the system shall** open on the plan inked on its sheet, top-down in the middle of the frame, hold a breath, let the
paper go as the walls rise and ease into the arrive beat; the paper is gone before the title closes up,
**so that** the trailer starts from the plan too, on screen and in the MP4.

**Acceptance:** the take's first frames show the sheet, then the lines on the floor and the walls rising, then the
arrive beat with the title; the lightning, bats and lights-out beats are untouched.

### R5. Motion rules
**The system shall** move only by transforms and opacity, take its durations from the motion tokens
(`DUR_INSTANT` hold, `DUR_ARRIVE` paper, `DUR_HERO` camera, `--ease-glide`), and with `prefers-reduced-motion` skip
the cut and land on the end state.

### R6. Nothing else changes
**The system shall** leave the first-load intro, the other stage changes and the night's camera as they were.
