# Design Document

## Overview

Seven pure layers get real tests; everything else keeps the old rule. The design has three moving parts:

1. **A new tests/ tree**, one subfolder per Pure_Layer, type-checked by its own tsconfig project and run by Vitest in
   the Node environment. It never joins the Vite bundle and knip and oxlint both learn to see it.
2. **A Shared_Config module** that fixes fast-check's seed and sizes `numRuns` so the whole suite stays under 60
   seconds, and a thin assertion wrapper that prints a seed, a path, a counterexample and a repeatable command on
   failure.
3. **A gates pipeline**: one script that runs build, lint, unused, test and the sim property check in order, a CI
   workflow that runs the same five steps, and two Kiro hooks (`PostTaskExec`, `Stop`) that run `npm test` for free.
   docs/GATES.md writes the whole thing down in the order a reviewer would check it.

Nothing in `src/` changes except the bugs Requirement 8 allows: `compilePlan`/`validateLayout` disagreeing on
`lanterncourt`, `buildCards`'s whitespace-only `to`, and possibly `fitCard`'s 0.98 safety factor letting a line
reach about 0.8776 of the viewport width. All three are called out in the requirements Introduction and are expected
to be caught by the properties below on their first run. The Views stay exactly as they are: `src/scene/`,
`src/ui/` and every `.tsx` file are still verified by looking, and docs/GATES.md says so in its own words. A fourth
part, the parallel-lane cut (Requirement 16), changes no code. It fixes which test files each lane may touch.

## Architecture

```
devDependencies: vitest, fast-check
      │
      ▼
tsconfig.json (solution file)
  references: tsconfig.app.json, tsconfig.node.json, tsconfig.test.json (new)
                                                              │
                                                              ▼
                                            tests/<area>/*.test.ts  ◀── imports only Pure_Layers
                                              tests/shared/fcConfig.ts   (seed, numRuns, assertProperty)  ─┐ frozen after the
                                              tests/shared/arbitraries.ts (invented names, generated edits) ─┘ shared helpers task
                                              tests/<area>/arbitraries.ts (trailer, shop, party, cohost, insight: each area's own)
                                              tests/party/fixtures.ts    (in-memory PartyDb, no localStorage)
                                                              │
                                                 vitest.config.ts (new, environment: 'node', include: tests/**/*.test.ts)
                                                              │
                                              `npm test` = `vitest run` ───▶ pass/fail, test titles, property failures print seed + repro

knip.json           +tests/**/*.ts to "project", +tests/**/*.test.ts to "entry"
.oxlintrc.json       +override for tests/** (no-restricted-imports: only Pure_Layers)
package.json         +"test": "vitest run", +"lint" covers tests, +"gates" script
scripts/gates.mjs (new)   runs build, lint, unused, test, sim-props.mjs in order, timed, stops on first failure
.github/workflows/ci.yml (new)  push + pull_request; node-version-file: .nvmrc; npm ci; the same five steps
.nvmrc (new, contains 22)
.kiro/hooks/finish-check.json   +Stop hook running `npm test`; +PostTaskExec hook running `npm test`
docs/GATES.md (new)   every gate, in order, what it checks, where it lives; the mutation table; bugs found; timings
ARCHITECTURE.md       +"Gates" section (≤5 lines) pointing at docs/GATES.md
```

Every arrow above is new wiring around the existing Pure_Layers; no arrow reaches into `src/scene/`, `src/ui/`,
`convex/` or any `.tsx` file.

### Parallel lanes (Requirement 16)

The suite is built in one lane up to a cut point, then five Test_Areas are built in parallel lanes and merged back.

- **The cut point.** The commit where the Shared_Helpers task and the layout, sim, editor and compile-fix tasks are
  all done and committed. The Lead cuts the trailer, shop, party (the contest), cohost and insight lanes from that
  commit, and records its hash in the lane's report.
- **The frozen folder.** From the cut point, tests/shared/ holds exactly two files, fcConfig.ts and arbitraries.ts,
  and no lane changes either. Everything the five areas generate lives in their own folder: the Name_Generator and
  the Measure_Stub installer in tests/trailer/, the ShopState generator in tests/shop/, contest generators and the
  in-memory PartyDb in tests/party/, raw-reply generators in tests/cohost/, any stepped-World helper in tests/insight/.
- **What a lane may touch.** Test files and helpers under its own Test_Area folder, plus a `src/` bug fix that
  Requirement 8 allows, in its own commit, in the one source file the bug is in. No lane edits `package.json`,
  `package-lock.json`, vitest.config.ts, `knip.json`, `.oxlintrc.json`, tsconfig files or docs/GATES.md. A lane that
  needs a helper the Shared_Helpers lack writes it in its own folder and reports the need to the Lead
  (Requirement 16.5). A lane records its mutation row and any bug found in its report instead of docs/GATES.md, and
  the Lead copies them into docs/GATES.md after the merge. (This is the design's reading of Requirements 8.2 and
  16.4. Without it, five lanes would all edit the same table and the merge would conflict.)
- **How new files are picked up.** vitest.config.ts includes `tests/**/*.test.ts`, `knip.json` lists
  `tests/**/*.test.ts` as an entry and `tests/**/*.ts` as a project file, tsconfig.test.json includes `tests`, and
  the lint overrides match `tests/<area>/**`. A new file in an area edits none of them (Requirement 16.6). The area
  import rule in the lint override (Component 5) makes a cross-area import a lint error in that lane.
- **The merge check.** After the Lead merges the five lanes back, `git diff --exit-code <cut commit> HEAD -- tests/shared`
  prints nothing and exits 0 (Requirement 16.7), and `npm test` passes. The lanes touch disjoint folders and disjoint
  `src/` files, so the merges need no conflict resolution.

## Components and Interfaces

### 1. The tests/ tree and its tsconfig project

Layout (mirrors `src/`, per Test_Area):

```
tests/shared/fcConfig.ts        FC_SEED, FC_RUNS, assertProperty(name, property, opts?)   (frozen after the Shared_Helpers task)
tests/shared/arbitraries.ts     invented-name and invented-plan-edit generators            (frozen after the Shared_Helpers task)
tests/sim/clock.test.ts         formatClock
tests/sim/astar.test.ts         makePathFinder / findPath
tests/sim/world.test.ts         createWorld, step (replay, reachable cells, guest cap)
tests/layout/arrange.test.ts    doorKey, isInteriorDoor, arrange, siteNav
tests/layout/validate.test.ts   validateLayout
tests/editor/compile.test.ts    compilePlan, planFromLayout
tests/editor/ops.test.ts        the Plan_Ops functions
tests/editor/editorStore.test.ts  useEditor (commit, undo, redo)
tests/editor/readDraft.test.ts  draftFromRead (its RawPlanRead and Pixels generators live in the file or beside it in tests/editor/)
tests/trailer/arbitraries.ts    the Name_Generator and the buildCards inputs (date, start minute, events, to)
tests/trailer/measureStub.ts    the Measure_Stub's installer, imported only by fitCard.test.ts
tests/trailer/timeline.test.ts  buildCards, TRAILER_TOTAL
tests/trailer/fitCard.test.ts   fitCard under the Measure_Stub (installed at the top of this file only)
tests/trailer/fitCardFallback.test.ts  fitCard with no document (no stub in this file)
tests/shop/arbitraries.ts       the generated ShopState (props, yard props, look, events, cues over a Sample_Layout)
tests/shop/catalog.test.ts      totalFor, linesFor, CATALOG
tests/shop/looks.test.ts        LOOKS, planDecor, dressPlace, freeSpot, foodKeepOut
tests/party/arbitraries.ts      contest entries, votes, devices, crown setting
tests/party/fixtures.ts         makeMemoryDb(): an in-memory PartyDb, no localStorage, no browser global
tests/party/contest.test.ts     standings, vote, currentLeader
tests/cohost/arbitraries.ts     JSON values and raw replies for parseReply and cleanSay
tests/cohost/validate.test.ts   parseReply, cleanSay
tests/insight/arbitraries.ts    a stepped World for analyze, if the test needs more than createWorld and step
tests/insight/analyze.test.ts   analyze
```

Only tests/shared/ is shared between Test_Areas, and it holds only what the first five tasks (layout, sim, editor,
compile) and the fast-check configuration need. A generator that one Test_Area uses lives in that Test_Area's folder
(Requirement 16.2). The ShopState generator therefore sits in tests/shop/, not in tests/shared/arbitraries.ts, and
the Name_Generator in tests/trailer/. The two files in tests/shared/ are the Shared_Helpers; see "Parallel lanes"
below for what that means for who may edit them.

A new project tsconfig, tsconfig.test.json, sits beside `tsconfig.app.json` and `tsconfig.node.json`:

```jsonc
{
  "compilerOptions": {
    "tsBuildInfoFile": "./node_modules/.tmp/tsconfig.test.tsbuildinfo",
    "target": "es2023",
    "lib": ["ES2023", "DOM"],
    "module": "esnext",
    "moduleResolution": "bundler",
    "types": ["node", "vite/client"],
    "skipLibCheck": true,
    "allowImportingTsExtensions": true,
    "verbatimModuleSyntax": true,
    "moduleDetection": "force",
    "noEmit": true,
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "erasableSyntaxOnly": true,
    "noFallthroughCasesInSwitch": true
  },
  "include": ["tests"]
}
```

Two things make this project self-contained rather than a project reference onto `tsconfig.app.json` (which would
need `composite: true` on a project that also sets `noEmit: true`, a needless complication). The `"DOM"` lib is for
types only. `src/trailer/timeline.ts` names `CanvasRenderingContext2D` and reads `document`, and `src/party/db.ts`
reads `localStorage`, so `tsc -b` fails the test project without it. The tests still run in Node, and the Measure_Stub
below is the only thing in tests/ that supplies a `document` at run time:

- `"include": ["tests"]` only, but the pure modules tests import (`src/layout/`, `src/sim/`, `src/editor/`'s non-`.tsx`
  files, `src/shop/`'s non-`.tsx` files, `src/party/`, `src/insight/`, `src/cohost/`, `src/trailer/timeline.ts`) are
  reached transitively and type-checked under *this* project's compiler options when `tsc -b` builds it — a separate,
  valid pass from the one `tsconfig.app.json` runs for the same files. The two passes disagreeing is not possible here
  because none of those modules use JSX, and reading `src/party/db.ts` (reached transitively through
  `src/party/contest.ts`, which tests/party/contest.test.ts imports) is exactly why "vite/client" is in `types`:
  without it, `import.meta.env.VITE_CONVEX_URL` in `db.ts` has no `.env` to read and `tsc -b` fails the test project
  even though the file is fine under `tsconfig.app.json`.
- `tsconfig.json` (the solution file) gains a third entry in `"references"`: { "path": "./tsconfig.test.json" },
  beside `tsconfig.app.json` and `tsconfig.node.json`. `tsc -b` then builds all three; Requirement 1.4 ("type-check
  every file in tests/ without emitting output") is `noEmit: true` on this project, same as the other two.

Requirement 1.5 ("the bundle contains no module from tests/") needs no new rule: `vite build` only ever follows the
import graph from `index.html` → `src/main.tsx`, and nothing under `src/` imports tests/. The design keeps that
true by construction (tests import `src/`, never the other way), and `node scripts/check-agent-files.mjs`'s existing
path-citation check plus a one-line `grep -rl 'from .*tests/' dist/` in docs/GATES.md's evidence is the proof once
the suite exists.

### 2. vitest.config.ts (new)

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node', // Pure_Layers only; no browser global, except the one file that installs the Measure_Stub itself (4a)
    include: ['tests/**/*.test.ts'], // a pattern, so a new test file in any area is found with no edit here (Requirement 16.6)
    globals: false, // every test file imports describe/it/expect explicitly
    reporters: ['default'],
    testTimeout: 10_000, // the sim-stepping properties run many iterations of a 200-minute replay
  },
})
```

`npm test` is `vitest run` (Requirement 1.2): one run, Node environment, non-zero exit on any failure. The JSON
report Requirement 14.2 needs for the README's counts is not part of this hot path — it is generated once, by hand,
when the counts are written, with `npx vitest run --reporter=json --outputFile=docs/local/evidence/quality-gates/vitest-report.json`
(the output path is gitignored evidence, per Requirement 14.6). CI and the gates script both call the plain
`npm test`, which stays fast.

### 3. tests/shared/fcConfig.ts — the Shared_Config module

```ts
import * as fc from 'fast-check'

/** read once; `FC_SEED` lets a CI run or a bug report pin the exact cases a laptop saw */
export const FC_SEED = process.env.FC_SEED ? Number(process.env.FC_SEED) : 1_803_031_031 // this spec's date, as a seed

/** the default iteration count for a cheap, pure-function property; sim-stepping properties override it down (see below) */
export const FC_RUNS = process.env.FC_RUNS ? Number(process.env.FC_RUNS) : 120

/**
 * Runs `property` with the shared seed, printing a seed, the failing path, the shrunk counterexample (fast-check's
 * own failure message already carries these) and, appended to it, the exact command that replays the same cases on
 * another machine. `numRuns` defaults to FC_RUNS; a handful of sim-stepping properties pass a smaller one so the
 * whole suite stays under its 60 s budget (documented per property in docs/GATES.md once measured).
 */
export function assertProperty(title: string, property: fc.IProperty<unknown>, numRuns = FC_RUNS): void {
  try {
    fc.assert(property, { seed: FC_SEED, numRuns, endOnFailure: true })
  } catch (e) {
    const repro = `FC_SEED=${FC_SEED} npx vitest run -t ${JSON.stringify(title)}`
    throw new Error(`${(e as Error).message}\nRepro: ${repro}`, { cause: e })
  }
}
```

Every property test's title starts with `"property: "` followed by the function under test's name (Requirement 2.6),
e.g. `'property: formatClock round-trips a minute of day'`, and calls `assertProperty(title, fc.property(...))` so a
failure always carries its seed and a one-line repro command (Requirement 2.3), on top of fast-check's own shrunk
counterexample and failing path.

### 4. tests/party/fixtures.ts — an in-memory `PartyDb`

Requirement 7.3/7.4 ask for `vote` "against an in-memory PartyDb"; the real adapter (`src/party/db.ts`'s
`createLocalDb`) reads and writes `localStorage`, which does not exist in Node. `makeMemoryDb()` implements the same
`PartyDb` interface (imported with `import type`) over a plain array per collection and a `Map` for `pref`/`me`, so
`src/party/contest.ts`'s functions run unmodified against it. `partyDb`, the real singleton, is never imported by a
test (Requirement 1.10's "no network, no docs/local, no .env.local" holds trivially because the suite never reaches
the code path that reads `import.meta.env.VITE_CONVEX_URL` at runtime, only at type-check time, where vite/client
types make it resolve).

### 4a. The Measure_Stub: running `fitCard` in Node

`fitCard` (`src/trailer/timeline.ts`) gets its canvas from a module-level `measurer()`. It returns null when
`typeof document === 'undefined'`, otherwise it calls `document.createElement('canvas').getContext('2d')` once and
caches the result in a module variable (`measureCtx`). A test file that puts a minimal `document` on `globalThis`
before its first `fitCard` call therefore runs the real measured branch of `fitCard` in Node, with no source change.
`measurer()` is only called from inside `fitCard`, so importing `src/trailer/timeline.ts` does not read `document`.
The stub can be installed anywhere at the top of the test file, before any test body runs.

The stub, in tests/trailer/measureStub.ts (a helper the fitCard test file imports and calls at its top):

```ts
const K = 0.62 // advance per character as a fraction of px; wide enough to force shrinking and hyphenation on long names

export function installMeasureStub(): void {
  const ctx = {
    font: '',
    letterSpacing: '0px',
    measureText(s: string) {
      const px = Number(/(\d+(?:\.\d+)?)px/.exec(this.font)?.[1] ?? 0) // the first pixel size in `font`
      const spacing = parseFloat(this.letterSpacing) || 0 // the pixel value of `letterSpacing`
      return { width: s.length * px * K + s.length * spacing }
    },
  }
  const canvas = { getContext: (kind: string) => (kind === '2d' ? ctx : null) }
  Object.defineProperty(globalThis, 'document', {
    value: { createElement: (tag: string) => (tag === 'canvas' ? canvas : null) },
    configurable: true,
    writable: true,
  })
}
```

(It is a sketch of the shape, not the final code; the task writes it with the casts the strict test project needs.)
`measureText(s)` is `s.length * px * 0.62 + s.length * spacing`, which is exactly the Measure_Stub the requirements
define. Three facts keep it safe:

- **It never leaks.** Vitest runs each test file in its own isolated module graph and global scope, so the stub
  installed in tests/trailer/fitCard.test.ts is not seen by tests/trailer/fitCardFallback.test.ts, where `measurer()`
  must find no `document` (Requirement 5.11, 5.13). No test file calls the installer except fitCard.test.ts.
- **It must come before the first call.** `measurer()` caches the context from its first non-null answer, and a
  `fitCard` call made while no `document` exists takes the unmeasured fallback. The installer therefore runs at the top
  of tests/trailer/fitCard.test.ts, before any test body, so no call can run without it.
- **Its metric is not Nunito's.** A 0.62 advance with the tracking the card asks for is only a stand-in. The stub proves
  the fitting logic (shrink in steps, floor, hyphenate, keep every character) for any name; it says nothing about how the
  real font sets at 390 and 1440 px. That stays a by-eye check in a browser, recorded in docs/GATES.md (Requirement 5.12).

### 5. knip, oxlint and package.json

**knip.json** (existing file) gains two entries:

```jsonc
{
  "entry": ["scripts/*.mjs", "convex/*.ts", "tests/**/*.test.ts"],
  "project": ["src/**/*.{ts,tsx}", "convex/**/*.ts", "scripts/**/*.mjs", "tests/**/*.ts"]
}
```

Listing `tests/**/*.test.ts` as an entry tells knip these files are roots, not unused dead code (nothing imports a
test file); listing `tests/**/*.ts` in `project` means knip reads `vitest` and `fast-check` imports inside them and
stops reporting those two packages as unused dependencies (Requirement 1.6). Both are patterns, so a new test file
or helper in any Test_Area is found with no edit to `knip.json` (Requirement 16.6). An area helper such as
tests/shop/arbitraries.ts is reached from its test files, so knip sees it as used. It must export only what a test
imports, or knip reports the extra export.

**`.oxlintrc.json`** (existing file) gains one override, written the same way the `src/layout/**` and `src/sim/**`
entries already are, so Requirement 1.8 ("the Test_Suite imports only from the Pure_Layers") is a lint error, not a
convention someone has to remember:

```jsonc
{
  "files": ["tests/**"],
  "rules": {
    "no-restricted-imports": [
      "error",
      {
        "patterns": [
          {
            "group": ["**/state/*", "**/scene/*", "**/scene/**", "**/ui/*", "**/ui/**", "**/convex/*", "react", "react-dom", "three", "three/**", "@react-three/*", "zustand"],
            "message": "tests/ exercises the Pure_Layers only: no stores, scene, ui, Convex, React or three (see the quality-gates spec)."
          }
        ]
      }
    ]
  }
}
```

(tests/editor/editorStore.test.ts imports `src/editor/editorStore.ts`, which itself uses `zustand` internally —
allowed, because the rule only blocks a *direct* import inside a `tests/**` file, not what a Pure_Layer module it
imports does internally; the glossary already names `editorStore.ts` a Pure_Layer.)

The same file gets one more override per parallel Test_Area (trailer, shop, party, cohost, insight), written once in
the shared tooling task so that Requirement 16.4's "no test file imports from another Test_Area's folder" is also a
lint error. Each one matches `tests/<area>/**` and lists the base patterns above plus the other Test_Areas' folders
(for tests/shop/**: `**/tests/trailer/**`, `**/tests/party/**`, `**/tests/cohost/**`, `**/tests/insight/**` and the
relative forms `../trailer/**` and so on). The override repeats the base patterns because a later override replaces an
earlier one's option object for the files both match. It matches by folder pattern, so a new file in an area needs no
edit. Importing from tests/shared/ stays allowed for every area. The task that writes it proves it once by adding a
bad import to a scratch file, seeing `npm run lint` fail, and deleting the file.

**package.json** (existing file) gains:

```jsonc
{
  "scripts": {
    "test": "vitest run",
    "lint": "oxlint --type-aware --deny-warnings src scripts convex tests && node scripts/check-agent-files.mjs",
    "gates": "node scripts/gates.mjs"
  },
  "devDependencies": {
    "vitest": "^5.1.1",
    "fast-check": "^4.11.0"
  }
}
```

(`"lint"`'s only change is appending `tests` to the file list oxlint scans; everything else about it is unchanged.)

### 6. scripts/gates.mjs (new) — one command for every gate

```js
#!/usr/bin/env node
// Runs every gate CI runs, in the same order, timed, and stops at the first failure. node scripts/gates.mjs
import { execSync } from 'node:child_process'

const GATES = [
  ['build', 'npm run build'],
  ['lint', 'npm run lint'],
  ['unused', 'npm run unused'],
  ['test', 'npm test'],
  ['sim-props', 'node scripts/sim-props.mjs'],
]

for (const [name, cmd] of GATES) {
  const t0 = Date.now()
  try {
    execSync(cmd, { stdio: 'inherit' })
  } catch (e) {
    console.error(`\n✗ ${name} failed (${((Date.now() - t0) / 1000).toFixed(1)}s): ${cmd}`)
    process.exit(e.status ?? 1)
  }
  console.log(`✓ ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`)
}
```

This satisfies Requirement 10 in full: one `"gates"` script (10.1), the five commands in that order and no others
(10.2), stopping and naming the failed gate with that command's own exit status (10.3), one timed line per gate on a
clean run (10.4). The CI workflow below lists the identical five commands in the identical order as its own steps
(10.5) — as separate steps rather than one call to `npm run gates`, so a failure shows against the right step in the
GitHub Actions UI; scripts/gates.mjs's own list is the single source of truth both read from in review.

### 7. CI: .github/workflows/ci.yml (new) and `.nvmrc` (new)

`.nvmrc` holds `22` (Requirement 9.2's reasoning: no `engines` field in `package.json` to read instead, the README
already says "Node 22 or newer", and `scripts/check-agent-files.mjs` calls `fs.globSync`, which needs Node 22).

```yaml
name: CI
on: [push, pull_request]
permissions:
  contents: read
jobs:
  gates:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: npm
      - run: npm ci
      - run: npm run build
      - run: npm run lint
      - run: npm run unused
      - run: npm test
      - run: node scripts/sim-props.mjs
```

`actionlint` runs over this file by hand (or as a one-off CI job) before it is trusted; a fresh clone has no
`.env.local`, no docs/local and no `.claude` folder, and every step above tolerates that (`npm test`'s own fixtures
never touch any of the three). The README's title gains the workflow's status badge, linked to the workflow's page
on github.com/thomasnguyen/partysim, and its "Run it locally" section keeps saying "Node 22 or newer" — the same
major version `.nvmrc` names.

### 8. Kiro hooks: `.kiro/hooks/finish-check.json` (existing file, two new entries)

```jsonc
{
  "hooks": [
    // ...the four existing hooks, unchanged...
    {
      "name": "Tests when a spec task finishes",
      "description": "A finished spec task must leave the Pure_Layers' tests passing, same as the build.",
      "trigger": "PostTaskExec",
      "action": { "type": "command", "command": "npm test --silent" },
      "timeout": 90
    },
    {
      "name": "Tests when the agent stops",
      "description": "A turn does not end with the Pure_Layers' tests red.",
      "trigger": "Stop",
      "action": { "type": "command", "command": "npm test --silent" },
      "timeout": 90
    }
  ]
}
```

Both are `"type": "command"` (Requirement 11.1: no credits spent), and `npm test`'s own failure output already names
the failing titles and, for a property, the seed and repro line from `assertProperty` (Requirement 11.4) —  no extra
formatting needed in the hook itself. The commands have no pipe: `| tail -40` would hide `npm test`'s exit status behind
`tail`'s own, and Requirement 11.4 needs the non-zero exit.

The optional on-save hook (Requirement 11.5/11.6) is conditional on a measurement this design cannot fabricate: five
timed runs of `npx vitest related --run <changed file>` against the finished suite, on the owner's
laptop. That measurement is a task, not a design decision — if the median is 10 s or under, a new hook file (a
`PostFileSave` trigger matching `^(src|tests)/.*\.tsx?$`, running the command above) is added and the five timings
go in docs/GATES.md; if it is over 10 s, no such hook is added and docs/GATES.md records the five timings and that
decision instead. Either outcome keeps `node scripts/check-agent-files.mjs` clean (Requirement 11.7), since that
script only checks that hook JSON parses and that paths it names exist — true whichever way the measurement goes.

### 9. docs/GATES.md (new)

One page, in the order Requirement 12.1 names, each row naming what it checks, when it runs and the file that runs
it:

| # | Gate | Checks | Runs | File |
|---|---|---|---|---|
| 1 | Spec trace | Every task links a real criterion, every criterion has a task, every cited path exists | `PreTaskExec`, on spec file save, before a new request | `scripts/spec-trace.mjs` |
| 2 | Lint on save | oxlint, type-aware, zero warnings | `PostFileSave` on a saved `.ts`/`.tsx` under `src/` | `.kiro/hooks/lint-on-save.json` |
| 3 | Build after each task | `tsc -b && vite build` compiles | `PostTaskExec` | `.kiro/hooks/finish-check.json` |
| 4 | The Pure_Layers' tests | Every test in tests/ passes | `npm test`; `PostTaskExec` and `Stop` hooks; CI | the Test_Suite under tests/, `.kiro/hooks/finish-check.json` |
| 5 | The sim property check | Same-seed replay and accepted-door invariants, headless | `npm run gates`; CI; `Stop` | `scripts/sim-props.mjs` |
| 6 | The Grim Reaper's picture review | Before/after screenshots against the spec's acceptance lines | On a lane's review | `.kiro/agents/reviewer.json` |
| 7 | CI | All of the above, on a server, on every push and pull request | `push`, `pull_request` | the CI_Workflow |

The page also carries, as Requirement 12.4 and 12.5 ask: what stays a by-eye check (the Views, the trailer's card fit
at 390 and 1440 px in the real font per Requirement 5.12, motion, audio, the 3D scene); the measured wall-clock time of the last full
`npm test` run and its date (Requirement 2.5); a mutation table, one row per Test_Area — columns: the source file
and line changed, the change made, the title of the test that failed, the output line proving it, and
`git diff -- src` read empty once the change is reverted (Requirement 8.2, 8.3); and a "Bugs the tests found" section
recording, for each Property_Test that failed against unmodified code, its title, the fast-check seed and the shrunk
counterexample, with a line saying whether the fix landed in its own commit or the test's expectation was corrected
and why (Requirement 8.4–8.6). None of these rows can be written truthfully before the Test_Suite exists, so this
design fixes their *shape*; filling them in is a task, not a design decision.

### 10. `ARCHITECTURE.md`'s Gates section (new, ≤5 lines)

```markdown
## Gates

Every check a reviewer can re-run, in order, with the file that implements it: docs/GATES.md. `npm run gates` runs
what CI runs. The Pure_Layers (`layout/`, `sim/`, `editor/`'s non-`.tsx` files, `shop/`'s non-`.tsx` files, `party/`,
`insight/`, `cohost/`, `trailer/timeline.ts`) are tested; the Views stay verified by looking.
```

### 11. The rules text that changes

Each file keeps its own voice but drops the "no tests" claim and states the three facts Requirement 13.1 asks for.
None of the edits touch `.kiro/specs/invite-title-cards`, another spec's `design.md`/`tasks.md`, `docs/SPEC.md` or
`.kiro/roadmap/` (Requirement 13.8).

| File | What changes |
|---|---|
| `AGENTS.md` | "No tests" bullet becomes: the Pure_Layers are tested (`npm test`), the Views stay verified by looking, `npm run gates` must pass before a step is done |
| `.kiro/steering/tech.md` | drops "No test framework is installed and none is wanted"; the stack table gains a Test row (`vitest`, `fast-check`); the commands list gains `npm test` and `npm run gates` |
| `.kiro/steering/verify.md` | drops "No unit tests here"; states the Views are still verified this way, and names tests/ as the Pure_Layers' side of it |
| `.kiro/steering/convex.md` | keeps its rule against `convex-test` unchanged, adds that the Test_Suite never imports from `convex/` |
| `.kiro/steering/lanes.md` | "Done means evidence" gains `npm run gates` beside `npm run check` |
| `.kiro/steering/structure.md` | the tree gains a tests/ line saying it mirrors the Pure_Layers |
| `.kiro/skills/sim/SKILL.md` | its "verify by looking" bullet gains: the sim's own tests cover the replay and the cap |
| `docs/kiroween/kiro-crew.md` | its "no tests" wording (Bot table or notes) is corrected the same way |

Kiro's list ends here. It leaves out the hack-mode and spec skill files (`.claude/skills/hack-mode/SKILL.md` and
`.claude/skills/spec/SKILL.md`). Both sit outside the Repository, reached through a symlink to the main checkout, and
neither is tracked. The Lead replaces the old rule in both by hand, with the same replacement the table above carries
(Requirement 13.3). Kiro does not edit, build or commit them, and the lane's report names both as the Lead's to edit.

A plain-text search for "no tests", "no test framework", "no unit tests" and "rule against unit tests" over Kiro's
list, run after the edit, finds nothing (Requirement 13.7). The Lead runs the same search over the two skill files
after editing them. `docs/SPEC.md`'s "No tests: we judge by looking" is a
historical brainstorm document named in the Introduction's out-of-scope list and is left exactly as it is.

### 12. README's honest numbers

The Kiro section's "Specs", "Hooks" and "Powers" row counts are recomputed (Requirement 14.5: this spec adds one spec
and up to two hook entries). A new row states the test-file count and test count (from
`vitest run --reporter=json`'s `testResults.length` and `numTotalTests`), the property count (tests whose title
starts with `"property: "`, grepped from the same JSON or the source files) and the gate count (the rows of
docs/GATES.md). The sentence naming fast-check and `scripts/sim-props.mjs` as the two property-checking mechanisms
replaces today's "there is no property-testing library" line, and a new sentence says the tests were added in the
hackathon's last week. The JSON report these counts come from is saved under
docs/local/evidence/quality-gates/vitest-report.json and that path is cited in the lane's report (Requirement 14.6).

## Data Models

Nothing in `src/`'s data model changes. The new shapes are all tooling:

| File | Shape | Purpose |
|---|---|---|
| tsconfig.test.json | TS project config, `noEmit: true`, `include: ["tests"]` | lets `tsc -b` type-check tests/ (Req 1.4) without emitting or joining the bundle |
| vitest.config.ts | `defineConfig({ test: { environment: 'node', include: [...] } })` | one Node-environment run, `npm test` = `vitest run` |
| tests/shared/fcConfig.ts | `FC_SEED: number`, `FC_RUNS: number`, `assertProperty(title, property, numRuns?)` | every Property_Test's seed, run count and failure message |
| tests/party/fixtures.ts | `makeMemoryDb(): PartyDb` | an in-memory `PartyDb` (type imported from `src/party/db.ts`), no `localStorage` |
| tests/shared/arbitraries.ts | `fc.Arbitrary` values: invented guest names (from `src/sim/names.ts`'s `INVENTED_NAMES`) and generated `Plan_Ops` edit sequences | the only generators shared between Test_Areas; frozen after the Shared_Helpers task, so every area builds fixtures the same invented way (Req 1.9, 16.3) |
| tests/AREA/arbitraries.ts | `fc.Arbitrary` values for one Test_Area: the Name_Generator (trailer), `ShopState` (shop), contest entries and votes (party), raw replies (cohost) | generators one area uses stay in that area's folder (Req 16.2) |
| tests/trailer/measureStub.ts | `installMeasureStub(): void` | puts a minimal `document` on `globalThis` for tests/trailer/fitCard.test.ts only |
| docs/GATES.md | the table in Component 9, a mutation table, a bugs-found section, a measured-time line | the one page a reviewer reads |

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system —
essentially, a formal statement about what the system should do. Properties serve as the bridge between
human-readable specifications and machine-verifiable correctness guarantees.*

Two of the properties below are expected to **fail on unmodified code**, per the requirements Introduction's
findings: the compile-then-validate property (`compilePlan`/`validateLayout` disagree on `lanterncourt`) and the
name-card property (`buildCards` wrongly gives a whitespace-only `to` a name card), numbered 12 and 20 below. A third,
the measured fit in Property 21, **may** fail on its first run, because `fitCard` accepts a line when its width times
0.98 is at most 0.86 of the viewport width. That lets a line up to about 0.8776 of the viewport width through, and the
property asserts 0.86 on the raw width.
Requirement 8 governs what happens next for each: a fix in its own commit naming the seed, or a corrected test with
the reason recorded in docs/GATES.md.

### Property 1: Same seed replays the same night

*For any* Sample_Layout, seed, target and the default events, stepping a `createWorld` World a generated number of
times and reading its Fingerprint at minutes 60, 120 and 200, then rebuilding a fresh World with the same inputs and
stepping it the same number of times, gives an equal Fingerprint both times.

**Validates: Requirements 3.1**

### Property 2: Guests never leave reachable ground

*For any* Sample_Layout, seed and target, with no Arrangement or with one Accepted_Door shut, every live guest stays,
at every step, on a cell that is in bounds, free in the World's grid and reachable in that layout's `siteNav`.

**Validates: Requirements 3.2, 3.4**

### Property 3: An accepted shut door is a wall

*For any* Sample_Layout and any Interior_Door of it that `cutOff` accepts as an Accepted_Door, shutting it with
`arrange` makes the opening's own cell blocked in the arranged layout's `siteNav` grid.

**Validates: Requirements 3.3**

### Property 4: The guest count never passes its cap

*For any* target from 0 to beyond `MAX_GUESTS`, stepping a World with no cue and no gatecrasher keeps `guests.count`
at or below the smaller of the target and `MAX_GUESTS` after every step.

**Validates: Requirements 3.6**

### Property 5: The clock round-trips a minute of day

*For any* integer minute of the day from 0 to 1439, `formatClock` returns text of the form "H:MM am" or "H:MM pm"
with H from 1 to 12, and parsing that text back (its hour, minute and am/pm) gives the same minute.

**Validates: Requirements 3.7**

### Property 6: The clock is periodic in whole days

*For any* finite number of minutes and any whole number of days, `formatClock` of that number equals `formatClock`
of that number plus 1440 times the day count.

**Validates: Requirements 3.8**

### Property 7: The clock's options drop exactly what they promise

*For any* integer minute of the day, calling `formatClock` with `minutes: 'nonzero'` leaves out ":00" exactly when
the minute is on the hour, and calling it with `suffix: false` leaves out "am"/"pm" exactly then, independent of each
other.

**Validates: Requirements 3.9**

### Property 8: A found path is a walkable, straight-segmented route

*For any* Sample_Layout's grid and any pair of cells `findPath` connects, the returned route starts at the start
cell's centre (or the start point itself when start and goal share a cell), ends at the goal cell's centre, puts
every waypoint on an in-bounds free cell, and joins each pair of consecutive waypoints by a straight segment that
crosses only free cells.

**Validates: Requirements 3.10**

### Property 9: A blocked or out-of-bounds endpoint finds no path

*For any* Sample_Layout's grid and any pair of cells where the start or the goal is blocked or out of bounds,
`findPath` returns null.

**Validates: Requirements 3.11**

### Property 10: `findPath` agrees with a reference flood fill

*For any* Sample_Layout's grid and any pair of free cells, `findPath` with `maxExpansions` at least the number of
cells returns a route exactly when an 8-neighbour, no-corner-cutting reference flood fill connects them, and returns
null otherwise.

**Validates: Requirements 3.12**

### Property 11: Editing a plan never breaks the compiler

*For any* Sample_Layout and any sequence of 0 to 8 generated Plan_Ops edits applied to `planFromLayout` of it,
`compilePlan` of the result returns without throwing.

**Validates: Requirements 4.1**

### Property 12: A fatal-free compile validates clean

*For any* plan built the way Property 11 builds one, when `compilePlan` reports no problem with `fatal` true,
`validateLayout` on the compiled layout reports no problem.

**Validates: Requirements 4.2**

### Property 13: A Plan_Ops function never mutates its input

*For any* Plan_Ops function and any plan it is applied to, the plan it was given is deep-equal to its value before
the call.

**Validates: Requirements 4.3**

### Property 14: The editor's history round-trips commits

*For any* open plan and any generated sequence of `commit` calls followed by `undo` and `redo` calls, each `undo`
restores the working plan to what it was before its matching `commit`, each `redo` immediately after that `undo`
restores the plan `commit` was called with, and an `undo` with nothing to undo or a `redo` with nothing to redo
leaves the working plan unchanged.

**Validates: Requirements 4.4, 4.5, 4.6**

### Property 15: Every sample layout validates clean

*For any* Sample_Layout, `validateLayout` returns no problem.

**Validates: Requirements 4.7**

### Property 16: A single defect gets its matching code

*For any* Sample_Layout and any one of the six listed defects applied to it (a second front door, no front door, no
back door, two overlapping rooms, a room larger than the footprint, an opening within 0.3 m of a wall end),
`validateLayout` returns a problem whose code matches that defect.

**Validates: Requirements 4.8**

### Property 17: A read plan never breaks the reader or the compiler

*For any* generated `RawPlanRead` (possibly with empty rooms or openings, zero-area, reversed or out-of-picture room
rectangles, duplicate ids, floors other than 0 and 1, or openings naming rooms not in the reading) and any generated
`Pixels` of 1x1 to 64x64 (blank, solid dark or random), `draftFromRead` returns without throwing, with a whole `turns`
from 0 to 3, a finite `pxPerMeter` above 0 and a `doubts` list of strings, and `compilePlan` of its returned plan
does not throw.

**Validates: Requirements 4.9, 4.10**

### Property 18: Every trailer card respects `TRAILER_TOTAL`

*For any* date, start minute, event list and `to` given to `buildCards`, every card that is not a Held_Card starts at
or after 0 s and ends at or before `TRAILER_TOTAL`, and every Held_Card ends at `TRAILER_TOTAL + 1`.

**Validates: Requirements 5.1**

### Property 19: Cards at the same height never collide

*For any* date, start minute, event list and `to` given to `buildCards`, no two cards with the same `y` have
overlapping time spans, and any two cards from that call that do overlap in time are exactly the two Held_Cards
(`tag` and `rsvp`).

**Validates: Requirements 5.3, 5.4**

### Property 20: The name card appears only for a real name, and matches it

*For any* `to` string (missing, empty, only spaces, or containing at least one non-space character) and any date
given to `buildCards`: when `to` has a non-space character, a card with id `name` and kind `hot` exists whose text
begins with the first word of the trimmed `to`, uppercased, followed by a full stop, and the events card (when
present) ends at or before that card starts; when `to` is missing, empty or only spaces, no card with id `name`
exists and the result equals a call without `to`.

**Validates: Requirements 5.5, 5.6, 5.7**

### Property 21: A name card fits any name under the Measure_Stub

*For any* name from the Name_Generator (1 to 40 characters, at least one non-space character, drawn from ASCII letters,
spaces, hyphens, apostrophes, diacritics and a sample of non-Latin scripts) and any `vw` in {390, 1440}, let the
Name_Card be the card with id `name` that `buildCards` makes for that name as `to`, and run
`fitCard(nameCard, vw)` in tests/trailer/fitCard.test.ts with the Measure_Stub installed. Then:

- it returns at least one line, and every line measures at most `0.86 * vw` through the Measure_Stub at the returned
  `px`, with the weight and tracking of `lineStyle('hot', 'main', vw)`. The test asserts the 0.86 bound on the raw width,
  not on the 0.98-scaled width `fitCard` uses internally;
- the returned `px` is at least 60% of `cardFontPx('hot', vw)`;
- removing every whitespace character, "·" and "-" from the joined lines and from the Name_Card's text (trimmed,
  whitespace collapsed to single spaces, already uppercased by `buildCards`) gives equal strings, and the lines hold at
  least as many hyphens as that text. So fitting adds hyphens only, drops no character, and moves no letter.

The Name_Card has no `lines`, `roles` or `size`, so every line is set in the main role at the returned `px`. The test
measures a line by the same formula as the stub: `s.length * px * 0.62 + s.length * spacing`, with `px` the returned
size and `spacing` the card's tracking times `px`. The Measure_Stub is installed at the top of that file before its
first `fitCard` call (Component 4a).

*The 0.98 finding.* `fitCard` accepts a line when `width * 0.98 <= 0.86 * vw`, which lets a raw width of up to
`0.86 / 0.98`, about 0.8776 of `vw`, through. `.kiro/specs/invite-title-cards/design.md` says no line is wider than
0.86. So the first bound above can fail on its first run, and the shrunk counterexample would show a line between 0.86
and 0.8776 of `vw`. If it does, Requirement 8 applies and the owner judges it, with the title, seed and counterexample
recorded under "Bugs the tests found" in docs/GATES.md. Two outcomes are allowed. If the 0.86 rule in the other spec is
what the card must honour, the fix lands in its own commit, changes only the width test inside `fitCard`, and names the
seed (Requirement 8.5). If the 0.98 factor is a deliberate safety margin, the bound in the test is corrected to
`0.86 / 0.98 * vw`, and docs/GATES.md says why (Requirement 8.6). Either way the other spec is not edited. Any other
failure of the three bullets (a lost character, a `px` under the floor, no line) is a real fitting bug and is fixed in
its own commit.

*What this does not check.* The stub's 0.62 advance is not Nunito's. The same fit in the real font at 390 and 1440 px
stays a by-eye check in a browser (Requirement 5.12).

**Validates: Requirements 5.8, 5.9, 5.10, 5.11**

### Property 22: The shop total is the sum of its own lines

*For any* generated `ShopState` (props, yard props, a look, events and cues, over a Sample_Layout), every line
`linesFor` returns has `packs` equal to its product's quantity divided by `qtyPer` rounded up and `cost` equal to
`packs` times the product's price to the cent, and `totalFor` of the same state equals the sum of those lines' cost
to the cent.

**Validates: Requirements 6.1, 6.2**

### Property 23: Every catalog row is well-formed and unique

*For all* rows in `CATALOG`, the row's `id` is unique among the rows, its `url` parses as an `https:` URL, its price
is finite and above 0, its `qtyPer` is a whole number of at least 1, and its `checked` date is a real calendar day
written as YYYY-MM-DD.

**Validates: Requirements 6.3**

### Property 24: A look prices only what it should

*For any* look in `LOOKS` built on a Sample_Layout, every toy it places has a kind with a `CATALOG` row whose
`mapsTo` is `prop:` followed by that kind, every yard prop it places of kind `pathlights` or `fogmachine` has a kind
with a row whose `mapsTo` is `yard:` followed by that kind, a speaker, a drinks table and a food table are never
priced, and `linesFor` on the look's result returns only lines whose product is a `CATALOG` row.

**Validates: Requirements 6.4, 6.5**

### Property 25: Decor stays out of the food keep-out circles

*For any* Sample_Layout, decor level and set of food yard props, every tombstone, hay bale and corn stook `planDecor`
places, and every toy `dressPlace` or `freeSpot` places on the front or back yard, lies outside every circle
`foodKeepOut` returns for those yard props.

**Validates: Requirements 6.6, 6.7**

### Property 26: Standings order by votes, counting only matching ones

*For any* generated contest entries and votes, `standings` returns one standing per entry, ordered by vote count
(most first, ties in entry order), the first standing's vote count is the largest, and that count only ever reflects
votes whose `entryId` matches the entry's `id`.

**Validates: Requirements 7.1, 7.2**

### Property 27: One device keeps exactly one vote

*For any* generated sequence of `vote` calls from one device against an in-memory PartyDb, the device ends with
exactly one contest vote, naming the entry of its latest call; for any generated sequence spread across several
devices, each device ends with its own one vote.

**Validates: Requirements 7.3, 7.4**

### Property 28: The leader is real, or there is none

*For any* generated contest entries and votes and any crown setting, `currentLeader` returns the name of an entry
with the most votes when the crown is on and at least one vote was cast, and returns null when no vote was cast or
the crown is off.

**Validates: Requirements 7.5**

### Property 29: Jack's reply never throws and is always clean text

*For any* JSON value given as a raw reply, and for any value given to `cleanSay`, both functions return without
throwing, and the text they produce (a reply's `say`, or `cleanSay`'s return) is plain: no `<` tag, no markdown
emphasis, at most 60 words.

**Validates: Requirements 7.6, 7.9**

### Property 30: Jack's action is always one of the six, or none

*For any* raw reply, `parseReply`'s returned action, when not null, has an `id` that is one of `fix`, `add-bar`,
`add-food`, `add-speaker`, `apply-look` or `add-events`, with `apply-look` naming a look in `LOOKS` and every
`add-events` preset a key of `EVENT_PRESETS`; when the raw action's `id` is none of those six and the raw `say`
offers nothing to do, the returned action is null.

**Validates: Requirements 7.7, 7.8**

### Property 31: Flow's advice always has a valid shape

*For any* World built on a Sample_Layout and stepped for a generated number of minutes (and for no World at all),
`analyze` returns a `kind` of `jam`, `loud` or `dark`, a `severity` from 0 to 1, and an `action.id` that is null or one
of the nine `InsightActionId` values; whenever `action.id` is not null, the field that id needs is present (`spot`
for `pathlights`, `move` for `move-speaker`, `room` for `cozy-room`); with no World, `severity` is 0 and `action.id`
is null.

**Validates: Requirements 7.10, 7.11, 7.12**

### Property 32: With no `document`, `fitCard` returns the kind's normal size

*For any* `Card` (any kind, with or without `lines`, `roles` and `size`) and any viewport width, run in a test file that
installs no Measure_Stub, so that `document` is undefined and `measurer()` returns null, `fitCard` returns at least
one line and a `px` equal to `cardFontPx` for the card's kind at that width. This property lives in
tests/trailer/fitCardFallback.test.ts, a file of its own, because the module-level cache in `measurer()` and the
`globalThis` stub of Property 21 must never share a module graph with it. Vitest isolates test files, so they do not.

**Validates: Requirements 5.13**

## Error Handling

- **A property fails against unmodified code.** `assertProperty`'s wrapper prints fast-check's own shrunk
  counterexample and failing path, plus a `Repro:` line with `FC_SEED` set and the exact title to re-run. The title
  and seed go into docs/GATES.md's "Bugs the tests found" section (Requirement 8.4). The owner then judges each one:
  a real bug (the two named in this design's Correctness Properties intro are expected to be judged bugs) gets a fix
  in its own commit naming the seed (Requirement 8.5); a wrong expectation gets the test corrected, with the reason
  written down (Requirement 8.6).
- **A mutation check does not fail a test.** The Test_Area is not yet proven to catch a real change; the mutation is
  reverted (`git diff -- src` back to empty) and the test is strengthened before the task is called done.
- **`npm test` fails on a fresh clone.** Since the suite never imports `partyDb` (the real adapter) or reads
  `import.meta.env` at runtime, and never touches `docs/local` or the network, a failure here points at a test that
  is not actually hermetic — the fix is to the test, never a new fallback in app code.
- **`fitCard` has no canvas.** `fitCard` measures through a canvas context that `measurer()`
  gets from `document`, and it takes its unmeasured fallback when no `document` exists. The measured branch runs in
  Node under the Measure_Stub (Component 4a, Property 21), and the fallback runs in its own file (Property 32). What
  neither checks is the real font: `fitCard` in Nunito at 390 and 1440 px stays a by-eye check in a browser, as
  `.kiro/specs/invite-title-cards/design.md` already says (Requirement 5.12). If Property 21 fails on its first run,
  the 0.98 factor is the first suspect, and the failure is handled as Property 21 describes under Requirement 8.
- **A command in the Gates_Script fails.** scripts/gates.mjs prints which gate failed and its elapsed time, then
  exits with that command's own status; no later gate runs.
- **CI runs with none of the private folders.** Every step tolerates a fresh clone with no `.env.local`, no
  docs/local and no `.claude` folder, because the Test_Suite's fixtures are all invented and in-memory.

## Testing Strategy

**This spec is itself the testing strategy for the rest of the codebase**, so its own verification is: every
property above exists as one Vitest test tagged `property: <function>`, every test area has at least one recorded
Mutation_Check, and `npm run gates` passes. Concretely, per Test_Area:

- **Unit tests** (one Vitest `it` each, not generated): the three Sample_Layouts validate clean (feeds Property 15's
  setup), `TRAILER_TOTAL === 22`, `analyze(null, startMin)` (the fixed branch inside Property 31's own generator, kept
  as a named example for clarity), the whitespace-only-`to` case called out in the requirements Introduction (which
  Property 20 already covers generatively, but a named example makes the known bug easy to find in the test output).
- **Property tests**: every property in Correctness Properties, one `fc.assert` (via `assertProperty`) each, titled
  `"property: <function under test> — <what it checks>"`, minimum 100 iterations by default (`FC_RUNS`, currently
  120). The few properties that step a full `World` end to end (Properties 1, 2, 4) are the expensive ones — each
  full replay to minute 200 is itself thousands of fixed steps — so they call `assertProperty(title, property, 12)`,
  a documented, smaller `numRuns` that still exercises many seeds and layouts while keeping the whole suite inside
  its 60 s budget; every other property keeps the shared default. The actual measured wall-clock time of a full
  `npm test` run, and the date it was measured, go into docs/GATES.md once the suite exists (Requirement 2.5); if the
  budget is missed, the sim-stepping properties' `numRuns` come down further before anything else changes.
- **Mutation_Check, one per Test_Area**: a one-line, on-purpose change to the source file under test (e.g. flip a
  comparison in `formatClock`, drop the `endOnFailure` guard in `cutOff`'s near-test), `npm test` run to see the
  matching test fail, the output line and the change recorded in docs/GATES.md's mutation table, then the change
  reverted and `git diff -- src` read empty in the same evidence row (Requirements 8.1–8.3). A parallel lane
  (Requirement 16) records its row in its own report and the Lead copies it into docs/GATES.md after the merge.
- **Fast-check configuration**: fixed seed (tests/shared/fcConfig.ts's `FC_SEED`, overridable by the `FC_SEED` env
  var), shared `numRuns` sized to the suite's time budget, every failure printing its seed, path, counterexample and
  a ready-to-paste repro command. No property test reads `Math.random()`, `Date.now()` or any browser global, apart from
  the `document` that tests/trailer/fitCard.test.ts installs for itself (Component 4a); every
  generator in tests/shared/arbitraries.ts and in each area's own arbitraries.ts builds its fixtures from invented words
  (riffing on `src/sim/names.ts`'s `INVENTED_NAMES`) and small generated structures, never a real name, address or
  photo (Requirement 1.9).
- **`fitCard` in Node.** Property 21 runs the measured branch under the Measure_Stub and Property 32 runs the fallback,
  in two files. Requirement 5.11 (the stub is installed only in tests/trailer/fitCard.test.ts) is a structural check, not
  a property: a search of tests/ for `globalThis` and `installMeasureStub` finds them only in that file and its helper,
  and it is run once at the end of the trailer lane. Requirement 5.12 (the real font) is a by-eye check, named in
  docs/GATES.md.
- **Parallel lanes (Requirement 16).** Nothing in Requirement 16 is a universal property of code: it constrains which
  files a lane edits and what the merge result looks like, so PBT does not apply and the design adds no property for
  it. Its criteria are checked by example, once, at the cut and at the merge: the cut commit is recorded (16.1);
  `npm run lint` fails on a scratch cross-area import (16.4); a scratch test file added in an area folder is run by
  `npm test` and seen by `npm run unused` with no config edit (16.6); and `git diff --exit-code <cut commit> HEAD --
  tests/shared` is empty after the merge, with `npm test` passing (16.3, 16.7). Where each lane's own files stay in its
  own folder (16.2, 16.5) is read from `git diff --stat <cut commit> HEAD` for that lane's branch.
- **Views stay verified by looking.** `src/scene/`, `src/ui/` and every `.tsx` file get no test file in this spec;
  they are checked exactly as every other spec checks them — running the app, a screenshot at 1440x900 (host) or
  390x844 (guest page), a recording for anything that moves. docs/GATES.md names this explicitly as what the suite
  does not cover, alongside the trailer's card fit in the real font at those two widths, motion, audio and the 3D scene.
- **Integration / smoke, outside Vitest**: `node scripts/sim-props.mjs` keeps passing unmodified as its own gate
  (Requirement 3.13); `npm run build`, `npm run lint`, `npm run unused` are gates in their own right, not Vitest
  tests; `actionlint` against the CI workflow is a one-off check, run by hand until the workflow has actually run on
  GitHub (in which case the lane's report says so, per Requirement 9.9); the rules-text search (Requirement 13.7) and
  the README's recomputed counts (Requirement 14) are checked by hand once, at the end of the lane, and recorded in
  its report.
