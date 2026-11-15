# Design Document

## Overview

Phase 1 adds two foundations and five features to stage 2. The foundations are contracts that every later lane
builds on, so they come first and are frozen once wave 1 merges:

- **Cues** (timed): a host intervention at a party minute, stored in `party.cues`, fed through `HostInputs`, fired in
  `world.step()`. Phase 1 has one cue kind, `scare`. The shape leaves room for the Phase 2 kinds (door toggle at a
  minute, guest drop, ghost and host-pawn tracks, trouble pins) as one row each plus a handler.
- **Arrangement** (untimed): the house as the host rearranged it (doors shut all night, rooms pushed back, the drinks
  table, party tables and fire pit moved). It is applied to the `Layout` itself, so the scene, the World, the looks
  and the insight all read one arranged house. Every change runs a Same_Seed_Replay.

The five Phase 1 features: Shut the door (arrangement), Push it back (arrangement), Move anything you placed (props
only, no replay), Move the drinks table / party tables / fire pit (arrangement), Scare box (cues).

Determinism is the rule the whole design serves: the World never reads the pointer, the clock or `Math.random()`.
It reads its inputs (the arranged Layout at build, the Cue list) and the same inputs replay the same night.

## Architecture

```
            ┌───────────── useToy (state/store.ts) ─────────────┐
            │ arrangement ──▶ arrange(levelOf(house,0)) = layout│      party.cues (Cue[])
            └──────────────┬───────────────────────┬───────────┘              │
     doorActions / pushBackActions / tableActions   │                          │ addCue / removeCue
     (state/*, via replaySameSeed in sameSeed.ts)  │                          │ (scareActions.ts, CuePins)
                           │                        ▼                          ▼
                           │      scene: House, Furniture, Decor, Drinks    scene/SimDriver.tsx readInputs()
                           │      read layout (arranged)                       │ HostInputs.cues
                           ▼                                                   ▼
                    layout.arrangement ──▶ siteNav ──▶ buildGrid          sim/host.ts makeHandle
                    (doorsShut, pushedBack,  (site with moved tables)          │ world.setCues(cues)
                     site overrides)                                           ▼
                                                                   world.step(): evalEvents → fireCues(minute)
                                                                      CUE_HANDLERS[kind](k) → startleAt(...)
                                                                   world.cueLog (fired, hits) ──▶ scene/ScareFx.tsx
                                                                                                   (houseFx dials)
```

## Components and Interfaces

### Region map: `src/sim/world.ts` (2,897 lines at `2a9bd8a`)

Line ranges drift as lanes merge; a lane is told the **region name** and finds it by the anchor named here.

| Region | Lines | Anchor | What lives there |
|---|---|---|---|
| W1 imports | 1–185 | file head | layout, sim modules, `src/sim/tuning.ts` (13–154), `src/sim/types.ts` (155–185) |
| W2 module constants | 186–200 | `VOICED_GRIPES`, `PURPOSE`, `TABLES`, `MOOD` | |
| W3 per-guest fields | 201–319 | `const FIELDS = {`, `GUEST_SPAWN`, `allocFields` | one row per private per-guest array |
| W4 helpers | 320–330 | `navigating`, `sameGuest` | |
| W5 world setup | 331–405 | `export function createWorld(` | nav, rng streams (`rng`, `moodRng`, `socialRng`, `foodRng`), attraction, fields, `clearSlot` |
| W6 world state | 406–466 | `// scratch, reused every step` | scratch arrays, yard-prop, table, queue, food state, `propBoxes`, `firePit` |
| W7 obstacles and lights | 463–616 | `applyFootprints`, `applyYardProps`, `foodLine`, `applyRoomLights` | |
| W8 rooms, names, story | 617–695 | `roomIdxAt`, `moodAt`, `events`, `nameOf`, `tell` | |
| W9 reaper zones | 696–716 | `triggerX`, `triggerAvoid`, `fogAvoid` | |
| W10 navigation and points | 717–862 | `requestPath`, `ringPoint`, `huntPoint`, `goHunt` | |
| W11 emotes and noise | 864–941 | `emote`, `lift`, `whereLabel`, `noiseAt` | |
| W12 talk and circles | 942–1286 | `circleSpotScore` … `stepTalk`, `startSocial` | |
| W13 lines and tables | 1287–1478 | `startWander`, `queuePoint`, `headForBar`, `serveDone` | |
| W14 decisions | 1479–1625 | `danceCall`, `pickNextGoal`, `finishDwell`, `arrive` | |
| W15 movement | 1626–1792 | `followPath`, `advance`, `separate`, `followLeader` | |
| W16 spawn and slots | 1793–1899 | `spawnOne`, `freeSlot`, `leaveQueue` | |
| W17 gatherings | 1900–2043 | `goGather` … `exitGathering` | |
| W18 leaving | 2044–2125 | `leaveAt`, `pickLeaver`, `removeGuest`, `giveUp` | |
| W19 mood | 2126–2273 | `stepMood` | |
| W20 fog and dance | 2274–2331 | `stepFog`, `stepDance` | |
| W21 timeline | 2332–2431 | `fireScare`, `serveFood`, `evalEvents` | |
| W22 obstacle changes | 2432–2471 | `footprintOk`, `nudgeOffBlocked`, `replanMovers`, `replanAll` | |
| W23 reaper | 2472–2522 | `stepAttractionTimers`, `checkTrigger`, `fire` | |
| W24 world object: getters | 2523–2539 | `const world = {` | |
| W25 `step()` | 2540–2620 | `step() {` | the order: timers, spawn, `evalEvents` (2556), leave, fog, advance, separate, dance, talk, mood, despawn, `checkTrigger` |
| W26 setters | 2621–2725 | `setEvents` … `setYardProps` | |
| W27 summary | 2726–2791 | `summary(): PartySummary` | |
| W28 readouts | 2792–2863 | `story`, `inspect`, `nameOfId`, `roomLights`, `setFirePit`, `talkedIn`, `cameWith` | |
| W29 debug | 2864–2895 | `__debug` | |

New region added by `cue-core`: **W6c cue state** (directly after W6) and **W23c cues** (directly after W23): the cue
arrays, `setCuesImpl`, `fireCues`, `CUE_HANDLERS`, `startleAt`.

### Region map: `src/state/store.ts` (603 lines at `2a9bd8a`)

| Region | Lines | Anchor | What lives there |
|---|---|---|---|
| S1 imports and snapshot | 1–25 | `export interface PartySnapshot` | `night` line 22, `decor` line 24 |
| S2 stage boot | 27–36 | `bootStage` | |
| S3 PartyState | 38–71 | `export interface PartyState` | |
| S4 ToyState: party actions | 73–106 | `party: PartyState` | |
| S5 ToyState: house and view | 108–160 | `layout: Layout` | |
| S6 ToyState: decor and room actions | 162–188 | `setHaunt` | |
| S7 ToyState: plan and stage | 190–207 | `loadPlan` | |
| S8 helpers | 209–235 | `newId`, `defaultRoomSettings`, `seedProps` | |
| S9 boot | 237–256 | `const boot`, `initialLayout`, `carryProps` | |
| S10 party reset | 258–304 | `initialParty`, `keepPlan`, `houseReset` | |
| S11 event helpers | 306–330 | `bootLeader`, `clampAt`, `freeAt`, `patchEvent` | |
| S12 store: party actions | 332–405 | `export const useToy = create` | |
| S13 store: house initial values | 407–432 | `layout: initialLayout` | |
| S14 store: decor and room actions | 434–482 | `setHaunt:` … `setFocusProduct` | `placeProp` 464, `removeProp` 470 |
| S15 store: plan load and restore | 484–548 | `loadPlan:` … `restoreNight` | |
| S16 store: stage | 549–568 | `stage: bootStage()` | |
| S17 exports | 571–603 | `roomLight`, `snapshotOf`, `bootLocalPlan`, `exposeDev` | |

Phase 1 store owners: `cue-core` S1 (`night` line only), S3, S4, S10 (`initialParty` only), S12, S17 (`snapshotOf`
night line only). `arrange-core` S1 (`decor` line only), S5, S6 (`setArrangement` line), S9, S10 (`houseReset`), S13,
S15, S17 (`snapshotOf` decor line). `move-decor` S6 (`moveProp` line) and S14 (`moveProp` body, after `removeProp`).
Wave 2 lanes do not edit the store: they call `addCue`, `removeCue` and `setArrangement`.

### The cue contract (lane `cue-core`)

`src/sim/types.ts`, a new region at the end of the file, **"host cues"**:

```ts
/** the cue kind byte; each value is its key's index. Phase 2 appends rows (door, drop, track, trouble). */
export const CUE = { scare: 0 } as const
export type CueKind = keyof typeof CUE
export const MAX_CUES = 64

interface CueBase {
  id: string
  kind: CueKind
  /** party minute it fires: on the first step whose minute passes it */
  at: number
}
export type ScareKind = 'flicker' | 'slam' | 'fog'
export interface ScareCue extends CueBase {
  kind: 'scare'
  scare: ScareKind
  /** plan point: the tap (flicker, fog) or the door's centre (slam) */
  x: number
  y: number
  /** the room tapped, or null in the yard */
  roomId: string | null
  /** slam only: the Door_Key */
  door: string | null
}
/** every cue; Phase 2: | DoorCue | DropCue | TrackCue | TroubleCue */
export type Cue = ScareCue

/** what the World says about its cues, read by the scene and the trailer (no allocation to read) */
export interface CueLog {
  readonly n: number
  /** the cue ids in fire order (index k below) */
  readonly ids: readonly string[]
  /** world.time when cue k fired this run, or -1 */
  readonly firedAt: Float32Array
  /** guests cue k startled */
  readonly hits: Int16Array
}

// World gains (append to the interface):
//   setCues(cues: readonly Cue[]): void   // copies into preallocated arrays, sorted by `at`; never fires retroactively
//   readonly cueLog: CueLog
```

`src/sim/host.ts`: `HostInputs.cues: readonly Cue[]`; `WorldHandle.appliedCues`; `build()` calls `w.setCues(s.cues)`
after `setAttraction`; the handle forwards `setCues` and `cueLog`.

`src/scene/SimDriver.tsx`: `readInputs` adds `cues: s.party.cues`; the frame adds
`if (s.party.cues !== world.appliedCues) world.setCues(s.party.cues)` beside the other `applied*` checks.

`src/sim/world.ts`:

- **W6c cue state**: `cueAt`, `cueX`, `cueY` (`Float32Array(MAX_CUES)`), `cueKind`, `cueSub`, `cueDone` (`Uint8Array`),
  `cueRoom`, `cueDoor` (`Int16Array`, room index into `layout.rooms`, door index into a door table built once from the
  layout, -1 for none), `cueHits` (`Int16Array`), `cueFiredAt` (`Float32Array`, -1), `cueIds: string[]`, `cueN`, `cueNext`.
- **`setCues(cues)`** (setter, may allocate): sorts a copy by `at` then `id`, fills the arrays, marks `cueDone[k] = 1`
  for every cue with `at < world.minute` (a cue added in the past of this run does not fire now; a rebuild fires it
  at its minute), and sets `cueNext` to the first not done.
- **Dispatch, W25**: one line after `evalEvents(prevMinute, minute)`:
  `if (cueNext < cueN && cueAt[cueNext] < minute) fireCues(minute)`. `fireCues` loops while
  `cueNext < cueN && cueAt[cueNext] < minute`, skips done cues, calls `CUE_HANDLERS[cueKind[k]](k)`, sets
  `cueDone`, `cueFiredAt`, advances `cueNext`. `CUE_HANDLERS` is an array of closures built once in `createWorld`,
  indexed by the kind byte; `satisfies Record<CueKind, ...>` through a keyed object so a missing handler fails the build.
- **`startleAt(cx, cy, r2, roomIdx, cue)`** (W23c): the body of today's `fire()` with the source point as a parameter:
  guests face the source, not the reaper; `roomIdx >= 0` tests "inside that room" (`roomIdxAt(x, y) === roomIdx`)
  instead of the circle; returns the count and adds it to `cueHits[cue]` when `cue >= 0`. `fire(cx, cy)` becomes
  `attraction.active = ACTIVE_TIME; attraction.scares++; startleAt(cx, cy, STARTLE_RADIUS², -1, -1)` with the
  reaper-yaw facing kept for the reaper only (a `faceX`, `faceY` pair passed in). The timid `avoidTimer` stays reaper-only.
  **The reaper's startle must stay byte-identical** (Property 2).
- **The scare handler**: `flicker` startles everyone in `cueRoom[k]` (no circle); `slam` startles within
  `SCARE_SLAM_R` of the door point; `fog` within `SCARE_FOG_R` of the spot. Numbers in `src/sim/tuning.ts`, region
  appended at its end: `SCARE_SLAM_R = 2.5`, `SCARE_FOG_R = 3`, `SCARE_FLICKER_S = 3`, `SCARE_SLAM_S = 1.2`,
  `SCARE_FOG_S = 4`. Every rng draw a startle makes goes through the world's `rng` in the same order as `fire()`.

Store (`cue-core`): `PartyState.cues: Cue[]` (in `initialParty`: `[]`, so `houseReset` clears them, restart and reseed
keep them); `PartyState.selectedCueId: string | null`; actions `addCue(c: Omit<Cue, 'id'>): string` (clamps `at` to
`[0, PARTY_LENGTH_MIN]`, returns `''` at `MAX_CUES`), `removeCue(id)` (removes, then `seekParty(minute)` after a
`restartParty()` so the night replays without it), `selectCue(id | null)`. `PartySnapshot.night.cues?: Cue[]`.

The scene's hook (`cue-core`): `src/scene/houseFx.ts`, plain mutable dials the scene reads in `useFrame`:
`roomFlicker: Float32Array` (one per room index, 0 to 1, written per frame), `doorSlam: Map<string, number>` (Door_Key →
`simFrame.clock` it slammed). `scene/House.tsx` `RoomGlow` multiplies its lamp by `1 - 0.8 * roomFlicker[idx]`, and
`Door` adds a slam pose while `clock - doorSlam.get(key) < SCARE_SLAM_S`. Both reads are in place before wave 2, so
`scare-box` never edits `House.tsx`.

Timeline (`cue-core`): `src/ui/CuePins.tsx` + `cuepins.css`, mounted with one line inside `.tl__pins` in
`ui/Timeline.tsx`. One small round pin per cue under the event pins (`data-testid="cue-pin"`), glyph from
`src/ui/cueGlyphs.tsx` (`CUE_GLYPH: Record<CueKind, (c: Cue) => ReactNode>`; `cue-core` ships the ghost glyph from
`icons.tsx`), click selects (`cue-pin-remove` appears, "Remove").

### The arrangement contract (lane `arrange-core`)

`src/layout/types.ts` (append):

```ts
/** the house as the host rearranged it; untimed, applied to the Layout by layout/arrange.ts */
export interface Arrangement {
  /** Interior_Doors shut all night, by Door_Key */
  doorsShut?: string[]
  /** rooms whose Centre_Pieces are pushed to a wall (layout/pushBack.ts) */
  pushedBack?: string[]
  /** the house's own drinks table, moved */
  drinks?: { x: number; y: number; yaw: number }
  /** yard party tables moved, by index into site.tables */
  tables?: { i: number; x: number; y: number; yaw: number }[]
  /** the fire pit, moved (becomes site.firePit, which shop/decorPlan.ts already honours) */
  firePit?: { x: number; y: number }
}
// Layout gains: arrangement?: Arrangement
```

`src/layout/arrange.ts` (new, pure, layer 1):

```ts
export const doorKey = (wall: Wall, o: Opening): string => `${wall.id}:${o.at}`
export const isInteriorDoor = (wall: Wall, o: Opening): boolean => o.kind === 'door' && !o.front && !wall.exterior
export function arrange(layout: Layout, a: Arrangement): Layout   // same id; the layout itself when `a` is empty;
                                                                  // else { ...layout, arrangement: a, site: { ...siteOf(layout), drinks, tables, firePit } }
export function carryArrangement(a: Arrangement, layout: Layout): Arrangement  // drops unknown doors, rooms, table indices
export const isEmptyArrangement = (a: Arrangement): boolean
```

Store (`arrange-core`): `arrangement: Arrangement` (boot `{}`), `setArrangement(next)`; every place that sets `layout`
from `house` (`initialLayout`, `houseReset`, `previewHouse`, `restoreNight`) sets `arrange(levelOf(house, 0), arrangement)`;
`houseReset` with `keepProps` carries the arrangement, without it resets to `{}`; `PartySnapshot.decor.arrangement?`.
`bootLocalPlan` is unchanged (it goes through `loadPlan`).

`src/scene/SimDriver.tsx` (`arrange-core`): `worldFor` also rebuilds when `cached.layout !== layout` (today it keys on
`layout.id`, which an arranged layout keeps). This is what makes Requirement 2.4 hold after a reload restores an
arrangement without a generation bump.

`src/state/sameSeed.ts` (new):

```ts
export interface ReplayBeat {
  /** what changed, for the caption: "talked in the study by", "minutes per drink by", "talking at" */
  label: string
  /** plan point the Replay_Note floats over */
  at: [number, number]
  minute: number
  before: number
  after: number
  /** true when fewer is better (minutes per drink) */
  lowerIsBetter: boolean
  done: boolean
  generation: number
}
export const useReplay: UseBoundStore<StoreApi<{ beat: ReplayBeat | null }>>
/** apply `change` (a store write), rebuild on the same seed, seek back to the minute; show a beat past minute 20 */
export function replaySameSeed(change: () => void, read: ((w: World) => number) | null, caption: Omit<ReplayBeat, 'minute' | 'before' | 'after' | 'done' | 'generation'>): void
```

It always restarts and seeks (an arrangement change must rebuild the World even before minute 20); it shows a beat
only from minute 20 (`COMPARE_AFTER`, as `musicBeat.ts`). `ui/ReplayNote.tsx` + `replaynote.css` (mounted once in
`ui/Hud.tsx` by `arrange-core`) floats the caption over `beat.at` through `registerAnchor` (`data-testid="replay-note"`,
count `replay-count`). `musicBeat.ts` and `roomLightBeat.ts` are left as they are.

Convex (`arrange-core` owns both validators, for both foundations): `convex/parties.ts` and `convex/schema.ts`, the
`night` object gains `cues: v.optional(v.any())`, the `decor` object gains `arrangement: v.optional(v.any())`.
`state/partySync.ts`: when the hosted save is rejected, retry without `night.cues` and `decor.arrangement` (as it
already does for `roomSettings`).

### Feature 1: Shut the door (lane `doors`)

- **Files owned:** `src/sim/reach.ts` (new: `strandedRooms(layout: Layout): string[]`, the rooms with no reachable
  floor cell, from `siteNav(layout).reachable`; `cutOff(before, after, needs: Need[]): string[]`, the needs reachable
  before and not after), `src/state/doorActions.ts` (new: `toggleDoor(key)`), `src/ui/DoorTag.tsx`
  + `doortag.css` (new), `src/scene/House.tsx` (`Door` only: click, shut pose, refusal shake), `src/scene/buildHouse.ts`
  (`DoorSpec.id` from `doorKey`, new `DoorSpec.interior`), `src/sim/grid.ts` region **G1 walls** (lines 111–125).
- **Grid:** in G1, for a wall's openings whose `doorKey` is in `layout.arrangement?.doorsShut`, mark the opening's span
  in `blockedStatic` like a solid piece. Static, so the reachability flood in `siteNav` and `circleHitsStatic` see it.
- **Refusal, and rooms off limits:** `toggleDoor` builds `arrange(base, { ...a, doorsShut: [...shut, key] })` and lists
  what the night needs from the store: the house's drinks table, a second one, the food tables in effect
  (`foodTablesOf`), the reaper, the speaker, every event's `eventSpotOf`, every lawn. A point counts as reached from a
  reachable cell within 1.5 m on its own side of any wall; a lawn, from any reachable cell in it. Anything reachable
  before and not after refuses (`door-refused`: "Shutting this cuts the party off from <the reaper>"). Otherwise the
  shut is accepted even when `strandedRooms` grows: those rooms are off limits ("The garage is off limits tonight").
  The World needs no change for them: every chooser of a goal (hangout rings, room and lawn spots, hunts, cozy talk,
  gatherings, the food line) already keeps to `siteNav`'s reachable cells, the replay rebuilds the night from its start
  so nobody is inside when it begins, and a path into the room cannot be found. Cost: a few `siteNav` builds (a few ms)
  on a click, never in a frame loop.
- **Replay:** `replaySameSeed(() => setArrangement(...), guestsIn(rooms), { label: 'guests in the <rooms> at', at: doorPoint })`.
  `rooms` are the ones the door closes off (after is 0 by Property 4), else the two it joins and any it opens up;
  `guestsIn` counts guests standing in them at the minute, read off the world's positions outside `step()`. A room
  closed off that nobody stood in gets the tag alone (no note): on the boot house nobody walks into the laundry or the
  garage even with the doors open, so a number there would read 0 → 0. (`talkedIn` read 0 → 0 for nearly every room
  behind a door: indoor rooms rarely hold a circle.)
- **Scene:** a shut door's leaf holds at 0; today's open-on-approach loop skips it. `Door` also fixes its distance test:
  guests are in plan space and `spec.position` is world space; compare in plan space (`toPlan`) so the leaf opens for
  the guest actually at it (today it can be off by the layout's centring offset).
- **Test ids:** `door-tag` (the short-lived tag under a clicked door: "Shut all night · same seed replays", "The <room> is
  off limits tonight", "Open · same seed replays" or "The <room> is open again"),
  `door-refused`. The leaf itself is a 3D mesh; scripts click it by screen point (see FEATURES gotcha for the reaper).
- **Acceptance (1440x900, `/?stage=plan`, the boot house, seed 1031, `seekParty(120)`):** a 5 s clip: click the
  garage's door from the laundry, the leaf swings shut and turns plum, the tag reads "The garage is off limits
  tonight", the night replays on the same seed; a still of a refused door with its sentence (the reaper moved into the
  garage first, so shutting cuts the party off from it).

### Feature 2: Push it back (lane `push-back`)

- **Files owned:** `src/layout/pushBack.ts` (new), `src/sim/grid.ts` region **G3 furniture** (lines 153–180),
  `src/scene/Furniture.tsx`, `src/ui/RoomTags.tsx` (+ its CSS lines in `tags.css`), `src/shop/looks.ts`
  (`furnitureBoxes` only), `src/state/pushBackActions.ts` (new).
- **The flag, and the planner's spans in one place.** One per-room flag, `layout.arrangement.pushedBack`, is read by
  the scene, the grid and the looks through one pure function. The furniture planner's spans (`WallPlanner`) and the
  wall pieces of a room with a Centre_Piece (`wallPiecesOf`: fireplace, sofa, side table, counter, fridge, sideboard,
  taken in the scene's order) moved from `Furniture.tsx` into `layout/pushBack.ts`, so the scene draws and the push
  avoids the same pieces:

```ts
// src/layout/pushBack.ts
export type CentreKind = 'ottoman' | 'table'
/** yaw: plan angle of the long side, along the wall: 0 on a north or south wall, PI/2 on west or east */
export interface PushedPiece { kind: CentreKind; x: number; y: number; yaw: number; halfAlong: number; halfAcross: number; r?: number }
/** the room's Centre_Pieces as they stand pushed against a wall, or null when no wall can take them in view */
export function pushedPieces(layout: Layout, room: Room): PushedPiece[] | null
export const canPushBack = (layout: Layout, room: Room): boolean => pushedPieces(layout, room) !== null
export const isPushed = (layout: Layout, roomId: string): boolean
```

  **Which wall.** Any wall of the room. The candidates are the planner's free spans on all four sides after the wall
  pieces are taken (doors and arches already cut out, padded 0.22 m, 0.7 m for the front door), at the span's middle
  and at either end (a corner is fine). A candidate is refused when it overlaps, with 0.08 m to spare, a wall piece or
  the floor in front of a door (0.9 m deep, its swing) or an arch (0.6 m, the step through), or when no wall stands
  behind it. What is left is scored by what the default camera sees: the home view (`homeAz` at 16:10 and `POL0` in
  `trailer/framing.ts`, copied because layer 1 cannot import it). Points over the piece's top are traced toward the
  camera to where they leave the room, and count when they clear the house there: a low cutaway wall is 0.8 m
  (`Wall.low`, which the compiler sets on south and west exterior walls), any other wall 2.5 m, and the front door's
  portal (`Features.tsx`) rises to the door height plus 0.82 m over 0.37 m either side of the opening. A spot is
  refused under 30 % seen (behind a full-height near wall or the portal it is 0 %; behind a low wall the home view sees
  about a third of the ottoman's top, the close-up two thirds). Among the rest: most seen, then the far side of the
  room from the camera (nothing in front of the house stands between them), then the longer span. The footprints: the
  ottoman 0.72 x 0.56; a table is its round top against the wall with a chair tucked half under it at either end,
  `2·(r + 0.22)` along by `2·r + 0.04` across.
- **Grid (G3):** for a pushed room, skip the central `ROOM_FURNITURE_FRACTION` rectangle and mark each
  `PushedPiece` rectangle instead. Unpushed rooms are untouched, so a night with no push replays byte-identical (Property 4).
- **Scene:** `furnish()` takes the room's pushed state; for a pushed room the rug stays (guests walk on it), the
  ottoman and the table are drawn at their `PushedPiece` positions, sliding there over 0.6 s (transform only) from
  where they stood. Wall pieces are unchanged.
- **Looks:** `furnitureBoxes` uses the `PushedPiece` rectangles in place of the ottoman and table boxes for a pushed room.
- **UI:** in a close-up (`closeUpRoomId`), `room-controls` gains `room-push-back` ("Push it back") or, in a pushed
  room, `room-put-back` ("Put it back"), hidden when `canPushBack` is false.
- **Replay:** `talkedIn(room.id)`, label "talked in here by".
- **Phase 2 absorbs the flag:** the furniture module (Requirement 8) computes every piece, including Centre_Pieces,
  from one planner. `pushBack(layout, room)` there returns per-piece overrides (`arrangement.furniture`), and a saved
  `pushedBack: ['living']` is migrated on load to those overrides. `layout/pushBack.ts`'s wall choice is then one
  policy inside the module, and G3's two branches collapse into "block every piece's footprint".
- **Acceptance:** a 5 s clip in the living room close-up of the boot house at `seekParty(120)`: tap Push it back, the
  ottoman slides to the west wall beside the sofa, guests drift into the freed floor, the Replay_Note shows "talked in
  here by …". In the boot house the living and family rooms offer it; the dining room and kitchen do not (every free
  span is either in front of a door or behind a full-height wall nearer the camera).

### Feature 3: Move anything you placed (lane `move-decor`)

- **Files owned:** `src/scene/props/PropsLayer.tsx` (`Placed`: pointer down / move / up), `src/scene/propDrag.ts`
  (new: the floor-plane raycast at the prop's floor height, a 5 px slop, controls disabled while held, as `yardDrag.ts`),
  `src/ui/BinNote.tsx` + `binnote.css` (new, mounted in `ui/Hud.tsx`), store S6/S14 `moveProp(id, roomId, x, y)`.
- **Drop:** the room under the pointer (`pointInRoom`) gets it, clamped `CLEAR[kind]` (from `shop/looks.ts`) inside the
  walls; outside every room it is removed and `BinNote` offers Undo for 4 s (`prop-bin-note`, `prop-bin-undo`).
  `lastPlacedId` is set so the landing squash plays. A click without a drag keeps today's click behaviour.
- **No replay:** props have no sim effect (ARCHITECTURE glossary), so the shop and place subtotals simply re-derive.
- **Acceptance:** a 5 s clip: drag a candle from the living room into the kitchen (the kitchen's place subtotal
  rises, the living room's falls), drag a ghost onto the lawn, "Binned · Undo", Undo restores it.

### Feature 4: Move the drinks table, party tables and fire pit (lane `move-tables`)

- **Files owned:** `src/scene/yardDrag.ts` (generalised: `useGroundDrag(layout, at, r, drop, ok, ignore)`, where `ignore`
  is the item's own footprint so its static cells do not refuse it; `useYardDrag` stays as a wrapper), `src/scene/Drinks.tsx`,
  `src/scene/decor/Decor.tsx` (party tables, line ~417, and the fire pit), `src/state/tableActions.ts` (new).
- **Placement:** the drinks table and a party table: on a lawn, patio or court, clear of static cells outside their own
  footprint, 1 m from a door; the fire pit: a lawn only, `0.62` m clear (the radius `decorPlan.ts` reserves).
- **Data flow:** the drop writes `arrangement.drinks | tables | firePit`; `arrange()` folds it into `layout.site`, so
  `siteNav` blocks the table where it stands, `hangouts` rings move with it, `foodTablesOf`, `planDecor`, `firePitOf`,
  `eventSpotOf` and `insight/analyze.ts` all read the moved site without a change.
- **Replay:** drinks table: average minutes per drink (`drinkWait` from `musicBeat.ts`), lower is better; a party table
  or the fire pit: `summary().talking`.
- **Acceptance:** a 5 s clip at `seekParty(120)`: drag the long table across the back lawn, its ring follows, the
  Replay_Note reads "talking at 10:00 pm A → B"; a still of the drinks table refused over the patio steps.

### Feature 6: Scare box (lane `scare-box`)

- **Files owned:** `src/ui/BuildRail.tsx` (a third section in `tray-decor`, past the yard half's hairline: `tray-scares`),
  `src/state/scareActions.ts` (new: `useScareBox` `{ held: ScareKind | null }`, `placeScare(kind, x, y)`),
  `src/scene/ScareFx.tsx` (new: the catch plane, the fog bank, writes `houseFx`), `src/scene/Scene.tsx` (one mount line),
  `src/ui/cueGlyphs.tsx` (the scare glyph row), `src/shop/catalog.ts` (`ShopState.cues`, `countsFor`), and the lines
  that build a `ShopState` (`grep -n ShopState src`), `src/sim/tuning.ts` `SCARE_*` (to tune only).
- **Placing:** a held scare puts the canvas in the placing cursor; `ScareFx` mounts one invisible plane over the site at
  floor height that takes the tap only while a scare is held (it never touches `House.tsx`'s floor handler). Room from
  `pointInRoom`; slam picks the room's nearest Interior_Door (`isInteriorDoor`, door point via `alongWall`). Escape
  puts the scare down. The cue's `at` is `simFrame.world.minute` at the tap, so it fires on the next step.
- **Visible:** `ScareFx` reads `world.cueLog.firedAt` each frame: a fired flicker writes `houseFx.roomFlicker[idx]` as a
  3 s stutter (`prefers-reduced-motion`: a steady dim, no stutter); a slam sets `houseFx.doorSlam`; a fog roll draws a
  fog bank (one additive mesh, reusing the fog prop's texture) growing for 4 s. The startle bang over guests is
  `Crowd.tsx`'s existing mark. Sound: `audio/sfx.ts` cue if one fits; no new audio file in Phase 1.
- **Shop:** `countsFor` counts a fog-roll cue in a room as one foggy room for `prop:fog` when the room has no fog toy,
  and one in the yard as one `yard:fogmachine` when none is placed; `supply:fogfluid` follows the machines as today.
  Flicker and Door slam add nothing. **Needs a verified listing** (do not add until a retail page is opened and priced):
  a flicker bulb or flicker controller for Flicker; a door-slam device for Door slam.
- **Test ids:** `tray-scares`, `scare-flicker`, `scare-slam`, `scare-fog`, `scare-hint` ("Tap a room" / "Not on the
  shopping list yet" / the refusal), and `cue-pin` from `cue-core`.
- **Icons:** `scare-flicker.webp`, `scare-slam.webp`, `scare-fog.webp` (tiles, 256 px with alpha), generated separately
  into `docs/local/evidence/playable/art/` and copied into `src/assets/icons/` per its README; the timeline pin uses the
  same three at 18 px.
- **Acceptance:** a 5 s clip at `seekParty(120)`, playing: pick Fog roll, tap the back lawn, the fog rolls and the
  guests near it jump within a second, a pin lands on the timeline; the Shop_Sheet then shows a yard fog machine.

### Phase 2 (not started): one paragraph each

- **Free furniture (8).** Move the planner (`Planner` and `furnish` decisions) out of `src/scene/Furniture.tsx` into a pure
  furniture module (`furnishRoom(layout, room): FurniturePiece[]` with key, kind, x, y, yaw, footprint, movable),
  read by the scene (render by kind), `sim/grid.ts` (exact footprints, replacing `ROOM_FURNITURE_FRACTION`) and
  `shop/looks.ts` (replacing its `Spans` copy, which already disagrees: it furnishes a garage like a living room).
  First a no-visible-change move, then `arrangement.furniture` overrides with drag and 45° turns. Absorbs Push it back
  as above. The grid switch changes every night's replay; re-shoot the seeded numbers `docs/FEATURES.md` quotes.
- **Your scare is in the trailer (9).** `FlightInput.scare?: { x, y }` from the scare cue with the most `cueLog.hits`;
  `CameraRig.tsx` passes it; the trailer's world must carry the host's cues (`TrailerSim.tsx`).
- **Pick up a guest (10).** A `drop` cue (`guestId` stable id, x, y); the night pauses while held (as the reaper drag);
  the handler places, startles and replans the guest; `Crowd.tsx` lifts the held pawn.
- **Paint the night (11).** A brush over room floors writes `roomSettings`; one replay on release summing `talkedIn`
  over the changed rooms (extend `roomLightBeat.ts`).
- **Guest traits (12).** `GuestReadout` gains `timid`, `curious`; the card shows words; `party.easilyScared: string[]`
  (names) through `HostInputs`, applied on spawn after the trait draws so the rng order holds.
- **Play the ghost (11) and the host pawn (12).** One `track` cue kind: samples `[minute, x, y]` every 0.1 party
  minutes; the driver writes the pointer into the track before the step that reads it, so live and replay are the same
  data; the world interpolates. Ghost startles; the host pawn makes passers-by greet.
- **Conga line (13).** A preset and a new `conga` style: a leader's route through rooms, followers target the guest
  ahead; the hop on the beat in `Crowd.tsx`.
- **The last take (14).** `SimDriver` copies the old world's guest positions when a same-seed generation replaces it;
  `scene/LastTake.tsx` draws them faint for 4 s on arrival.
- **Trouble pins (15).** `trouble` cue kinds (ice, power, neighbour, rain, gatecrash) with a duration; pins only.
- **Host's wishes (16).** A wishes module judges every step beside `accumulate(world)`, so seeks keep the minute a wish broke.
- **Find my limit (17).** Needs `insight/field.ts` made instance-able so a headless ladder of worlds does not clobber
  the live field.

### Feature: Your scare is in the trailer (lane scare-trailer)

- **Files owned:** `src/trailer/store.ts` (which scare, the take's minute, the take's cue list), `src/trailer/flight.ts`
  (the scare beat's shot), `src/trailer/framing.ts` (`rectBox`), `src/trailer/TrailerSim.tsx` (keeps the take's cue
  list on the world), `src/scene/CameraRig.tsx` (passes the scare to `planFlight`), and one guarded line in
  `src/scene/SimDriver.tsx` (it stops re-syncing `party.cues` while the take owns the world's cues); `src/dev.ts` gains
  `__takeScare` (the pick, the take minute and the world's cue log, for evidence scripts).
- **Which scare:** when the take begins, before any seek, the live world's `cueLog` is read: of the scare cues that fired
  this run, the one with the most `hits`; a tie goes to the earliest `firedAt`. No scare cue with a hit: the reaper, as today.
  The pick holds for the session (a restart into record mode keeps it).
- **The trailer clock in party minutes:** before `LIGHTS_OUT_AT`, `trailerSimRate` is 1, so a take that starts at party
  minute `m0` is at `m0 + t * MINUTES_PER_SECOND` at trailer time `t`. The take starts at
  `max(0, cue.at - SCARE_FIRE_AT * MINUTES_PER_SECOND)` (unless a DJ set picks the minute, as today), so the beat lands on
  the rehearsal's own crowd round the scare. The seek's frames and dropped frames make that drift a little, so the cue
  is re-timed, not trusted: from the take's start the world carries the host's cues without the picked one, and at
  `SCARE_FIRE_AT` (the frame the reaper used to be fired on) it gets the picked cue again, same id, `at` set to the
  world's minute plus `CUE_LEAD` (0.01), so it fires on the next step. `scene/ScareFx.tsx` finds it by id and plays it.
  The party record is never touched: the list lives on the world only, and the session seeks the night back on exit.
- **The shot:** the scare beat keeps its cut, its push and its timing. The target and zoom come from `frameBox`: a room
  scare (flicker, or a fog roll in a room) frames the room's box, floor to wall top; a yard fog roll frames its reach
  ring (`SCARE_FOG_R`); a slam frames its reach ring round the door (`SCARE_SLAM_R`). Indoors the camera stays on the
  home azimuth (the cutaway's low walls face it) and drops to the room close-up's angle (`POL0 - 6°`), so the near walls
  hide nothing; outdoors it keeps the beat's low angle.
- **Unchanged:** the riser and the low hit (`audio/trailer.ts`), the pumpkins' stare, the vignette, the cards.
- **Acceptance:** on the boot house at 1440x900, a flicker in a busy room and a fog roll on the lawn played through; the
  trailer's scare beat cuts to the one that startled more guests and it plays there with the guests jumping, on screen and
  in the saved MP4; with no scares, the trailer is today's.
- **Property:** no scares (or none with a hit): the trailer is frame-for-frame today's (same take minute, same flight, the
  reaper fired at `SCARE_FIRE_AT`, `party.cues` synced to the world as before).

### Feature: The last take (lane last-take)

- **Files owned:** `src/scene/LastTake.tsx` (new: the preallocated take, `captureLastTake`, and one instanced mesh). One capture line in `scene/SimDriver.tsx` `worldFor`, one mount line in `scene/Scene.tsx`.
  `sameSeed.ts`, `musicBeat.ts` and `roomLightBeat.ts` are not touched: every one of them restarts and then seeks back to
  the old world's minute, so the driver sees them all the same way.
- **Capture:** in `worldFor`, when a new world replaces the cached one with the same seed and the same `layout.id`, and
  `party.seekTo` equals the old world's minute (within 1e-3), copy each old guest's interpolated x, y, facing, state and
  stable id into `Float32Array` / `Uint8Array` / `Int32Array(MAX_GUESTS)` fields, once (the ground height is read on
  arrival, on the house then on screen). A plain restart (no
  seek), a seek the host dragged (the world is rebuilt in place, not replaced), a seek already in flight (the old world
  is not at the minute) and a house change (another id) capture nothing.
- **Show:** `LastTake` waits until the new world has replaced the old one, the seek is over and the minute is reached;
  then, once, it keeps only the difference: a ghost for an old guest who stood somewhere (in a line, at a table or
  plate, in a circle; a walker's old spot says nothing) when that guest now stands more than `1.5` m away and nobody at
  all stands within `0.8` m of the spot (a crowd that formed again in the same place is not a change). A replay
  reshuffles the whole night, so without these filters nearly every guest leaves a ghost (78 of 80 at 9:30 pm). Then it
  writes the instance matrices. Opacity eases in over `--dur-arrive` (0.36 s), holds, and eases out over `--dur-hero`
  (0.9 s), 4 s in all, on the frame clock (it fades with the night paused). Reduced motion: full opacity, then gone at
  4 s. Ended by another generation, a house change, `cinematic` or `editing`. Not visible = no draw call.
- **Look:** the plain ghost-sheet pawn (body and head merged), one `MeshLambertMaterial`: `--moon` lit, its shade the
  grumpy ring's deeper `#7b55f2` as emissive (a flat `--moon` fill bloomed to white, the ghost-sheet costume's colour),
  opacity 0.55, depth written so a row of ghosts stays a row of pawns, no shadows; each the same size, still, facing
  where it faced.
- **Test ids:** none (scene only).
- **Acceptance:** on the boot house at `/?stage=plan`, 1440x900: at a busy minute, move the drinks table; the old line's
  guests stand faint in lavender beside the new one and fade within 4 s. Once more for the fire pit or a pushed-back room.
- **Properties:** the sim is unchanged (`node scripts/sim-night.mjs --seeds 1031` matches the integration baseline); no
  allocation in the frame loop.
- **Perf budget:** +1 draw call while showing, 0 otherwise; frame time within 1 ms of the same view without ghosts;
  about 2.4k triangles a ghost.

### Feature: Paint the night (lane paint)

Requirement 11. The host holds a light (Bright, Cozy or Dark) and sweeps it over room floors; every room the stroke
crosses takes that light at once, and the release runs one Same_Seed_Replay for all of them.

- **Files owned:** `src/state/lightBrush.ts` (new: `useLightBrush` `{ held: RoomLight | null, note, hold }`, the stroke:
  `beginStroke`, `paintRoom`, `endStroke`), `src/scene/PaintFx.tsx` (new: the catch plane while the brush is held, the
  mark under the pointer, one floor wash per room), `src/ui/LightBrush.tsx` + `src/ui/lightbrush.css` (new: the tray
  group `tray-lights`), `src/assets/icons/light-brush.webp` (from `docs/local/evidence/playable/art/light-brush.png`).
  Small, local edits: `src/ui/BuildRail.tsx` (a hairline and the group after `tray-scares`), `src/ui/rail.css` (the
  decor tray's grid takes two more columns), `src/scene/Scene.tsx` (one mount line beside `ScareFx`),
  `src/state/roomLightBeat.ts` (the measure over many rooms, `commitPaint`), `src/state/sameSeed.ts` +
  `src/ui/ReplayNote.tsx` (an optional plain sentence when the number reads 0 → 0), `src/sim/world.ts` + `sim/types.ts` +
  `sim/host.ts` (`World.talkedInAny(roomIds)`, read only, after `talkedIn`). `House.tsx` is not touched: `RoomGlow` and
  `WindowPane` already ease each room to `roomSettings`.
- **Store fields:** none new in `useToy`; the stroke writes `roomSettings` through `setRoomLight` room by room, so the
  lamps, the windows and the room tag's light pill agree at every moment. `useLightBrush` (new small feature store).
- **The stroke:** pointer down on the catch plane pauses the night (the world holds still, so the before number is the
  night as it was), turns the orbit off, and paints the room under it; each move paints every room along the segment
  from the last point (sampled every 0.25 m, so a fast sweep skips none). Pointer up turns the orbit back on and, if any
  room changed, runs `commitPaint(roomIds, light)`: one `replaySameSeed` with a no-op change (the lights are already
  in), reading `talkedInAny` over the changed rooms, resuming play if it was playing. A click is a one-room stroke.
  Escape, picking the held swatch again, picking a toy, a scare or the reaper, or closing the tray puts the brush down.
- **The note:** past minute 20 the Replay_Note floats over the changed room nearest their middle: "talked in the living
  room or family room by 9:40 pm 12 → 15". When the replay lands on 0 → 0 it reads a plain sentence instead: "The same
  night replays with the hall dark." Before minute 20 there is no number; the tray's hint names what was painted.
- **Visible:** while the brush is held each room's floor carries a soft wash of its light (bright: `--sun-core`, cozy:
  the room pill's candle amber `#f2a35e`, dark: `--sky-late`), so the map of lights reads by day; a room the brush
  just took blooms its wash for 360 ms (`--dur-arrive`, ease-pop shape). A soft disc in the held light follows the
  pointer on the floor. At night `RoomGlow` / `WindowPane` ease the lamp and the panes as the brush passes. Put the brush
  down and the washes fade (`--dur-stage`); the flip then shows exactly the painted rooms lit the chosen way.
- **Test ids:** `tray-lights`, `brush-bright`, `brush-cozy`, `brush-dark`, `brush-hint`; `replay-note` from Phase 1.
- **Acceptance:** on the boot house at `/?stage=plan`, 1440x900: one stroke sweeps cozy across two rooms, a second dark
  across the hall, the Replay_Note reads its sentence, the flip to night shows those rooms cozy and dark; still frames by
  day and by night, before and after, under `docs/local/evidence/playable/paint/`. A night with no paint is unchanged
  (`node scripts/sim-night.mjs --seeds 1031` against the integration baseline).
- **Properties:** one stroke, one replay (the generation bumps once per release, never per room); painted is lit (after
  release, `roomSettings[id].light` is the brush's light for every room the stroke crossed and unchanged for every
  other); no paint, no change (Property 2).

### Feature: Pick up a guest (lane pickup)

Requirement 10. The second cue kind, built the way `scare` was: one row in `CUE`, one type in `Cue`, one handler, one
glyph. Nothing reads the pointer inside the World; the drop is data.

- **Cue shape** (`sim/types.ts`, appended to the "host cues" region after the scare kind):
  `CUE = { scare: 0, drop: 1 }`; `DropCue { kind: 'drop'; at; guestId: number /* stable id, g.id */; x; y }`;
  `Cue = ScareCue | DropCue`; `CueDraft` (a `Cue` without its `id`, distributed over the kinds) replaces
  `Omit<Cue, 'id'>` in the store's `addCue` signature (one line in S4, `Omit` over a union keeps only the shared keys).
  `World.standable(x, y)`: not blocked and reachable on foot from the street (the walk grid's own test, so a wall, a
  blocked furniture cell, the fire pit's ring, off the lot or a room a shut door closed off all say no).
  `STORY.carried = 14` (arg: a `storyLabel` index naming where they were set down).
- **Sim** (`sim/world.ts`): W6c gains `cueGuest: Int32Array(MAX_CUES)` (-1); `setCuesImpl` narrows by kind (scare
  fields only for scare cues, `cueGuest` only for drops). W23c gains `LABEL_FIRE` ("by the fire pit", made at build) and
  the `drop` handler: find the slot with `g.id === cueGuest[k]` (gone, not arrived, or on the way home: nothing); refuse a
  spot that is not `standable` (a cue written before a table moved onto it); take them out of any line (`serveDone`)
  and circle; set `x, y` (and `px, py`, so the scene does not slide them); a startle of one (`S.startled`,
  `react = DROP_REACT`, no rng draw, no mood change); then what next: a guest who was idling (hangout, living, wander)
  joins or starts a circle near the drop (`seekCircle`, purpose hangout); a guest who was in or walking to a line picks
  again (`pickNextGoal`); everyone else (event, dance, food, drinks on the way) walks back to the goal they had when
  the startle ends. `tell(i, STORY.carried, where)`, `cueHits[k] = 1`. No allocation, closures or literals in it.
  Tuning (`sim/tuning.ts`, appended): `DROP_REACT = 1.1` s.
- **Gesture** (`scene/GuestPick.tsx`, the hit capsule's `onPointerDown`): press a pawn; it lifts after 300 ms held
  still, or at once past a 5 px drag. Under 300 ms with no drag the existing click opens the guest card unchanged.
  Lifting pauses the night (`pauseParty`, resumed on drop or put-back if it was playing; no `SimDriver` change) and
  holds the camera (`controls.enabled = false`, as `propDrag.ts`). The pointer is raycast to the floor plane at the
  height under it (`floorAt`), so the yard and the floors both track. Release: `standable` → `addCue({ kind: 'drop',
  at: world.minute + CUE_LEAD, guestId, x, y })`; otherwise refused and the pawn flies home. Escape puts it back.
- **State** (`state/pickup.ts`, new): `carry` (plain mutable dial the scene reads in `useFrame`: `id`, `x`, `y`,
  `floor`, `ok`, `phase` 0 none / 1 held / 2 going home / 3 waiting for its cue, `t`, `cueId`, home `hx`, `hy`), and
  `usePickup` (`held: number | null`, `note` for the tag). `liftGuest`, `carryTo`, `dropGuest`, `putBack`.
- **Look** (`scene/Crowd.tsx`, the per-guest loop only): the held pawn is drawn at the pointer, 0.55 m up, dangling (a
  pendulum lean that follows the pointer's velocity, the contact shadow left on the ground under it, shrunk), feet
  slightly spread by the existing sway; going home it arcs back over 0.35 s; dropped while paused it waits standing at
  the spot until its cue fires (then the sim's startle gives the jump, the bang and the landing squash). One ring
  (`scene/GuestPick.tsx`, one extra mesh reusing the selection ring geometry) on the ground under the held pawn: gold
  over a good spot, lavender over a refused one, as `yardDrag.ts`'s ring. `prefers-reduced-motion`: no dangle sway.
- **Tag** (`ui/CarryTag.tsx` + `carrytag.css`, new, one mount line in `ui/Hud.tsx` after `BinNote`): a glass tag over
  the held pawn with its name; over a refused spot it reads "Can't stand there"; after a refused let-go it stays 1.2 s
  at the spot. Test ids `guest-carry-tag`.
- **Pin and story:** `ui/cueGlyphs.tsx` drop row: `pick-up.webp` (from `docs/local/evidence/playable/art/`, into
  `src/assets/icons/` per its README) at 18 px; label "Moved {name}" (`simFrame.world.nameOfId`). `ui/guestStory.ts`
  `beatLine`: "Got scooped up and set down {where}" (e.g. "by the fire pit", "in the kitchen").
- **Test ids:** `guest-carry-tag`, and `cue-pin` from `cue-core`.
- **Shared lines the merge must keep:** `Cue` became a union, so the scare-only reads narrow by kind: `setCuesImpl`
  (three lines), `scene/ScareFx.tsx` `readLog` (a drop cue plays no scare), `ui/cueGlyphs.tsx` (each row narrows its
  argument); `state/scareActions.ts` exports `CUE_LEAD`; `sim/host.ts` forwards `standable`; `DropCue` is not exported
  (knip). A `trouble` kind makes the same narrowings beside these.
- **Acceptance:** on the boot house at `/?stage=plan`, 1440x900: a clip lifting a guest off the lawn or porch and
  dropping them by the fire pit (they land, jump, then join a circle or walk on) and a pin lands on the timeline; a
  clip of a seek back past that minute and play: the guest is dropped there again; a still of the refused drop over a
  wall; a still of the guest card with the new beat.
- **Properties:** 1 (the drop cue joins the replay: same seed and cues, same fingerprint and hits) and 2 (no cue, no
  change), with `scripts/sim-night.mjs --cues`.
### Feature: Trouble pins (lane trouble)

Requirement 17. Five optional pins the host drops on the night to rehearse a bad moment. No mission, score or fail
state: what comes back is what already exists (the Vibe word, the party feed, Flow's sentence, the heatmap).

- **Files owned:** `src/state/troubleActions.ts` (new: `TROUBLE_NAME`, `TROUBLE_ART`, `dropTrouble(kind)`,
  `rollTrouble()`, `useTroubleNote`), `src/scene/TroubleFx.tsx` (new: the rain, the power trip's dials),
  `src/ui/EventLibrary.tsx` (a Trouble group) + its lines in `src/ui/events.css`, `src/scene/TwistFx.tsx` (the power
  dials folded into `TwistDriver`'s output), the trouble rows of `src/ui/feedWords.ts` and `src/ui/guestStory.ts`.
  Icons `trouble-ice.webp`, `trouble-power.webp`, `trouble-neighbour.webp`, `trouble-rain.webp`,
  `trouble-crash.webp`, `trouble-dice.webp` in `src/assets/icons/` (256 px, alpha, from the art folder per its README).
- **Appends to (cue regions, after the scare kind):** `sim/types.ts` host cues (`CUE.trouble`, `TroubleKind`,
  `TroubleCue`, `CueOf`, `TroubleState`, `World.trouble`), `STORY.trouble`; `sim/world.ts` W6c (trouble state),
  W23c (the handler row, `stepTrouble`), one line in W25, the getter in W24; `sim/tuning.ts` `TROUBLE_*` at the end;
  `sim/host.ts` the `trouble` getter; `ui/cueGlyphs.tsx` a row in `CUE_GLYPH`, `CUE_LABEL` and a new `CUE_SPAN`; `ui/CuePins.tsx` the span bar; `scene/Scene.tsx` one mount line;
  `src/index.css` `--tone-trouble`.
- **The cue:**

```ts
export type TroubleKind = 'ice' | 'power' | 'neighbour' | 'rain' | 'gatecrash'
export interface TroubleCue extends CueBase {
  kind: 'trouble'
  trouble: TroubleKind
  /** party minutes it lasts from `at`: ice, power, rain; the neighbour to the end of the night; gatecrashers their walk in */
  dur: number
  /** gatecrashers only: how many come (the store keeps target + count within MAX_GUESTS); 0 for the rest */
  count: number
}
// after the merge with pickup: CUE = { scare: 0, drop: 1, trouble: 2 }, STORY.carried 14, STORY.trouble 15.
// One typing for every kind: CueOf<K> (Extract by kind) feeds pickup's CueDraft (addCue's parameter) and the per-kind
// tables in ui/cueGlyphs.tsx (PerCue<R>, read through cueRow); setCues resets every cue field, then fills its kind's.
export type CueOf<K extends CueKind> = Extract<Cue, { kind: K }>
/** the troubles on now, read by the scene and the HUD (the world writes it; no allocation to read) */
export interface TroubleState { ice: boolean; power: boolean; rain: boolean; hushed: boolean; crashers: number }
```

- **Each trouble in the World.** All state lives in world-level scalars (`iceUntil`, `powerUntil`, `rainUntil`,
  `hushed`, `crashLeft`), never indexed by cue, so a re-sort in `setCues` cannot lose a running trouble. The handler
  starts it; `stepTrouble(minute)` (one line in W25 after `fireCues`, run only while `troubleLive`) ends it and posts
  its feed beats. A second pin of the same kind extends the window (max of the two ends).
  - **Ice (`TROUBLE_ICE_MIN` 30, `TROUBLE_ICE_SLOW` 3):** `startDrinking` multiplies the pour's dwell by the slow factor
    while it is on (the rng draw is unchanged), so the drinks line grows; Flow's existing drinks-line sentence names it.
  - **Power (`TROUBLE_POWER_MIN` 10):** every room's `roomMood` reads dark and cozy rooms stop calling while it is on
    (`applyRoomLights` re-darkens if the host changes a light mid-outage); at its end the host's lights come back.
    The dark rules (`DARK_*`) move guests out of the dark rooms. Scene: `TwistDriver` folds a power dial into
    `twistFx` (rooms 0.12, ambient 0.72, yard 0.45) with the existing `cutAt` dip as it goes and as it comes back.
  - **Neighbour (to the end):** `hushed` zeroes `spkN` (and `applyYardProps` keeps it zero), so there is no dance pull,
    no dance floor and no loud band from then on. The speaker still stands (its box blocks walking as before).
  - **Rain (`TROUBLE_RAIN_MIN` 30):** at its start every guest standing or walking on open ground (not in a room, not
    on a covered patio by `isCoveredPatio`) who is not leaving or arriving leaves their line, circle or gathering and
    `takeShelter`s: a reachable spot in a room or covered patio picked by area from `troubleRng`, then a circle there.
    While it rains `pickNextGoal` shelters before anything else; `arrive` turns a wet arrival into shelter; drinks or
    food tables standing on open ground are skipped; a gathering whose spot is on open ground calls nobody. Scene:
    `TroubleFx` draws rain as one `LineSegments` over the open ground only (positions built once per layout, a
    vertex shader falls them with time), the moon dims a touch.
  - **Gatecrashers (`TROUBLE_CRASH_N` 10, `TROUBLE_CRASH_GAP` 0.25 min):** `count` guests arrive as one group at the
    gate, one every gap, past the target (`g.count + earlyGone < want + crashIn`), never past `MAX_GUESTS`. The store
    sets `count = min(10, MAX_GUESTS - target)`; at 0 the tray refuses ("The night is full at 80"), under 10 it says how
    many fit. Their draws come from the world's `rng` like any arrival (the night after them differs; Property 1 holds).
  - **Feed:** each trouble tells `TROUBLE_POSTS` (3) guests a `STORY.trouble` beat (arg = the kind byte), the first 3
    minutes in and one every `TROUBLE_POST_GAP` (4) minutes after (the feed drops beats older than 4 minutes), picked from `troubleRng`; `feedWords.ts` posts it in a guest's voice (invented,
    friendly, about this rehearsal), `guestStory.ts` tells it on the card.
  - **`troubleRng`:** `mulberry32(seed ^ 0x1b873593)`, drawn only by a trouble (rain's shelter spots, who posts), so
    the other streams' draws are untouched until a trouble changes what a guest does.
- **The tray:** a fourth group in the Events library, **Trouble**, in its own column on the desktop (under Scares on
  the phone): five rows (art, name, what it does, its length) and a **Roll trouble** die. A row adds the cue at the
  playhead (the world's minute + `CUE_LEAD`), so it starts on the next step. The die picks the kind and a minute from
  `mulberry32(seed * 0x2f6b4a1d ^ (k + 1) * 0x9e3779b1)`, k the troubles already on the timeline, so the same seed rolls
  the same sequence; it lands in the night's middle (`TROUBLE_ROLL_FROM`..`TROUBLE_ROLL_TO` = 45..240) and, when that minute is
  behind the playhead, the night replays on the same seed to here so it plays. A hint line says what landed or why not.
- **The timeline:** a trouble's pin is a cue pin in `--tone-trouble` with a thin bar for its span (`CUE_SPAN`);
  Remove works as for a scare.
- **Test ids:** `evlib-trouble` (the group), `trouble-ice`, `trouble-power`, `trouble-neighbour`, `trouble-rain`,
  `trouble-gatecrash`, `trouble-roll`, `trouble-hint`; `cue-pin`, `cue-pin-remove`, `cue-pin-span`.
- **Acceptance (1440x900, `/?stage=plan`, the boot house, seed 1031):** for each trouble a before / after still at the
  same minute (ice and rain with Flow on); a clip of rain: the pin drops, the lawn drains indoors. Under
  `docs/local/evidence/playable/trouble/`.
- **Properties:** Property 1 holds with trouble cues (`sim-night.mjs --cues` with all five, replays); Property 2 holds
  (no cue: fingerprints equal the base's). Step cost with all five active against none, from the same script.

## Data Models

| Where | Field | Type | Owner lane |
|---|---|---|---|
| `sim/types.ts` | `CUE`, `CueKind`, `Cue`, `ScareCue`, `ScareKind`, `CueLog`, `MAX_CUES`; `World.setCues`, `World.cueLog` | see above | cue-core |
| `sim/tuning.ts` | `SCARE_SLAM_R`, `SCARE_FOG_R`, `SCARE_FLICKER_S`, `SCARE_SLAM_S`, `SCARE_FOG_S` | number | cue-core (scare-box tunes) |
| `sim/host.ts` | `HostInputs.cues`, `WorldHandle.appliedCues` | `readonly Cue[]` | cue-core |
| store | `party.cues`, `party.selectedCueId`, `addCue`, `removeCue`, `selectCue` | | cue-core |
| store | `arrangement`, `setArrangement` | `Arrangement` | arrange-core |
| store | `moveProp(id, roomId, x, y)` | | move-decor |
| `layout/types.ts` | `Arrangement`, `Layout.arrangement?` | | arrange-core |
| snapshot | `night.cues?`, `decor.arrangement?` | optional | cue-core / arrange-core |
| `scene/houseFx.ts` | `roomFlicker`, `doorSlam` | `Float32Array`, `Map<string, number>` | cue-core (scare-box writes) |

No sim per-guest field is added in Phase 1.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` checks Property 1 for the shipped sample layouts and seeds, and
the headless parts of Property 4: an accepted shut door blocks its opening, preserves every default night need's
route, and leaves guests on reachable, unblocked cells. It prints one PASS or FAIL line per check and exits non-zero
on failure. Properties 2, 3, 5–7, and the visible path around a door remain checked by the replay, console reads,
and real-size evidence below.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Same seed and same cues replay the same night

*For any* house, seed and list of scare Cues, stepping a World to minute 200, then rebuilding and stepping again,
gives the same Night_Fingerprint (every guest's x, y, state and mood at minutes 60, 120 and 200) and the same `cueLog.hits`.

**Validates: Requirements 1.1, 1.2, 1.6, 7.2, 7.3, 7.4**

### Property 2: No cue, no change

*For any* of the three houses and seeds 1031 and 7, with no Cue and an empty Arrangement, the Night_Fingerprint
equals the one from `2a9bd8a` (`node scripts/sim-night.mjs --root <before>`); in particular the reaper's startles are unchanged.

**Validates: Requirements 1.1, 2.4, 4.4**

### Property 3: The world walks the house on screen

*For any* Arrangement change, a reload, or a restore, `simFrame.world.layout === useToy.getState().layout` once the
next frame has run.

**Validates: Requirements 2.1, 2.4, 2.5, 6.3**

### Property 4: A shut door is a wall, closes rooms off, and never cuts the party off

*For any* accepted set of shut doors, no guest stands in or crosses a shut door's opening, no guest is ever inside a
room it closed off, no guest stands on a cell unreachable from the street, and everything the night needs (drinks and
food tables, the reaper, the speaker, every event's spot, every lawn) stays reachable.

**Validates: Requirements 3.3, 3.4**

### Property 5: Drawn is walked, for pushed pieces

*For any* pushed room, every `PushedPiece` rectangle the scene draws is blocked in the walk grid, and the central
`ROOM_FURNITURE_FRACTION` rectangle is not.

**Validates: Requirements 4.4, 4.6**

### Property 6: The shop adds up after a move

*For any* sequence of prop moves and bins, `linesFor` totals equal those computed from `useToy.props` afresh, and an
Undo returns the total to its value before the bin.

**Validates: Requirements 5.3, 5.4, 5.5**

### Property 7: The shop lists only real products for scares

*For any* set of scare Cues, every Shop_Sheet line comes from a `CATALOG` row, and Flicker and Door slam add no line.

**Validates: Requirements 7.6, 7.7**

## Error Handling

- **A cue in the past.** `setCues` never fires a cue whose minute this run has passed; the cue fires on the next
  rebuild. The store sets `at` to the world's minute at the tap, so a live tap is never in the past.
- **Cue cap.** `addCue` returns `''` at 64; the Scare_Box hint says "That's a lot of scares; remove one from the timeline".
- **Stale arrangement.** `carryArrangement` drops entries for doors, rooms or tables the new house lacks.
- **Convex without the new fields.** `partySync.ts` retries without `night.cues` and `decor.arrangement`; local
  storage always keeps them.
- **Drag onto nothing.** A prop dropped outside every room is binned (with Undo); a table or the fire pit dropped
  on a bad spot stays at the last good spot.
- **Door refusal.** Refused before anything is written; no replay runs.

## Testing Strategy

No test framework (AGENTS.md). Each property is checked by hand and recorded in the task's evidence line:

- Properties 1, 2, 4, 5: `node scripts/sim-night.mjs` (extend it with `--cues <json>` and `--arrangement <json>` in
  `cue-core` and `arrange-core`), before and after with `--root`; Property 4 also by watching 60 s at 4x with the
  door shut and `__debug.guestInfo` on any guest near it.
- Property 3: the dev console, `simFrame.world.layout === __toyStore.getState().layout` after a change and after a reload.
- Properties 6, 7: the dev console, `linesFor` totals against a fresh computation; the Shop_Sheet at 1440x900.
- Every visible criterion: a still or a 5 s clip at 1440x900 under `docs/local/evidence/playable-night/<lane>/`, and a
  390x844 still that shows nothing broke.
- `?perf` probe at 50 guests, home view, playing: `simMs` under 1 ms and `calls` within 10 of the wave's base after each lane.
- `npm run check` and `npm run unused` pass for every lane.

## The lane plan

Two waves, at most four lanes each. A lead merges a whole wave into the playable integration lane before the next starts; each lane
is cut from that integration lane after the previous wave's merge.

| Lane | Wave | Features | Owns (whole files) | Appends to (named regions only) | Depends on |
|---|---|---|---|---|---|
| `cue-core` | 1 | R1 (scare cue in the sim) | `scene/houseFx.ts`, `ui/CuePins.tsx`, `ui/cuepins.css`, `ui/cueGlyphs.tsx` (new) | `sim/types.ts` new "host cues" region + 2 `World` members; `sim/world.ts` W6c, W23c, `fire()` in W23, one line in W25, setter in W26, getter in W24; `sim/tuning.ts` end; `sim/host.ts` HostInputs, handle, build; `scene/SimDriver.tsx` `readInputs` + one `applied` line; store S1 night line, S3, S4, S10 `initialParty`, S12, S17 night line; `scene/House.tsx` `RoomGlow` and `Door` (houseFx reads); `ui/Timeline.tsx` one mount line; `scripts/sim-night.mjs` `--cues` | nothing |
| `arrange-core` | 1 | R2 | `layout/arrange.ts`, `state/sameSeed.ts`, `ui/ReplayNote.tsx`, `ui/replaynote.css` (new) | `layout/types.ts` end; store S1 decor line, S5, S6 `setArrangement`, S9, S10 `houseReset`, S13, S15, S17 decor line; `scene/SimDriver.tsx` `worldFor`; `ui/Hud.tsx` one mount line; `convex/parties.ts`, `convex/schema.ts` (both new optional fields); `state/partySync.ts` fallback; `scripts/sim-night.mjs` `--arrangement` | nothing |
| `move-decor` | 1 | F3 (R5) | `scene/props/PropsLayer.tsx`, `scene/propDrag.ts`, `ui/BinNote.tsx`, `ui/binnote.css` | store S6 + S14 `moveProp`; `ui/Hud.tsx` one mount line | nothing |
| `doors` | 2 | F1 (R3) | `sim/reach.ts`, `state/doorActions.ts`, `ui/DoorTag.tsx`, `ui/doortag.css` (new); `scene/House.tsx` (`Door` only); `scene/buildHouse.ts` | `sim/grid.ts` G1 walls | cue-core (House.tsx houseFx read in place), arrange-core |
| `push-back` | 2 | F2 (R4) | `layout/pushBack.ts`, `state/pushBackActions.ts` (new); `scene/Furniture.tsx`; `ui/RoomTags.tsx`; `shop/looks.ts` (`furnitureBoxes`) | `sim/grid.ts` G3 furniture; `ui/tags.css` room-controls block | arrange-core |
| `move-tables` | 2 | F4 (R6) | `scene/yardDrag.ts`, `scene/Drinks.tsx`, `scene/decor/Decor.tsx`, `state/tableActions.ts` (new) | none | arrange-core |
| `scare-box` | 2 | F6 (R7) | `ui/BuildRail.tsx`, `state/scareActions.ts`, `scene/ScareFx.tsx` (new), `ui/cueGlyphs.tsx`, `shop/catalog.ts` | `scene/Scene.tsx` one mount line; `sim/tuning.ts` `SCARE_*` values; the `ShopState` builders (`shop/shopList.ts`, `shop/places.ts`, `ui/ShopList.tsx` as `grep` finds them); `ui/rail.css` scares block | cue-core |

Why this is safe:

- **Wave 1** shares `state/store.ts` three ways, `scene/SimDriver.tsx` and `ui/Hud.tsx` two ways, in disjoint regions
  (named above) with append-only edits; `PartySnapshot` and `snapshotOf` are one line each per lane (`night` vs `decor`).
  `convex/` and `partySync.ts` have one owner (`arrange-core`) for both new fields. `scripts/sim-night.mjs`: two lanes add
  one flag each; the lead merges `cue-core` first.
- **Wave 2** touches no store, no `sim/world.ts`, no `sim/types.ts`. The only shared file is `sim/grid.ts`: `doors` edits
  G1 (lines 111–125), `push-back` edits G3 (lines 153–180). `scene/House.tsx` has one owner (`doors`); `scare-box`
  reaches the house only through `houseFx.ts`, whose reads `cue-core` put in place. `Furniture.tsx`, `RoomTags.tsx` and
  `looks.ts` belong to `push-back` alone; `Decor.tsx`, `Drinks.tsx` and `yardDrag.ts` to `move-tables` alone.
- **Cannot be parallel:** `doors`, `push-back` and `move-tables` need the arranged Layout and `replaySameSeed`;
  `scare-box` needs the cue dispatch, `cueLog` and `houseFx`. Hence wave 2.
- **Merge order inside a wave:** wave 1: `cue-core`, `arrange-core`, `move-decor`; wave 2: `doors`, `push-back`
  (both touch `grid.ts`), `move-tables`, `scare-box`. After each merge: `npm run check`, then Property 2.

## Risks and open questions

1. **Layout identity churn.** Applying the arrangement makes a new `Layout` object on every arrangement change. Every
   component memoised on `layout` (House geometry, Yard, Furniture, Decor, Heatmap) rebuilds once. The editor's
   `previewHouse` already swaps `layout` without the arrival beat, which suggests the scene tolerates it, but nobody has
   measured a rebuild. `arrange-core` must film a table move and report the hitch; if it is over one frame, split the
   site overrides out of the `Layout` and pass them beside it (a design change the lead approves).
2. **`useToy.layout` vs `house`.** The editor, plan views and `PlanInk` read `house`; they will show the unarranged
   house. Intended (the plan is the plan), but a shut door will not show on the stage 1 sheet.
3. **Convex.** The new optional validator fields must be pushed to the dev deployment (`npx convex dev`). Pushing them
   to production is the owner's call (anything public); until then the hosted save falls back without them.
4. **Door click vs floor click.** `House.tsx`'s room `onClick` places a toy or selects a room; the door leaf must stop
   propagation. A door's leaf is thin (0.04 m) at the default camera; the hit target may need an invisible wider box.
5. **`Door` distance bug** (plan vs world space) is fixed in `doors`; it may change when leaves open on screen, not the sim.
6. **Pushed table shape.** A dining table pushed to the wall with chairs tucked is a new piece of art in `Furniture.tsx`
   (`eye-candy` applies). If the south span is short, Push it back is simply not offered.
7. **Wall pieces still unblocked.** Today the grid does not block sofas, counters or beds against walls (only a
   central rectangle). Phase 1 keeps that for wall pieces; only the pushed Centre_Pieces become exact. Phase 2 closes it.
8. **Fire pit in a court.** A house whose `site.firePit` stands in a court (Lantern Court) can be dragged only onto a
   lawn in Phase 1; dragging it back into the court is refused. Acceptable; noted.
9. **Scare products.** Flicker and Door slam have no verified listing; the shop is silent for them by rule.
10. **Same-minute double fire.** A cue at the exact minute a `scare` event fires the reaper both startle in one step;
    a guest already startled is skipped by both, which is today's rule.
11. **Not resolved by reading:** whether `RoomGlow` is per room or shared (the `houseFx.roomFlicker` read assumes one
    component per room, as `House.tsx` line 161 suggests); how `ShopState` is built in `ui/ShopList.tsx` (the scare lane
    greps for it).
