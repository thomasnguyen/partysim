# Implementation Plan: Quality Gates

## Overview

Every task leaves the repository green: `npm run check` and `npm run unused` pass with nothing new, and once the first
test lands `npm test` passes too. Make one focused commit as soon as a task is verified, as `.kiro/steering/lanes.md`
says: the message says what changed for the reviewer, gives Kiro credit only for changes Kiro actually wrote, and has no
co-author trailer. Work in this lane's worktree, never in the main checkout. Tests import only from the Pure_Layers and
build every fixture from invented names and data. The test files named below are created by the task that names them.

Tasks 1 to 5 run one after another in this lane. After task 5.2 records the cut commit, the trailer, shop, contest,
cohost and insight test areas (tasks 6 to 11.2) are built in parallel lanes cut from this lane and merged back
(Requirement 16; see Notes). Task 11.3 is the merge check and runs after the merge. Tasks 12 onward run in this lane
after it.

Each test area ends with a Mutation_Check: change one line of the code under test on purpose, run `npm test`, see a named
test fail, restore the line, and record the file and line, the change, the failing test's title, the output line that
shows the failure, and an empty `git diff -- src`. Tasks 2 to 4 record it in their own notes. A parallel lane records it
in its own report, and the Lead copies it into docs/GATES.md after the merge (task 17.2). Tests are the deliverable of this
spec, so none of them is marked optional.

When a Property_Test fails on unmodified code, it is committed as `it.fails` so the suite stays green, a record task
notes the seed and the shrunk counterexample (and whether it was judged a bug or a wrong expectation), and a separate
task fixes the code in its own commit and turns the test back into a plain `it`. The two bugs already found are named in
the requirements Introduction: `compilePlan` on lanterncourt (Property 12) and `buildCards` with a whitespace-only `to`
(Property 20). A third, the 0.98 factor in `fitCard` (Property 21), may fail too; see Notes.

## Tasks

- [x] 1. The test runner, its home and the shared fast-check config
  - [x] 1.1 Install `vitest`, add the `test` script, a Vitest config and a first unit test
    - Add `vitest` to `devDependencies`; `npm test` is `vitest run`. A Vitest config at the repository root sets the Node environment, includes the tests folder's `*.test.ts` files by pattern (so a new test file in any area is found with no edit) and imports `describe`, `it` and `expect` explicitly (no globals).
    - First test file tests/trailer/timeline.test.ts holds one unit test that `TRAILER_TOTAL` is 22.
    - `knip.json` gains the tests folder in `project` (`tests/**/*.ts`) and its test files in `entry` (`tests/**/*.test.ts`), both patterns, so nothing here is reported unused and a new file needs no edit.
    - Check: `npm test` passes, exits non-zero if the assertion is changed to 23 (change it back), `npm run check` and `npm run unused` are clean.
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 5.2, 16.6_
    - Notes: `vitest` 5.1.1 installed, `npm test` is `vitest run`, `vitest.config.ts` at the root, `tests/trailer/timeline.test.ts` holds the one unit test, `knip.json` has both `tests/**` patterns. Changing the assertion to 23 made `npm test` exit 1; back to 22 it exits 0. `npm run unused` lists only `playwright`, which it listed before this task too.
  - [x] 1.2 Type-check and lint the tests folder, and keep it out of the bundle
    - New project config tsconfig.test.json (Node types plus the vite client types, `noEmit`, strict, include the tests folder) and a third entry in the `references` of `tsconfig.json`.
    - `.oxlintrc.json` gains an override for the tests folder: `no-restricted-imports` blocks stores, scene, ui, convex, React, three and zustand. The `lint` script in `package.json` also scans the tests folder.
    - `.oxlintrc.json` also gains one override per parallel test area (trailer, shop, party, cohost, insight), each matching its tests folder by pattern. Each repeats the base patterns and adds the other four areas' folders, in absolute and relative forms, so a cross-area import is a lint error. Importing from tests/shared stays allowed. These are written here once so no parallel lane edits `.oxlintrc.json`.
    - Check: a deliberate type error in a test file fails `npm run build`; an import from `src/ui/` in a test file fails `npm run lint` (remove both); after `npm run build`, a text search of `dist/` for the tests folder finds nothing.
    - _Requirements: 1.4, 1.5, 1.7, 1.8, 16.4, 16.6_
    - Notes: `tsconfig.test.json` as in the design, third `references` entry, `lint` scans `tests`, `.oxlintrc.json` has the `tests/**` override and one per area (trailer, shop, party, cohost, insight) with the other four areas in `**/tests/<area>/**` and `../<area>/**` forms. The base group also lists `**/convex/**`. Checks seen and undone: a `string` assigned to a `number` in a test file fails `tsc -b` (TS2322); `import ... from '../../src/ui/Hud'` fails lint (`no-restricted-imports`); a trailer test importing from the shop area fails lint with the area message; after `npm run build`, `grep -rlE "tests/|fcConfig|timeline\.test" dist` finds nothing.
  - [x] 1.3 Install `fast-check`, add the Shared_Config module and the first property
    - tests/shared/fcConfig.ts: a fixed seed overridable by the `FC_SEED` environment variable, a shared `numRuns`, and `assertProperty(title, property, numRuns?)` whose failure message carries fast-check's seed, failing path and shrunk counterexample plus a `Repro:` line with the exact command. Export only what a test imports, so knip stays clean.
    - tests/sim/clock.test.ts: the title "property: formatClock round-trips a minute of day" for Property 5, plus a named example for 12:00 am and 12:00 pm.
    - **Property 5: The clock round-trips a minute of day**
    - Check: temporarily make the property fail and read that the output shows seed, path, counterexample and the repeat command (restore it); two runs of `npm test` give the same cases.
    - **Validates: Requirements 3.7**
    - _Requirements: 1.6, 1.9, 2.1, 2.2, 2.3, 2.6, 3.7_
    - Notes: `fast-check` 4.11.0; `tests/shared/fcConfig.ts` exports only `assertProperty` (seed 1803031031 or `FC_SEED`, 120 runs or `FC_RUNS`); `tests/sim/clock.test.ts` has the two named examples and the property, 120 runs. Failure output shows seed, path, counterexample and the `Repro:` line, and two runs of a failing scratch property printed identical seed, path and counterexample. Mutation check, `src/sim/clock.ts:49`, `h24 % 12` to `h24 % 11` in the 12-hour branch: only "property: formatClock round-trips a minute of day" fails (`Counterexample: [1436]`, `expected 836 to be 1436`); the two named examples still pass. Restored with `git checkout`, `git diff -- src` empty. Evidence: `docs/local/evidence/quality-gates/mutations/clock.txt`. Correction: `assertProperty` had passed `endOnFailure: true`, which turns shrinking off (that run said `Shrunk 0 time(s)`); removed in its own commit, and the same mutation now reports `Counterexample: [660]`, `Shrunk 5 time(s)` (appended to `clock.txt`).
    - Notes (review fixes): `assertProperty` is now `property(title, prop, numRuns?)` in `tests/shared/fcConfig.ts`; it calls `it` itself, so the title is typed once and the `Repro:` `-t` (regex-escaped) always matches it. `Repro:` carries `FC_RUNS` when set. A non-numeric `FC_SEED` or `FC_RUNS` throws. The tests' import rule also blocks `src/audio`, `src/plan`, `src/local`, `src/preview`, any `.tsx` path and the extensionless imports of the `.tsx` files outside `ui/` and `scene/` (checked with a scratch file: 8 of 8 refused). `tsconfig.test.json` keeps `DOM` with a comment saying why.

- [x] 2. Test area: the layout rules and the doors
  - [x] 2.1 Layout_Validator tests in tests/layout/validate.test.ts
    - Unit test that each Sample_Layout validates clean; one property each for the six defects, each built by editing a copy of a Sample_Layout.
    - **Property 15: Every sample layout validates clean**
    - **Property 16: A single defect gets its matching code**
    - **Validates: Requirements 4.7, 4.8**
    - _Requirements: 2.6, 2.7, 4.7, 4.8_
    - Notes: `tests/layout/validate.test.ts`: one unit test per sample (cottage, longhouse, lanterncourt), Property 15, and Property 16 as six properties, one per defect code (`many-front-doors`, `no-front-door`, `no-back-door`, `rooms-overlap`, `room-outside-footprint`, `opening-near-wall-end`), each editing a `structuredClone` of a sample. All pass on unmodified code. Counterexamples print the sample id and small numbers, not a whole layout. The first draft folded the six defects into one property and a mutation (`a < 0.3` to `a < 0.2`) survived, because too few of its 120 runs hit the near-end case; splitting them fixed that. Evidence: `docs/local/evidence/quality-gates/mutations/layout.txt`.
  - [x] 2.2 Door tests in tests/layout/arrange.test.ts
    - A helper in tests/layout/acceptedDoors.ts that lists every Accepted_Door of a Sample_Layout (uses `isInteriorDoor`, `arrange`, `cutOff`). The sim tests of task 3.4 import it from there. It does not go in tests/shared, which holds only the two Shared_Helpers files. A named test that fails when the set of Accepted_Doors over all Sample_Layouts is empty.
    - **Property 3: An accepted shut door is a wall**
    - **Validates: Requirements 3.3**
    - _Requirements: 2.6, 2.7, 3.3, 3.5_
    - Notes: `tests/layout/acceptedDoors.ts` exports `acceptedDoorsOf(layouts)` (a copy of the default-night needs list in `scripts/sim-props.mjs`, which is untouched) and the `AcceptedDoor` type; `tests/layout/arrange.test.ts` has the named non-empty test and Property 3. On the samples: 2 of 2 interior doors in cottage, 5 of 5 in longhouse, 6 of 6 in lanterncourt are accepted (13 in all, none refused). Property 3 draws a door index so a failure prints `[0]`, not a layout.
  - [x] 2.3 Mutation_Check for the layout area
    - Mutate one line in `src/layout/validate.ts` or `src/layout/arrange.ts`, see a layout test fail, restore. Notes: file and line, change, failing test, output line, empty `git diff -- src`.
    - _Requirements: 8.1, 8.3_
    - Notes: two checks, both restored with `git checkout -- <file>`, `git diff -- src` empty. (1) `src/layout/validate.ts:110`, `a < 0.3` to `a < 0.2`: fails "property: validateLayout — a single defect gets its matching code (opening-near-wall-end)", seed 1803031031, counterexample `["cottage",{"pick":0,"gap":0.6896551724137931,"atStart":true}]`, `Shrunk 23 time(s)`, `cottage with opening-near-wall-end: expected [] to include 'opening-near-wall-end'`. (2) `src/layout/arrange.ts:15`, `!a.doorsShut?.length` to `!!a.doorsShut?.length` (arrange then returns the layout untouched): fails "property: arrange — an accepted shut door is a wall", counterexample `[0]`, `cottage mid-x:8 at 8.00,4.14: expected false to be true`. A first try on `doorKey` (`o.at` to `o.at + 1`) survived and was dropped: `arrange`, the helper and `grid.ts` all call `doorKey`, so it stays consistent. Output: `docs/local/evidence/quality-gates/mutations/layout.txt`.
    - Notes (review fixes, reviews/t2.md findings 1, 3 and 5): `tests/layout/validate.test.ts` gains a seventh Property 16 test, "an opening 0.3 m or more from a wall end is not flagged": it moves an opening to 0.3 to 0.4 m (plus 1e-9, so float error in `at - width / 2` cannot land under 0.3) from either end and expects no `opening-near-wall-end`. `tests/layout/arrange.test.ts`: Property 3 also checks that the same door's cell is not blocked in the unarranged layout, and a new unit test pins `isInteriorDoor` (cottage `mid-x` door true; the back door in `n`, the front door in `s`, the `mid-x` arch and the `n` window false). Three mutations, each restored, `git diff -- src` empty, in `layout.txt`: (a) `src/layout/validate.ts:110`, `a < 0.3` to `a < 0.4`: fails "property: validateLayout — an opening 0.3 m or more from a wall end is not flagged (opening-near-wall-end)", `cottage wall n opening 0 0.300 m from start: expected [ 'opening-near-wall-end' ] to not include 'opening-near-wall-end'`. (b) same line, `b > len - 0.3` to `b > len - 0.4`: same test, `... 0.300 m from end ...`. (c) `src/layout/arrange.ts:12`, drop `&& !wall.exterior`: fails "isInteriorDoor is true only for a door in an inside wall that is not the front door", `expected true to be false`. Findings 4, 6, 7 are left as they are.

- [x] 3. Test area: the simulation, the clock and the pathfinder
  - [x] 3.1 Clock tests in tests/sim/clock.test.ts
    - **Property 6: The clock is periodic in whole days**
    - **Property 7: The clock's options drop exactly what they promise**
    - **Validates: Requirements 3.8, 3.9**
    - _Requirements: 2.6, 2.7, 3.8, 3.9_
    - Notes: `tests/sim/clock.test.ts` now has three properties: the round trip (task 1.3), Property 6 and Property 7, all 120 runs, all pass on unmodified code. Property 6 draws minutes as quarters (`n / 4`, within about 1 million) and 1000 days either way, so `n + 1440 * days` is exact in a double: the property tests the clock, not float addition (unrestricted doubles in the same range also passed 1000 runs, but one near a `.5` rounding edge would be float error, not a clock bug). Property 7 builds the expected text from the default text (hour, minutes, am/pm) and checks each option alone and together, including `undefined` options.
  - [x] 3.2 Pathfinder tests in tests/sim/astar.test.ts
    - A reference 8-neighbour no-corner-cutting flood fill inside the test file; routes on the grids of the Sample_Layouts.
    - **Property 8: A found path is a walkable, straight-segmented route**
    - **Property 9: A blocked or out-of-bounds endpoint finds no path**
    - **Property 10: `findPath` agrees with a reference flood fill**
    - **Validates: Requirements 3.10, 3.11, 3.12**
    - _Requirements: 2.6, 2.7, 3.10, 3.11, 3.12_
    - Notes: `tests/sim/astar.test.ts`, 3 properties, 120 runs each, all pass on unmodified code. The grids are the walk grids of the three samples with generated extra walls on a copy of `blocked` (5 to 60 blocks plus 1 to 3 full-width strips, some sealed, some with a gap), because the plain sample grids have no unreachable free cell (measured: 0 of 4565, 5409 and 10918), so the 'null otherwise' half of Property 10 would never run. Endpoints are free cells drawn from 0..1 numbers, anywhere or inside a room, and a point off the cell's centre so the 'starts at the cell centre' check means something. Property 8 walks every segment in quarter-cell steps (a geometric check, stricter than the code's own line-of-sight) and it held. Measured at 120 runs: 91 routes (35 with a bend) and 29 with no route; at 400 runs 303 and 97. Property 9 covers a blocked start or goal and one cell off each of the four edges. The reference is a depth-first flood fill, 8 neighbours, no diagonal when either orthogonal cell is blocked.
  - [x] 3.3 Replay and cap tests in tests/sim/world.test.ts
    - The Fingerprint helper ported from `scripts/sim-props.mjs` (the script itself is not edited). These properties pass a small `numRuns` of their own, because each one steps a full night.
    - **Property 1: Same seed replays the same night**
    - **Property 4: The guest count never passes its cap**
    - **Validates: Requirements 3.1, 3.6**
    - _Requirements: 2.6, 2.7, 3.1, 3.6_
    - Notes: `tests/sim/world.test.ts`, 40 runs each (`RUNS`), measured: the replay property 8.3 s (two 200-minute nights per run), the cap property 4.7 s, whole `npm test` 19 s on this machine (about 0.1 s per night), so `testTimeout` in `vitest.config.ts` went from 10 s to 60 s. Both pass on unmodified code. The Fingerprint is ported from `scripts/sim-props.mjs` (positions to 1e-4, state, mood; the guest count joins the hash) at minutes 60, 120 and 200, 30 steps per party minute; the script is untouched. The cap property draws a target from 0 to 120, steps 200 minutes, checks `guests.count` after every step, and also requires the peak to equal the cap, so a world that never spawns cannot pass. A named example checks that two seeds give different fingerprints, so the replay property cannot pass on a constant.
  - [x] 3.4 Reachable-ground test in the same file
    - Uses the Accepted_Door helper in tests/layout/acceptedDoors.ts from task 2.2: worlds with no Arrangement and with one Accepted_Door shut.
    - **Property 2: Guests never leave reachable ground**
    - **Validates: Requirements 3.2, 3.4**
    - _Requirements: 2.6, 2.7, 3.2, 3.4_
    - Notes: same file. Property 2 draws one of 16 worlds (3 samples with no arrangement, 13 with one Accepted_Door shut, from `acceptedDoorsOf`), a seed and a target of 1 to 80, steps 200 minutes and checks every live guest at every step: in bounds, not blocked in the world's grid, reachable in that layout's `siteNav`. 40 runs, 5.3 s, passes on unmodified code.
  - [x] 3.5 Confirm the existing sim property check is untouched
    - Run `node scripts/sim-props.mjs` with the new suite in place; it prints PASS for its three results and exits 0. `scripts/sim-props.mjs` is not edited and `git diff -- scripts/sim-props.mjs` is empty.
    - _Requirements: 3.13_
    - Notes: `node scripts/sim-props.mjs` with the suite in place: three PASS lines (13 accepted doors, 0 refused), exit 0, 2.3 s. `git diff -- scripts` is empty.
  - [x] 3.6 Mutation_Check for the sim area
    - Mutate one line in `src/sim/clock.ts`, `src/sim/astar.ts` or `src/sim/world.ts` (for example flip a comparison in `formatClock`), see the matching test fail, restore. Record it in the notes.
    - _Requirements: 8.1, 8.3_
    - Notes: seven checks that each fail a named test, and one that survived; each restored with `git checkout -- <file>`, `git diff -- src` empty; output in `docs/local/evidence/quality-gates/mutations/sim.txt`. (1) `src/sim/clock.ts:47`, drop the `+ 1440` wrap (`Math.round(minOfDay) % 1440`): fails "property: formatClock is periodic in whole days", `Counterexample: [-3,1]`, `-0.75 + 1 days: expected '11:59 pm' to be '-1:-1 am'`; the round trip still passes. (2) `src/sim/clock.ts:51`, `mm ||` to `mm > 30 ||`: fails "property: formatClock drops the minutes and the suffix exactly when asked", `Counterexample: [1,"nonzero",true]`, `expected '12 am' to be '12:01 am'`. (3) `src/sim/astar.ts:216`, the diagonal's `||` to `&&` (corner cutting in the search): fails "property: findPath — a found route is walkable and straight-segmented", `cottage (1,1) to (37,67): segment 15 crosses a blocked cell at 7.00,5.50`. (4) `src/sim/astar.ts:128`, the line-of-sight's `orthoA || orthoB` to `&&`: same test, `segment 1 crosses a blocked cell at -1.02,-4.98`. (5) `src/sim/world.ts:708`, `MAX_GUESTS` to `MAX_GUESTS + 5` in the target clamp: fails "property: createWorld — the guest count never passes its cap", `Counterexample: [0,1,81]`, `cottage seed 1 target 81: 81 guests at step 2337, cap 80`. (6) `src/sim/world.ts:3017`, the walk's wall check to `if (true)`: fails "property: createWorld — guests never leave reachable ground", `cottage, no door shut, seed 1, target 7: guest 5 at step 1392 (9.24, 8.98) is on a blocked cell`. (7) `src/sim/world.ts:359`, `mulberry32(seed)` to `mulberry32(seed + Math.floor(Math.random() * 3))`, fails "property: createWorld — the same seed replays the same night" (`cottage seed 1 target 1`, two different fingerprint lists). The one that survived is kept in the file as such: `src/sim/astar.ts:175`, dropping the goal from the blocked-endpoint early exit. It is an early exit only: the search never enters a blocked goal and returns null after the open set runs dry, so the answer is the same (an equivalent mutation, not a test gap). Property 9's own coverage was not checked by a mutation for that reason; it is a pure contract check.
    - Notes (review fixes, reviews/t3.md): (1, 2) Property 9 did not bite on the start-side guard: dropping the start from `src/sim/astar.ts:175` (`isBlockedCell(sc, sr) || isBlockedCell(gc, gr)` to `isBlockedCell(gc, gr)`) passed at 120 runs, because about 40% of blocked cells touch no free cell and the other end was a random free cell that is often not connected to it. The 'blocked' draw now takes a blocked cell that has a free orthogonal neighbour and uses that neighbour as the other end, so a search that does not refuse a blocked start finds a one-step route. The mutation now fails "property: findPath — a blocked or out-of-bounds endpoint finds no path" at the default seed (`cottage start is blocked: expected [ [ -3.125, -6.375 ], …(1) ] to be null`) and at seeds 1, 2 and 3 (after 15, 5 and 5 tests); recorded as the last block of `sim.txt`, restored, `git diff -- src` empty. The goal-side guard stays an equivalent mutant. (3) The reachable half of Property 2 did not bite on a mutation: making the world believe every cell is reachable (`world.ts:358`, `reachable: nav.reachable.map(() => 1)`) passes it in the reviewer's copy. Four variants (lanterncourt x3:1.6, x3:4.45, x15:5.85, y10:4.75) do have 72 to 391 free-but-unreachable cells, so the check is meaningful, but guests are routed by A*, which refuses blocked cells, so a spawn or walk bug shows up in the blocked check first; this half is a backstop, not something a mutation has verified. (4) A new test steps every one of the 16 worlds once with seed 1031 and 50 guests (about 3 s), besides the property (40 draws miss about three worlds). (5) Not done on purpose: a pinned fingerprint would fail on every change to the sim's tuning (a new gripe, a speed) and a reviewer would learn to refresh it without looking; the replay property compares two runs of one build, which is what "same seed replays the same night" means. `scripts/sim-props.mjs` does not pin one either. (6) `FC_SEED` accepts any safe integer, negatives and 0 included, as fast-check prints them; `FC_RUNS` still needs 1 or more (checked: `FC_SEED=-7` runs, `FC_SEED=abc` and `FC_RUNS=0` throw). (7) A named example in `tests/sim/clock.test.ts` shows periodicity for 0.3 and 1439.6, which are not quarters. Finding 8 left as it is.

- [x] 4. Test area: the plan model, the editor and the draft reader
  - [x] 4.1 Shared generators and the Plan_Ops purity test
    - tests/shared/arbitraries.ts: invented-name generators and generated sequences of 0 to 8 Plan_Ops edits over `planFromLayout` of a Sample_Layout. tests/editor/ops.test.ts uses them. This is the last task that creates or edits anything in tests/shared: from here to the merge check (11.3) that folder is frozen, and it holds exactly two files, fcConfig.ts (task 1.3) and arbitraries.ts. Put in it only what the layout, sim, editor and compile tasks need; anything an area-only test needs goes in that area's own folder.
    - **Property 13: A Plan_Ops function never mutates its input**
    - **Validates: Requirements 4.3**
    - _Requirements: 1.9, 2.6, 2.7, 4.3, 16.3_
    - Notes: `tests/shared/arbitraries.ts` exports `planEdit`, `planEdits` (0 to 8 edits), `applyEdit`, `applyEdits` and the `Edit` type. An edit is plain data (`{"op":"deleteRoom","room":0}`): which thing is a wrapped index 0 to 99, how far is whole quarter metres or percents, so a failure prints a line, not a plan. `applyEdit` calls the real Plan_Ops function and only where the editor's panels offer it (a room is deleted only when `deleteBlocker` says null, a merge only with a `mergeCandidates` neighbour, front and back only on an outside non-window opening, one `addUpstairs`). Room names are invented words, or empty (the design's `INVENTED_NAMES` are people's names, so they are not used for rooms). Measured at 120 runs, seed 1803031031: every edit kind changes the plan in most draws (setMargin 44 of 44, splitRoom 43 of 43, moveEdge 35 of 36, mergeRooms 34 of 45, addOpening 19 of 43, addUpstairs 36 of 48), and 84 of 120 edited plans compile with no fatal problem. `tests/shared/fcConfig.ts` also gains `knownBug(until, title, prop)` (registers `it.fails`, title suffixed `[fails until ...]`), the only change to it; this is the last edit to tests/shared. `tests/editor/ops.test.ts`: "property: Plan_Ops — an edit never mutates the plan it was given" deep-freezes a clone of each plan before every edit (so a write throws) and compares it with an unfrozen clone after, for all 11 mutating ops plus the three read-only ones (`edgeGroup`, `mergeCandidates`, `deleteBlocker`). Passes on unmodified code.
    - Notes (review fix, finding 1): `knownBug(until, expected, title, prop)` now takes the text the failure must hold. It registers a plain `it` (not `it.fails`) that runs the property and passes only when it fails and the failure message, read through the whole `cause` chain (fast-check keeps the property's own error as the cause, not in its message), contains `expected`; a pass fails it ("the known bug is fixed ... change knownBug to property"), and so does any other error ("failed, but not with the known bug ..."), so a later `TypeError` cannot hide behind it. Shown with a scratch test of three cases (text present: green; a `TypeError`: red; the property passes: red), then deleted: `docs/local/evidence/quality-gates/reviews/knownbug-scratch.txt`. Its first caller is `tests/editor/readDraft.test.ts`, so the `@public` tag is gone; the trailer lane's Properties 20 and 21 use the same function. This is the one edit to `tests/shared` after task 4.1; the cut commit recorded in 5.2 comes after it.
  - [x] 4.2 Compiler tests in tests/editor/compile.test.ts
    - If Property 12 fails on unmodified code, commit it as `it.fails` with a comment naming task 5.1.
    - **Property 11: Editing a plan never breaks the compiler**
    - **Property 12: A fatal-free compile validates clean**
    - **Validates: Requirements 4.1, 4.2**
    - _Requirements: 2.6, 2.7, 4.1, 4.2_
    - Notes: `tests/editor/compile.test.ts`, three tests. "property: compilePlan — an edited plan always compiles, whatever its problems" (Property 11) passes. Property 12, "a compile with no fatal problem validates clean", and a named example, "compilePlan on lanterncourt as drawn reports no fatal problem and validateLayout agrees", are both `it.fails` with `[fails until task 5.1]`; task 5.1 changes `knownBug(` to `property(` and the example to `it(`. Property 12 checks `validateLayout(levelOf(layout, 0))`, the ground storey, because that is what `compilePlan` itself validates and what the sim and scene read. Run on the whole layout it also reports `rooms-overlap` and `room-outside-footprint` for every plan with an upstairs (`addUpstairs` lays a level-1 room over the ground floor on purpose), which is a wrong expectation, not a bug; 4000 plans, 2592 fatal-free: ground storey gives room-missing-wall 886 and room-no-opening 4, whole layout adds rooms-overlap 673 and room-outside-footprint 25. Root cause and seed: task 4.5.
  - [x] 4.3 Editor_History tests in tests/editor/editorStore.test.ts
    - Drives `useEditor` (`commit`, `undo`, `redo`) in Node; resets the store between runs.
    - **Property 14: The editor's history round-trips commits**
    - **Validates: Requirements 4.4, 4.5, 4.6**
    - _Requirements: 2.6, 2.7, 4.4, 4.5, 4.6_
    - Notes: `tests/editor/editorStore.test.ts`: "property: useEditor — undo and redo round-trip commits and do nothing at the ends". Each run opens a sample, applies 0 to 20 steps (commit of one edit, undo, redo; weights 4, 3, 3), and after every step compares `working`, `past` and `future` with a model kept as plain arrays (a commit that changes the plan pushes the old one and clears the future; undo and redo move one plan between the lists; undo with no past and redo with no future change nothing). `afterEach` closes the store. Over 120 runs: 396 real commits, 217 undos with a past, 121 undos with none, 87 redos with a future, 322 with none. Passes on unmodified code. One honest limit: sequences stop at 20 steps, so the 100-step history cap is not reached.
  - [x] 4.4 Draft_Reader tests in tests/editor/readDraft.test.ts
    - Generators for `RawPlanRead` (empty lists, zero-area, reversed or out-of-picture rectangles, duplicate ids, floors other than 0 and 1, unknown room names) and for 1x1 to 64x64 pixels that are blank, solid dark or random. They live in the test file or beside it in tests/editor, not in tests/shared.
    - **Property 17: A read plan never breaks the reader or the compiler**
    - **Validates: Requirements 4.9, 4.10**
    - _Requirements: 2.6, 2.7, 4.9, 4.10_
    - Notes: `tests/editor/readDraft.test.ts`; generators sit in the file. `RawPlanRead`/`Pixels` are typed from `Parameters<typeof draftFromRead>` because tests may not import from convex/. A picture is a short description (`{"width":10,"height":11,"look":"dark","seed":1}`, noise from a seeded xorshift) so a failing case prints a line. Rooms: 0 to 8, ids from a pool with repeats and empties, floors 0, 1, -1, 2, 5, reversed, zero-area and out-of-picture rectangles (-30% to 130%), unknown names; openings naming rooms that are not there. Two tests. (1) "property: draftFromRead — a read plan never breaks the reader or the compiler": no throw, `turns` in 0 to 3, `doubts` strings, `compilePlan` of the plan does not throw. Passes on unmodified code (also at 2000 runs, 54 s). (2) "property: draftFromRead — a read plan has a finite, positive scale", `it.fails` with `[fails until a fix to the area scale in readDraft.ts (no task yet)]`: a second bug, found by this task. Seed 1803031031, path `8:1:1:0:0:0:2:1:2:1:0:2:3:3:3:0:2:1:2:5:4:3:4:4:4:4:4:6:7:7:7:8:10:9:9:9:9:9:9:6:6:6:6:6:7:7`, Shrunk 45 time(s), counterexample `[{rooms: two ground rooms r1 (8,3)-(0,0) and (3,8)-(0,0), no label, openings: [], scale.px_per_meter null, area_text "1,450 sq ft"}, {"width":10,"height":11,"look":"dark","seed":1}]`, output `10x11 dark, 2 rooms, 0 openings: pxPerMeter 0: expected false to be true`. Cause: in `scaleOf` (`src/editor/readDraft.ts:370-378`) the area branch subtracts the measured wall widths from each rectangle (`Math.max(0, ...)`) and returns `Math.sqrt(px2 / area)`; when ink covers the rooms `px2` is 0 and the scale is 0 (the label branch has a `pw <= 0 || pd <= 0` guard, this one has none). It needs a printed area and ink over the room, so a dark or noisy picture with an area text hits it; with `area_text` empty or "0 sq ft", 2000 runs all gave a finite positive scale. Judgement: a bug in app code (the draft's `pxPerMeter` is what the editor divides by to place the picture), fix is a `px2 > 0` guard that falls through to the next scale source. The fix is task 5.3. Output: `docs/local/evidence/quality-gates/known-bugs/property-17-pxPerMeter.txt`.
    - Notes (review fix, finding 2): the pictures were blank, dark or noise, so the drawing path (`roomsFromDrawing`, `snapToWalls`) ran only by chance. `tests/editor/readDraft.test.ts` now has a second picture family, `planLooks`: 40x40 to 160x160 white paper with wall bands (the outlines of 1 to 6 rectangles, or a house tiled by 0 to 2 vertical and 0 to 2 horizontal cuts, 1 to 4 px thick) written into the pixels; a failing case prints `{"width":65,"height":74,"look":"plan","thick":3,"boxes":[[0,0,23,21],...]}`. The reader's rooms are boxed round those drawn rectangles (3 in 4, a few pixels off) or anywhere. Measured, 120 draws at the default seed: 58 are drawn plans, and 19 of those reach a non-null `roomsFromDrawing` (14 before the tiled family), against none by design on flat pictures. Property 17 is four tests now: the two on flat pictures stay plain `property` (still pass at 1500 runs, seed 1803031031); the two on drawn plans are `knownBug('task 5.4', "reading 'level'", ...)` because they fail on unmodified code, see 5.4 for the seed, the counterexample and the cause. Mutation: `src/editor/drawnRooms.ts:362` (`regionCells(g).map(cellRect)` to `.concat(undefined as never)`): both flat tests stay green, both drawn-plan tests fail with `TypeError: Cannot read properties of undefined (reading 'x0')` through `knownBug` ("failed, but not with the known bug \"reading 'level'\""); restored with `git checkout -- src/editor/drawnRooms.ts`, `git diff -- src` empty; `docs/local/evidence/quality-gates/mutations/readDraft-drawn.txt`.
  - [x] 4.5 Record the first bug the tests found
    - Notes: the title of Property 12, its fast-check seed and shrunk counterexample from the first run on unmodified code (lanterncourt, `room-missing-wall` twice), and the judgement that it is a bug in app code (or, if the owner judges otherwise, a correction to the test and the reason).
    - _Requirements: 8.4, 8.6_
    - Notes: Property 12, "property: compilePlan — a compile with no fatal problem validates clean". First run on unmodified code, seed 1803031031, path `11:3:1:5:1:1:4:5:5:5`, `Shrunk 9 time(s)`, counterexample `["cottage",[{"op":"deleteRoom","room":0},{"op":"mergeRooms","room":0,"with":0}]]`, output `cottage compiled with no fatal problem: expected [ 'room-missing-wall kitchen' ] to deeply equal []`. Fast-check shrinks to cottage because it is the smallest plan with the fault, so the named example `compilePlan on lanterncourt as drawn ...` pins the case the requirements name: no edits, problems `[]`, `validateLayout` reports `room-missing-wall` for `dining` (has s,w,e) and `hall` (has n,s,w). Output: `docs/local/evidence/quality-gates/known-bugs/property-12-compile-validate.txt`, geometry in `lanterncourt-room-missing-wall.txt`. **Judgement: a bug in `validateLayout`, not in `compilePlan`.** `validate.ts:19-39` `roomBorderedByWall` accepts a wall only if one wall spans a room's whole side (`x0 <= r.x && x1 >= r.x + r.w`). `compile.ts` builds walls with `planSegments` (`geom.ts:64`), which cuts a line wherever the neighbour changes between outside and inside, so a room whose side is partly on the courtyard and partly on a neighbour has two collinear walls that together cover it. Dining's north side (y 8, x 15.64 to 20.72 in the layout) is `0-h-8-6.5-17.5` (exterior, courtyard side, x 6.36 to 17.64) plus `0-h-8-17.5-20.86` (interior, against the kitchen, x 17.36 to 21): they overlap by 0.28 m and cover the side, but neither spans it alone. Hall's east side (x 6.5, y 4.94 to 10.36) is `0-v-6.5-0.14-8` (exterior, y 0 to 8.14) plus `0-v-6.5-8-15.36` (interior, y 7.86 to 15.5). No wall is missing, so the house is sound and `compilePlan` is right to call it fatal-free; compile already knows validate trips on it and suppresses `room-missing-wall` and `room-no-opening` for rooms with a split side and for garages (`compile.ts` about line 236, comment "walled by construction but trips validate's single-wall-per-side test"). That suppression is the workaround, not the cause. If compile were made to report these rooms, lanterncourt could not be applied at all (the mutation in editor.txt shows the property then passes, with every plan that has such a room rejected). Suggested fix for task 5.1, in `validate.ts`: let a room's side count as walled when the collinear walls along it together cover it (merge the intervals), and then drop the `split` exemption in compile. A second, smaller disagreement sits behind the first: `room-no-opening` for a garage with no door (compile exempts garages, validate does not; 4 of 2592 fatal-free plans in a 4000-plan sample raised `room-no-opening`, the four I printed were `dining` twice, a room patched to `garage` and a `bath`; I did not classify them further). 5.1 should run Property 12 at `FC_RUNS=3000` after the first fix, because 120 runs may not reach the garage case.
  - [x] 4.6 Mutation_Check for the editor area
    - Mutate one line in `src/editor/ops.ts`, `src/editor/editorStore.ts` or `src/editor/readDraft.ts`, see a test fail, restore. Record it in the notes.
    - _Requirements: 8.1, 8.3_
    - Notes: five checks, each restored with `git checkout -- <file>`, `git diff -- src` empty; output in `docs/local/evidence/quality-gates/mutations/editor.txt`. (1) `src/editor/editorStore.ts:148`, undo restores `past[0]` instead of `past[past.length - 1]`: fails "property: useEditor — undo and redo round-trip commits and do nothing at the ends", counterexample `["cottage",[commit addUpstairs, commit addOpening wall 1 percent 42, undo]]`, `cottage step 2 (undo): the working plan: expected ... to strictly equal ...`. (2) `src/editor/ops.ts:216`, `patchRoom` mutates (`Object.assign(r, patch)` for `{ ...r, ...patch }`): fails "property: Plan_Ops — an edit never mutates the plan it was given", counterexample `["cottage",[{"op":"patchRoom","room":0,"name":"Boot room","kind":"living"}]]`, `TypeError: Cannot assign to read only property 'name' of object`. (3) `src/editor/readDraft.ts:687`, `turnsFor(front.side)` to `+ 4`: fails "property: draftFromRead — a read plan never breaks the reader or the compiler", `59x6 blank, 1 rooms, 1 openings: turns 6: expected [ +0, 1, 2, 3 ] to include 6`. (4) `src/editor/compile.ts:105`, `if (!seg) {` to `if (false as boolean) {`: fails "property: compilePlan — an edited plan always compiles, whatever its problems", counterexample `["lanterncourt",[{"op":"moveOpening","opening":67,"quarters":5}]]`, `TypeError: Cannot read properties of undefined (reading 'exterior')`. (5) `src/editor/compile.ts:236`, the split-side and garage exemption switched off: the Property 12 `it.fails` reports `Error: Expect test to fail`, so a compile that rejects such rooms (or any fix) cannot go unnoticed; the named lanterncourt example still fails, now because compile reports the room as fatal.

- [ ] 5. The compile fix, and the cut for the parallel lanes
  - [x] 5.1 Fix: `compilePlan` and `validateLayout` agree on lanterncourt
    - Own commit that changes only this bug, with the seed from task 4.5 in the message. Change `src/editor/compile.ts` or `src/layout/validate.ts` (whichever the record says is wrong), then turn Property 12 from `it.fails` into a plain `it`. App behaviour is otherwise unchanged; `npm test`, `npm run check` and `npm run unused` pass.
    - _Requirements: 4.2, 8.5, 8.7, 15.1_
    - Notes: the fix is in `src/layout/validate.ts` only for the bug itself: `roomBorderedByWall` (one wall had to span a whole side) became `wallAlongRoom` (which side a wall runs along, and the stretch of it) plus `coversSpan` (the stretches, sorted and laid end to end, must cover the side within 1e-3). A room-side now counts as walled when collinear walls together cover it; a gap between them, or no wall, still reports `room-missing-wall` (three new unit tests in `tests/layout/validate.test.ts`: overlapping halves are walled, halves with a 0.5 m gap are not, a side with no wall is not). `room-no-opening` takes any wall that runs along the room for part of a side (the opening must still fall in the room's span, as before). **The `split` exemption in `src/editor/compile.ts` was also removed**, which the brief allowed only if Property 12 passed without it: with it removed, Property 12 and the lanterncourt example pass at `FC_RUNS=3000` for seeds 1803031031, 1, 2, 3 and 99, and at 30000 runs for the default seed; so the exemption (and `groundSegs`, which only it used) was dead weight. The garage exemption stays. Property 12 and the lanterncourt example are plain tests now (`knownBug` import gone from `compile.test.ts`). Seed 1803031031, counterexample from task 4.5 (`["cottage",[{"op":"deleteRoom","room":0},{"op":"mergeRooms","room":0,"with":0}]]`, `room-missing-wall kitchen`) no longer fails. **The garage disagreement did show up at 3000 runs**: with the validator fixed, `FC_SEED=1 FC_RUNS=3000` fails with `lanterncourt compiled with no fatal problem: expected [ 'room-no-opening garage' ] to deeply equal []`, and the default seed fails at 20000 runs (`Property failed after 16587 tests`, path `25513:3:1:2:4:12:20:20`, `Shrunk 7 time(s)`, counterexample `["lanterncourt",[{"op":"splitRoom","room":0,"dir":"h"},{"op":"deleteOpening","opening":55},{"op":"deleteOpening","opening":59}]]`). **Judgement: a wrong expectation in the test, not a bug in app code.** `compilePlan` deliberately lets a garage have no opening (`compile.ts` skips garages in the reach check, "Guests cannot reach ...", and in the validator filter), because a garage is entered through its roll-up door, a derived feature (`garageDoorOf`), and not through a wall opening; `validateLayout` is a dev-only sanity check (`samples.ts` logs its problems in dev, `compile.ts` is the only other caller) whose `room-no-opening` rule is meant for rooms guests walk through. The property now leaves out `room-no-opening` for rooms of kind garage and says why in a comment. The other way to settle it, a garage exemption in `validateLayout`, would change the validator's rule for a case the product has already decided, so it was not taken. With the fix and the corrected property: default seed and seeds 1, 2, 3, 99 at 3000 runs, and the default seed at 30000 runs (about 8 s), all pass. Honest limit: with the `split` exemption gone, compile reports whatever validate reports (except garages), so Property 12 can now only fail where compile exempts something or `REPORTED_ABOVE` filters it; the lanterncourt example is the test that pins the validator fix (see the mutation). Mutation check, `src/layout/validate.ts` `coversSpan`, `if (a > reached + 1e-3) return false` to `if (a > lo + 1e-3) return false` (a second collinear wall no longer continues the cover): fails "compilePlan on lanterncourt as drawn reports no fatal problem and validateLayout agrees" with `room "dining" is missing a wall on one or more sides (has s,e,w)`; Property 12 itself still passes under that mutation because compile reports the room as fatal and the property skips fatal compiles. Restored with `git checkout -- src/layout/validate.ts`, empty diff. Output: `docs/local/evidence/quality-gates/mutations/layout.txt` (last block).
  - [x] 5.2 Verify the cut point before the lanes are cut
    - Everything from tasks 1 to 5.1 and 5.3 is committed and the working tree is clean. Check that the list of files in tests/shared (`git ls-files tests/shared`) is exactly fcConfig.ts and arbitraries.ts, and that tests/layout, tests/sim and tests/editor pass under `npm test`. Run `npm run check` and `npm run unused`.
    - Record the output of `git rev-parse HEAD` in this task's notes as the cut commit, and name the five lanes to be cut from it: trailer, shop, party (the contest), cohost, insight. Task 11.3 reads this hash.
    - Check the config by pattern: add a scratch tests/trailer/scratch.test.ts with one passing test; `npm test` runs it, and `npm run unused` and `npm run build` report nothing, with no edit to the Vitest config, `knip.json` or the tsconfig files. Delete it.
    - Check the own-folder rule: add a scratch file in tests/shop that imports from tests/trailer; `npm run lint` fails on it. Delete it. `git status` shows no change left behind.
    - Notes: **Cut commit: `eeb6b2bd1a7910cfe1e2db6fd558ba9e4d214a79`** (`git rev-parse HEAD` after the two review fixes to task 4, `knownBug` and the drawn-plan pictures; it was `26859f8` before them, and `tests/shared/fcConfig.ts` changed in between, so lanes cut from `26859f8` must not be used; the commit that records this note sits on top of it and changes only tasks.md, so the lanes are cut from the hash above and task 11.3 reads it). Lanes to cut from it: trailer, shop, party (the contest), cohost, insight. At the cut: working tree clean (`git status --short` empty); `git ls-files tests/shared` lists exactly `tests/shared/arbitraries.ts` and `tests/shared/fcConfig.ts`; `npm test` 10 files, 41 tests (26 of them properties) pass, about 21 s; two of them are `knownBug` tests (Property 17 on drawn plans), expected failures pinned to the open fix task 5.4, which touches only `src/editor/drawnRooms.ts` and `tests/editor/readDraft.test.ts` and so may land after the cut without moving `tests/shared`; `npm run check` passes with zero warnings; `npm run unused` lists only `playwright`, as before. Config by pattern: a scratch test file in the trailer folder with one passing test was run by `npm test` (11 files, 40 tests), and `npm run build`, `npm run lint` and `npm run unused` reported nothing new, with no edit to `vitest.config.ts`, `knip.json` or a tsconfig. Own-folder rule: a scratch test file in the shop folder importing the trailer folder's scratch file failed `npm run lint` with `no-restricted-imports ... tests/shop/ may not import another test area's folder` (exit 1). Both scratch files deleted; `git status` shows nothing left behind. One thing for the lanes: a lane that commits an expected failure calls `knownBug(until, expected, title, prop)` from `tests/shared/fcConfig.ts` (title suffixed `[fails until ...]`); `expected` is text the failure message must hold, so a different error or a pass turns it red. Re-run from the new cut commit on 2026-11-25: tree clean before and after, `git ls-files tests/shared` is the same two files, `npm run check` zero warnings, `npm run unused` lists only `playwright`; the scratch trailer test ran under `npm test` (11 files, 42 tests) with `npm run build`, `npm run lint` and `npm run unused` unchanged; the shop scratch importing it failed lint with `no-restricted-imports` (exit 1); both scratch files deleted, `git status --short` empty.
    - _Requirements: 16.1, 16.3, 16.4, 16.6_
  - [x] 5.3 Fix: `draftFromRead` never returns a zero scale
    - Found by Property 17's second test (task 4.4). Own commit that changes only this bug, with the seed and the shrunk counterexample in the message. In `src/editor/readDraft.ts` the area branch of `scaleOf` is used only when the rooms have floor left after the measured walls come off; when they have none, the function falls through to the next source (the reader's scale, then the guess from the drawing), as the label branch already does. Then turn "property: draftFromRead — a read plan has a finite, positive scale" from `it.fails` into a plain test. App behaviour is otherwise unchanged; `npm test`, `npm run check` and `npm run unused` pass.
    - Notes: **Cause** (`scaleOf`, area branch, `src/editor/readDraft.ts:369-379`): it subtracts the measured wall widths from each ground room's rectangle (`Math.max(0, ...)`) and returns `Math.sqrt(px2 / area)`; when the ink bands are as wide as the rooms, `px2` is 0 and the scale is 0. The label branch already refuses a room with no inside left (`pw <= 0 || pd <= 0`); this one had no such guard. The fix is `if (px2 > 0) return ...` so a zero floor falls through to the reader's scale and then to the guess from the drawing. **Counterexample before the fix** (also the one in 4.4): seed 1803031031, path `8:1:1:0:0:0:2:1:2:1:0:2:3:3:3:0:2:1:2:5:4:3:4:4:4:4:4:6:7:7:7:8:10:9:9:9:9:9:9:6:6:6:6:6:7:7`, `Shrunk 45 time(s)`: two ground rooms `(8,3)-(0,0)` and `(3,8)-(0,0)`, no labels, `area_text` "1,450 sq ft", a 10x11 picture of solid dark; `10x11 dark, 2 rooms, 0 openings: pxPerMeter 0: expected false to be true`. (That draw has `is_floor_plan: false`; the property does not look at it, but the app never calls `draftFromRead` for such an answer: `convex/planReader.ts:84` and `planReaderProxy.ts:413` answer 'unreadable' first.) **Can real input hit it?** Only narrowly. It needs the reader to answer `is_floor_plan: true` with rooms on the ground floor, a printed area it could read, no room size labels, and ink bands as wide as every room. The band search is limited to `max(6, 0.6 x scale)` pixels either side of the wall line, so a band can be about 11 px wide or more; the rooms must be that small too. I tried: an 800x600 plan with 8 px walls and honest boxes (scale 57.6 px/m, fine), the reader boxing only slivers (the drawing's own rooms are used, fine), a solid-dark 800x600 picture (58.3, fine; a band that touches the search window is dropped), a poche scan with 30 px white islands (3.66, fine), zero-area boxes (no rooms, a fatal "There are no rooms on the ground floor", scale 57.1, fine). A scan of picture sizes with two boxes covering the whole picture: a solid-dark picture gives 0 at 10, 16, 24, 32, 48 and 64 px and a positive scale from 100 px up to 400; an 8 px ink hatching gives 0 at 10, 48 and 64 px and not at 100 or more. `readPlan` has no minimum size, so a thumbnail of 64 px or less (or a picture that is nearly all ink at that size) that the model still calls a plan with an area can do it; ordinary uploads, which are scaled down to at most 2048 px and not up, cannot. **What the host sees without the fix:** `draft.pxPerMeter` is 0; every room coordinate is `(x - origin) / 0`, so NaN or Infinity (JSON shows null) and the compiled layout is NaN by NaN (printed: `layout NaN NaN`); `compilePlan` does not throw and reports only the missing front and back door as fatal, so the editor opens on a plan with no numbers in it, and `readPlan` hands the underlay `pxPerMeter 0 * k`, which the editor divides by when it places the picture. No Infinity or NaN reaches the host as text. **With the fix** the same picture gives scale 0.714 (the guess, 10 px over 14 m) and the doubt "No sizes were printed, so the scale is a guess; drag a wall to a size you know."; the plan is still junk for a 10 px picture (huge rooms, fatal problems from `compilePlan`) but every number is finite. Judgement: a bug in app code, rare in practice, one guard. Mutation check, `src/editor/readDraft.ts:379`, `px2 > 0` to `px2 >= 0` (the unfixed behaviour): fails "property: draftFromRead — a read plan has a finite, positive scale" with the counterexample above and `10x11 dark, 2 rooms, 0 openings: pxPerMeter 0: expected false to be true`; restored with `git checkout -- src/editor/readDraft.ts`, empty diff. Output: `docs/local/evidence/quality-gates/mutations/editor.txt` (last block), `docs/local/evidence/quality-gates/known-bugs/property-17-pxPerMeter.txt`. The test is a plain `property` now. `knownBug` in `tests/shared/fcConfig.ts` has no caller left, so it carries a `@public` tag (knip then keeps quiet) for the trailer lane's Properties 20 and 21, which cannot edit that folder. `tests/shared/fcConfig.ts` is touched only by that tag.
    - _Requirements: 4.10, 8.5_
  - [ ] 5.4 Fix: `roomsFromDrawing` no longer throws when the drawing has two or more rooms the reader did not name
    - Found by Property 17 on drawn plans (task 4.4, review finding 2). Own commit that changes only this bug, with the seed and the shrunk counterexample in the message. In `src/editor/drawnRooms.ts` (the loop that gives each unnamed drawn room an owner, near line 425) `read[owner[nearest]]` is read at an index that can be an extra room's (`read.length + n`, set by the previous iteration), so it is `undefined`; take the level from `extra[owner[nearest] - read.length]` in that case. Then change the two `knownBug('task 5.4', ...)` calls in `tests/editor/readDraft.test.ts` into `property(...)` and drop their comment. App behaviour is otherwise unchanged; `npm test`, `npm run check` and `npm run unused` pass. Touches only `src/editor/drawnRooms.ts` and `tests/editor/readDraft.test.ts`, never `tests/shared`, so it may land after the cut commit without moving it.
    - _Requirements: 4.9, 4.10, 8.5_
    - Notes: not built yet. **Bug** (found by this run): seed 1803031031, `Property failed after 39 tests`, path `38:30:0:1:0:1:1:1:1:1:2:1:2:3:2:2:2:2:3:3:3:3:3:3:3:3:3:3`, `Shrunk 27 time(s)`. Counterexample: a 65x74 picture of `plan` look with six boxes `[[0,0,23,21],[23,0,44,21],[44,0,65,21],[0,21,23,74],[23,21,44,74],[44,21,65,74]]` drawn 3 px thick (a tiled house of six rooms), and a reading with one 3x3 px room "Boot room" at (0,0)-(3,3), no openings, no labels. Output: `TypeError: Cannot read properties of undefined (reading 'level')` at `roomsFromDrawing src/editor/drawnRooms.ts:425` called from `src/editor/readDraft.ts:672`. The same input fails both drawn-plan tests. Cause: with two unnamed roomy drawn rooms, the first becomes `extra[0]` (owner index `read.length`); for the second, `nearest` is a cell of that first extra room, and `read[owner[nearest]]` is past the end of `read`. Judgement: a bug in app code, not a wrong expectation: the reader's own note ("One room on the drawing had no name the reader could see; it is drawn as \"Room\"") says it should draw such rooms. Reach: `readPlan` catches the throw (`src/state/readPlan.ts`, the `drawing` phase) and shows "The reading could not be turned into rooms", so a host whose reader named fewer rooms than the drawing has loses a plan it could have drawn. What the live reader names on real pictures is not verified. Verified fix (applied, run, restored; `git diff -- src` empty): `(read[owner[nearest]] ?? extra[owner[nearest] - read.length]).level` makes both drawn-plan properties pass at 600 runs (default seed) and, on the first version of the generator, at 800 runs for seeds 1, 7 and -5; the known-bug tests then go red with "passed: the known bug is fixed", as designed. Output: `docs/local/evidence/quality-gates/known-bugs/property-17-drawn-plan.txt`.

- [ ] 6. Test area: the trailer's schedule and card fit (trailer lane)
  - [ ] 6.1 Card schedule tests in tests/trailer/timeline.test.ts
    - tests/trailer/arbitraries.ts holds the generators for date, start minute, event list and `to`. They stay in this folder (Requirement 16.2); export only what a test imports.
    - **Property 18: Every trailer card respects `TRAILER_TOTAL`**
    - **Property 19: Cards at the same height never collide**
    - **Validates: Requirements 5.1, 5.3, 5.4**
    - _Requirements: 2.6, 2.7, 5.1, 5.2, 5.3, 5.4, 16.2_
  - [ ] 6.2 Name card tests in the same file
    - Includes a named example for a whitespace-only `to`. If Property 20 fails on unmodified code, commit it as `it.fails` with a comment naming task 7.1.
    - **Property 20: The name card appears only for a real name, and matches it**
    - **Validates: Requirements 5.5, 5.6, 5.7**
    - _Requirements: 2.6, 2.7, 5.5, 5.6, 5.7_
  - [ ] 6.3 `fitCard` tests: the measured branch and the no-document fallback
    - tests/trailer/arbitraries.ts gains the Name_Generator: names of 1 to 40 characters with at least one non-space character, drawn from ASCII letters, spaces, hyphens, apostrophes, diacritics and a sample of non-Latin scripts, all invented.
    - tests/trailer/measureStub.ts exports `installMeasureStub()`, which puts a minimal `document` on `globalThis` (written with the casts the strict test project needs). Its `createElement('canvas').getContext('2d')` returns an object with a writable `font` and `letterSpacing` and a `measureText(s)` that returns `s.length * px * 0.62 + s.length * spacing`, where px is the first pixel size in `font` and spacing is the pixel value of `letterSpacing`.
    - tests/trailer/fitCard.test.ts calls `installMeasureStub()` at its top, before any test body and before its first `fitCard` call, because `fitCard` caches its canvas context in a module variable. It is the only file that installs the stub. For a name from the Name_Generator and a viewport width of 390 or 1440, the Name_Card is the card with id `name` that `buildCards` makes with that name as `to`. The test measures a line by the stub's formula at the returned `px`, with the tracking and weight of `lineStyle('hot', 'main', vw)`, and asserts: at least one line, and every line at most 0.86 times `vw` on the raw width (not the 0.98-scaled width `fitCard` uses inside); `px` at least 60% of `cardFontPx('hot', vw)`; and the joined lines hold the text's characters, equal once whitespace, "·" and "-" are removed from both, with at least as many hyphens as the text. If it fails on unmodified code, commit it as `it.fails` with a comment naming task 7.2.
    - A comment above the test says that the fit in the real font (Nunito) at 390 and 1440 px is not checked here, because the stub's metric is not Nunito's, and that it stays a check by eye in a browser.
    - tests/trailer/fitCardFallback.test.ts installs no stub and touches no global, so no `document` exists. For any Card (any kind, with or without `lines`, `roles` and `size`) and any viewport width, `fitCard` returns at least one line and a `px` equal to `cardFontPx` for the card's kind at that width. Its Card generator goes in tests/trailer/arbitraries.ts.
    - Check: a text search of the tests folder for `globalThis` and `installMeasureStub` finds them only in fitCard.test.ts and measureStub.ts.
    - **Property 21: A name card fits any name under the Measure_Stub**
    - **Validates: Requirements 5.8, 5.9, 5.10, 5.11**
    - **Property 32: With no `document`, `fitCard` returns the kind's normal size**
    - **Validates: Requirements 5.13**
    - _Requirements: 2.6, 2.7, 5.8, 5.9, 5.10, 5.11, 5.12, 5.13, 16.2_
  - [ ] 6.4 Record the bugs the tests found in the trailer area
    - Notes for Property 20: its title, seed and shrunk counterexample from the first run on unmodified code (a whitespace-only `to` builds the card text ". · SATURDAY, OCTOBER 31."), and the judgement that it is a bug in app code.
    - Notes for Property 21: say whether it passed on unmodified code. If it failed, record its title, the fast-check seed and the shrunk counterexample, and say which of its three checks failed. A line between 0.86 and about 0.8776 of `vw` is the 0.98 finding in Notes below. These notes go in the lane's report, and the Lead copies them into docs/GATES.md after the merge.
    - _Requirements: 8.4, 8.6_
  - [ ] 6.5 Mutation_Check for the trailer area (runs last in the trailer lane, after 7.2)
    - Two mutations, each restored before the next, each with the full record (file and line, change, failing test, output line, empty `git diff -- src`): one on the schedule in `src/trailer/timeline.ts` (for example the `TRAILER_TOTAL` end bound of a card, caught by Property 18), and one that Property 21 would catch in `fitCard` (for example change the 0.98 factor in `fits`, `fitsMain` or the hyphenate loop to a much smaller number so wide lines pass, lower the 60% floor, or stop the hyphenate loop from keeping every letter).
    - It runs after 7.1 and 7.2 so that every trailer test is a plain `it` when the lines are mutated; an `it.fails` test would hide a failure. Then repeat the structural check from 6.3 for the stub.
    - Record both in the lane's report; the Lead copies them into docs/GATES.md.
    - _Requirements: 5.11, 8.1, 8.3_

- [ ] 7. Fixes in the trailer lane
  - [ ] 7.1 Fix: `buildCards` ignores a whitespace-only `to`
    - Own commit that changes only this bug, with the seed from task 6.4 in the message. In `src/trailer/timeline.ts` a `to` with no non-space character builds no name card and gives the same cards as a call without `to`; turn Property 20 from `it.fails` into a plain `it`. `npm test`, `npm run check` and `npm run unused` pass.
    - _Requirements: 5.7, 8.5, 8.7, 15.1_
  - [ ] 7.2 Resolve Property 21 if it failed on its first run
    - Do this only if task 6.4 recorded a failure. If Property 21 passed, write "Property 21 passed on unmodified code" in the lane's report and finish.
    - If the only failure is a line between 0.86 and about 0.8776 of `vw`, the owner judges it (the Lead relays the judgement). Either the 0.86 rule in `.kiro/specs/invite-title-cards/design.md` binds the card, and the fix lands in its own commit with the seed in its message, changes only the width test inside `fitCard` in `src/trailer/timeline.ts`, and turns Property 21 from `it.fails` into a plain `it`; or the 0.98 factor is a deliberate safety margin, and the test's bound is corrected to 0.86 / 0.98 times `vw` with a comment giving the reason, which the lane's report also records for docs/GATES.md. Neither choice edits `.kiro/specs/invite-title-cards`.
    - Any other failure (a lost character, a `px` under the floor, no line) is a fitting bug, fixed in its own commit that changes only that bug, with the seed in its message.
    - `npm test`, `npm run check` and `npm run unused` pass.
    - _Requirements: 5.8, 5.9, 5.10, 8.5, 8.6, 8.7, 15.1_

- [x] 8. Test area: the shop, the looks and the decor (shop lane)
  - [x] 8.1 Catalog and shop total tests in tests/shop/catalog.test.ts
    - A generator for `ShopState` (props, yard props, a look, events, cues over a Sample_Layout) in tests/shop/arbitraries.ts, not in tests/shared.
    - **Property 22: The shop total is the sum of its own lines**
    - **Property 23: Every catalog row is well-formed and unique**
    - **Validates: Requirements 6.1, 6.2, 6.3**
    - _Requirements: 2.6, 2.7, 6.1, 6.2, 6.3, 16.2_
    - Done: tests/shop/catalog.test.ts holds Property 22 (every line's `packs` is `qty` over `qtyPer` rounded up, `cost` is `packs` times the price in whole cents, `totalFor` equals the sum of the lines, over 120 generated `ShopState`s) and Property 23 (checked over every `CATALOG` row, not a sample: unique id, https URL, finite price above 0, whole `qtyPer` of at least 1, real `YYYY-MM-DD` day), plus a check that the day test rejects `2026-02-30`. The ShopState generator is tests/shop/arbitraries.ts (a counterexample prints the layout's id, not its walls). Both properties passed on unmodified code.
  - [x] 8.2 Looks tests in tests/shop/looks.test.ts
    - **Property 24: A look prices only what it should**
    - **Validates: Requirements 6.4, 6.5**
    - _Requirements: 2.6, 2.7, 6.4, 6.5_
    - Done: tests/shop/looks.test.ts, Property 24 ("LOOKS build, linesFor") over every look on every sample layout: each toy kind a look places has a `prop:<kind>` row, only `pathlights` and `fogmachine` are placed and each has a `yard:<kind>` row, and every placed kind has exactly one line whose product maps to it with the quantity placed (fog counted by room, path-light stakes by their run, gate pumpkins added for the looks that dress the gate). A speaker, drinks table and food table added beside the look change no line. Passed on unmodified code. (The first version checked that each line's product is a `CATALOG` row, which `linesFor` guarantees by looping over `CATALOG`; the review replaced it.)
  - [x] 8.3 Decor keep-out tests in the same file
    - Covers `planDecor` (`src/shop/decorPlan.ts`), `dressPlace` and `freeSpot` against the circles from `foodKeepOut`. Any generator it needs goes in tests/shop/arbitraries.ts.
    - **Property 25: Decor stays out of the food keep-out circles**
    - **Validates: Requirements 6.6, 6.7**
    - _Requirements: 2.6, 2.7, 6.6, 6.7_
    - Done: Property 25 is five tests in tests/shop/looks.test.ts. Plain properties: `planDecor` tombstones; `dressPlace` on the back yard and `freeSpot` on either yard; `dressPlace` and `freeSpot` in Lantern Court's courtyard with a food table standing in it (a court cannot take a table on the other two samples). **Two known bugs, committed through `knownBug` (fails until task 8.5)**; both judged the code's fault, not the expectation's. Records: docs/local/evidence/quality-gates/known-bugs/shop-decor-corn-hay.txt and shop-dressplace-front-porch.txt.
      - `planDecor`: corn stooks (and, rarely, hay bales) land inside a food keep-out circle (Requirement 6.6). The harvest corner clears one circle of 0.62 m round the first bale and then stands the stooks up to 1.2 m from it. Seed 1803031031, path `5:0:1:3:3:3`, shrunk counterexample `{"layout":"cottage","level":1,"food":[{"id":"food-0","kind":"food","x":0,"y":11,"yaw":-1.5707963267948966,"seed":0.5}]}`, output `corn stook on cottage at level 1: (-1.6399999999999997, 10.569999999999999) is 0.38 m from the food keep-out at (-1.40, 10.87), radius 0.45`.
      - `dressPlace` on the front yard: porch pumpkins land inside a circle (Requirement 6.7). `porch()` puts them at fixed spots and never reads `foodKeepOut`. Seed 1803031031, path `45:5:3:3:3:3`, shrunk counterexample `{"layout":"lanterncourt","level":0,"food":[{"id":"food-0","kind":"food","x":7,"y":19,"yaw":1.5707963267948966,"seed":0.5}],"look":"pumpkin-patch"}`, output `dressPlace pumpkin-patch front yard of lanterncourt at level 0: (7.25, 15.76) is 0.36 m from the food keep-out at (7.60, 15.83), radius 0.45`.
  - [ ] 8.5 Fix: decor stays out of the food keep-out circles
    - Found by Property 25 (task 8.3); records in docs/local/evidence/quality-gates/known-bugs/shop-decor-corn-hay.txt and shop-dressplace-front-porch.txt. Two commits, one per bug, each with its seed and shrunk counterexample in the message. (a) `src/shop/decorPlan.ts`, the harvest corner: check every hay bale and corn stook against `foodKeepOut`, not only the first bale; a bale stack with a bale in a circle moves to the next corner, a stook in one is left out. (b) `src/shop/looks.ts`, `Builder.porch()` (the front yard of `dressPlace`): skip a porch pumpkin that sits in a circle. Then change the two `knownBug('task 8.5', ...)` calls in tests/shop/looks.test.ts into `property(...)` and drop their comments. Everything else the look draws stays as it was; the three sample layouts' default `planDecor` and look results are byte-identical before and after (no food table put out). `npm test`, `npm run check` and `npm run unused` pass. Touches only `src/shop/decorPlan.ts`, `src/shop/looks.ts` and tests/shop/looks.test.ts.
    - _Requirements: 6.6, 6.7, 8.5_
  - [x] 8.4 Mutation_Check for the shop area
    - Mutate one line in `src/shop/catalog.ts` or `src/shop/looks.ts` (for example round `packs` down instead of up), see a test fail, restore. Record it in the lane's report; the Lead copies it into docs/GATES.md.
    - _Requirements: 8.1, 8.3_
    - Done, evidence docs/local/evidence/quality-gates/mutations/shop.txt (`git diff -- src` empty after each restore):
      - src/shop/catalog.ts:375, `Math.ceil(qty / item.qtyPer)` to `Math.floor(...)`. Failed: "property: totalFor, linesFor — the total is the sum of its lines, and each line is its packs times its price", `fog-fluid packs for 1 at 4 a pack: expected +0 to be 1`.
      - src/shop/looks.ts:509, `yardSpot(..., false, yardProps)` to `yardSpot(..., false)` (lawn toys forget the food tables). Failed: "property: dressPlace, freeSpot — a toy dressed on the back yard, or one more placed on either yard, stays out of the food keep-out circles", `dressPlace pumpkin-patch back yard of cottage at level 0: (7.6, -1.5) is 0.34 m from the food keep-out at (7.27, -1.40), radius 0.45`.
      - src/shop/catalog.ts:288, `countsFor` stops counting a placed ghost. Failed: "property: LOOKS build, linesFor — every toy and yard prop a look places is priced, in the right quantity", `full-haunt on cottage: lines for prop:ghost: expected [] to deeply equal [ 2 ]`.
      - src/shop/looks.ts:551, `courtSpot` drops its `keep.every(...)` test. Failed: "property: dressPlace, freeSpot — a toy dressed or placed in a court stays out of the food keep-out circles of a table standing in it", `dressPlace pumpkin-patch court courtyard of lanterncourt at level 0: (8, 1.76) is 0.42 m from the food keep-out at (7.60, 1.63), radius 0.45`.

- [ ] 9. Test area: the contest (party lane)
  - [ ] 9.1 In-memory PartyDb and standings tests
    - tests/party/fixtures.ts: `makeMemoryDb()` implements the `PartyDb` type from `src/party/db.ts` over plain arrays, with no `localStorage`. The tests never import the real `partyDb`. tests/party/arbitraries.ts holds the contest generators (entries, votes, devices, crown setting). tests/party/contest.test.ts holds the standings tests.
    - **Property 26: Standings order by votes, counting only matching ones**
    - **Validates: Requirements 7.1, 7.2**
    - _Requirements: 1.9, 2.6, 2.7, 7.1, 7.2, 16.2_
  - [ ] 9.2 Vote and leader tests in the same file
    - **Property 27: One device keeps exactly one vote**
    - **Property 28: The leader is real, or there is none**
    - **Validates: Requirements 7.3, 7.4, 7.5**
    - _Requirements: 2.6, 2.7, 7.3, 7.4, 7.5_
  - [ ] 9.3 Mutation_Check for the contest area
    - Mutate one line in `src/party/contest.ts` (for example let a second vote from one device add a vote), see a test fail, restore. Record it in the lane's report; the Lead copies it into docs/GATES.md.
    - _Requirements: 8.1, 8.3_

- [ ] 10. Test area: Jack's reply checker (cohost lane)
  - [ ] 10.1 Reply checker tests in tests/cohost/validate.test.ts
    - Arbitrary JSON values (nested, with markup and markdown in strings) plus a fixed invented set of inputs, in tests/cohost/arbitraries.ts.
    - **Property 29: Jack's reply never throws and is always clean text**
    - **Property 30: Jack's action is always one of the six, or none**
    - **Validates: Requirements 7.6, 7.7, 7.8, 7.9**
    - _Requirements: 2.6, 2.7, 7.6, 7.7, 7.8, 7.9, 16.2_
  - [ ] 10.2 Mutation_Check for the cohost area
    - Mutate one line in `src/cohost/validate.ts` (for example raise the 60-word limit), see a test fail, restore. Record it in the lane's report; the Lead copies it into docs/GATES.md.
    - _Requirements: 8.1, 8.3_

- [ ] 11. Test area: the flow insight (insight lane), and the merge check
  - [ ] 11.1 Insight tests in tests/insight/analyze.test.ts
    - Worlds built on Sample_Layouts and stepped a generated number of minutes; a named example for `analyze` with no World. A stepped-World helper, if one is needed, goes in tests/insight/arbitraries.ts.
    - **Property 31: Flow's advice always has a valid shape**
    - **Validates: Requirements 7.10, 7.11, 7.12**
    - _Requirements: 2.6, 2.7, 7.10, 7.11, 7.12, 16.2_
  - [ ] 11.2 Mutation_Check for the insight area
    - Mutate one line in `src/insight/analyze.ts` (for example drop the `spot` an action needs), see a test fail, restore. Record it in the lane's report; the Lead copies it into docs/GATES.md.
    - _Requirements: 8.1, 8.3_
  - [ ] 11.3 Merge check (after the Lead has merged all five lanes back into this lane)
    - Not run inside a parallel lane. Use the cut commit recorded in task 5.2. Run `git diff --exit-code <cut commit> HEAD -- tests/shared`: it prints nothing and exits 0. Run `npm test`, `npm run check` and `npm run unused`: all pass.
    - Run `git diff --stat <cut commit> HEAD` and read that each lane's files sit under its own tests folder plus the one `src/` file of a bug it fixed, that no lane changed `package.json`, `package-lock.json`, `knip.json`, `.oxlintrc.json`, a tsconfig file, the Vitest config or docs/GATES.md, and that no test file imports from another area's folder. Each lane's report names any shared helper it lacked and wrote in its own folder.
    - If the tests/shared diff is not empty, stop and report which lane changed it. Do not resolve it by editing.
    - Copy each lane's mutation rows, its Property 21 outcome and any bug records into this task's notes, where task 17.2 reads them.
    - _Requirements: 16.2, 16.3, 16.4, 16.5, 16.7_

- [ ] 12. The whole suite: time budget and fresh clone
  - [ ] 12.1 Measure and size the suite
    - Runs after the merge check. Time five full `npm test` runs; if the median is 60 s or more, lower the shared `numRuns` or the sim-stepping properties' `numRuns` in tests/shared/fcConfig.ts and the test files. Record the measured seconds and the date in the notes. Check that every test title names its function and every property title starts with "property:".
    - _Requirements: 2.4, 2.6, 2.7_
  - [ ] 12.2 Run on a fresh clone
    - Clone the lane's committed state to a temporary folder (no docs/local, no `.env.local`, no `.claude`), run `npm ci`, `npm run build`, `npm run lint`, `npm run unused`, `npm test` with the network off for the test step. All pass.
    - _Requirements: 1.10, 9.7, 15.2_

- [ ] 13. Checkpoint - the tests are done
  - Ensure `npm test`, `npm run check` and `npm run unused` pass, `git diff -- src` shows only the bug fixes recorded (the compile fix, the `buildCards` fix, and a `fitCard` fix if task 7.2 chose one), and ask the user if questions arise.
  - _Requirements: 8.7, 15.2_

- [ ] 14. CI
  - [ ] 14.1 The workflow and `.nvmrc`
    - New `.nvmrc` containing 22. New workflow at .github/workflows/ci.yml: runs on `push` and `pull_request`, `permissions: contents: read`, the setup-node action with `node-version-file: .nvmrc` and `cache: npm`, `npm ci`, then `npm run build`, `npm run lint`, `npm run unused`, `npm test`, `node scripts/sim-props.mjs` as separate steps in that order.
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_
  - [ ] 14.2 Lint the workflow and add the badge
    - Run `actionlint` on the workflow, zero errors. README gains the workflow's status badge under its title, linked to the workflow's page at github.com/thomasnguyen/partysim, and its "Run it locally" section says Node 22. Notes: the workflow has not run on GitHub yet, so the lane's report says it was checked with `actionlint` only.
    - _Requirements: 9.6, 9.7, 9.8, 9.9, 9.10_

- [ ] 15. One command for every gate
  - [ ] 15.1 The gates script and the `gates` npm script
    - New script scripts/gates.mjs runs the five commands of task 14.1 in that order and no others, stops at the first failure naming the gate and exiting with that command's status, and prints one timed line per gate when all pass. `package.json` gains `"gates": "node scripts/gates.mjs"`.
    - _Requirements: 10.1, 10.2, 10.3, 10.4_
  - [ ] 15.2 Check the failure path and the order
    - Temporarily break one gate (for example a failing test), see the script stop, name the gate and exit non-zero with no later gate run; restore. Compare its list with the workflow's steps: same commands, same order.
    - _Requirements: 10.3, 10.5_

- [ ] 16. Hooks that run the tests
  - [ ] 16.1 `PostTaskExec` and `Stop` hooks
    - Add two `command` hooks to `.kiro/hooks/finish-check.json`, in its existing format, each running `npm test --silent` with a 90 s timeout and no pipe (a pipe through `tail` would replace `npm test`'s exit status with its own). On failure the command exits non-zero and shows the failing titles and the seed. Check: break one test, run the hook's command string in a shell, read a non-zero exit status (`echo $?`) and the seed line (restore the test). Run `node scripts/check-agent-files.mjs`: no problem.
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.7_
  - [ ] 16.2 The on-save hook, decided by measurement
    - Time five runs of `npx vitest related --run <a changed src file>` on the owner's laptop and record the five timings. If the median is 10 s or less, add a `PostFileSave` command hook for `.ts` and `.tsx` files under `src/` and the tests folder that runs that command with no pipe; if more, add no on-save test hook. Either way record the timings and the decision in the notes, and run `node scripts/check-agent-files.mjs`.
    - _Requirements: 11.5, 11.6, 11.7_

- [ ] 17. The gates, written down
  - [ ] 17.1 docs/GATES.md: the gates and what is still looked at
    - The seven gates in order (spec trace, lint on save, build after each task, the tests, the sim property check, the Grim Reaper reviewer's picture review, CI), each with what it checks, when it runs and its file: `scripts/spec-trace.mjs`, `.kiro/hooks/lint-on-save.json`, `.kiro/hooks/finish-check.json`, the tests folder with its hooks, `scripts/sim-props.mjs`, `.kiro/agents/reviewer.json`, the CI workflow. The order of the five commands of `npm run gates`. A section on what the tests do not check and is verified by looking at 1440x900 and 390x844: the Views, the trailer's card fit at 390 and 1440 px in the real font, motion, audio, the 3D scene.
    - _Requirements: 1.11, 10.5, 12.1, 12.2, 12.4_
  - [ ] 17.2 docs/GATES.md: the measured numbers
    - The suite time and its date from task 12.1; the mutation table with one row per test area (layout, sim, editor, trailer, shop, party, cohost, insight), the trailer area with its two mutations, copied from the notes of tasks 2 to 4 and from the lane reports gathered in task 11.3; a "Bugs the tests found" section with the records from tasks 4.5 and 6.4 (and Property 21's outcome and what was decided in 7.2) and the commits that fixed them; the on-save hook decision from task 16.2. Run `node scripts/check-agent-files.mjs`: every backticked path in the document exists.
    - _Requirements: 2.5, 8.2, 8.4, 11.5, 11.6, 12.3, 12.5_
  - [ ] 17.3 `ARCHITECTURE.md` Gates section
    - A "Gates" section of at most five lines that points to docs/GATES.md, says what `npm run gates` runs, and names the tested layers and the Views.
    - _Requirements: 12.6_

- [ ] 18. The rules change
  - [ ] 18.1 Always-on guidance
    - `AGENTS.md`, `.kiro/steering/tech.md`, `.kiro/steering/structure.md` and `.kiro/steering/lanes.md`: drop "no tests"; each says, in its own words, that the Pure_Layers are tested with `npm test`, the Views are verified by looking at screenshots and recordings, and `npm run gates` must pass before a step is done. `tech.md` lists Vitest and fast-check in its stack table and `npm test` and `npm run gates` in its commands; `structure.md` shows the tests folder and says it mirrors the Pure_Layers; `lanes.md` adds `npm run gates` beside `npm run check` in "Done means evidence".
    - _Requirements: 13.1, 13.2, 13.4, 13.5_
  - [ ] 18.2 The remaining guidance files
    - `.kiro/steering/verify.md`, `.kiro/steering/convex.md` (keeps its rule against `convex-test` and adds that the tests never import from `convex/`), `.kiro/skills/sim/SKILL.md`, `docs/kiroween/kiro-crew.md`, and every other current guidance file inside the repository that a search for "no tests", "No test framework", "no unit tests" and "rule against unit tests" finds outside the historical documents. Each carries the three statements of 18.1.
    - _Requirements: 13.1, 13.2, 13.6_
  - 18.3 The skills outside the repository. NOT FOR KIRO: this is not a task to execute, and it has no checkbox so a task runner skips it. Done by the lead, outside the repository, not by Kiro.
    - The hack-mode and spec skill files (each a SKILL.md) under `.claude/skills` exist on the owner's machine through a symlink to the main checkout and are untracked. The lead replaces the old rule in both by hand with the same replacement 18.1 carries, and runs the same wording search over them. Kiro does not edit, build or commit them, and the lane's report names them as the lead's to edit.
    - _Requirements: 13.3_
  - [ ] 18.4 Search and untouched files
    - Search the files of 18.1 and 18.2 for the old wording: no sentence says the project has no tests or no test framework. The two `.claude/skills` files of 18.3 are not part of this search and Kiro does not open them for editing. `git diff` shows no change to `.kiro/specs/invite-title-cards`, other specs' design and tasks files, `docs/SPEC.md` or anything in `.kiro/roadmap/`.
    - _Requirements: 13.7, 13.8_

- [ ] 19. Checkpoint - every gate passes
  - Run `npm run gates`: all five gates pass with their timings, then run `node scripts/spec-trace.mjs` and `node scripts/check-agent-files.mjs`. Ask the user if questions arise.
  - _Requirements: 15.2, 15.3_

- [ ] 20. The README's honest numbers (last)
  - [ ] 20.1 Take the counts from the run
    - Run `npx vitest run --reporter=json --outputFile=docs/local/evidence/quality-gates/vitest-report.json`; read the test-file and test counts from it, count the tests whose title starts with "property:", and count the rows of the gates table in docs/GATES.md. Recount the specs and hooks in the README's Kiro section.
    - _Requirements: 14.2, 14.5, 14.6_
  - [ ] 20.2 Write them into the README's Kiro section
    - States the test files, tests, properties and gates; says the tests were added in the hackathon's last week; drops the line that there is no property-testing library; names fast-check and the sim property check (`scripts/sim-props.mjs`) as separate gates.
    - _Requirements: 14.1, 14.3, 14.4, 14.5_
  - [ ] 20.3 The lane report
    - Run `npm run gates` once more. The report is ten lines or fewer: the test count, the properties, the bugs found, the evidence path `docs/local/evidence/quality-gates/`, that CI was checked with `actionlint` only, that the hack-mode and spec SKILL.md files under `.claude/skills` are the lead's to edit (task 18.3; Kiro did not edit or commit them), and what was not verified.
    - _Requirements: 9.9, 14.6, 15.3, 15.4_

## Notes

- Tasks that end with a Mutation_Check record it in their own notes (tasks 2 to 4) or in their lane's report (tasks 6 to 11); task 17.2 copies those records into docs/GATES.md.
- Property 12 and Property 20 are expected to fail on their first run; see the introduction for how they are committed and fixed.
- **The `fitCard` first-run finding.** `fitCard` accepts a line when its width times 0.98 is at most 0.86 of the viewport width, so lines can reach about 0.8776 times `vw` (0.86 / 0.98). Property 21 asserts 0.86 on the raw width, so it may fail on its first run on unmodified code. If it does, record the fast-check seed and the shrunk counterexample (task 6.4), commit the property as `it.fails`, and resolve it in task 7.2 as Requirement 8 and design.md say: a separate fix commit that changes only the width test inside `fitCard`, or a corrected bound of 0.86 / 0.98 times `vw` with the reason written down. `.kiro/specs/invite-title-cards` is not edited either way.
- **Task 18.3 is not Kiro's.** It stays in this file for requirement 13.3 and for the lead's checklist, but it has no checkbox and is not a node in the dependency graph. The lead edits the two `.claude/skills` files by hand, outside the repository, and the lane's report names them. Task 18.4 does not open them.
- **Parallel lanes (Requirement 16).** After tasks 1 to 5 are done, task 5.2 records the cut commit. The Lead cuts five lanes from it and merges them back, then runs task 11.3: trailer (tasks 6.1 to 6.4, 7.1, 7.2 and 6.5), shop (8.1 to 8.5), party (9.1 to 9.3), cohost (10.1, 10.2) and insight (11.1, 11.2). The lane rules:
  - Each area keeps its generators and fixtures in its own tests folder (tests/trailer, tests/shop, tests/party, tests/cohost, tests/insight). The ShopState generator is in tests/shop, the Name_Generator in tests/trailer, the in-memory PartyDb in tests/party.
  - Nobody edits tests/shared after task 4.1, which creates tests/shared/arbitraries.ts (task 1.3 created fcConfig.ts). A lane that lacks a helper writes it in its own folder and reports the need to the Lead. Task 12.1 may edit tests/shared/fcConfig.ts, but it runs after the merge check.
  - A lane touches only test files under its own area's folder, plus a `src/` bug fix in its own commit, in the one source file the bug is in. It does not edit `package.json`, `package-lock.json`, the Vitest config, `knip.json`, `.oxlintrc.json`, a tsconfig file or docs/GATES.md. No test file imports from another area's folder; the lint overrides from task 1.2 make that an error.
  - Each lane reports its mutation rows and any bug it found, with seed and counterexample. The Lead copies them into docs/GATES.md after the merge (design.md, Parallel lanes), in task 17.2.
  - The lane merge check from design.md is task 11.3: after the merge, `git diff --exit-code <cut commit> HEAD -- tests/shared` prints nothing and exits 0, and `npm test` passes.
- **Dependency graph and lanes.** The graph format holds only an id and a task list per wave, so the lane grouping is described here instead. One wave holds every task from 6.1 to 11.2. Its tasks are listed by lane, and the order inside a lane is the order it must run in. Dependencies hold inside each lane, not across lanes: in the trailer lane 6.1 comes before 6.2 and 6.3, 6.4 follows them, 7.1 and 7.2 follow 6.4, and 6.5 runs last, after 7.1 and 7.2; in the other lanes each task follows the one above it (8.2 and 8.3 after 8.1, 8.5 after 8.3, 9.2 after 9.1, 10.2 after 10.1, 11.2 after 11.1) and the mutation check comes last. Tasks 9 and 10 do not depend on each other; they are separate lanes, and if the Lead cuts them as one lane, 9 runs before 10. A scheduler must not run two tasks of the same lane at once. Task 11.3 and everything after it (12 onward) run after the merge, one task at a time, because those tasks edit shared files (`package.json`, the shared helpers, `src/` for mutations) and commit on their own. Tasks 1 to 5 also run one task at a time.
- Each requirement criterion is covered by at least one task; each property of `design.md` by exactly one test task.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1"] },
    { "id": 1, "tasks": ["1.2"] },
    { "id": 2, "tasks": ["1.3"] },
    { "id": 3, "tasks": ["2.1"] },
    { "id": 4, "tasks": ["2.2"] },
    { "id": 5, "tasks": ["2.3"] },
    { "id": 6, "tasks": ["3.1"] },
    { "id": 7, "tasks": ["3.2"] },
    { "id": 8, "tasks": ["3.3"] },
    { "id": 9, "tasks": ["3.4"] },
    { "id": 10, "tasks": ["3.5"] },
    { "id": 11, "tasks": ["3.6"] },
    { "id": 12, "tasks": ["4.1"] },
    { "id": 13, "tasks": ["4.2"] },
    { "id": 14, "tasks": ["4.3"] },
    { "id": 15, "tasks": ["4.4"] },
    { "id": 16, "tasks": ["4.5"] },
    { "id": 17, "tasks": ["4.6"] },
    { "id": 18, "tasks": ["5.1"] },
    { "id": 19, "tasks": ["5.2"] },
    { "id": 20, "tasks": ["6.1", "6.2", "6.3", "6.4", "7.1", "7.2", "6.5", "8.1", "8.2", "8.3", "8.5", "8.4", "9.1", "9.2", "9.3", "10.1", "10.2", "11.1", "11.2"] },
    { "id": 21, "tasks": ["11.3"] },
    { "id": 22, "tasks": ["12.1"] },
    { "id": 23, "tasks": ["12.2"] },
    { "id": 24, "tasks": ["13"] },
    { "id": 25, "tasks": ["14.1"] },
    { "id": 26, "tasks": ["14.2"] },
    { "id": 27, "tasks": ["15.1"] },
    { "id": 28, "tasks": ["15.2"] },
    { "id": 29, "tasks": ["16.1"] },
    { "id": 30, "tasks": ["16.2"] },
    { "id": 31, "tasks": ["17.1"] },
    { "id": 32, "tasks": ["17.2"] },
    { "id": 33, "tasks": ["17.3"] },
    { "id": 34, "tasks": ["18.1"] },
    { "id": 35, "tasks": ["18.2"] },
    { "id": 36, "tasks": ["18.4"] },
    { "id": 37, "tasks": ["19"] },
    { "id": 38, "tasks": ["20.1"] },
    { "id": 39, "tasks": ["20.2"] },
    { "id": 40, "tasks": ["20.3"] }
  ]
}
```
