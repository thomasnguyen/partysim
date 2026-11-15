# Implementation Plan

Phase 1 is grouped by lane; the wave is in each heading. Each lane works in its own worktree cut from the playable
integration lane after the previous wave merged, and edits only the files and regions `design.md` "The lane plan" gives
it. Evidence goes under `docs/local/evidence/playable-night/<lane>/`. The last task scopes the remaining Phase 2 work.

## Lane `cue-core` (wave 1)

- [x] 1. The cue contract in the sim
  - [x] 1.1 Types and numbers
    - `sim/types.ts`, new region "host cues" at the end: `CUE`, `CueKind`, `MAX_CUES`, `ScareKind`, `ScareCue`, `Cue`,
      `CueLog`; `World.setCues`, `World.cueLog`. `sim/tuning.ts`, appended: `SCARE_SLAM_R`, `SCARE_FOG_R`,
      `SCARE_FLICKER_S`, `SCARE_SLAM_S`, `SCARE_FOG_S`.
    - _Requirements: 1.1, 1.6_
  - [x] 1.2 `startleAt` without changing the reaper
    - `sim/world.ts` W23c: `startleAt(cx, cy, r2, roomIdx, cue, faceX, faceY)`; `fire()` calls it with the reaper's
      facing. The rng draws stay in today's order.
    - Acceptance: `node scripts/sim-night.mjs --root <2a9bd8a checkout>` prints identical fingerprints for all houses and seeds.
    - _Requirements: 1.6_
  - [x] 1.3 Cue state, `setCues`, dispatch and the scare handler
    - W6c arrays; `setCues` sorts and marks past cues done; one line after `evalEvents` in `step()`; `fireCues`;
      `CUE_HANDLERS` keyed by `CueKind`; the scare handler (flicker by room, slam and fog by radius) writes `cueHits`,
      `cueFiredAt`; the `cueLog` getter. No allocation in `fireCues` or the handler.
    - _Requirements: 1.1, 1.2, 1.6_
  - [x] 1.4 Host feed
    - `sim/host.ts`: `HostInputs.cues`, `appliedCues`, `build()` calls `setCues`, the handle forwards `setCues` and
      `cueLog`. `scene/SimDriver.tsx`: `readInputs` cues; the `appliedCues` check.
    - _Requirements: 1.1, 1.2_
  - [x]* 1.5 Check Property 1 and Property 2
    - **Property 1: Same seed and same cues replay the same night** · **Property 2: No cue, no change**
    - Add `--cues <json>` to `scripts/sim-night.mjs`; run twice with three scare cues (one of each kind), and once with none against `2a9bd8a`.
    - **Validates: Requirements 1.1, 1.2, 1.6**

- [x] 2. Cues in the store and on the timeline
  - [x] 2.1 Store
    - `party.cues`, `party.selectedCueId` (`initialParty`), `addCue` (clamp, cap 64, returns `''` when full), `removeCue`
      (remove, restart, seek back), `selectCue`; `PartySnapshot.night.cues?` and the `snapshotOf` night line.
    - Acceptance: in the console, `__toyStore.getState().addCue({ kind: 'scare', scare: 'fog', at: 120, x, y, roomId: null, door: null })`
      then `seekParty(125)`: guests near (x, y) read `startled` at minute 120; the same after `restartParty()` and a seek.
    - _Requirements: 1.1, 1.2, 1.5, 1.7, 1.8_
  - [x] 2.2 Cue_Pins
    - `ui/CuePins.tsx`, `ui/cuepins.css`, `ui/cueGlyphs.tsx` (ghost glyph for now); one mount line in `ui/Timeline.tsx`
      inside `.tl__pins`; click selects, `cue-pin-remove` removes.
    - Acceptance: a 1440x900 still with two cue pins under the event pins, one selected with Remove.
    - _Requirements: 1.3, 1.4_
  - [x] 2.3 The house's hooks for scares
    - `scene/houseFx.ts` (`roomFlicker`, `doorSlam`); `scene/House.tsx` `RoomGlow` and `Door` read them (no visible
      change while both are zero).
    - Acceptance: setting `roomFlicker[i] = 1` from the console dims room i's lamp at night; a still.
    - _Requirements: 7.2, 7.3_

- [x] 3. Checkpoint - `npm run check` and `npm run unused` pass, `?perf` simMs under 1 ms at 50 guests
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `arrange-core` (wave 1)

- [x] 4. The arranged layout
  - [x] 4.1 Types and `arrange()`
    - `layout/types.ts`: `Arrangement`, `Layout.arrangement?`. `layout/arrange.ts`: `doorKey`, `isInteriorDoor`,
      `arrange`, `carryArrangement`, `isEmptyArrangement`.
    - _Requirements: 2.4, 2.6_
  - [x] 4.2 Store
    - `arrangement`, `setArrangement`; `layout` = `arrange(levelOf(house, 0), arrangement)` at boot, in `houseReset`
      (carry with `keepProps`, else `{}`), `previewHouse`, `restoreNight`; `PartySnapshot.decor.arrangement?` and the
      `snapshotOf` decor line.
    - _Requirements: 2.4, 2.5, 2.6_
  - [x] 4.3 The world follows the layout object
    - `scene/SimDriver.tsx` `worldFor` rebuilds when `cached.layout !== layout`.
    - _Requirements: 2.4_
  - [x]* 4.4 Check Property 3 and the rebuild cost
    - **Property 3: The world walks the house on screen**
    - Console: `setArrangement({ drinks: { x, y, yaw } })`, then `simFrame.world.layout === __toyStore.getState().layout`;
      the same after a reload. Film the change at 1440x900 and report the longest frame (Risk 1).
    - **Validates: Requirements 2.1, 2.4, 2.5**
    - Evidence: Property 3 holds after `setArrangement`, after a replay and after a reload; the editor's preview and
      cancel keep the world. Rebuild: one hitch of 83-100 ms (dev build) on a drinks-table move, mostly `Furniture.tsx`
      rebuilding every room's geometry (~45 ms), `Decor.tsx` (~20 ms), `Yard.tsx`, `FoodTag`'s food spot and the world (~6 ms).
      `docs/local/evidence/playable/arrange-core/`.

- [ ] 5. The same-seed replay and its note
  - [x] 5.1 `state/sameSeed.ts`
    - `useReplay`, `replaySameSeed(change, read, caption)`: always restart and seek back; a beat from minute 20.
    - _Requirements: 2.1, 2.2_
  - [x] 5.2 `ui/ReplayNote.tsx`
    - `replaynote.css`; mounted in `ui/Hud.tsx`; floats over `beat.at` via `registerAnchor`; `replay-note`, `replay-count`;
      "same seed, illustrative"; gold when better, lavender when not (as the insight result does).
    - Acceptance: a 1440x900 still of the note over the drinks table after a console `replaySameSeed` at `seekParty(120)`.
    - Evidence: `docs/local/evidence/playable/arrange-core/before.png`, `after.png` (the drinks table moved, the crowd at it,
      "minutes per drink by 10:00 pm 29 → 30 · Same seed, same minute · illustrative"; the note stacks above the Food
      table caption there, as two close captions do).
    - _Requirements: 2.2, 2.3_
  - [ ] 5.3 Saving
    - `convex/parties.ts` and `convex/schema.ts`: `night.cues` and `decor.arrangement` optional; `state/partySync.ts`
      retries without them on rejection; push to the dev deployment only.
    - Acceptance: reload keeps an arrangement and a cue (local); the hosted save succeeds on dev.
    - Status: written, not pushed. Until `npx convex dev` pushes the two fields, the dev deployment rejects
      `decor.arrangement` and the save retries without it; this device keeps its own copy (`hauntplan.night.extra`), so a
      reload keeps the arrangement (seen). The cue half is checked once `cue-core` merges.
    - _Requirements: 1.7, 2.5_
  - [x]* 5.4 Check Property 2 with an empty arrangement
    - **Property 2: No cue, no change** · add `--arrangement <json>` to `scripts/sim-night.mjs`
    - **Validates: Requirements 2.4**
    - Evidence: `node scripts/sim-night.mjs --seeds 1031,7` with no flag and with `--arrangement '{}'` print the same
      nights as `--root` on the recorded integration baseline (41507a6) for all four houses (ms per step aside); a moved drinks table,
      table and fire pit change the night and still replay.

- [x] 6. Checkpoint - `npm run check` and `npm run unused` pass
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `move-decor` (wave 1)

- [x] 7. Drag a placed toy
  - [x] 7.1 The gesture
    - `scene/propDrag.ts` (floor-plane raycast, 5 px slop, controls off while held); `Placed` in
      `scene/props/PropsLayer.tsx` lifts the toy under the pointer while held; a click without a drag behaves as today.
    - _Requirements: 5.1, 5.2_
  - [x] 7.2 The drop and the bin
    - Store `moveProp(id, roomId, x, y)` (sets `lastPlacedId`); a drop outside every room calls `removeProp` and
      `ui/BinNote.tsx` (+ `binnote.css`, mounted in `ui/Hud.tsx`) shows "Binned · Undo" for 4 s; Undo re-adds the same toy.
    - Acceptance: a 5 s clip at 1440x900: a candle from the living room to the kitchen (both place subtotals change),
      a ghost onto the lawn, "Binned · Undo", Undo.
    - _Requirements: 5.1, 5.3, 5.4, 5.5, 5.6_
  - [x]* 7.3 Check Property 6 in the dev console
    - **Property 6: The shop adds up after a move**
    - **Validates: Requirements 5.3, 5.4, 5.5**

- [x] 8. Checkpoint - `npm run check` and `npm run unused` pass; a 390x844 still shows the tray still works
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `doors` (wave 2)

- [x] 9. Doors that shut
  - [x] 9.1 Shut doors are walls
    - `scene/buildHouse.ts`: `DoorSpec.id` from `doorKey`, `DoorSpec.interior`. `sim/grid.ts` G1: openings whose key is
      in `layout.arrangement?.doorsShut` block like a solid piece.
    - _Requirements: 3.3_
  - [x] 9.2 Refuse a stranding
    - `sim/reach.ts` `strandedRooms(layout)`; `state/doorActions.ts` `toggleDoor(key)`: refuse when a room becomes
      unreachable, else `replaySameSeed` with `talkedIn` of the smaller room.
    - _Requirements: 3.1, 3.2, 3.4, 3.7_
  - [x] 9.3 The door in the scene
    - `scene/House.tsx` `Door`: click (stop propagation; a wider invisible hit box), shut pose over 0.4 s, refusal shake,
      plan-space distance test; `ui/DoorTag.tsx` + `doortag.css` (`door-tag`, `door-refused`).
    - Acceptance: a 5 s clip (boot house, seed 1031, `seekParty(120)`): the study's door shuts, guests path round, the
      Replay_Note; a still of a refusal naming the room.
    - _Requirements: 3.1, 3.2, 3.4, 3.5, 3.6_
    - Evidence (boot house, seed 1031, 10:06 pm, Flow on): the garage door from the laundry shuts, "The garage is off
      limits tonight": `boot-before.png`, `boot-450ms.png`, `boot-tag.png`, `boot-after.png`, `boot-shut-clip.mp4`,
      `-2x.mp4`; both doors shut: `boot-both-shut.png`; a refusal (the reaper moved into the garage first):
      `boot-refused.png`, `boot-refused-clip.mp4`; the Corner Cottage's entry-study door: `entry-*.png`,
      `shut-door-clip*.mp4`; all in `docs/local/evidence/playable/doors/`.
  - [x]* 9.4 Check Property 4
    - **Property 4: A shut door is a wall, and never strands a room**
    - 60 s at 4x with a door shut: no guest's cell is in the opening (`__debug.guestInfo`); `strandedRooms` before and after.
    - **Validates: Requirements 3.3, 3.4**
    - Evidence (off-limits rule, `docs/local/evidence/playable/doors/property4-check.ts`): every interior door on the
      four houses with the default night (seed 1031, 50 guests, 330 minutes) is accepted; 7 close a room off (both of the
      boot house's, four on Lantern Court). Shut: 0 guest-steps in the opening, 0 crossings, 0 inside a closed-off room,
      0 on a cell unreachable from the street, 0 A* failures (the same doors open: 105-1438 steps in it, 13-160
      crossings). With the reaper moved into the boot house's garage both its doors are refused. With no arrangement,
      `sim-night.mjs --seeds 1031,7` prints the same fingerprints as the integration baseline (Property 2).

- [x] 10. Checkpoint - `npm run check` passes; Property 2 still holds with no door shut
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `push-back` (wave 2)

- [x] 11. One tap pushes a room back
  - [x] 11.1 `layout/pushBack.ts`
    - `PushedPiece`, `pushedPieces`, `canPushBack`, `isPushed`: the free wall span the default camera sees best (clear of
      doors, their approach and the wall pieces), the ottoman and the tucked table.
    - _Requirements: 4.2, 4.5_
  - [x] 11.2 The grid and the looks read the flag
    - `sim/grid.ts` G3: a pushed room blocks its `PushedPiece` rectangles instead of the central rectangle.
      `shop/looks.ts` `furnitureBoxes`: the same rectangles for a pushed room.
    - _Requirements: 4.4, 4.6_
  - [x] 11.3 The scene and the control
    - `scene/Furniture.tsx`: pushed Centre_Pieces drawn at their `PushedPiece` spots, sliding 0.6 s (the tucked table is
      new art: load `eye-candy`); `ui/RoomTags.tsx`: `room-push-back` / `room-put-back` in a close-up;
      `state/pushBackActions.ts` runs `replaySameSeed` with `talkedIn(room.id)`.
    - Acceptance: a 5 s clip of the living room close-up (boot house, `seekParty(120)`): the ottoman slides to the south
      wall, guests use the floor, the Replay_Note; stills of every pushable room in Corner Cottage and Long Bungalow.
    - _Requirements: 4.1, 4.2, 4.3, 4.7_
  - [x]* 11.4 Check Property 5
    - **Property 5: Drawn is walked, for pushed pieces** (console: every `PushedPiece` rect's cells are blocked, the old central rect's are not)
    - **Validates: Requirements 4.4, 4.6**

- [x] 12. Checkpoint - `npm run check` passes; Property 2 still holds with no room pushed
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `move-tables` (wave 2)

- [x] 13. Drag the house's tables and the fire pit
  - [x] 13.1 One ground drag
    - `scene/yardDrag.ts`: `useGroundDrag` with an `ignore` footprint; `useYardDrag` wraps it unchanged for the speaker and the second bar.
    - _Requirements: 6.2_
  - [x] 13.2 The drinks table, the party tables, the fire pit
    - `scene/Drinks.tsx`, `scene/decor/Decor.tsx` (tables, fire pit) get the drag and the ring (refusal colour as the
      speaker's); `state/tableActions.ts` writes `arrangement.drinks | tables | firePit` through `replaySameSeed`
      (minutes per drink, lower is better; talking now for a table or the fire pit).
    - Acceptance: a 5 s clip (`seekParty(120)`): the long table dragged across the back lawn, its ring follows, the
      Replay_Note; a still of the drinks table refused at the patio steps; a look applied afterwards leaves them put.
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_
    - Evidence: `docs/local/evidence/playable/move-tables/` (`long-table-drag.mp4`, `*-compare.png`, `drinks-refused-*`, `reload-kept.png`, `look-kept.png`); Property 3 held after every move, the reload and the look.

- [x] 14. Checkpoint - `npm run check` passes; a 390x844 still shows nothing broke
  - Ensure the build and lint pass, ask the user if questions arise.

## Lane `scare-box` (wave 2)

- [x] 15. The Scare_Box
  - [x] 15.1 The tray and placing
    - Icons `scare-flicker.webp`, `scare-slam.webp`, `scare-fog.webp` from `docs/local/evidence/playable/art/` into
      `src/assets/icons/` per its README; `ui/BuildRail.tsx` `tray-scares` with `scare-flicker`, `scare-slam`,
      `scare-fog`, `scare-hint` (+ `rail.css`); `state/scareActions.ts`; `scene/ScareFx.tsx` catch plane while a scare
      is held (mounted in `scene/Scene.tsx`); slam picks the nearest Interior_Door or refuses; `addCue` at the world's minute.
    - _Requirements: 7.1, 7.5_
  - [x] 15.2 What a scare looks like
    - `ScareFx` reads `cueLog.firedAt`: flicker writes `houseFx.roomFlicker` (steady dim under reduced motion), slam
      writes `houseFx.doorSlam`, fog draws one fog-bank mesh for 4 s; `ui/cueGlyphs.tsx` scare row uses the three icons.
    - Acceptance: a 5 s clip (`seekParty(120)`, playing): Fog roll on the back lawn, guests jump within 1 s, a pin lands;
      a clip each of Flicker in the living room and Door slam at the study. `?perf` calls within 10 of base.
    - _Requirements: 7.2, 7.3, 7.4, 7.8, 7.9_
  - [x] 15.3 The shop
    - `shop/catalog.ts`: `ShopState.cues`; `countsFor` counts fog rolls as `prop:fog` rooms or `yard:fogmachine` where
      none covers that place; the `ShopState` builders pass `party.cues`; the tray says "Not on the shopping list yet"
      for Flicker and Door slam.
    - Acceptance: a 1440x900 still of the Shop_Sheet listing the yard fog machine after a yard fog roll, and unchanged after a flicker.
    - _Requirements: 7.6, 7.7_
  - [x]* 15.4 Check Property 7
    - **Property 7: The shop lists only real products for scares**
    - **Validates: Requirements 7.6, 7.7**

- [x] 16. Checkpoint - `npm run check` and `npm run unused` pass
  - Ensure the build and lint pass, ask the user if questions arise.

## After wave 2 (the lead)

- [ ] 17. Keep the docs true
  - `docs/FEATURES.md`: sections for cues and pins, doors, push it back, moving toys, moving tables and the fire pit,
    the Scare_Box (get there, drive it, test ids, code, gotchas); `ARCHITECTURE.md`: the cue feed in the data flow,
    `Arrangement` in the glossary and "Where a concept lives", the Furniture coupling note narrowed to wall pieces;
    `.kiro/steering/structure.md` recipes: "A cue kind" (one row in `CUE`, a type in `Cue`, a handler, a glyph);
    roadmap row to `in review`; a line in `docs/local/status.md`; visible choices in `.design/decisions.md`.
  - _Requirements: 1.1, 2.1, 3.1, 4.1, 5.1, 6.1, 7.1_

## Lane scare-trailer

- [x] 18. Your scare is in the trailer
  - [x] 18.1 Pick the scare and carry it into the take's world
    - `trailer/store.ts`: at session begin, the scare cue with the most `cueLog.hits` (ties: earliest `firedAt`); the take
      minute `cue.at - SCARE_FIRE_AT * MINUTES_PER_SECOND`; the take's cue list without it; at the beat the picked cue
      re-timed to the world's minute (same id) in place of the reaper event. `TrailerSim.tsx` keeps the list on the world;
      `SimDriver.tsx` leaves the world's cues alone while the take owns them.
    - _Requirements: 9.1, 9.2_
  - [x] 18.2 Fly the scare beat to it
    - `flight.ts` `FlightInput.scare`; the beat frames the room (or the reach ring) with `frameBox`, home azimuth and the
      room close-up's angle indoors; `CameraRig.tsx` passes it.
    - Acceptance: boot house, 1440x900: a clip of the scare beat going to the host's scare, the same beat from the saved
      MP4, and the no-scare trailer beside the integration baseline. Evidence in `docs/local/evidence/playable/scare-trailer/`.
    - _Requirements: 9.1, 9.2_

## Lane last-take

- [x] 18. The last take as a picture
  - [x] 18.1 Capture the old take
    - `scene/LastTake.tsx`: preallocated fields and `captureLastTake(old, layout, minute, generation)`; one call in
      `scene/SimDriver.tsx` `worldFor` when a same-seed, same-house world replaces the old one with a seek back to its minute.
    - _Requirements: 16.1_
  - [x] 18.2 Draw it
    - `scene/LastTake.tsx`: one instanced ghost-sheet pawn in `--moon`, shown on arrival, ghosts near their live selves
      dropped, faded in and out over 4 s (cut under reduced motion), hidden in the trailer and the editor; mounted in
      `scene/Scene.tsx`.
    - Acceptance: clips and stills on the boot house at 1440x900 for a drinks table move and a fire pit move (or a pushed
      room) under `docs/local/evidence/playable/last-take/`; `?perf` calls +1 while showing; `sim-night --seeds 1031`
      identical to the integration baseline.
    - _Requirements: 16.1_

## Lane paint

- [x] 18. Paint the night
  - [x] 18.1 The brush and the stroke
    - `state/lightBrush.ts` (`useLightBrush`, the stroke), `scene/PaintFx.tsx` (catch plane, pointer mark, floor
      washes; mounted in `scene/Scene.tsx`), `ui/LightBrush.tsx` + `lightbrush.css` (`tray-lights`, `brush-bright`,
      `brush-cozy`, `brush-dark`, `brush-hint`) after `tray-scares` in `ui/BuildRail.tsx`; `light-brush.webp` into
      `src/assets/icons/` per its README. The orbit holds still while a stroke is down; the night pauses under it.
    - _Requirements: 11.1_
  - [x] 18.2 One replay on release
    - `World.talkedInAny(roomIds)`; `commitPaint` in `state/roomLightBeat.ts` through `replaySameSeed`; the
      Replay_Note's plain sentence for 0 → 0 (`ReplayBeat.plain`).
    - Acceptance: a clip on the boot house at 1440x900: cozy across two rooms, dark across the hall, the note, the flip
      to night; day and night stills before and after under `docs/local/evidence/playable/paint/`; `sim-night.mjs
      --seeds 1031` unchanged against the integration baseline.
    - _Requirements: 11.1, 11.2_

## Lane pickup

- [x] 18. Pick up a guest
  - [x] 18.1 The drop cue in the sim
    - `sim/types.ts`: `CUE.drop`, `DropCue`, `Cue` union, `CueDraft`, `World.standable`, `STORY.carried`;
      `sim/tuning.ts` `DROP_REACT`; `sim/world.ts` W6c `cueGuest`, `setCuesImpl` by kind, W23c `drop` handler and
      `LABEL_FIRE`, `standable`; store `addCue(c: CueDraft)`.
    - Acceptance: `node scripts/sim-night.mjs --seeds 1031,7` before and after (`--root` at `1159621`) print the same
      fingerprints (Property 2); `--cues` with a drop cue prints `replays` and the drop's hits (Property 1).
    - _Requirements: 10.2, 1.1, 1.2_
  - [x] 18.2 Lift, carry, drop
    - `state/pickup.ts`; `scene/GuestPick.tsx` hold or drag to lift, the drop ring; `scene/Crowd.tsx` the held pawn;
      `ui/CarryTag.tsx` + `carrytag.css` (mounted in `ui/Hud.tsx`); the night pauses while held; a quick click still
      opens the guest card.
    - Acceptance: a clip on the boot house lifting a guest off the lawn and dropping them by the fire pit; a still of
      the refused drop over a wall.
    - _Requirements: 10.1, 10.2_
  - [x] 18.3 The pin and the story
    - `src/assets/icons/pick-up.webp` (+ README); `ui/cueGlyphs.tsx` drop row; `ui/guestStory.ts` the carried beat.
    - Acceptance: a clip of a seek back past the drop and play (dropped again at that minute); a still of the guest card's beat.
    - _Requirements: 10.2_
  - [x] 18.4 Checkpoint: `npm run check` passes, `npm run unused` lists nothing new, one entry in `.design/decisions.md`.
## Lane trouble

- [x] 18. Trouble pins
  - [x] 18.1 The cue kind, the pins and the ice (the slice)
    - `CUE.trouble`, `TroubleCue`, `CueOf`, `TroubleState`, `World.trouble`, `STORY.trouble`; W6c trouble state,
      the handler row, `stepTrouble`, one W25 line; `TROUBLE_*` in `sim/tuning.ts`; host getter;
      `state/troubleActions.ts`; the Trouble group in `ui/EventLibrary.tsx`; the pin's glyph, label and span.
    - Ice: the pour is `TROUBLE_ICE_SLOW` times slower while on; three feed posts.
    - Acceptance: before / after at the same minute and seed with Flow on: the drinks line longer, the feed complains.
    - _Requirements: 17.1, 17.2_
  - [x] 18.2 The power trips
    - Every room dark for `TROUBLE_POWER_MIN`, the host's lights back after; `TwistDriver` power dials and dip.
    - _Requirements: 17.1_
  - [x] 18.3 A neighbour complains
    - `hushed`: no speaker from then on (no dance pull, no loud band).
    - _Requirements: 17.1_
  - [x] 18.4 Rain
    - Shelter in rooms and covered patios; `TroubleFx` rain over open ground only, one draw call.
    - Acceptance: a clip on the boot house: the pin drops, the lawn drains indoors; before / after with Flow on.
    - _Requirements: 17.1_
  - [x] 18.5 Gatecrashers
    - `count` extra guests as one group, never past `MAX_GUESTS`; the tray says when the night is full.
    - _Requirements: 17.1_
  - [x] 18.6 Roll trouble
    - The seeded die; replays to here when its minute is behind the playhead.
    - _Requirements: 17.1, 17.2_
  - [x]* 18.7 Check Properties 1 and 2
    - `node scripts/sim-night.mjs --seeds 1031,7` against the base, and with `--cues` holding all five troubles;
      ms per step with all five against none.
    - **Validates: Requirements 17.1**

## Remaining Phase 2 scope

- [ ] 19. Plan and implement the remaining Phase 2 interactions only after their source ownership, replay effect and visual evidence plan are agreed. These features are not implemented by this spec's checked Phase 1 work.
  - _Requirements: 8.1, 8.2, 8.3, 12.1, 12.2, 13.1, 14.1, 15.1, 18.1, 18.2, 19.1_
