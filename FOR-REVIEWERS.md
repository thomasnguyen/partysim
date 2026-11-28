# For reviewers

PartySim turns a host's floor plan into a 3D haunted house, rehearses the party with tiny simulated guests, and sends
each guest an invite that plays a horror trailer of that house. Live at https://partysim.app, no sign-up.

We built it to win Kiroween, and Kiro has a part in every stage of our process: a spec or a brief, a build in its own
worktree, hooks on every save and stop, a review on pictures, a pull request. Every claim below has a file to open or a
command to run. The full write-up is [docs/kiro-usage.md](docs/kiro-usage.md).

## The strongest facts

- **Kiro wrote a spec, and its properties found seven real bugs.** Kiro's spec mode wrote
  [`quality-gates`](.kiro/specs/quality-gates) (commit `e22634a`). Its design states 32 correctness properties, each
  tied to the requirements it validates. They became fast-check tests, which found seven bugs in unmodified code. Each
  fix is its own commit, labelled "Built by Kiro (Frankenstein)" ([the list](docs/GATES.md#bugs-the-tests-found)).
- **The Kiro Crew opened 103 of the repo's 104 pull requests.** Each one carries the Grim Reaper's (Kiro) PASS review,
  and 99 show before and after pictures. 83 of them name Frankenstein (Kiro) as the builder. 59 bodies are saved in
  [`.kiro/logs/crew/`](.kiro/logs/crew).
- **The Crew's pipeline is on the record.** Each Crew pull request names who opened, built and reviewed it, and carries
  the review line by line. Frankenstein builds in its own worktree, the Grim Reaper reviews on pictures, the Ferryman
  opens the pull request, and the owner merges.
- **17 hooks on 8 kinds of trigger.** They run on session start, on each request, before writes, before and after
  each spec task, on save, on file creation and on stop. 16 are shell commands that cost no credits.
- **32 specs with 1006 task-to-requirement links, and every one resolves.** `node scripts/spec-trace.mjs` checks this,
  and hooks run it before each task.
- **104 tests, 50 of them property tests, and `npm run gates` passes.** The gates are build, lint, unused code, tests
  and the simulation's replay properties.

## Five minutes in the repo

**Minute 1: the `.kiro` folder.** Open [`.kiro/`](.kiro). It holds 32 specs, 12 steering files, 6 hook files, 8 custom
agents, 5 skills, 2 powers, the MCP config and the roadmap. [docs/kiro-usage.md](docs/kiro-usage.md) has a table of
all of it with links.

**Minute 2: one spec, end to end.** Open [`.kiro/specs/quality-gates/`](.kiro/specs/quality-gates).
- `requirements.md`: 16 requirements in EARS form. Before writing them, Kiro read the code and named two bugs it
  expected the tests to catch.
- `design.md`: Property 1, "Same seed replays the same night", validates Requirement 3.1.
- `tasks.md`: task 3.3 names that property and its test file.
- [`tests/sim/world.test.ts`](tests/sim/world.test.ts): the fast-check test.
- [docs/GATES.md](docs/GATES.md): the bugs found, the mutation table that shows each test can fail, and the seven gates.

**Minute 3: hooks.** Open [`.kiro/hooks/finish-check.json`](.kiro/hooks/finish-check.json). When an agent stops, it
builds, checks repo hygiene, checks the agent files and runs the tests. After each spec task it builds and tests. Then
open [`protect-paths.json`](.kiro/hooks/protect-paths.json) and watch its guard refuse a write to the north star:

```
echo '{"tool_name":"write","tool_input":{"path":".kiro/roadmap/north_star.md"}}' | node scripts/kiro-protect.mjs; echo $?
```

It prints the refusal and exits 2. [`spec-workflow.json`](.kiro/hooks/spec-workflow.json) traces specs on session
start, on each request, before each task and on save.

**Minute 4: custom agents and the Crew.** Open [`.kiro/agents/reviewer.json`](.kiro/agents/reviewer.json). The
reviewer answers PASS or FAIL per acceptance line. It may write only its own review and screenshots, and commit, push,
merge and deploy are denied to it. [`scout.json`](.kiro/agents/scout.json) has the `read` tool only. Then open a Crew
pull request, for example [#6](.kiro/logs/crew/pr-06.md): Frankenstein built it, the Grim Reaper checked each line
against the picture, and the Ferryman job opened it. [docs/kiroween/kiro-crew.md](docs/kiroween/kiro-crew.md) has the
eight Bots, the schedule and the guard rails.

**Minute 5: steering, MCP and powers.**
- [`.kiro/steering/`](.kiro/steering) uses all four inclusion modes. `product`, `tech`, `structure` and `lanes` are
  always on. `design`, `sim`, `perf` and `convex` load by file. `features` and `private-data` load automatically.
  `verify` and `kickoff` load by hand.
- [`.kiro/settings/mcp.json`](.kiro/settings/mcp.json) runs Playwright for real-size screenshots.
- [`.kiro/powers/partysim-convex/`](.kiro/powers/partysim-convex) gives agents Convex's MCP server on the dev
  deployment, with the tools that run functions or read secrets switched off.
  [`.kiro/powers/partysim-sim/`](.kiro/powers/partysim-sim) carries the simulation's rules and its replay check.
- Then run `npm ci && npm run gates`.

## Thirty seconds in the app

1. Open https://partysim.app on a laptop. You see a 3D house with small guests already at the party.
2. Tap the sun or moon in the top pill. The house turns from day to night, room by room.
3. Tap **Flow** on the left rail. A sentence names the night's worst spot and offers a fix. Tap it and the same night
   replays.
4. Tap **Shop**. The list shows real products for what is in the house, with prices and a total against a budget.
5. Open https://partysim.app/?invite=1&to=Mabel on a phone or a narrow window. That is the guest page: a name on the
   front door, then the trailer and an RSVP.

## The product

- `PRODUCT.md` and `docs/FEATURES.md`: who it is for, and every feature with how to reach it.
- `DESIGN.md`, `.design/decisions.md` and `.design/vetoes.md`: the design system, the dated log of visual choices, and
  what may not come back.
- `src/sim/world.ts`: the seeded, pure simulation. `src/insight/analyze.ts`: the night's worst problem and its fix.
- `src/trailer/timeline.ts`: the trailer's title cards, with the guest's name and the date.
- `src/ui/Invite.tsx`: the guest page (RSVP, potluck, polls, contest, wall).

## Check the numbers

Run each from the repo root.

| Count | Command | Prints |
|---|---|---|
| Specs | `ls .kiro/specs \| wc -l` | 32 |
| Spec tasks, all | `grep -rhE '^\s*- \[[ x]\]' .kiro/specs --include=tasks.md \| wc -l` | 449 |
| Spec tasks, ticked | `grep -rhE '^\s*- \[x\]' .kiro/specs --include=tasks.md \| wc -l` | 408 |
| Steering files | `ls .kiro/steering \| wc -l` | 12 |
| Hooks | `grep -h '"name"' .kiro/hooks/*.json \| wc -l` | 17 |
| Custom agents | `ls .kiro/agents \| wc -l` | 8 |
| Powers in the repo | `ls .kiro/powers \| wc -l` | 2 |
| MCP servers | `node -p "Object.keys(require('./.kiro/settings/mcp.json').mcpServers).length"` | 1 |
| Roadmap briefs | `ls .kiro/roadmap/p1 .kiro/roadmap/p2 .kiro/roadmap/p3 \| grep -c '\.md$'` | 118 |
| Properties in quality-gates | `grep -c "^### Property" .kiro/specs/quality-gates/design.md` | 32 |
| Property tests | `npx vitest run --reporter=verbose \| grep -c "property:"` | 50 |
| Test files in `tests/` | `find tests -name '*.test.ts' \| wc -l` | 17 |
| Crew pull requests | `gh pr list --state all --limit 300 --json body` and count "Opened by **Ferryman**" | 103 of 104 |

## Limits

- The pure layers are tested in `tests/` and CI runs `npm test`. The views have no tests: a view change is judged on
  before and after screenshots. The reviewer's local screenshots are not committed; the pictures in the Crew pull
  requests are on GitHub.
- The first commit copies an earlier prototype of the app. [`docs/PORT.md`](docs/PORT.md) says that code was not
  written by Kiro.
- We do not quote a count of commits credited to Kiro. Commit labels alone are not proof, and some were relabelled in
  a history rewrite. The pull requests above are the record we stand on.
- The simulation is illustrative. Its numbers are captions.
- Nothing in the repo records a hook firing or an MCP call. The commits, the pull requests and `docs/GATES.md` are the
  record.
- The CI workflow has not run on GitHub yet.
- The floor plan reader and Jack the co-host call a model through Convex and need keys on the deployment. Without
  them, Jack answers from a script (`src/cohost/scripted.ts`) and the plan reader is off.
- The app steps above were written from the README and the test ids in `src/`, not by driving https://partysim.app.
