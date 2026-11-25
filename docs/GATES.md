# Gates

Every check that stands between a change and "done", in the order a reviewer would run them, with what it checks, when it
runs and the file that does it. `npm run gates` runs the five commands CI runs, in CI's order, and stops at the first
failure.

The tests were added in the hackathon's last week. By then the Grim Reaper's picture review was already the main check,
and the pure layers had grown enough that a picture could no longer show whether they were right.

## The seven gates

| # | Gate | What it checks | When it runs | File |
|---|---|---|---|---|
| 1 | Spec trace | Every task links a real criterion, every criterion has a task, every cited path exists | Before a spec task, when a spec file is saved, when a request is submitted | `scripts/spec-trace.mjs`, `.kiro/hooks/spec-workflow.json` |
| 2 | Lint on save | oxlint, type-aware, zero warnings | When a `.ts` or `.tsx` file under `src/` is saved | `.kiro/hooks/lint-on-save.json` |
| 3 | Build after each task | `tsc -b && vite build` compiles | After each spec task and when the agent stops | `.kiro/hooks/finish-check.json` |
| 4 | The tests | The pure layers: layout, sim, editor and draft reader, shop and looks, contest, Jack's reply checker, Flow's advice, the trailer's schedule and card fit | `npm test`; after each spec task and when the agent stops; CI | the `tests/` folder, `vitest.config.ts`, `.kiro/hooks/finish-check.json` |
| 5 | The sim property check | Same seed replays the same night; a shut door is a wall; guests stay on reachable ground, headless | `npm run gates`; when the agent stops; CI | `scripts/sim-props.mjs` |
| 6 | The Grim Reaper's picture review | Before and after screenshots against the spec's acceptance lines | When a lane is reviewed | `.kiro/agents/reviewer.json` |
| 7 | CI | Build, lint, unused code, tests and the sim property check on a server | Every push and pull request | `.github/workflows/ci.yml` |

The five commands of `npm run gates` are `npm run build`, `npm run lint`, `npm run unused`, `npm test` and
`node scripts/sim-props.mjs`, in that order. `scripts/gates.mjs` runs them. `npm run lint` also runs
`scripts/check-agent-files.mjs`, which checks that every file path this page names in backticks exists.

CI was checked with `actionlint` and by running the same five commands on a fresh clone. The workflow has not run on
GitHub yet, so how long the suite takes on a CI runner is unmeasured: every timing on this page was taken on Node 25.9 on
an Apple M5 Pro, and CI uses Node 22. The job has `timeout-minutes: 15` so a stuck run stops instead of holding the
default six hours.

## The tests

- 17 test files, 104 tests. 50 of them are property tests (their titles start with "property:"), written with
  fast-check. The rest are named examples.
- The tests import only from the pure layers: `src/layout/`, `src/sim/`, the non-view files of `src/editor/`,
  `src/shop/`, `src/party/`, `src/insight/`, `src/cohost/` and `src/trailer/timeline.ts`. A lint rule refuses an import
  from a store, a view, `convex/` or another test area's folder, except the editor's history store `useEditor`, which
  `tests/editor/editorStore.test.ts` imports on purpose.
- Every fixture uses invented names and data.
- A failing property prints its seed, its shrunk counterexample and the command that repeats it. `FC_SEED` and `FC_RUNS`
  change the seed and the number of runs.
- Time: five full `npm test` runs on 2026-11-25 took 21.64 to 22.12 s each as Vitest counts it (median 21.84 s), on an
  Apple M5 Pro with Node 25.9. CI uses Node 22.
- A fresh clone of the committed state, with no `.env.local` and no private notes, passes build, lint, unused, test and
  the sim property check. The test step ran with the network off (macOS `sandbox-exec` denying network access).

## What the tests do not check

These are verified by looking, at 1440x900 for the host and 390x844 for the guest page, with a recording for anything
that moves.

- The views: everything in `src/ui/`, every `.tsx` file, the stage screens, the guest page.
- The trailer's card fit at 390 and 1440 px in the real font (Nunito). The `fitCard` test measures with a stand-in whose
  width per letter is not Nunito's.
- Motion, audio and sound cues.
- The 3D scene: how the house, the lights and the crowd look, and the frame rate (the `?perf` probe).

The tests also have limits of their own:

- One mutation survived by design. Dropping the goal from the blocked-endpoint early exit in `src/sim/astar.ts` leaves
  the answer unchanged, because the search never enters a blocked cell. It is an equivalent change, not a gap.
- The "guests are on reachable ground" half of the sim test has not been shown to fail under a mutation. Guests are routed
  by A*, which refuses blocked cells, so the blocked-cell check fails first.
- Editor history sequences stop at 20 steps, so the 100-step history cap is not reached.
- No test says what the sim's numbers should be. Replay compares two runs of one build, so a change to a tuning number does
  not need a pinned value refreshed.

## Mutation table

Each row is a mutation made on purpose. One line under `src/` was changed, the named test file was run and a test failed,
then the line was restored with `git checkout` and `git diff -- src` printed nothing. The table shows one or two
mutations per area; more are kept in local evidence. Line numbers are the current ones.

| Area | File and line | Change | Test that failed | Output line |
|---|---|---|---|---|
| layout | `src/layout/validate.ts:123` | `a < 0.3` to `a < 0.2` (an opening between 0.2 and 0.3 m from a wall end is no longer flagged) | property: validateLayout — a single defect gets its matching code (opening-near-wall-end) | `cottage with opening-near-wall-end: expected [] to include 'opening-near-wall-end'` |
| sim | `src/sim/world.ts:708` | `Math.min(MAX_GUESTS, ...` to `Math.min(MAX_GUESTS + 5, ...` | property: createWorld — the guest count never passes its cap | `cottage seed 1 target 81: 81 guests at step 2337, cap 80` |
| editor | `src/editor/editorStore.ts:148` | undo restores `past[0]` instead of the last past plan | property: useEditor — undo and redo round-trip commits and do nothing at the ends | `cottage step 2 (undo): the working plan: expected { version: 1, id: 'cottage', …(9) } to strictly equal { version: 1, id: 'cottage', …(9) }` |
| trailer | `src/trailer/timeline.ts:143` | the held `tag` card's `dur` loses one second (`TRAILER_TOTAL + 1 - 18.5` to `TRAILER_TOTAL - 18.5`) | property: buildCards — every card starts at or after 0 and ends by TRAILER_TOTAL, a held card at TRAILER_TOTAL + 1 | `tag is held to the end: expected 22 to be close to 23` |
| trailer | `src/trailer/timeline.ts:273` | `rest = rest.slice(best)` to `rest.slice(best + 1)` (every break in a long name drops a letter) | property: fitCard — a name card fits any name under the Measure_Stub: lines within the limit, px at the floor or above, no letter lost | `letters kept for "A-AAAМAAAAÉAAAAAAAÉÉAA-AAÉ. · SATURDAY, JANUARY 1." at 390: expected 'AAAAМAAAAÉAAAAAAAÉÉAAAA.SATURDAY,JANU…' to be 'AAAAМAAAAÉAAAAAAAÉÉAAAAÉ.SATURDAY,JAN…'` |
| shop | `src/shop/catalog.ts:375` | `Math.ceil(qty / item.qtyPer)` to `Math.floor(...)` | property: totalFor, linesFor — the total is the sum of its lines, and each line is its packs times its price | `fog-fluid packs for 1 at 4 a pack: expected +0 to be 1` |
| shop | `src/shop/decorPlan.ts:497` | the bale-stack guard `if (!bales.every((b) => free(b, 0.45))) continue` deleted | planDecor — a hay stack with a bale inside a food keep-out circle goes to the next corner or is left out | `hay bale on longhouse at level 1, table at (13.75, 8.5): (16.3, 8.67) is 0.44 m from the food keep-out at (16.37, 9.10), radius 0.45` |
| party | `src/party/contest.ts:86` | `if (mine) {` to `if (mine && mine.entryId === entryId) {` (a vote for a second entry adds a second vote) | property: vote leaves one device exactly one vote, for its latest call | `expected 2 to be 1` |
| cohost | `src/cohost/validate.ts:9` | `SAY_WORDS_MAX = 60` to `61` | keeps exactly 60 words and cuts 61 to 60 | `expected 61 to be 60` |
| insight | `src/insight/analyze.ts:306` | the `pathlights` action drops the `spot` it needs | property: analyze — the advice has a valid kind, severity, action and the field its action needs | `expected 'pathlights has no spot' to be null` |

Some first tries survived and led to a stronger test. A mutation of the trailer's line breaking (dropping a letter at each
break) passed until the name generator drew names long enough to break. A mutation of the pathfinder's start guard passed until the "blocked
endpoint" property drew a blocked start next to a free cell. A mutation of the decor planner's bale guard passed all the
shop tests until the case in the shop table above was added.

## Bugs the tests found

Seven bugs, in six entries, were found on unmodified code. Each was judged the code's fault and fixed in its own commit,
and its test became a plain test. Every seed is the default, 1803031031.

1. **A false "room missing a wall" on a split side** (`validateLayout`, fixed in `244ebc3`). Test: property: compilePlan
   — a compile with no fatal problem validates clean. Path `11:3:1:5:1:1:4:5:5:5`, shrunk 9 times, counterexample
   `["cottage",[{"op":"deleteRoom","room":0},{"op":"mergeRooms","room":0,"with":0}]]`, output `room-missing-wall
   kitchen`. A named case pins it on the Lantern Court sample: the dining room and the hall have all four walls, but a
   side made of two walls end to end was reported as missing one. The editor hid the false report with an exemption, so a
   host saw nothing wrong. The checker was wrong, and it was wrong on the owner's plan too. The fix lays the walls along a
   side end to end and asks that they cover it; the exemption is gone.
2. **A scale of 0 for a floor plan picture** (`draftFromRead`, fixed in `26859f8`). Test: property: draftFromRead — a read
   plan has a finite, positive scale. Path `8:1:1:0:0:0:2:1:2:1:0:2:3:3:3:0:2:1:2:5:4:3:4:4:4:4:4:6:7:7:7:8:10:9:9:9:9:9:9:6:6:6:6:6:7:7`,
   shrunk 45 times, counterexample two ground rooms, a printed area of "1,450 sq ft" and a 10x11 solid-dark picture,
   output `pxPerMeter 0`. A host who uploaded a tiny picture of a plan (about 64 px across or less) would have opened the
   editor on a plan with no numbers in it. Ordinary uploads cannot reach it.
3. **A thrown error on two or more unnamed drawn rooms** (`roomsFromDrawing`, fixed in `3a24be4`). Test: property:
   draftFromRead — a read plan never breaks the reader or the compiler (drawn plans). Path
   `26:120:0:0:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1:1`, shrunk 21 times, counterexample one named reader room on a 48x156
   picture with five thick-walled rooms, output `TypeError: Cannot read properties of undefined (reading 'level')`. On the bundled sample picture, which draws six rooms, the reader worked with up to
   three of them unnamed and threw when it named only one or two (the reach record is
   `docs/local/evidence/quality-gates/known-bugs/property-17-drawn-plan-5.4-reach.txt`). Thick walls were the test generator's
   setting, not the condition. A host whose reader named so few rooms saw "The reading could not be turned into rooms" and
   had to trace the plan by hand. How often the live reader names so few rooms is not known.
4. **Jack's reply could reach 61 words** (`parseReply`, fixed in `c452dbf`, on the Jack lane). Test: property: parseReply
   keeps an offer with a moved time to at most 60 words. Path `245:1:6`, counterexample "How about beer pong at 11pm."
   plus 53 filler words on a night with an event every hour, output `has 61 words`. The rewrite of "7:15pm" as "7:30 pm"
   adds a word after the cut to 60. A host would have seen a sentence one word over the limit; it is unlikely anyone
   would notice.
5. **A blank name drew a name card** (`buildCards`, fixed in `02ffbce`). Test: property: buildCards — a missing, empty or
   blank to builds no name card and the same cards as no to. Path `0:0:0:0:0:0`, shrunk 5 times, counterexample a `to` of
   a space, a tab and a newline, output `". · SATURDAY, JANUARY 1."`. A guest whose link had a blank name saw a title
   card that began with a full stop.
6. **Decor stood in a food table's line** (`planDecor` fixed in `181e2f1`, `dressPlace` fixed in `ffd712a`, on the shop
   lane). Tests: property: planDecor — hay bales and corn stooks stay out of the food keep-out circles, and property:
   dressPlace — a toy dressed on the front yard stays out of the food keep-out circles. Paths `5:0:1:3:3:3` and
   `45:5:3:3:3:3`. Counterexamples: Cottage at level 1 with a food table at (0, 11) turned to face -π/2, where `corn
   stook ... (-1.64, 10.57) is 0.38 m from the food keep-out at (-1.40, 10.87), radius 0.45`; Lantern Court at level 0
   with a table at (7, 19), where `(7.25, 15.76) is 0.36 m from the food keep-out at (7.60, 15.83), radius 0.45`. A host
   who put a food table near the front yard could find a corn stook, a hay bale or a porch pumpkin standing in the line
   guests queue in. The fix leaves the piece out, or moves the bale stack to the next corner. The three sample houses'
   default yards are unchanged.

### Wrong expectations, corrected in the test

- **A garage with no opening.** `property: compilePlan — a compile with no fatal problem validates clean` failed at 20000
  runs: `["lanterncourt",[splitRoom 0 h, deleteOpening 55, deleteOpening 59]]` gave `room-no-opening garage`. `compilePlan`
  lets a garage have no wall opening on purpose, because a garage is entered by its roll-up door. The property skips
  `room-no-opening` for garages and says why. The app is unchanged.
- **Upstairs rooms are not on the ground floor.** The same property checks the ground storey. On the whole layout it also
  reported `rooms-overlap` and `room-outside-footprint` for every plan with an upstairs, which the editor lays over the
  ground floor on purpose.
- **The 0.98 in `fitCard`.** `fitCard` accepts a line when its width times 0.98 is at most 0.86 of the viewport, so a line
  can reach 0.8776 of the width. The property asserted 0.86 and failed on a one-letter name at 1440 px: `["é","2014-01-15",1440]`,
  line "WEDNESDAY, JANUARY 15." at 0.8639, seed 1803031031, path `7:0:1:0:1:2`. Only the width check failed. The test's bound
  is now 0.86 / 0.98 times the width. The app is unchanged.

### An open question for the owner

Does the "no line wider than 0.86 of the viewport" rule of the invite title cards bind the card? If it does, `fitCard`
is wrong by up to 2% and the fix is to take the 0.98 out of its width tests, which changes where names break and shrink
and needs a look at 390 and 1440 px. If it does not, the 0.98 is a margin and the rule should read 0.8776. Nothing in the
repository gives a reason for the 0.98, and the question is not settled.

## No on-save test hook

The spec asks for a hook that runs the tests related to a saved file, but only if it takes 10 s or less (median of five
timed runs). The first measurement used one file, `src/sim/clock.ts` (0.44 s), and the docs review found that file is the
cheapest case. It was measured again on five files, five runs each, as the command the hook ran:
`npx vitest related --run --passWithNoTests $(git ls-files -m -o --exclude-standard -- src tests)`, with the saved file
the only change in git (`docs/local/evidence/quality-gates/hooks-timing.txt`; Apple M5 Pro, Node 25.9):

| Saved file | Tests run | Five runs (s) |
|---|---|---|
| `src/sim/types.ts` | 80 | 21.50 to 22.03 |
| `src/layout/types.ts` | 70 | 21.89 to 22.72 |
| `src/sim/world.ts` | 9 | 21.45 to 22.23 |
| `src/shop/catalog.ts` | 31 | 2.35 to 2.40 |
| `src/sim/clock.ts` | 39 | 3.22 to 3.31 |

Over all 25 runs the median is 21.63 s, the best case 2.35 s and the worst case 22.72 s. Saving any of three of the five files
(`src/sim/types.ts`, `src/layout/types.ts`, `src/sim/world.ts`) runs the sim's world tests, which take about 22 s. That is over
the 10 s rule, so the on-save test hook was removed from `.kiro/hooks/lint-on-save.json`. Saving a file runs oxlint only; the tests run after
each spec task, when the agent stops, in `npm run gates` and in CI.

## A gate that could not fail

The Grim Reaper's docs review found that the two build hooks in `.kiro/hooks/finish-check.json` (gate 3) ran
`npm run build --silent 2>&1 | tail -20`. A pipe returns the exit status of its last command, so a failed build exited 0
and the hook reported success. The hooks only showed the build's output; they never checked it. The hooks now run
`out=$(npm run build --silent 2>&1); s=$?; printf '%s\n' "$out" | tail -20; exit $s`, which still prints the last 20
lines and exits with the build's own status. With a scratch type error in `src/`, both hooks exit 1 and the old command
exited 0 (`docs/local/evidence/quality-gates/hooks-build-fail.txt`). No other hook in `.kiro/hooks` uses a pipe.
