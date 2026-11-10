# Winner photo on the event stage

## Requirements (EARS)

**While** the party clock is within the costume contest's reveal (from 5 party minutes before the contest ends until
10 party minutes after it ends; for the default contest, 10:50 to 11:05 pm), **if** the contest leader has a photo,
**the system shall** show that photo in a Polaroid frame (cream frame, the leader's name and costume on the bottom band)
over the contest's ring in the 3D yard, facing the camera.

**While** the reveal shows and nothing else is on show, **the system shall** keep the contest's ring lit under the photo.

**The system shall** draw the frame at least 2.8 m tall (more than two guests) and never under 210 px on screen, so it
reads at 1440x900 without a camera punch-in; above the event tag when it fits under the stepper, else beside the tag on
the roomier side, kept off the stepper and the timeline bar.

**When** the contest has no leader, the leader has no photo, the crown switch is off, or the photo will not decode,
**the system shall** behave as before: ring, tag and the winner's crowned name tag only.

**When** the leader changes, **the system shall** load the new photo once and dispose the previous texture; **when** the
photo goes away, it shall dispose the texture once the frame has faded.

**Where** a party has the seeded contest, the seeded leader (Hazel) **shall** have an invented sample photo: a drawn
lighthouse costume, never a face.

## Scope

- One sprite, one material, one canvas texture per leader change in `src/scene/EventStage.tsx`
- No new lights, no post effects, no allocation per frame
- Motion: a 0.7 s fade with a 16 px rise; reduced motion: no rise
- The small unframed photo above the winner's name tag in `src/scene/Crowd.tsx` is removed: the stage owns the photo

## Out of scope

- The winner's hop, crowned name tag and confetti (unchanged)
- The trailer (the photo is hidden while the cinematic plays)
- Contest voting, entry, and the guest page
