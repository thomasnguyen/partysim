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

## The DJ set (step 3)

- A preset `dj` with its own style, `'dj'`. `eventSpotOf(ev, layout, attraction, yardProps)` places it: against the
  first speaker's side (`SPEAKER_BOX_R + BOOTH_HALF_W` out), else the other side, behind or in front, whichever first
  keeps `BOOTH_R` clear of the lawn's edge, the house, trees, beds, tables, the drinks table and the other props;
  with no speaker, the back lawn point with the most room (capped at the floor's first two rows), nearest the middle.
  Pure layout and props, so the ring, the tag, the camera and the world all agree.
- `resolveEvents` writes that spot into the event, so the world's gathering key changes when the speaker moves;
  `host.setYardProps` re-resolves while a DJ set is on the timeline. Nights without one never re-resolve.
- The world blocks one `BOOTH_R` circle per booth (`MAX_BOOTHS`) beside the props' boxes, set on `setEvents` (and at
  creation) before the gathering plans, so no slot lands on the booth. With no DJ set the footprints are exactly the
  props', so the grid and the night are unchanged.
- The floor: `ringSlots` round the booth from `DJ_FLOOR_R0` (clear of the booth and the speaker against it), five rows,
  everyone facing the decks. `stepDance` marks gathered DJ guests as dancing (the crowd's hop, `danced`, the story
  beat); their mood takes the event's lift only. The pass runs while a speaker is out, a set is on or anyone is still
  marked, so a night with neither skips it as before.
- `scene/DjBooth.tsx`: a merged, vertex-coloured body (cabinet, slab, decks, mixer, knobs, tonearms), two records per
  booth and the front glow (strip and jack-o'-lantern face), three `InstancedMesh`es for every booth together; the
  records spin and the glow pumps on `beatPulse` only while the set's window holds the world's minute. No light.
- `ui/YardTag.tsx`: the speaker's live caption hides while a DJ set at the speaker is the active event; its tag says
  "N dancing".
