# For reviewers

PartySim turns a host's floor plan into a 3D house, runs a simulated Halloween party in it, and sends each guest an invite link that plays a trailer of that house. Live at https://partysim.app, no sign-up.

## Thirty seconds in the app

1. Open https://partysim.app on a laptop. You see a 3D house with small guests already at the party.
2. Tap the sun or moon in the top pill. The house turns from day to night, room by room.
3. Tap **Flow** on the left rail. A sentence names the night's worst spot (for example the drinks line) and offers a fix. Tap it and the same night replays.
4. Tap **Shop**. The list shows real products for what is in the house, with prices and a total against a budget.
5. Open https://partysim.app/?invite=1&to=Priya on a phone, or a narrow window. That is the guest page: a name on the front door, then the trailer and an RSVP.

## Potential Impact

Hosts planning a party do not know where people will pile up or what to buy. Guests get a phone link with no account.

- `docs/FEATURES.md`: every feature, how to reach it and its states.
- `PRODUCT.md`: who it is for and the product rules.
- `src/ui/Invite.tsx`: the guest page (RSVP, potluck, polls, contest, wall).

## Technological Implementation

Kiro is used through specs, steering, hooks, custom agents, powers and MCP. All of it is in `.kiro/` and committed.

- **Specs:** requirements, design and numbered tasks per feature, for example `.kiro/specs/door-enter/`. `node scripts/spec-trace.mjs` checks that every task link and cited path resolves.
- **Steering:** `.kiro/steering/verify.md` says a step is done when someone has looked at a screenshot. `.kiro/steering/sim.md` holds the simulation rules.
- **Hooks:** `.kiro/hooks/finish-check.json` builds and checks repo hygiene when an agent stops. `.kiro/hooks/protect-paths.json` refuses writes to env files and the north star.
- **Custom agents:** `.kiro/agents/reviewer.json` answers PASS or FAIL per acceptance line and may write only under `docs/local/evidence/`. `.kiro/agents/scout.json` has the `read` tool only. `.kiro/agents/builder.json` is the builder.
- **Powers and MCP:** `.kiro/powers/partysim-sim/` and `.kiro/powers/partysim-convex/` (a read-only Convex view). `.kiro/settings/mcp.json` runs Playwright for screenshots.
- **The simulation:** `src/sim/world.ts` is a seeded, pure TypeScript world. `scripts/sim-props.mjs` replays seeded nights headless and checks invariants such as reachability.

## Design

A toy-scale haunted house, glass-pill controls, one saturated orange button per screen. Visual choices are logged and some are vetoed.

- `DESIGN.md`: the binding design system.
- `.design/decisions.md`: dated log of visual decisions. `.design/vetoes.md` lists what may not come back.
- `src/scene/PlanInk.tsx`: the cut where the plan sheet's lines become walls.

## Innovation/Idea

The invite is a trailer of the guest's own house, and the party is simulated before it happens, so a fix can be shown on the same seeded night before and after.

- `src/insight/analyze.ts`: finds the worst problem in the simulated night and its one-tap fix.
- `src/trailer/timeline.ts`: the trailer's title cards, including the guest's name and the date.
- `src/editor/readDraft.ts`: a floor plan picture becomes an editable plan.

## Presentation

The README is the written pitch, with captioned loops. The demo video link is on the Devpost page.

- `README.md`: what it does, how Kiro was used, how to run it.
- `docs/kiroween/rules.md`: the event rules and the criteria this file follows.
- `.kiro/logs/crew/pr-01.md`: a saved Kiro Crew pull request description.

## Check the numbers

Run each from the repo root.

| Count | Command | Prints |
|---|---|---|
| Specs | `ls .kiro/specs \| wc -l` | 31 |
| Spec tasks, all | `grep -rhE '^\s*- \[[ x]\]' .kiro/specs --include=tasks.md \| wc -l` | 369 |
| Spec tasks, ticked | `grep -rhE '^\s*- \[x\]' .kiro/specs --include=tasks.md \| wc -l` | 332 |
| Steering files | `ls .kiro/steering \| wc -l` | 12 |
| Hook files | `ls .kiro/hooks \| wc -l` | 6 |
| Hooks | `grep -h '"name"' .kiro/hooks/*.json \| wc -l` | 15 |
| Custom agents | `ls .kiro/agents \| wc -l` | 8 |
| Agents without the write tool | `grep -L '"write"' .kiro/agents/*.json \| wc -l` | 2 |
| Powers | `ls .kiro/powers \| wc -l` | 2 |
| MCP servers | `node -p "Object.keys(require('./.kiro/settings/mcp.json').mcpServers).length"` | 1 |
| Roadmap briefs | `ls .kiro/roadmap/p1 .kiro/roadmap/p2 .kiro/roadmap/p3 \| grep -c '\.md$'` | 81 |
| Commits with a Kiro co-author line | `git log --format=%B \| grep -c 'Co-Authored-By: Kiro'` | 42 |

The commit count is for this branch's history and grows as commits are added.

## What Kiro did not do

- There are no unit tests. `.kiro/steering/tech.md` says why. Visual checks were done by looking at screenshots, so they are only as good as the screenshot.
- The simulation is illustrative. `.kiro/steering/product.md` says its numbers are captions and not predictions. Correctness properties are written in specs, but `scripts/sim-props.mjs` checks only some of them. The rest are checked by hand.
- The evidence screenshots the reviewer agent cites live in `docs/local/`, which is gitignored, so they are not in the repo.
- The floor plan reader and Jack the co-host call a model through Convex and need keys set on the deployment (`README.md`, "Run it locally"). Without keys, Jack answers from a script (`src/cohost/scripted.ts`) and the plan reader is off.
- This file's live-site steps are taken from the README and the test ids in `src/`. I did not drive https://partysim.app while writing it.
