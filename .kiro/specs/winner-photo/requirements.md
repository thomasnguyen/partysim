# Winner photo on the event stage

## Requirements (EARS)

**When** the costume contest ends (minute 165, 10:55 pm), **if** the contest has a voted winner with a photo, **the system shall** display that photo on the event stage ring in the 3D yard.

**When** the contest has no winner, or the winner has no photo, or the backend is unavailable, **the system shall** show the current name card behavior unchanged (winner's name tag above the hopping guest).

**When** the winner changes (host toggles crown, votes shift), **the system shall** load the new winner's photo within one frame and dispose the previous texture.

**When** a new party starts or the house changes, **the system shall** clear any loaded winner photo.

## Scope

- One photo texture on the event stage, positioned above the ring where the contest gathers
- Motion: fade in over the stage's existing fade-in (uses `--dur-stage` timing)
- No new lights, no new geometry beyond one plane for the photo
- Photo sourced from `contestLeader.photo` in the store (data URL locally, Convex storage URL when hosted)
- Sample content stays invented: never a real person's name or photo

## Out of scope

- Changing how the winner guest hops or wears their name tag (existing behavior unchanged)
- The photo on the guest card (already shows)
- Contest voting, entry, or seeding (no changes)
