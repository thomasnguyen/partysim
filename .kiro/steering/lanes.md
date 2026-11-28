---
inclusion: always
---

# Lanes: working in parallel

Several agents may be working on this repository at once. A lane is one spec, on its own branch, in its own
git worktree, owning its own files. These rules keep lanes from colliding. How lanes are run (models, cost,
the Task Runner) is in `docs/kiroween/kiro-crew.md`.

- **Stay in your lane.** Your brief names the files you own. Do not edit a file outside it; if the task needs
  one, stop and report. Never edit `.kiro/roadmap/north_star.md` or an env file: a hook refuses both.
- **Work in a worktree, never in the main checkout.** `npm run lane -- <name>` makes one under
  `.worktrees/`. The Crew Task Runner commits with `git add -A` and undoes a failed step with
  `git reset --hard`, so it must never run where someone else has uncommitted work.
- **Shared decisions come first.** A token, shared type, store field or number that two lanes need goes into
  the spec's `design.md`, and into its home from `ARCHITECTURE.md`, before either lane builds on it.
- **Done means evidence.** `npm run check` passes and so does `npm run gates` (which adds unused code, `npm test` and
  the sim property check). A change to a pure layer carries a test. A change to a view is shown by looking: the roadmap
  row's acceptance line in a screenshot at real size under `docs/local/evidence/`. Move the roadmap row to `in review`,
  never to `done`.
- **Commit each finished task.** Make a focused commit as soon as a task is verified; do not save several
  completed tasks for one large commit. Give Kiro credit in the commit message only for changes Kiro actually
  wrote. Do not add a co-author trailer. Keep the copied baseline's source credit in `docs/PORT.md`.
- **If blocked or unsure, stop and report.** Do not guess, widen the task, or reuse a stale result.
- **Report in ten lines or fewer:** what changed for the viewer, the evidence path, what you did not verify.
