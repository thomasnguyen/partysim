# How PartySim uses Kiro

PartySim was built with Kiro on four surfaces: the IDE, the CLI, the Web and Crew. This page covers each Kiro feature
the Kiroween write-up asks about, with the files that show it and a command to check every number.
The short guide for a reviewer is [FOR-REVIEWERS.md](../FOR-REVIEWERS.md).

Everything Kiro reads is in [`/.kiro`](../.kiro), committed in full:

| Part | Count | Where |
|---|---|---|
| Specs | 32, with 449 tasks (408 ticked) | [`.kiro/specs`](../.kiro/specs) |
| Steering files | 12, in all four inclusion modes | [`.kiro/steering`](../.kiro/steering) |
| Hooks | 17, in 6 files, on 8 kinds of trigger | [`.kiro/hooks`](../.kiro/hooks) |
| Custom agents | 8, each with its own write scope | [`.kiro/agents`](../.kiro/agents) |
| Skills | 5 | [`.kiro/skills`](../.kiro/skills) |
| Powers | 2 of our own, plus Netlify Deployment from the Kiro catalog | [`.kiro/powers`](../.kiro/powers) |
| MCP servers | 1 in the project (Playwright), 1 inside a power (Convex) | [`.kiro/settings/mcp.json`](../.kiro/settings/mcp.json) |
| Roadmap | a north star, a roadmap and 118 one-page briefs | [`.kiro/roadmap`](../.kiro/roadmap) |
| Crew pull requests | 59 bodies saved, from #1 to #60 | [`.kiro/logs/crew`](../.kiro/logs/crew) |

## What Kiro built, in the history

The record we stand on is the pull requests and the spec-mode work, because each one shows who did what.

- **103 of the 104 pull requests** on GitHub were opened by the Crew's Ferryman job, and every one of those 103 carries
  a Grim Reaper (Kiro) PASS review. 83 name Frankenstein (Kiro) as the builder.
- **The quality-gates spec** was written by Kiro's spec mode (commit `e22634a`), and the tests, gates and fixes it led
  to were built by Kiro on 25 November.

```
gh pr list --state all --limit 300 --json number,body
```

We do not quote a count of commits credited to Kiro. Commit labels alone are not proof, and some were relabelled in a
history rewrite. The first commit copies the first three days of work (7 to 9 November 2026, inside the submission
period) from an earlier repository; [`docs/PORT.md`](PORT.md) says that code was not written by Kiro.

## The four surfaces

| Surface | What we used it for | Where it shows |
|---|---|---|
| **Kiro IDE** | Spec work on the bigger features, with the owner watching each step | no record in the repository |
| **Kiro CLI** | Spec mode and headless builds. Crew's agent jobs run on the CLI, with the repo's own agents | the quality-gates spec, commit `e22634a` ("Written by Kiro (spec mode)") |
| **Kiro Web** | Now and then, a quick question | nothing in the repository |
| **Kiro Crew** | Eight Bots and seven scheduled jobs that work the roadmap: build, review, open the pull request | [`docs/kiroween/kiro-crew.md`](kiroween/kiro-crew.md), [`scripts/crew-bots.mjs`](../scripts/crew-bots.mjs), [`scripts/crew-nightly.mjs`](../scripts/crew-nightly.mjs), 103 pull requests |

The surfaces differ in who is watching. In the IDE the owner reads each step as it happens. The CLI runs one agent on
one task, often headless, with the tools it may use named on the command line. Crew runs with nobody watching, on a
schedule, so it gets the narrowest permissions, a worktree per job and a separate reviewer.

## Kiro Crew

Crew is the part of Kiro that works while the owner sleeps. Eight Bots, named for monsters, each map to a custom agent
in `.kiro/agents/`:

| Bot | Agent | Job |
|---|---|---|
| Dracula | [`dracula.json`](../.kiro/agents/dracula.json) | the front desk: turns a request into a spec and a `ready` roadmap row, then wakes Frankenstein |
| Frankenstein | [`builder.json`](../.kiro/agents/builder.json) | builds one roadmap row in its own git worktree, shoots before and after pictures, stops at `in review` |
| Grim Reaper | [`reviewer.json`](../.kiro/agents/reviewer.json) | PASS or FAIL per acceptance line, with `file:line` and the screenshot; cannot edit source |
| Raven | [`scout.json`](../.kiro/agents/scout.json) | read-only questions on a small model |
| Zombie | [`zombie.json`](../.kiro/agents/zombie.json) | walks the live guest page on a phone like a first-time guest and reports where it stumbles |
| Witch, Mummy, Ghost | [`design-lead.json`](../.kiro/agents/design-lead.json), [`designer.json`](../.kiro/agents/designer.json), [`design-critic.json`](../.kiro/agents/design-critic.json) | set a screen's direction, build variants, judge them |

The Ferryman is a scheduled shell job ([`scripts/crew-pr.mjs`](../scripts/crew-pr.mjs)). It costs no credits. It turns
each lane the Grim Reaper passed into a pull request with the review and the pictures in its body. It never merges.
The owner merges.

```mermaid
flowchart LR
  R[Roadmap row<br/>.kiro/roadmap] --> F[Frankenstein<br/>builder, own worktree]
  F -->|hooks: build, lint, tests,<br/>sim properties| L[Lane at in review]
  L --> G[Grim Reaper<br/>reviewer, read-only on source]
  G -->|PASS| P[Ferryman<br/>opens the pull request]
  G -->|FAIL| F
  P --> O[Owner merges]
```

Every Crew pull request opens with the same line. This is [#6](../.kiro/logs/crew/pr-06.md):

> 👻 Opened by **Ferryman**, the Hauntplan Crew's PR job. Built by **Frankenstein** (Kiro). Reviewed by **Grim Reaper** (Kiro): PASS.

and its review answers each acceptance line against the picture:

> src/sim/world.ts:699-701: counts guests walking to each bar, not just those in line. compare-bar.png shows "3 min → 2 min" after (fixed), "3 min → 8 min" before (broken).

The roadmap is the queue between the stages. [`north_star.md`](../.kiro/roadmap/north_star.md) is the fixed direction,
which agents read and a hook stops them from editing. [`roadmap.md`](../.kiro/roadmap/roadmap.md) lists the rows in
order; an agent takes the first `ready` row and may move it only as far as `in review`. Small fixes get a one-page brief
in `.kiro/roadmap/p1/`, `p2/` or `p3/`, which says what to read, the before picture to shoot and the acceptance line.

The Task Runner commits with `git add -A` and undoes a failed step with `git reset --hard`, so every job runs in its own
worktree (`npm run lane -- <name>`). [`kiro-crew.md`](kiroween/kiro-crew.md) has the schedule, the models and the guard
rails.

## Custom agents

Eight agents, in [`.kiro/agents/`](../.kiro/agents). Each one says what it may write and run, as permission rules that Kiro
enforces.

- **[`reviewer.json`](../.kiro/agents/reviewer.json)** may write only its review and the screenshots beside it. Its shell is limited to
  checks and read-only git; `git commit`, `git push`, `git merge`, `rm` and anything with `deploy` are denied.
- **[`scout.json`](../.kiro/agents/scout.json)** and **[`design-critic.json`](../.kiro/agents/design-critic.json)** have
  the `read` tool only, so they cannot edit by construction. Scout pins a small model so many can run at once.
- **[`designer.json`](../.kiro/agents/designer.json)** writes only `.design/variants/**`.
- **[`builder.json`](../.kiro/agents/builder.json)** and **[`design-lead.json`](../.kiro/agents/design-lead.json)** can
  call sub-agents (designer, design-critic, scout). The design lead's prompt is the `design-lead` skill itself
  (`"prompt": "file://../skills/design-lead/SKILL.md"`).
- **[`zombie.json`](../.kiro/agents/zombie.json)** may write only its own run folder, and every `git`
  command is denied to it.

Seven of the eight load the steering through `"resources": ["file://.kiro/steering/**/*.md", ...]`, since custom
agents do not get steering on their own.

## Hooks

17 hooks in six files. 16 run a shell command, so they cost no credits. One asks the agent to re-read what it wrote.

| When | Hook | What it does | File |
|---|---|---|---|
| A session starts | Check the Kiro map | every steering file, skill and agent path still exists | [`spec-workflow.json`](../.kiro/hooks/spec-workflow.json) |
| A request is submitted | Start requests with traceable specs | `node scripts/spec-trace.mjs` | `spec-workflow.json` |
| Before any write | Protected files stay untouched | refuses a write to `north_star.md` or an env file | [`protect-paths.json`](../.kiro/hooks/protect-paths.json) |
| Before a spec task | Keep specs traceable | spec trace must be clean | `spec-workflow.json` |
| After a spec task | Build, then tests | `npm run build`, `npm test` | [`finish-check.json`](../.kiro/hooks/finish-check.json) |
| A `.ts` or `.tsx` file in `src/` is saved | Lint on save | oxlint, type-aware, zero warnings | [`lint-on-save.json`](../.kiro/hooks/lint-on-save.json) |
| A steering, skill, spec, hook, agent or map file is saved | Agent files check | no doc points at a file that is gone | `lint-on-save.json` |
| A spec file is saved | Keep specs traceable when saved | spec trace | `spec-workflow.json` |
| A new `.kiro` file is created | Check new Kiro files | the new file joins the map | `spec-workflow.json` |
| A sample-content file is saved | Invented content check (agent hook) | the agent confirms every name and address is invented | [`sample-content.json`](../.kiro/hooks/sample-content.json) |
| A UI file is saved | Count UI saves | after five, the design lead's check says a look pass is due | [`ui-saves.json`](../.kiro/hooks/ui-saves.json) |
| The agent stops | Five checks | build, repo hygiene, agent files, tests, the sim's replay properties | `finish-check.json`, `spec-workflow.json` |

Three of them can block: `PreToolUse`, `PreTaskExec` and `UserPromptSubmit`. You can watch the write guard refuse
without Kiro running:

```
$ echo '{"tool_name":"write","tool_input":{"path":".kiro/roadmap/north_star.md"}}' | node scripts/kiro-protect.mjs; echo $?
kiro protect: refused a write to .kiro/roadmap/north_star.md: the north star is read-only for agents; propose the change to the owner instead
2
```

The hooks were also checked by Kiro. In its review of the quality-gates docs, the Grim Reaper found that the two build
hooks ran `npm run build --silent 2>&1 | tail -20`, which exits 0 even when the build fails. They now keep the build's
exit status ([`docs/GATES.md`](GATES.md#a-gate-that-could-not-fail)). A spec rule also removed a hook: the on-save test
hook was allowed only if it took 10 s or less, it measured about 22 s on the files that matter, so it is gone and the
five timings are written down ([`docs/GATES.md`](GATES.md#no-on-save-test-hook)).

## Spec-driven development and vibe coding

We used both, on purpose.

- **A spec** for anything bigger than one sitting. 32 specs in `.kiro/specs/`, each with `requirements.md` (user
  stories and EARS acceptance criteria), `design.md` and `tasks.md`. Across them there are 600 acceptance criteria and
  1006 task-to-requirement links. `node scripts/spec-trace.mjs` checks that every link resolves, every criterion has a
  task and every cited path exists; hooks run it before each task and on each save. Today it prints
  `spec trace: clean (32 specs; every task link, criterion owner, and cited path resolves)`.
- **A one-page brief** for a small fix: 118 of them in `.kiro/roadmap/p1/`, `p2/` and `p3/`. A brief names the files
  to read, the before picture to shoot and one acceptance line a screenshot can settle. Frankenstein builds from it.
- **Plain chat** for a quick question or a one-line change, in the IDE or on the Web.

The reason for the split: build and lint passed on overnight builds that were wrong on screen. A spec or a brief ends in
an acceptance line that a picture can prove, and the reviewer judges the picture.

### One spec end to end: `quality-gates`

[`.kiro/specs/quality-gates/`](../.kiro/specs/quality-gates) added tests, CI and `npm run gates` in the hackathon's last
week. Kiro's spec mode wrote it (commit `e22634a`, "Written by Kiro (spec mode)"). All 47 non-merge commits on its
files (the spec, `tests/`, `docs/GATES.md`, the gates script, the Vitest config, CI) were made on 25 November and carry
the commit label "Built by Kiro" or "Written by Kiro".

1. **Requirements.** 16 requirements and 147 SHALL lines in EARS form. Before writing them, Kiro read the code and
   named two bugs it expected the tests to catch:

   > `compilePlan(planFromLayout(lanterncourt))` reports no fatal problem, yet `validateLayout` on its layout reports
   > `room-missing-wall` twice. The compile-then-validate criterion (4.2) fails today.

2. **Design.** 32 correctness properties, each ending in the requirements it validates:

   > ### Property 1: Same seed replays the same night
   >
   > *For any* Sample_Layout, seed, target and the default events, stepping a `createWorld` World ... gives an equal
   > Fingerprint both times.
   >
   > **Validates: Requirements 3.1**

3. **Tasks.** 80 tasks, 76 ticked. Each names its property and its test file, and its notes record what was measured.
   Task 3.3:

   > - [x] 3.3 Replay and cap tests in tests/sim/world.test.ts
   >   - **Property 1: Same seed replays the same night**
   >   - **Property 4: The guest count never passes its cap**
   >   - _Requirements: 2.6, 2.7, 3.1, 3.6_

4. **Tests.** The property becomes a fast-check test in [`tests/sim/world.test.ts`](../tests/sim/world.test.ts):
   `property: createWorld — the same seed replays the same night`.
5. **Bugs found and fixed.** The properties found seven bugs on unmodified code, including both the spec had named.
   Each was fixed in its own commit, each labelled "Built by Kiro (Frankenstein)": `244ebc3`, `26859f8`, `3a24be4`,
   `c452dbf`, `02ffbce`, `181e2f1`, `ffd712a`. [`docs/GATES.md`](GATES.md#bugs-the-tests-found) lists each with its seed
   and shrunk counterexample.
6. **Proof the tests can fail.** One line of app code was broken on purpose per area, the named test failed, and the
   line was restored. The [mutation table](GATES.md#mutation-table) shows each failing output.

```mermaid
flowchart LR
  A["Requirement 3.1<br/>same seed, same night"] --> B["Property 1<br/>design.md"]
  B --> C["Task 3.3<br/>tasks.md"]
  C --> D["property test<br/>tests/sim/world.test.ts"]
  D --> E["npm test<br/>hooks after each task and on stop"]
```

## Steering

12 files in [`.kiro/steering/`](../.kiro/steering), in all four inclusion modes.

| Mode | Files | Why that mode |
|---|---|---|
| `always` | [`product.md`](../.kiro/steering/product.md), [`tech.md`](../.kiro/steering/tech.md), [`structure.md`](../.kiro/steering/structure.md), [`lanes.md`](../.kiro/steering/lanes.md) | what the product is, the stack and commands, where code lives, how parallel agents stay out of each other's way |
| `fileMatch` | [`design.md`](../.kiro/steering/design.md) (`.tsx`, `.css`, `.html`), [`sim.md`](../.kiro/steering/sim.md) (`src/sim/**`, the crowd), [`perf.md`](../.kiro/steering/perf.md) (`src/scene/**`, the trailer), [`convex.md`](../.kiro/steering/convex.md) (`convex/**`, `src/party/**`) | rules that matter only when those files are open |
| `auto` | [`features.md`](../.kiro/steering/features.md), [`private-data.md`](../.kiro/steering/private-data.md) | loaded when a request matches the description, like a skill |
| `manual` | [`verify.md`](../.kiro/steering/verify.md) (`/verify`), [`kickoff.md`](../.kiro/steering/kickoff.md) (`/kickoff`) | a checklist and a watched first session, run by hand |

Two files pull other documents in live, so they never drift: `design.md` includes `DESIGN.md` and `.design/vetoes.md`,
and `features.md` includes `ARCHITECTURE.md` and `docs/FEATURES.md`, through `#[[file:...]]`. The always-on set is
about 19 KB. `npm run lint` and three hooks run [`scripts/check-agent-files.mjs`](../scripts/check-agent-files.mjs),
which fails when a steering file's front matter is wrong, a `fileMatch` glob matches nothing, or a path quoted in
steering no longer exists.

A steering rule, from [`sim.md`](../.kiro/steering/sim.md):

> Route every random decision through the world's seeded RNG. The same layout, seed and inputs must replay the same
> night. `Math.random()` makes Restart dishonest.

## MCP

- **Playwright** ([`.kiro/settings/mcp.json`](../.kiro/settings/mcp.json)), headless at 1440x900, with eight browser
  tools auto-approved (navigate, snapshot, screenshot, resize, click, hover, wait, console). The builder and the
  reviewer list `@playwright` in their tools; [`verify.md`](../.kiro/steering/verify.md) uses it for the real-size
  screenshot, and [`kickoff.md`](../.kiro/steering/kickoff.md) stops if its tools are missing.
- **Convex**, inside the `partysim-convex` power ([`mcp.json`](../.kiro/powers/partysim-convex/mcp.json)): Convex's own
  MCP server against the dev deployment, started with `--disable-tools run,envGet,envList,envSet,envRemove`, so an agent
  can read tables, schema and logs but cannot run a function or read a secret.

## Powers

- **[`partysim-sim`](../.kiro/powers/partysim-sim)**: the simulation's rules as a skill (`sim-night`), with the replay
  and reachability check to run before handoff.
- **[`partysim-convex`](../.kiro/powers/partysim-convex)**: the read-only Convex MCP server above, with a skill that says
  when to use it (before editing `convex/`, when a doc shape changes, when a call fails).
- **Netlify Deployment**, from the Kiro catalog. The builder and the reviewer allow it in their permissions; the
  reviewer may also use the Convex power's tools.

## Property-based testing

- **104 tests in 17 files, 50 of them property tests** written with [fast-check](https://fast-check.dev). They cover
  the pure layers: the plan model, the simulation, the clock and pathfinder, the editor and the floor plan reader, the
  shop and looks, the contest, Jack's reply checker, Flow's advice and the trailer's schedule.
- **One fixed seed** for every property, in [`tests/shared/fcConfig.ts`](../tests/shared/fcConfig.ts). `FC_SEED` and
  `FC_RUNS` change it. A failure prints its seed, the shrunk counterexample and the command that repeats it.
- **Tied to the specs.** The quality-gates design states 32 correctness properties, each validating named requirements,
  and its tasks map each property to the test that checks it.
- **A separate headless check**, [`scripts/sim-props.mjs`](../scripts/sim-props.mjs), replays seeded nights from the
  `playable-night` spec's properties and runs when an agent stops:

  ```
  PASS playable-night Property 1 — same seed replays the pure night
  PASS playable-night Property 4 — accepted shut doors block their opening without stranding the default night (13 accepted, 0 refused)
  PASS playable-night Property 4 — simulated guests stay on reachable, unblocked cells
  ```

- **`npm run gates`** runs build, lint, unused code, the tests and the sim properties in that order, and passes. CI runs
  the same five ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)).

## Skills

Five skills in [`.kiro/skills/`](../.kiro/skills): `design-lead` (runs design work with no human input), `eye-candy` (the
taste and motion bar), `impeccable` (a vendored design skill), `perf` (the frame budget and the probe) and `sim` (the
simulation's conventions). Three carry scripts, among them the perf probe and the UI save counter one of the hooks calls.
The builder loads all five.

## Limits

- The repository does not record a hook firing, an agent run, an MCP call or a power activating. The commits, the pull
  requests and the evidence they cite are the record.
- The pure layers are tested (`tests/`, run by CI). The views have no tests: every view change is judged on before and
  after screenshots. The reviewer's local screenshots are not committed; the Crew pull requests carry theirs.
- The CI workflow has not run on GitHub yet.
- Kiro Web left nothing in the repository.
- Much of the code has no Kiro credit, starting with the copied prototype. This page claims only what the pull
  requests and the spec-mode work show.

## Check the numbers

| Number | Command |
|---|---|
| 32 specs | `ls .kiro/specs \| wc -l` |
| 449 tasks, 408 ticked | `grep -rhE '^\s*- \[[ x]\]' .kiro/specs --include=tasks.md \| wc -l`, then `'^\s*- \[x\]'` |
| 12 steering files, 4 modes | `grep -h "^inclusion:" .kiro/steering/*.md \| sort \| uniq -c` |
| 17 hooks, 8 triggers | `grep -h '"trigger"' .kiro/hooks/*.json \| sort \| uniq -c` |
| 8 agents, 2 read-only | `ls .kiro/agents`; `grep -A2 '"tools"' .kiro/agents/scout.json .kiro/agents/design-critic.json` |
| 118 briefs | `ls .kiro/roadmap/p1 .kiro/roadmap/p2 .kiro/roadmap/p3 \| grep -c '\.md$'` |
| 104 tests, 50 property tests | `npx vitest run --reporter=verbose \| grep -c "property:"` |
| 32 properties in quality-gates | `grep -c "^### Property" .kiro/specs/quality-gates/design.md` |
| 103 Crew pull requests | `gh pr list --state all --limit 300 --json body` and count "Opened by **Ferryman**" |
