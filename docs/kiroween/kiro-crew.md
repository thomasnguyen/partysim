# Kiro Crew: how we use it, and what the docs recommend

Read 2026-11-08 from kiro.dev and the KiroCrew repository; the lanes, Task Runner and models sections were
added 2026-11-09 from the same docs and from the installed CLI's help (`kirocrew` 0.12.0, `kiro-cli` 3.1.0).
The docs win over this summary. Companion to `kiro-conventions.md`, which covers steering, specs, hooks and
agents.

## What Crew is

An open-source personal agent that runs on your own machine (desktop app, web dashboard, CLI, or chat channels) and
keeps working across sessions. It runs on the Kiro CLI and reads the repo's existing `.kiro/` configuration, so our
steering files, skills and custom agents carry over unchanged. It adds persistent memory, lessons learned from
corrections, scheduled jobs, heartbeats, parallel subagents, a Task Runner that executes a spec file, and named
Bots (crew members) with goals, key results and check-ins.

## The north star convention

There is no official `north_star.md` schema. The convention comes from users and a closed KiroCrew proposal
(issue #5500): a `.kiro/roadmap/` folder at the repo root holding `north_star.md` (the fixed direction, which the
agent may read but never edit), `roadmap.md` (phases and items in explicit order; the next item is the first
`ready` item in the first unfinished phase; statuses `idea`, `specified`, `ready`, `running`, `blocked`,
`in review`, `done`; only the user marks `done`) and per-item task lists, which for us are the specs'
`tasks.md`. Repository Markdown is authoritative; Crew's own runtime state stays outside Git. We follow that layout
in `.kiro/roadmap/`.

## How we run it here

1. **Three Bots for this repo,** one per concern, all on this repository's workspace, each with its own memory
   store (see "Bots" below). Triggers are specific multi-word phrases ("run the next roadmap item", "review lane
   rsvp-walks-in").
2. **Give it the north star as its goal.** The Bot's goal is one short paragraph: "Advance `.kiro/roadmap/roadmap.md`
   toward `north_star.md`, one item at a time, through its spec." Key results are measurable: roadmap items moved to
   `in review`, build and lint green, evidence recorded.
3. **Work through specs.** For an item with a spec, run its `tasks.md` with the Task Runner
   (`kirocrew run .kiro/specs/<feature>/tasks.md`, always inside a lane's worktree, see below) or ask in chat. For an item without a spec, Crew writes the three
   spec files and stops for the owner.
4. **Boundaries are host-enforced, not asked for.** Headless runs deny tools not on the allow list, so the allow list
   is narrow: node, npm, git add/commit, the repo's scripts. No push, no deploy, no network beyond Convex dev.
5. **Corrections become lessons.** When the owner corrects it, the rule is saved as a lesson scoped to this repo
   (`repo_scope`), `on_topic` unless it must always hold.
6. **Heartbeat sparingly.** Each wake spends credits; the weekly report is the steady record.

## Bots

A Bot is a named assistant Crew keeps: a workspace folder, a memory store of its own, an agent template and a
default model. `npm run crew:bots` shows this project's eight; `npm run crew:bots -- --apply` creates the missing
ones with `kirocrew agent create`, on the workspace Crew already has for this folder.

| Bot | Model | Permission | Job | Won't | Done when |
|---|---|---|---|---|---|
| Frankenstein (builder) | the Crew default (`auto`); `glm-5` on the nightly job | Default | moves one roadmap row to `in review` in a lane | push, merge, deploy, mark `done`, touch `north_star.md`, `.env*` or `docs/local` outside `evidence/` | `npm run check` passes and a 1440x900 screenshot of the acceptance line is under `docs/local/evidence/<lane>/` |
| Grim Reaper (reviewer) | `claude-sonnet-4.5` | Reads | PASS or FAIL per acceptance line, with `file:line` and the screenshot | edit source, commit, merge, push | every line has a verdict and a screenshot path |
| Raven (scout) | `claude-haiku-4.5` | Reads | read-only answers, ten lines or fewer | edit, run commands, answer without a file reference | each fact has a `file:line` |
| Dracula (front desk) | `glm-5` | Default, writes only specs and the roadmap | the one Bot the owner talks to: a request becomes a spec and a `ready` row, then Frankenstein's job is triggered | write source, mark `done`, push, merge, deploy, touch `north_star.md` | the spec and row are committed (those paths only) and the Builder run id is in the reply |
| Zombie (guest tester) | `claude-haiku-4.5` | writes only `docs/local/evidence/zombie/` | walks the live guest page on a phone like a first-time guest (`scripts/zombie-guest.mjs`) and judges each step | edit source or the roadmap, use a party id without `zombie`, push, deploy | `report.md` beside the run says SURVIVED or STUMBLED, each finding with its screenshot |
| Witch (design lead) | the Crew default (`auto`) | Default, in a lane | owns the look of one screen: sets the direction, has the Mummy build variants and the Ghost judge them, applies the winner, logs it in `.design/decisions.md` | override `.design/vetoes.md`, push, merge, deploy, touch `north_star.md` | `npm run check` passes, a 1440x900 screenshot is under `docs/local/evidence/<lane>/`, and the decision is logged |
| Mummy (designer) | the Crew default (`auto`) | writes only `.design/variants/` | builds one complete design variant on the angle it is given | edit app source, write outside its variant folder | the variant folder holds a CSS override or standalone HTML with real copy |
| Ghost (design critic) | `claude-sonnet-4.5` | Reads | judges variants it did not build, from their screenshots, and returns a pick | edit anything | a pick, a ranking, what works and fails per variant, one idea to steal, one fix |

Heartbeat is off on all eight. Check-ins are off, except a Weekly report on Builder.

**Ask a Bot on demand** (type this in its thread):

| Bot | Say |
|---|---|
| Frankenstein | `run the next roadmap item` or `work the <name> spec` |
| Grim Reaper | `review lane <name>` or `check this against the spec` |
| Raven | `where is <thing>` or `list every place that <does x>` or `summarise <file>` |
| Dracula | `the house needs <thing>` (a voice note works) or `what happened tonight?` |
| Zombie | `haunt the invite` or `haunt <url>` |
| Witch | `design <screen>` or `set the direction` |
| Mummy | `wrap up a variant of <screen> as <angle>` |
| Ghost | `judge <variant folders>` or `which one ships?` |

- **Dracula is the front door.** The owner talks to one Bot; the others do the work. Bots cannot message each
  other, so Dracula hands work on through files and the schedule: it writes `.kiro/specs/<name>/` and a `ready`
  row at the top of `## Phase 0 · Tonight's requests` in the roadmap (the first unfinished phase, so the Builder
  takes it first), commits only those paths, and runs `kirocrew cron trigger` on Frankenstein's job so the build
  starts now instead of at 1 AM. Dracula restates each request and waits for a yes before writing anything.
- **The Zombie proves the invite works for a stranger.** `node scripts/zombie-guest.mjs` opens the live guest
  page on a 390x844 phone as an invented guest (Mortimer, Ghoulia, Rotwell...), RSVPs, claims a dish, votes,
  posts on the wall and reads Tonight, recording `zombie.webm` and a screenshot per step under
  `docs/local/evidence/zombie/<stamp>/`. It costs nothing and only writes to a test party: an id without
  "zombie" in it is refused. The Zombie Bot then judges the shots and writes `report.md`; real problems become
  `idea` rows only when the owner tells Dracula so. It runs at 9:15 AM and after every `scripts/deploy-pages.sh`.
- **Why three and not one.** Building and reviewing are different jobs: a reviewer with its own memory and a
  different model does not inherit the builder's reasoning. Reading is cheap and safe to fan out, so it gets the
  small model.
- **What the script cannot set.** The CLI sets a Bot's name, workspace and model. A goal is confirmed by the owner
  on a card in the Crew app (nothing a Bot runs can change its own goal), so the script prints each goal to paste.
  Check-ins and the heartbeat are switches only the owner can turn on, and each wake uses credits.
- **What should not be a Bot.** A check that is the same every time (build, lint, the perf probe) is a scheduled
  command (`kirocrew cron add ... --command`), which costs nothing.
- **Where this stands.** On 2026-11-10: the three Bots exist on the `hauntplan-kiro` workspace, each with its
  own memory store. The weekly jobs are gone and the four nightly jobs below are registered (Builder on
  `glm-5`). The Bot charters above are in `scripts/crew-bots.mjs`; the owner confirms goals, permission mode and
  check-ins on each Bot's card, because nothing a Bot runs can change them. Each Bot's Kiro agent should be
  `builder`, `reviewer` or `scout` (`.kiro/agents/`); a Bot pointed at a missing agent falls back to the default
  template and loses its tool list. The Reviewer agent now has a shell limited to `npm run check`, read-only git
  and the look tool, and writes only under `docs/local/evidence/`.

### Commit review

The fast loop: minutes after a commit, not the next morning. `scripts/commit-review.mjs` (`npm run crew:review`)
runs in the background from a git `post-commit` hook shared by every lane. It skips a commit that touches
nothing under `src/` or `convex/`, a message with `[skip review]`, and any commit while `CREW_REVIEW=off`.

1. `npm run check` in that checkout, one at a time per checkout (free).
2. The diff goes inline to the Reviewer Bot with one `kirocrew chat --agent hauntplan-reviewer -m <prompt>`: no
   browser and no tools, so no approval cards. It answers PASS or FAIL and at most eight `file:line` findings
   against the steering, `DESIGN.md`, `.design/vetoes.md` and the layer rule in `ARCHITECTURE.md`.
3. The report is `.context/commit-reviews/<sha>.md` in the main checkout, and a macOS notification shows the verdict.

`npm run crew:review` reviews HEAD now; `-- <sha>` reviews one commit; `-- --dry-run` prints the prompt;
`-- --install` and `-- --uninstall` add and remove the hook (it refuses to overwrite a `post-commit` that is not
its own). Cost: one Reviewer chat per code commit.

### Nightly schedule

From 2026-11-09 the weekly jobs became nightly; from 2026-11-10 the P2 backlog builds one row an hour and the Reviewer runs
every two hours. Each agent job reports into its Bot's thread (the bell, then View last result).
`node scripts/crew-nightly.mjs` shows the jobs; `--apply` registers them and removes the weekly ones;
`--builder-model <id>` picks Builder's model (the open-weight bake-off decides it). Crew runs as a macOS LaunchAgent, so
the Mac must be awake with the user signed in, and the Kiro CLI must be signed in.

| Time (America/Los_Angeles) | Job | What it does | Credits |
|---|---|---|---|
| 12:30 AM, then every 2 h | check | `npm run check` and the perf probe on committed `main`, in its own detached worktree | none |
| 1:00 AM | Builder | one roadmap row: grep first, a lane, a spec if missing, then `kirocrew run` on its `tasks.md`; stops at `in review`; 2 h | Builder's model |
| every hour at :15 | P1/P2 Builder | the first `ready` row of `.kiro/roadmap/p1.md`, then of `.kiro/roadmap/p2.md`, following its brief beside the list (`p1/<id>.md` or `p2/<id>.md`); one lane; before and after shots with `scripts/shots.mjs`; stops at `in review`; 55 min | Haiku 5.5 |
| every 2 h at :45 | Reviewer | up to three finished, unreviewed lanes: `npm run check`, `compare.png` and a phone compare from `scripts/shots.mjs`, `review.md` verdict; never edits | Sonnet 4.5 |
| odd hours at :40 | Ferryman | each lane the Reviewer passed becomes a PR, ready for review, with its before and after pictures (`scripts/crew-pr.mjs --open`, pictures on the `pr-shots` branch); never merges | none |
| 7:30 AM, 12:30 PM, 5:30 PM | Scout | a brief of what changed since the last one; `No change` when nothing did | Haiku 4.5 |
| 9:15 AM, and after each deploy | Zombie | walks the live guest page on a phone (free script), then judges the shots into `report.md` | Haiku 4.5, one short turn |

**From a passed lane to a PR.** `npm run crew:pr` lists lanes whose `review.md` says PASS and that have no PR.
`npm run crew:pr -- --open` pushes each branch and opens a PR, ready for review, with the verdict as its body. It costs no
credits and never merges. The repo is public, so opening a PR publishes the branch. From 2026-11-10 the owner chose to have the Ferryman job do it
every two hours, never merges; the owner merges.

Agent jobs run with tool approval on (`--approval-mode auto`): a headless wake otherwise denies every tool not on
the allow list, which is why no weekly run produced work. The guard is the lane, not the allow list: every job
works in a worktree, and the prompts forbid push, merge, deploy, publishing, paid calls and marking a row `done`.
Jobs auto-pause after two failures in a row. Review or pause them with `kirocrew cron list` or the dashboard's
Schedule page. Lessons from the owner's corrections are saved with `kirocrew learn`, prefixed "In Hauntplan", because
the CLI cannot scope a lesson to one repository.

## Lanes: several agents at once

A lane is one spec, on its own branch, in its own git worktree, owning its own files. The rules every agent
follows are in `.kiro/steering/lanes.md` (always on). This is how the lanes are run.

1. **Make the lane.** `npm run lane -- <name>` creates `.worktrees/<name>` on branch `lane/<name>`,
   links `.env.local` and the entries of `docs/local` from the main checkout, runs `npm ci`, and prints a dev
   port of its own. `npm run lane -- --list` and `npm run lane -- --remove <name>` do what they say; remove
   refuses a lane with uncommitted work.
2. **Three writing lanes at a time.** The Task Runner takes up to three runs at once, and three is about what
   one person can review properly. A worktree does not separate ports or databases: each lane gets its own
   dev port, and only one lane at a time changes `convex/`, because every lane shares the dev deployment.
3. **Reading fans out freely.** Finding call sites, summarising a file, checking a doc: hand these to the
   `scout` agent (`.kiro/agents/scout.json`, read-only, small model), as many at once as the question needs.
4. **The roadmap is the queue.** A lane takes the first `ready` row of `.kiro/roadmap/roadmap.md`, marks it
   `running`, and stops at `in review`. Stages hand work to each other through that file, not through one
   supervising agent's memory.
5. **Done means evidence.** `npm run gates` passes (`npm run check`, unused code, `npm test` for the pure layers and the sim
   property check), and the row's acceptance line is shown in a screenshot of the view under `docs/local/evidence/`.
   The owner merges and marks `done`.

Kiro has six ways to run more than one agent, and they suit different jobs:

| Mechanism | Where | Good for |
|---|---|---|
| Spec, "Run all tasks" | IDE, CLI, Web | independent tasks inside one spec, in concurrent waves |
| Sub-agents | IDE, CLI, Web | research fan-out, design variants, a builder with a reviewer that sends work back (1 to 10 passes) |
| Workflows (opt-in) | IDE, CLI, Web | a fixed pipeline of steps, loops and parallel branches; each step starts with fresh context |
| Cloud sessions | Web | work that carries on with the laptop closed; up to 10 in parallel |
| Headless CLI | `kiro-cli chat --no-interactive` | one scripted run per worktree, with the agent, model and trusted tools on the command line |
| Kiro Crew | `kirocrew` | background sub-agents (`kirocrew spawn run`), the Task Runner on a spec, scheduled jobs, lessons |

## The Task Runner, safely

- **Only ever in a lane.** After each passed step it commits with `git add -A`, and when its reviewer fails a
  step it runs `git reset --hard HEAD~1`. In a checkout where another session has uncommitted work, that would
  sweep the work into a commit or delete it.
- **What it gives.** A fresh session per step, a checkpoint to resume from, three attempts before it re-plans,
  and an independent reviewer session that reads the real `git diff` instead of the builder's own report.
- **Set a build gate.** A reviewer that errors counts as a pass, so a step should also have to compile. In
  `~/.kiro/crew/config.json`, `taskrunner.test_command` is an argument list run without a shell (so no `&&`):
  `["npm", "run", "gates"]` (the build and lint, then unused code, the tests and the sim property check), with
  `taskrunner.require_verification` set to `true`. Restart the gateway after.
  These two settings belong to the Crew install, not to this repository: they apply to every project the Task
  Runner is used on.
- **Unattended runs deny by default.** A standalone `kirocrew run` uses a tool only if it matches
  `hooks.auto_approve_tools`; anything else is rejected. Keep that list to node, npm and git add/commit, and
  learn the exact tool titles from one run in the dashboard first.
- **Where this stands.** As of 2026-11-09 the lane tooling is in place and the Task Runner has not yet completed
  a run on this repository. The first run is done with someone watching.

## Models and cost

Credits are metered per model. The multipliers on this account on 2026-11-09 (`kiro-cli chat --list-models`),
and what each is for here until a small bake-off (the same task on three models, credits and pass or fail
noted) says otherwise:

| Model | Credits | Use |
|---|---|---|
| `qwen3-coder-next` | 0.05x | bulk reading where a miss costs nothing |
| `minimax-m2.1` | 0.15x | watching and summarising |
| `deepseek-3.2`, `minimax-m2.5` | 0.25x | read-only research; checking a screenshot against an acceptance line |
| `claude-haiku-4.5` | 0.40x | the `scout` agent; mechanical edits from a tight spec |
| `glm-5` | 0.50x | a second opinion from another model family |
| `auto` | 1.00x | the default for building |
| `claude-sonnet-4.5` | 1.30x | hard or spatial work, and the retry after a smaller model fails |

- **A script instead of an agent, wherever one will do.** Command hooks cost nothing, and neither does a
  scheduled job that runs a shell command (`kirocrew cron add ... --command`). The build, lint, repo guard,
  screenshot script and perf probe are all scripts.
- **Pin the model per run,** with `--model` on `kirocrew spawn run`, `kirocrew chat` or `kiro-cli chat`; it
  outranks every other setting. Do not switch model in the middle of a session: it can drop the prompt cache.
- **Short, fresh sessions.** The Task Runner starts one per step and a workflow one per step; a worker ends
  with a ten-line report so the lead reads a summary, not a transcript.
- **Parallel multiplies.** Three sub-agents cost three times one. Go parallel only where the lanes are truly
  independent.
- **No idle wakes.** Heartbeat and monitor wakes use credits. After enabling a Bot, an app or a schedule, check
  `/usage` in the CLI and `kirocrew cron list`.

## Guard rails

- `.kiro/hooks/protect-paths.json` runs `scripts/kiro-protect.mjs` before any write tool and refuses a write to
  `.kiro/roadmap/north_star.md` or an env file. `PreToolUse` is the only trigger that can block: exit 0 allows,
  exit 2 denies with the reason on stderr.
- `.kiro/hooks/finish-check.json` builds and runs the repo guard every time an agent stops.
- A read-only agent (`scout`, `design-critic`) cannot edit by construction: its only tool is `read`.

## What the docs recommend (and we adopt)

- **Steering files**: short, direct, checkable rules anchored to files or symbols; state the rule then the reason;
  project rules in the workspace root, personal habits in the global root. `always` is the only inclusion mode that
  reliably reaches every backend; `manual` may not reach a turn over ACP.
- **Specs for autonomy**: refine a request into a spec before running it; name the files, functions and commands;
  plan before run; set a test command that fails when nothing runs. Ours is `npm run gates`: build, lint, unused code, the pure layers' tests and the sim property check; the views are still verified by looking.
- **Memory**: must-follow rules go in steering or lessons, never in free memory; keep `projects.md` current; use
  incognito or temporary mode for anything sensitive.
- **Bots**: one Bot per project or concern; measurable key results; approve tool capabilities one card at a time.
- **Hooks**: `PreToolUse` is the only hook that can block (exit 2 denies, and a crash also denies, so a broken deny
  hook fails safe); `Stop` can keep a session going with a JSON `block` decision. Test a hook before relying on it.
- **Scale by stages, not by one supervisor.** The Kiro team's own report on merging a thousand PRs: human attention
  runs out near fifty concurrent sessions, a single coordinating agent becomes the bottleneck, so name the stages
  (triage, implement, review, merge), put a queue between them, add repo-level memory before adding sessions, move
  one recurring chore to a schedule first, and set up an audit trail and host-level permissions from the start.
- **Cost**: every reasoning turn draws on the plan; three subagents cost three times as much; use scripts for
  deterministic checks and cheaper models for routine supervision.
- **Do not paste secrets or regulated data into Crew.** The gateway says what you send may be logged by the model
  provider. Ours stay in `.env.local` and the secrets vault.

## Sources

- Kiro Crew docs: https://kiro.dev/docs/crew/ · steering: https://kiro.dev/docs/crew/capabilities/steering/
- KiroCrew repository docs (task runner, steering and hooks, crew members, memory and learning):
  https://github.com/kirodotdev/KiroCrew/tree/main/src/kiro_crew/docs
- Introducing Kiro Crew: https://kiro.dev/blog/introducing-kiro-crew/
- Software factory, 1,000 PRs in a week: https://kiro.dev/blog/software-factory-1000-prs/
- Roadmap app proposal (the `.kiro/roadmap/` convention): https://github.com/kirodotdev/KiroCrew/issues/5500
- Task Runner (git coordination, self-review, test verification): https://kiro.dev/docs/crew/features/task-runner/
- Sub-agents: https://kiro.dev/docs/custom-agents/subagents · workflows: https://kiro.dev/docs/workflows ·
  cloud sessions: https://kiro.dev/docs/cloud-sessions · headless CLI: https://kiro.dev/docs/cli/headless/ ·
  models: https://kiro.dev/docs/models/ · hooks: https://kiro.dev/docs/hooks/types/
- Field notes: https://builder.aws.com/content/2wXkXD3KWaXO3hkPbhmdj78xTZO/taking-kirocrew-for-a-spin ·
  https://builder.aws.com/content/3HYByHPgtbAQqGjoelhwVLzem7j/getting-started-with-kiro-crew
