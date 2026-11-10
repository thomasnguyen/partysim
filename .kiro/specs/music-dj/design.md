# Design: The music

## Simulation (`src/sim`)

- `YardPropKind` gains `'speaker'`. `applyYardProps` copies up to `MAX_SPEAKERS` speakers into preallocated
  `spkX` / `spkY` and adds each box (`SPEAKER_BOX_R`) to the prop footprints, like a fog machine.
- A new purpose, `PURPOSE.dance`, and two per-guest fields in `FIELDS`: `speakerIdx` (the floor they are
  heading for) and `hasDanced`. A public byte buffer `guests.dance` (with its `GUEST_SPAWN` row) is what the
  crowd reads.
- `danceCall(i)` runs at the top of `pickNextGoal`, only while `spkN > 0`: the nearest speaker in earshot, one
  `rng()` against `SPEAKER_PULL`, then a reachable ring point. With no speaker it draws nothing, so the night is
  byte-for-byte the old one (checked headless: same position signature at minute 150 and 330 on both samples).
- `stepDance()` after the moves: sets `guests.dance`, counts `dancing`, and on a guest's first dance bumps
  `danced` and tells the story (`STORY.danced`). No rng, no allocation.
- `stepMood`: a dancer gets `DANCE_BOOST` in place of the social lift and is never bored; happy dancers show hearts.
- `PartySummary` gains `dancing` and `danced`; `inspect` reports `DOING.dancing` (on the floor, or on the way).

## Scene

- `scene/Speaker.tsx`: merged cabinet geometry, grille, woofer, tweeter and a gold strip; shared module
  materials; the ring and its two ripples are three meshes sharing one ring geometry. The beat lives in
  `scene/env.ts` (`MUSIC_BPM`, `beatPhase`, `beatPulse`) so the crowd and the speaker keep the same time.
- Drag copies the reaper's gesture (raycast to the yard plane, controls off while dragging), but the speaker
  moves locally while held and commits once on drop, so the world replans once.
- `Crowd.tsx`: a dancer adds a hop of |sin(beat)|, a half-tempo sway with a per-guest phase, and a squash on
  landing. Reduced motion skips it.

## The beat (`state/musicBeat.ts`, `ui/YardTag.tsx`)

`moveSpeaker` reads `danced` from the live world, moves the prop, restarts on the same seed (new generation),
pauses, seeks to the same minute and reads `danced` again from the new world (never the stale one). The tag is
the insight tag's pill: the floor's live count, or the comparison with "Same seed, same minute · illustrative
simulation".

## The second bar (step 2)

- `'bar'` yard prop, at most one (`MAX_BARS` = 2 tables in all). The world keeps `barX` / `barY` / `barYaw`
  (index 0 is the site's own table) and one line per table (`queues`, allocated once); a per-guest `barIdx`.
- `headForBar(i)` replaces the three places that sent a guest to `site.drinks`: the shorter line, nearer on a tie,
  no rng. With one table it is the old code path, so the night is unchanged (same signature headless).
- `queuePoint(b, slot)`, `reslot(b, from)`, `finishDrinking`, `leaveQueue`, `removeGuest` and `setTarget` work on
  the guest's own line. `setYardProps` moves a removed table's line to the back of the first, and re-paths the
  lines only when the second table actually moved (path lights or a speaker leave queuers alone, as before).
- The table blocks walking as a `BAR_BOX_R` circle among the prop footprints. Summary: `barLine` (the longest
  line now), `served`, `waited` (party minutes in line, summed at `startDrinking`).
- Scene: `SecondBar.tsx` draws the site's own `Drinks` station at the prop (a `place` getter, so it follows the
  pointer while held). Both props share `scene/yardDrag.ts`.
- The beat is the same machine as the speaker's, keyed by kind: `compare('bar', change)` reads the average wait.

## Shop

No speaker product could be opened and priced (the retailer and maker pages would not load for the tools at
hand), so `countsFor` names the kinds it prices instead of casting an unknown `MapsTo`; speakers and the second
table are left off.
