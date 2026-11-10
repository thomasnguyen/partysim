# Design: Path fog on cue

## Data

`PlacedYardProp` gains `cue?: number` (party minutes; read only for `fogmachine`). No new `YardPropKind` and no
new catalog row: the roll is what the fog machine the host already buys does at a set time, so the shop list,
the budget and the sim's `applyYardProps` are untouched. Convex stores `yardProps` as `v.any()`, so the field
persists with the party record.

## Choosing the cue

- `Builder.fogMachine(site, level, cue)` in `src/shop/looks.ts`: the Graveyard and Full haunt looks place the
  machine with `cue: FOG_CUE_DEFAULT` (60, 9:00 pm, while guests are still arriving up the path).
- `setFogCue(id, minute | null)` on `useToy` (`src/state/store.ts`) sets or clears it, clamped to
  `0..PARTY_LENGTH_MIN`. Scripts reach it through `window.__toyStore`. A timeline handle for it is out of scope
  here (the timeline is another lane's file).
- The timing constants (`FOG_CUE_DEFAULT`, `FOG_ROLL_MIN` 8, `FOG_HOLD_MIN` 40, `FOG_THIN_MIN` 15) live in
  `src/sim/tuning.ts` beside the fog machine's other numbers.

## The route

Built once per (layout, machine) in plan space, then moved to scene space (`x - W/2`, `z = y - D/2`):

1. the machine (`p.x, p.y`);
2. the path centreline at the street end (`frontPathOf`), pulled 0.5 m inside;
3. the foot of the front steps on the door's line (`door.x`, path top + `STEPS_DEPTH`);
4. the doorstep (`door.x`, `door.y + 0.4`), lifted from `YARD_Y` to `FLOOR_Y`.

Missing door: no roll. Missing path: the route is machine -> doorstep.

Puffs are laid every 0.32 m along the polyline with a hashed sideways jitter inside the path's width, plus a
pool of wider puffs round the doorstep (their arclength is the route's end, so they appear as the head
arrives). Up to 48 puffs.

## Drawing

`FogRoll` in `src/scene/YardProps.tsx`: one `InstancedMesh` (a unit plane) with a `ShaderMaterial` made once per
machine. Per-instance attributes, written once: `aS` (arclength), `aSize`, `aPh`. The vertex shader billboards
in view space (the halo technique already in this file), lifts by a share of the size, and drifts with `uTime`.
Alpha per puff = `uLevel * ramp(uHead - aS) * fade * flicker`; the head front swells the puffs it is passing.
`depthTest: false` like the machine's own puffs (fog outside the house draws over the steps).

Per frame (no allocation): minute = `simFrame.world.minute` (smooth, the store copy updates at 4 Hz), progress =
`(minute - cue) / FOG_ROLL_MIN`, eased out (fog creeps and slows), head = progress * route length. Set
`uHead`, `uFade`, `uLevel` (by `env.haunt`), `uTime` (0 under reduced motion), and
`mesh.visible = fade > 0 && progress > 0`.

## Not touched

`src/sim/**` logic (the roll is visual; R5.2; only constants are added to `tuning.ts`), CameraRig, trailer,
audio, insight, the catalog and shop art.
