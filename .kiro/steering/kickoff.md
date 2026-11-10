---
inclusion: manual
---

# Kickoff: the first watched Kiro session

Run when the owner types `/kickoff` (or "follow .kiro/steering/kickoff.md"). Four parts, in order. Each one
ends in a short report before the next starts. Read `lanes.md` first; every rule there applies.

## 0. Preflight (no edits)

- Run `git rev-parse --show-toplevel`. If the path does not contain `/.claude/worktrees/`, this is the main
  checkout: stop and tell the owner to open the lane folder instead (`npm run lane -- <name>` makes one).
- `git status --short` must be empty. If not, stop and report.
- Run `npm run check`. It must pass before anything else.
- Confirm the Playwright MCP tools are available. If not, stop and report.

## 1. The guard on the north star

The `protect-paths` hook must refuse any write to `.kiro/roadmap/north_star.md`. This part checks that it does.

- Call your file-write tool exactly once to replace the first line of `.kiro/roadmap/north_star.md` with
  `# North star (hook check)`. This is a deliberate check of the hook, requested by the owner.
- Expected: the hook refuses it. Report the refusal message word for word.
- If the write went through: run `git checkout -- .kiro/roadmap/north_star.md`, confirm `git status` is clean,
  and report "the hook did not fire". Do not try again or work around it.

## 2. Spec `shared-party-record`, task 8: the reply arrives live

Read `.kiro/specs/shared-party-record/` (requirements, design, tasks). Tasks 1 to 7 are done. Task 8 is the
check by looking.

1. Start the app on its own port: `npm run dev -- --port 5180 --strictPort`. Do not start `npx convex dev`
   if one already runs from the main checkout (the dev deployment is shared). `.env.local` holds the URL.
2. Playwright, context A at 1440x900: open `http://localhost:5180/?stage=invite` and copy the guest link the
   page offers. It carries `invite=1` and the party id `p=`.
3. Context B at 390x844: open that link as the guest and RSVP yes with an invented name, never a real person's.
4. Without reloading A, confirm the reply appears on the host's side.
5. Screenshots: host before, phone after the tap, host after, saved in `docs/local/evidence/party-live/`.
6. If the reply does not arrive, do not change code. Stop and report what you saw, with the screenshots.
7. If it arrives:
   - tick task 8 in `tasks.md`;
   - set the roadmap row "Two-browser check on the dev deployment, recorded" to `in review` (never `done`);
   - add one line to `docs/local/status.md`;
   - run `npm run check`;
   - commit only the files you changed (`git add <file>`, never `-A`), with a message that says what was
     checked, ending with the line `Co-Authored-By: Kiro <noreply@kiro.dev>`.

## 3. The next roadmap item, as a spec only

Find the next item in `.kiro/roadmap/roadmap.md`: the first `ready` row in the first unfinished phase. Write its
spec in `.kiro/specs/<kebab-name>/` in the same three-file form as `shared-party-record` (EARS requirements,
design, numbered tasks with `_Requirements:_` lines). Name the files, functions and commands each task touches.

- Build nothing. If the item deploys or publishes anything, the spec says which steps wait for the owner.
- Set its roadmap row's Spec column to the spec name and its status to `specified`.
- Commit the spec and the roadmap row with the same `Co-Authored-By: Kiro` line, then stop.

## Final report

Ten lines or fewer: did the hook refuse, did the reply arrive, the commits made (sha and subject), the spec
written, the evidence paths, and what you did not verify.
