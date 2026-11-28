# Requirements Document

## Introduction

Until now the project's rule was "No tests: verify by looking" (`AGENTS.md`, `.kiro/steering/tech.md`,
`.kiro/steering/verify.md`). The owner is dropping that rule for the pure layers. In the hackathon's last week the
simulation, the plan model and editor, the trailer's schedule, the shop, the contest, Jack's reply checker and the
flow insight get real tests, and every step is checked by gates that a reviewer can read and re-run. The views
(`src/scene/`, `src/ui/`, every `.tsx` file) keep the old rule: they are verified by looking at screenshots and
recordings, and this spec says so out loud.

Seven things ship: a test runner (Vitest and fast-check) with its tests in a top-level tests/ folder; the tests
themselves, named after the exact functions they check; proof that the tests can fail (a mutation check per area, and
a record of any bug they find); a CI workflow; one command, `npm run gates`, that runs everything CI runs; Kiro hooks
that run the tests without spending credits; and docs/GATES.md, which lists every gate in order with the file that
implements it. The old no-tests wording is replaced in current guidance, and the README's Kiro section gets true counts.

**Findings from reading the code before writing the criteria.** They shape the wording. Two of them are bugs the
tests are expected to catch on their first run, and a third (the `fitCard` bullet) may be one.

- `compilePlan(planFromLayout(lanterncourt))` reports no fatal problem, yet `validateLayout` on its layout reports
  `room-missing-wall` twice. The compile-then-validate criterion (4.2) fails today; Requirement 8 says what happens.
- `buildCards` called with a whitespace-only `to` builds a name card whose text is ". · SATURDAY, OCTOBER 31." Only a
  falsy `to` is skipped. Criterion 5.5 fails today.
- The held cards (`tag`, `rsvp`) end at `TRAILER_TOTAL + 1` on purpose, so "every card ends by 22 s" is true only of
  cards without `hold` (criterion 5.1).
- Undo and redo are not in `src/editor/ops.ts`, whose functions are pure plan-to-plan edits. History lives in
  `useEditor` in `src/editor/editorStore.ts` (`commit`, `undo`, `redo`), a zustand store that runs in Node.
- `makePathFinder(...).findPath` string-pulls its route, so its waypoints are not adjacent cells. The contract is walkable
  waypoints joined by unblocked straight segments (criterion 3.10).
- `fitCard` gets its canvas from a module-level `measurer()`, which calls `document.createElement('canvas')` only when
  `document` exists and caches the context in a module variable. A test file that installs a minimal `document` stub
  before its first `fitCard` call therefore runs `fitCard` in Node with no source change. "Any name fits" runs in the
  suite against that stub's metric (criteria 5.8 to 5.11). The stub's metric is not Nunito's, so the real font at 390 and
  1440 px stays a check by eye (criteria 5.12 and 12.4). Without a stub, `fitCard` takes its unmeasured fallback
  (criterion 5.13).
- `fitCard` accepts a line when its width times 0.98 is at most 0.86 of the viewport width. That lets a line up to about
  0.8776 of the viewport width through, while `.kiro/specs/invite-title-cards/design.md` says no line is wider than
  0.86. Criterion 5.8 asserts the 0.86 bound on the raw width, so it may fail on its first run; Requirement 8 says what
  happens then.
- The two skills under `.claude/skills` that state the old rule are untracked files outside the repository, reached
  through a symlink to the main checkout. The lead edits them by hand; Kiro does not (criterion 13.3).

Out of scope: tests for views, the 3D scene, audio, Convex functions, or anything that needs a browser; changing app
behaviour except to fix a bug a test finds; editing `.kiro/specs/invite-title-cards`, other specs' design and tasks
documents, `docs/SPEC.md` or anything in `.kiro/roadmap/`.

## Glossary

- **Hauntplan**: the web app in this repository (PartySim).
- **Repository**: this git repository, including `package.json`, `package-lock.json` and the docs.
- **Pure_Layers**: the modules with no React, no three.js and no browser global: `src/layout/`, `src/sim/`,
  `src/editor/` (not its `.tsx` files), `src/shop/` (not its `.tsx` files), `src/party/`, `src/insight/`,
  `src/cohost/` and `src/trailer/timeline.ts`.
- **Views**: `src/scene/`, `src/ui/` and every `.tsx` file.
- **Test_Runner**: Vitest, run in the Node environment by `npm test` (`vitest run`).
- **Test_Suite**: every test file under the top-level tests/ folder, plus its shared helpers.
- **Test_Area**: one subfolder of tests/ named for the layer it covers: tests/sim/, tests/layout/, tests/editor/,
  tests/trailer/, tests/shop/, tests/party/, tests/cohost/, tests/insight/.
- **Property_Test**: a test that runs fast-check's `assert` over generated inputs. Its title starts with "property:".
- **Shared_Config**: the one module under tests/ that holds the fast-check seed and `numRuns` every Property_Test uses.
- **Fingerprint**: the 32-bit FNV-1a hash of every live guest's x, y, state and mood at the minutes a night is read,
  as computed in `scripts/sim-props.mjs`.
- **Sample_Layouts**: the three fictional layouts exported as `layouts` from `src/layout/samples.ts`.
- **Interior_Door**: an opening for which `isInteriorDoor` (`src/layout/arrange.ts`) is true.
- **Accepted_Door**: an Interior_Door that `arrange` shuts and for which `cutOff` (`src/sim/reach.ts`) reports no lost
  need among the default night's needs (the drinks table, the food table, the reaper, each default event's spot, each lawn).
- **Held_Card**: a trailer card with `hold` set. It stays up to `TRAILER_TOTAL + 1`.
- **World**: the pure party simulation created by `createWorld` (`src/sim/world.ts`).
- **Pathfinder**: `makePathFinder` and its `findPath` (`src/sim/astar.ts`) over a `SimGrid` (`src/sim/grid.ts`).
- **Clock**: `formatClock` in `src/sim/clock.ts`.
- **Compiler**: `compilePlan` in `src/editor/compile.ts`.
- **Plan_Ops**: the plan-to-plan functions exported from `src/editor/ops.ts`.
- **Editor_History**: `commit`, `undo` and `redo` on `useEditor` (`src/editor/editorStore.ts`).
- **Layout_Validator**: `validateLayout` in `src/layout/validate.ts`.
- **Draft_Reader**: `draftFromRead` in `src/editor/readDraft.ts`.
- **Trailer_Cards**: `buildCards` and `activeCards` in `src/trailer/timeline.ts`.
- **Card_Fitter**: `fitCard` in `src/trailer/timeline.ts`.
- **Measure_Stub**: a minimal `document` that a test file puts on `globalThis` before its first `fitCard` call. Its
  `createElement('canvas').getContext('2d')` returns an object with a writable `font` and `letterSpacing` and a
  `measureText(s)` that returns `s.length * px * 0.62 + s.length * spacing`, where px is the first pixel size in `font`
  and spacing is the pixel value of `letterSpacing`. The advance 0.62 is wide enough to force shrinking and hyphenation
  on long names.
- **Name_Card**: the card with id `name` that `buildCards` makes. Its kind is `hot`, it has no `lines` or `roles`
  and no `size`, so the Card_Fitter sets every line in the main role at the returned `px`, with the weight and tracking
  that `lineStyle('hot', 'main', vw)` gives.
- **Name_Generator**: a fast-check generator of names of 1 to 40 characters, with at least one non-space character,
  drawn from ASCII letters, spaces, hyphens, apostrophes, diacritics and a sample of non-Latin scripts.
- **Shared_Helpers**: the modules in the tests/shared/ folder: the Shared_Config and the invented-name and plan-edit
  generators.
- **Lead**: the person who leads this lane and edits, by hand, the files that sit outside the Repository.
- **Shop**: `linesFor` and `totalFor` in `src/shop/catalog.ts`, with the `CATALOG` rows.
- **Looks**: `LOOKS` in `src/shop/looks.ts`.
- **Decor_Planner**: `planDecor` (`src/shop/decorPlan.ts`), `dressPlace` and `freeSpot` (`src/shop/looks.ts`), with the
  keep-out circles from `foodKeepOut` (`src/sim/places.ts`).
- **Contest**: `standings`, `vote` and `currentLeader` in `src/party/contest.ts`.
- **Cohost_Checker**: `parseReply` and `cleanSay` in `src/cohost/validate.ts`.
- **Insight**: `analyze` in `src/insight/analyze.ts`.
- **Gates_Script**: the `gates` script in `package.json`.
- **CI_Workflow**: the GitHub Actions workflow at .github/workflows/ci.yml.
- **Gate_Hooks**: the Kiro hook files this spec adds to `.kiro/hooks/`, in the format of `.kiro/hooks/finish-check.json`.
- **Gates_Doc**: the document docs/GATES.md.
- **Mutation_Check**: changing one line of the code under test on purpose, running `npm test`, seeing a test fail, and
  restoring the line.
- **Rules_Text**: the files that state how work is verified (listed in Requirement 13).

## Requirements

### Requirement 1: A test runner and a home for tests

**User Story:** As the owner, I want a real test runner whose tests sit apart from the app, so that the pure layers can
be tested without touching the bundle, the type check or the unused-code report.

#### Acceptance Criteria

1. THE Repository SHALL list `vitest` and `fast-check` under `devDependencies` in `package.json` and record their
   resolved versions in `package-lock.json`, so that `npm ci` installs both.
2. WHEN `npm test` runs, THE Test_Runner SHALL execute `vitest run` once in the Node environment and exit with a
   non-zero status when any test fails.
3. THE Test_Suite SHALL keep every test file in the top-level tests/ folder, in the Test_Area subfolder named for the
   layer it covers.
4. WHEN `npm run build` runs, THE Hauntplan build SHALL type-check every file in tests/ without emitting output.
5. THE Hauntplan bundle SHALL contain no module from tests/.
6. WHEN `npm run unused` runs, THE knip report SHALL list no unused file, export or dependency that this spec added,
   `vitest` and `fast-check` included.
7. WHEN `npm run lint` runs, THE lint SHALL cover tests/ and report zero warnings.
8. THE Test_Suite SHALL import only from the Pure_Layers.
9. THE Test_Suite SHALL build every fixture from invented names and invented data, so that no real person's name,
   address or photo appears in tests/.
10. WHEN `npm test` runs on a fresh clone that has no docs/local folder, no `.env.local` and no network, THE Test_Suite
    SHALL pass.
11. THE Views SHALL stay verified by looking at screenshots and recordings at real size (1440x900 for the host, 390x844
    for the guest page), and THE Gates_Doc SHALL say so.

### Requirement 2: Properties that are repeatable and fast

**User Story:** As a reviewer, I want every property to replay the same cases and name its seed when it fails, so that
a red run can be reproduced on another machine.

#### Acceptance Criteria

1. THE Test_Suite SHALL read the fast-check seed and `numRuns` of every Property_Test from the Shared_Config.
2. WHEN the environment variable `FC_SEED` is set, THE Shared_Config SHALL use its value as the seed; otherwise THE
   Shared_Config SHALL use one fixed constant, so that two runs of `npm test` on the same code generate the same cases.
3. IF a Property_Test fails, THEN THE Test_Suite SHALL print the fast-check seed, the failing path, the shrunk
   counterexample and the command that repeats the run with that seed.
4. THE Shared_Config SHALL size `numRuns` so that `npm test` finishes in under 60 seconds on the owner's laptop.
5. WHEN `npm test` finishes, THE Gates_Doc SHALL hold the measured wall-clock time of the last full run and the date it
   was measured.
6. THE Test_Suite SHALL start the title of every Property_Test with "property:" and name the function under test in it.
7. THE Test_Suite SHALL check each behaviour stated in requirements 3 to 7 with at least one test whose title names the
   function the criterion is about.

### Requirement 3: The simulation, the clock and the pathfinder

**User Story:** As the owner, I want the rules of the rehearsed night checked over many seeds and layouts, so that a
change to the simulation cannot quietly break replay, walkable ground or the guest cap.

#### Acceptance Criteria

1. WHEN `createWorld` is called twice with the same Sample_Layout, the same seed, the same target and the same default
   events, and each World is stepped the same number of times, THE World SHALL give both runs an equal Fingerprint.
2. WHILE a World is stepping, THE World SHALL keep every live guest on a cell that is in bounds, free in `world.grid`
   and marked reachable in `siteNav(layout).reachable`.
3. WHEN `arrange` shuts an Accepted_Door of a Sample_Layout, THE arranged layout's `siteNav` grid SHALL report the cell
   at the door's opening as blocked.
4. WHILE a World built on a layout with an Accepted_Door shut is stepping, THE World SHALL keep every live guest on a
   cell that is in bounds, free and reachable in that arranged layout's `siteNav`.
5. IF no Interior_Door of any Sample_Layout is an Accepted_Door, THEN THE Test_Suite SHALL fail, so that the door
   checks cannot pass over an empty set.
6. WHEN a World is created with a target from 0 to beyond `MAX_GUESTS` and stepped with no cue and no gatecrasher,
   THE World SHALL keep `guests.count` at or below the smaller of the target and `MAX_GUESTS` after every step.
7. WHEN `formatClock` is given an integer minute of the day from 0 to 1439, THE Clock SHALL return text of the form
   "H:MM am" or "H:MM pm" with H from 1 to 12, and reading that text back SHALL give the same minute.
8. WHEN `formatClock` is given any finite number of minutes, THE Clock SHALL return the same text as for that number
   plus any whole number of days.
9. WHEN `formatClock` is given `minutes: 'nonzero'`, THE Clock SHALL leave out ":00" on the hour, and WHEN it is given
   `suffix: false`, THE Clock SHALL leave out "am" and "pm".
10. WHEN `findPath` returns a route on the grid of a Sample_Layout, THE Pathfinder SHALL start it at the start cell's
    centre (or at the start point when start and goal share a cell), end it at the goal cell's centre, put every
    waypoint on an in-bounds free cell, and join each pair of consecutive waypoints by a straight segment that crosses
    only free cells.
11. IF the start cell or the goal cell is blocked or out of bounds, THEN THE Pathfinder SHALL return null.
12. WHEN `findPath` is given two free cells that a reference flood fill (8 neighbours, no corner cutting) connects and
    `maxExpansions` of at least the number of cells, THE Pathfinder SHALL return a route; WHEN the reference fill does
    not connect them, THE Pathfinder SHALL return null.
13. WHEN `node scripts/sim-props.mjs` runs after the Test_Suite exists, THE script SHALL print PASS for each of its
    three results and exit 0, unchanged by the port of its checks to the Test_Suite.

### Requirement 4: The plan model, the editor and the layout rules

**User Story:** As the owner, I want editing a plan to stay safe whatever the host does, so that no sequence of edits
crashes the compiler or loses work.

#### Acceptance Criteria

1. WHEN `compilePlan` receives a plan made by applying 0 to 8 generated Plan_Ops edits to `planFromLayout` of a
   Sample_Layout, THE Compiler SHALL return a result without throwing.
2. WHEN the Compiler reports no problem with `fatal` true for such a plan, THE Layout_Validator SHALL report no problem
   for the compiled layout.
3. WHEN a Plan_Ops function is applied to a plan, THE Plan_Ops function SHALL leave the plan it was given deep-equal to
   its value before the call.
4. WHEN `commit(next)` is called on an open plan and `undo()` follows, THE Editor_History SHALL hold a working plan
   deep-equal to the plan before the commit.
5. WHEN `redo()` follows that `undo()`, THE Editor_History SHALL hold a working plan deep-equal to `next`.
6. IF `undo()` is called with an empty past, or `redo()` with an empty future, THEN THE Editor_History SHALL leave the
   working plan unchanged.
7. WHEN `validateLayout` is given a Sample_Layout, THE Layout_Validator SHALL return no problem.
8. WHEN `validateLayout` is given a Sample_Layout with one defect from this list, THE Layout_Validator SHALL return a
   problem with the matching code: a second front door (`many-front-doors`), no front door (`no-front-door`), no back
   door (`no-back-door`), two overlapping rooms (`rooms-overlap`), a room larger than the footprint
   (`room-outside-footprint`), an opening within 0.3 m of a wall end (`opening-near-wall-end`).
9. WHEN `draftFromRead` is given a plan reading with empty rooms or openings, zero-area, reversed or out-of-picture room
   rectangles, duplicate ids, floors other than 0 and 1, or openings that name rooms not in the reading, together with a
   picture of 1x1 to 64x64 pixels that is blank, solid dark or random, THE Draft_Reader SHALL return without throwing.
10. WHEN the Draft_Reader returns, THE Draft_Reader SHALL give a whole `turns` from 0 to 3, a finite `pxPerMeter` above
    0, a `doubts` list of strings and a plan that `compilePlan` accepts without throwing.

### Requirement 5: The trailer's schedule

**User Story:** As a guest, I want the trailer's cards to arrive in order and carry my name correctly, so that the
invite looks made for me.

#### Acceptance Criteria

1. WHEN `buildCards` is given any date, start minute, event list and `to`, THE Trailer_Cards SHALL start every card at
   or after 0 s, end every card that is not a Held_Card at or before `TRAILER_TOTAL`, and end every Held_Card at
   `TRAILER_TOTAL + 1`.
2. THE Trailer_Cards SHALL keep `TRAILER_TOTAL` at 22.
3. WHEN two cards from one `buildCards` call have the same `y`, THE Trailer_Cards SHALL give them time spans that do not
   overlap.
4. WHEN two cards from one `buildCards` call overlap in time, THE Trailer_Cards SHALL make them the two Held_Cards `tag`
   and `rsvp`, which have different `y` values.
5. WHEN `to` contains at least one non-space character, THE Trailer_Cards SHALL include a card with id `name` and kind
   `hot` whose text begins with the first word of the trimmed `to`, uppercased with `toLocaleUpperCase`, followed by a
   full stop.
6. WHEN the name card and the events card are both present, THE Trailer_Cards SHALL end the events card at or before the
   start of the name card.
7. WHEN `to` is missing, empty or only spaces, THE Trailer_Cards SHALL return no card with id `name` and the same cards
   as a call without `to`.
8. WHEN `fitCard` is given the Name_Card that `buildCards` makes for a name from the Name_Generator, at a viewport width
   of 390 or 1440, under the Measure_Stub, THE Card_Fitter SHALL return at least one line, and every returned line
   SHALL measure at most 0.86 times the viewport width, measured through the Measure_Stub at the returned `px` with the
   Name_Card's weight and tracking. The test asserts the 0.86 bound on the raw width, not the 0.98-scaled width that
   `fitCard` uses internally.
9. WHEN `fitCard` is given that Name_Card under the Measure_Stub, THE Card_Fitter SHALL return a `px` that is at least
   60% of `cardFontPx('hot', vw)`.
10. WHEN `fitCard` is given that Name_Card under the Measure_Stub, THE Card_Fitter SHALL return lines that hold the same
    characters as the Name_Card's text with its whitespace collapsed and trimmed, apart from whitespace, the separator
    "·" and hyphens: removing every whitespace character, "·" and "-" from the joined lines and from that text SHALL give
    equal strings, and the lines SHALL hold at least as many hyphens as that text.
11. THE Test_Suite SHALL install the Measure_Stub on `globalThis` only in tests/trailer/fitCard.test.ts, before that
    file's first `fitCard` call, because `fitCard` caches its canvas context in a module variable and Vitest isolates
    test files from each other.
12. THE Test_Suite SHALL leave the Card_Fitter's fit in the real font (Nunito) at 390 and 1440 px as a check by eye in a
    browser, because the Measure_Stub's metric is not Nunito's.
13. WHEN `fitCard` runs in a test file that installs no Measure_Stub, so that no `document` exists, THE Card_Fitter SHALL
    return a `px` equal to `cardFontPx` for the card's kind at that width and at least one line; this test lives in
    tests/trailer/fitCardFallback.test.ts.

### Requirement 6: The shop, the looks and the decor

**User Story:** As a host, I want the shopping list to add up and to hold only real products, so that the budget can be
trusted.

#### Acceptance Criteria

1. WHEN `totalFor` is given a shop state built from a Sample_Layout with generated props, yard props, look, events and
   cues, THE Shop SHALL return a total equal, to the cent, to the sum of the cost of the lines `linesFor` returns.
2. WHEN `linesFor` returns a line, THE Shop SHALL set its `packs` to the quantity divided by the product's `qtyPer`
   rounded up, and its `cost` to `packs` times the product's price, to the cent.
3. THE Shop SHALL give every `CATALOG` row a unique `id`, a `url` that parses as an `https:` URL, a finite price above
   0, a whole `qtyPer` of at least 1 and a `checked` date that is a real calendar day written as YYYY-MM-DD.
4. WHEN a look in `LOOKS` is built on a Sample_Layout, THE Looks SHALL place only toys whose kind has a `CATALOG` row
   with `mapsTo` `prop:` followed by that kind, and only yard props of kind `pathlights` or `fogmachine` whose kind
   has a row with `mapsTo` `yard:` followed by that kind. A speaker, a drinks table or a food table is unpriced.
5. WHEN `linesFor` is given the result of a look, THE Shop SHALL return only lines whose product is a `CATALOG` row.
6. WHEN `planDecor` is given a Sample_Layout, a decor level and yard props that include food tables, THE Decor_Planner
   SHALL place every tombstone, hay bale and corn stook outside every circle `foodKeepOut` returns for those yard props.
7. WHEN `dressPlace` or `freeSpot` places a toy on the front or back yard of a Sample_Layout, THE Decor_Planner SHALL
   place it outside every circle `foodKeepOut` returns for the yard props given.

### Requirement 7: The contest, Jack's reply checker and the flow insight

**User Story:** As a host, I want the vote count, the co-host's actions and the advice buttons to follow their rules
whatever comes in, so that nothing unlisted ever reaches a button.

#### Acceptance Criteria

1. WHEN `standings` is given generated entries and votes, THE Contest SHALL return one standing per entry, order them
   by votes, most first, with ties in entry order, and give the first standing the largest vote count.
2. WHEN `standings` is given votes, THE Contest SHALL count a vote only for the entry whose `id` matches its `entryId`.
3. WHEN `vote` is called any number of times from one device against an in-memory PartyDb, THE Contest SHALL hold
   exactly one contest vote for that device, naming the entry of its latest call.
4. WHEN `vote` is called from different devices, THE Contest SHALL hold one contest vote per device.
5. WHEN `currentLeader` runs with the crown on and at least one vote cast, THE Contest SHALL return the name of an entry
   that has the most votes; with no vote cast or with the crown off, THE Contest SHALL return null.
6. WHEN `parseReply` is given any JSON value and a fixed invented set of inputs, THE Cohost_Checker SHALL return without
   throwing, and the result SHALL be null or a reply whose `say` is plain text of at most 60 words.
7. WHEN `parseReply` returns a reply with an action, THE Cohost_Checker SHALL return an action whose `id` is one of
   `fix`, `add-bar`, `add-food`, `add-speaker`, `apply-look` or `add-events`, with `apply-look` naming a look in `LOOKS`
   and every `add-events` preset a key of `EVENT_PRESETS`.
8. WHEN the raw action's `id` is none of those six and the raw `say` offers nothing to do, THE Cohost_Checker SHALL
   return a reply whose `action` is null.
9. WHEN `cleanSay` is given any value, THE Cohost_Checker SHALL return a string with no `<` tag, no markdown emphasis
   and at most 60 words.
10. WHEN `analyze` is given a World built on a Sample_Layout and stepped for a generated number of minutes, THE Insight
    SHALL return a `kind` of `jam`, `loud` or `dark`, a `severity` from 0 to 1, and an `action.id` that is null or one of
    the nine `InsightActionId` values.
11. WHEN the Insight returns an `action.id` that is not null, THE Insight SHALL include the field that id needs: `spot`
    for `pathlights`, `move` for `move-speaker`, `room` for `cozy-room`.
12. WHEN `analyze` is given no World, THE Insight SHALL return a result with severity 0 and a null `action.id`.

### Requirement 8: Tests that can fail

**User Story:** As a reviewer, I want proof that each test area catches a real change, and a record of every bug the
tests found, so that a green run means something.

#### Acceptance Criteria

1. WHEN a Test_Area is complete, THE Test_Suite SHALL have one recorded Mutation_Check for it.
2. THE Gates_Doc SHALL hold a mutation table with one row per Test_Area: the source file and line changed, the change
   made, the title of the test that failed, and the output line that shows the failure.
3. WHEN a Mutation_Check ends, THE working tree SHALL hold no change to any file under `src/`, shown by an empty
   `git diff -- src` in the row's evidence.
4. IF a Property_Test fails on unmodified code, THEN THE Gates_Doc SHALL record the test title, the fast-check seed and
   the shrunk counterexample, under a heading for bugs the tests found.
5. WHEN a failing Property_Test is judged to have found a bug in app code, THE fix SHALL land in its own commit that
   changes only that bug, with the seed in its message.
6. IF a failing Property_Test is judged to hold a wrong expectation rather than a bug, THEN THE test SHALL be corrected
   and THE Gates_Doc SHALL record why.
7. WHEN any commit on the lane is made after the first test lands, THE commit SHALL leave `npm test` passing.

### Requirement 9: CI

**User Story:** As a reviewer, I want a workflow that runs the gates on every push and pull request, so that a green
badge means the repository passes.

#### Acceptance Criteria

1. THE CI_Workflow SHALL run on `push` and on `pull_request`.
2. THE CI_Workflow SHALL read its Node version from `.nvmrc` through `node-version-file`, and `.nvmrc` SHALL contain 22.
   `.nvmrc` is chosen over an `engines` field because `package.json` has none, the README says "Node 22 or newer", and
   `scripts/check-agent-files.mjs` uses `fs.globSync`, which needs Node 22.
3. THE CI_Workflow SHALL install with `npm ci` and cache the npm download cache through the setup-node action.
4. THE CI_Workflow SHALL run, in this order: `npm run build`, `npm run lint`, `npm run unused`, `npm test`,
   `node scripts/sim-props.mjs`.
5. THE CI_Workflow SHALL grant the workflow's token read access to repository contents only.
6. WHEN `actionlint` runs on the CI_Workflow, THE CI_Workflow SHALL produce zero errors.
7. WHEN the CI_Workflow runs on a fresh clone with no `.env.local`, no docs/local folder and no `.claude` folder, THE
   CI_Workflow SHALL pass every step.
8. THE README SHALL carry, under its title, the status badge for the CI_Workflow of the repository
   github.com/thomasnguyen/partysim, linked to the workflow's page.
9. IF the CI_Workflow has not run on GitHub when the lane is reported, THEN THE lane's report SHALL say that the workflow
   was checked with `actionlint` only.
10. THE README's "Run it locally" section SHALL state the same Node major version as `.nvmrc`.

### Requirement 10: One command for every gate

**User Story:** As a builder, I want one command that runs what CI runs, so that I find out before pushing.

#### Acceptance Criteria

1. THE `package.json` SHALL define a script named `gates`.
2. WHEN `npm run gates` runs, THE Gates_Script SHALL run `npm run build`, `npm run lint`, `npm run unused`, `npm test`
   and `node scripts/sim-props.mjs`, in that order and no others.
3. IF a command in the Gates_Script fails, THEN THE Gates_Script SHALL stop, run no later command, name the failed
   gate and exit with that command's non-zero status.
4. WHEN every command passes, THE Gates_Script SHALL print one line per gate with its elapsed seconds and exit 0.
5. THE Gates_Script and the CI_Workflow SHALL list the same commands in the same order, and THE Gates_Doc SHALL name
   that order.

### Requirement 11: Hooks that run the tests

**User Story:** As the owner, I want the tests to run on their own at the points where a change finishes, without
spending credits, so that a broken step is caught before the next one starts.

#### Acceptance Criteria

1. THE Gate_Hooks SHALL use the action type `command`, so that running them costs no credits.
2. WHEN a spec task finishes (`PostTaskExec`), THE Gate_Hooks SHALL run `npm test`.
3. WHEN the agent stops (`Stop`), THE Gate_Hooks SHALL run `npm test`.
4. IF `npm test` fails inside a Gate_Hooks command, THEN THE command SHALL exit with a non-zero status and print the
   failing test titles and the fast-check seed.
5. WHERE the median of five timed runs of the on-save command on the owner's laptop is 10 seconds or less, THE Gate_Hooks
   SHALL run the tests related to the saved file when a `.ts` or `.tsx` file under `src/` or tests/ is saved
   (`PostFileSave`).
6. IF that median is more than 10 seconds, THEN THE Gate_Hooks SHALL include no on-save test hook and THE Gates_Doc SHALL
   record the five timings and the decision.
7. WHEN `node scripts/check-agent-files.mjs` runs after the Gate_Hooks are added, THE script SHALL report no problem.

### Requirement 12: The gates, written down

**User Story:** As a reviewer, I want one page that lists every gate in order with what it checks and where it lives, so
that I can verify each step without reading the repository.

#### Acceptance Criteria

1. THE Gates_Doc SHALL list these gates in this order: the spec trace, lint on save, the build after each task, the
   tests, the sim property check, the Grim Reaper reviewer's before-and-after picture review, CI.
2. THE Gates_Doc SHALL give, for each gate, what it checks, when it runs and the file that implements it:
   `scripts/spec-trace.mjs`, `.kiro/hooks/lint-on-save.json`, `.kiro/hooks/finish-check.json`, the Test_Suite with its
   Gate_Hooks, `scripts/sim-props.mjs`, `.kiro/agents/reviewer.json`, and the CI_Workflow.
3. WHEN `scripts/check-agent-files.mjs` runs, every file path the Gates_Doc names in backticks SHALL exist.
4. THE Gates_Doc SHALL list what the Test_Suite does not check and is verified by looking: the Views, the trailer's card
   fit at 390 and 1440 px in the real font (Nunito), motion, audio and the 3D scene.
5. THE Gates_Doc SHALL hold the measured suite time (criterion 2.5), the mutation table (criterion 8.2), the bugs the
   tests found (criterion 8.4) and the on-save hook decision (criterion 11.5 or 11.6).
6. THE `ARCHITECTURE.md` SHALL contain a "Gates" section of at most five lines that points to the Gates_Doc.

### Requirement 13: The rules change

**User Story:** As a future agent, I want current guidance to say what is tested and what is looked at, so that I do
not follow a rule that is gone.

#### Acceptance Criteria

1. THE Rules_Text SHALL state three things in each file's own words: the Pure_Layers are tested with `npm test`, the
   Views are verified by looking at screenshots and recordings, and `npm run gates` must pass before a step is done.
2. THE Rules_Text SHALL consist of `AGENTS.md`, `.kiro/steering/tech.md`, `.kiro/steering/verify.md`,
   `.kiro/steering/convex.md`, `.kiro/steering/lanes.md`, `.kiro/steering/structure.md`, `.kiro/skills/sim/SKILL.md`,
   `docs/kiroween/kiro-crew.md` and every other current guidance file that a search for "no tests", "No test framework",
   "no unit tests" or "rule against unit tests" finds outside the historical documents named in the introduction.
3. THE Lead SHALL replace the old rule in the hack-mode and spec skill files (each a SKILL.md) under `.claude/skills` by
   hand, outside the Repository, with the same replacement the Rules_Text carries; Kiro SHALL NOT edit, build or commit
   those files, and THE lane's report SHALL name them as the Lead's to edit.
4. THE `.kiro/steering/tech.md` stack table SHALL list Vitest and fast-check, and its commands list SHALL include
   `npm test` and `npm run gates`.
5. THE `.kiro/steering/structure.md` tree SHALL show tests/ and say that it mirrors the Pure_Layers.
6. THE `.kiro/steering/convex.md` SHALL keep its rule against `convex-test` and say that the Test_Suite never imports
   from `convex/`.
7. WHEN a search for the old wording runs over the Rules_Text after the change, THE search SHALL find no sentence that
   says the project has no tests or no test framework.
8. THE older specs' `design.md` and `tasks.md` files, `docs/SPEC.md` and everything in `.kiro/roadmap/` SHALL stay as
   they are.

### Requirement 14: Honest numbers

**User Story:** As a judge, I want the README's counts to come from the test run, so that I can trust the claim.

#### Acceptance Criteria

1. THE README's Kiro section SHALL state the number of test files, tests, properties and gates.
2. THE README SHALL take the test-file and test counts from the Test_Runner's JSON report, the property count from the
   tests whose title starts with "property:", and the gate count from the rows of the Gates_Doc.
3. THE README SHALL say that the tests were added in the hackathon's last week.
4. THE README SHALL stop saying that the project has no property-testing library, and SHALL name fast-check and the
   `scripts/sim-props.mjs` check as separate gates.
5. THE README SHALL recompute every other count in that section that this spec makes untrue (specs and hooks).
6. WHEN the README's counts are written, THE lane SHALL save the JSON report they came from under
   `docs/local/evidence/quality-gates/` and cite that path in its report.

### Requirement 15: The app stays as it is

**User Story:** As the owner, I want the quality work to change how the code is checked and not how the app behaves, so
that a week of testing cannot break the demo.

#### Acceptance Criteria

1. THE Hauntplan SHALL behave as it did before this spec, except for a bug fix that Requirement 8 allows.
2. WHEN a task of this spec is finished, THE Repository SHALL pass `npm run check` with zero warnings and `npm run unused`
   with nothing new.
3. WHEN the last task of this spec is finished, THE Repository SHALL pass `npm run gates`.
4. THE lane SHALL finish with a report of ten lines or fewer that names the test count, the properties, any bug found,
   the evidence path and what was not verified.

### Requirement 16: Test areas that merge without conflict

**User Story:** As the Lead, I want the trailer, shop, contest, cohost and insight test areas to be built in parallel
lanes cut from this lane, so that merging them back needs no conflict resolution.

#### Acceptance Criteria

1. WHEN the Shared_Helpers are in place and the layout, simulation, editor and compile-fix tasks are done, THE lane SHALL
   cut the parallel lanes for the Test_Areas tests/trailer/, tests/shop/, tests/party/ (the contest), tests/cohost/ and
   tests/insight/ from that commit.
2. THE Test_Suite SHALL keep the generators and fixtures of each of those five Test_Areas in that Test_Area's own folder.
3. WHILE a parallel lane builds one of those five Test_Areas, THE lane SHALL leave every file in tests/shared/ unchanged.
4. WHILE a parallel lane builds one of those five Test_Areas, THE lane SHALL add and change test files only under that
   Test_Area's folder, and no test file of that Test_Area SHALL import from another Test_Area's folder.
5. IF a parallel lane needs a Shared_Helpers change, THEN THE lane SHALL put the helper in its own Test_Area folder
   instead, and report the need to the Lead.
6. WHEN a test file is added under a Test_Area folder, THE Vitest configuration and `knip.json` SHALL pick it up by
   pattern, with no edit to either file.
7. WHEN the parallel lanes are merged back into this lane, THE `git diff` of tests/shared/ between the commit they were
   cut from and the merge result SHALL be empty, and `npm test` SHALL pass.
