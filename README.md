<h1 align="center"><img src="https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/readme-banner.jpg" alt="PartySim: your house, haunted" width="880"></h1>
<p align="center"><a href="https://github.com/thomasnguyen/partysim/actions/workflows/ci.yml"><img src="https://github.com/thomasnguyen/partysim/actions/workflows/ci.yml/badge.svg" alt="CI status"></a></p>

**Simulate your Halloween party in a haunted 3D model of your own house.**

Judging this repo? [FOR-REVIEWERS.md](FOR-REVIEWERS.md) is a five-minute map.

**[Open the app](https://partysim.app/)** · [A guest's invite](https://partysim.app/?invite=1&to=Mabel) · [Video](https://youtu.be/TODO) · [The `.kiro` folder](.kiro)

![Night falls on the house, Flow names the drinks line and a second table fixes it, then a guest's RSVP walks up the path](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/h0-hero-880.avif)

Built with Kiro for [Kiroween 2026](https://kiroween.devpost.com/), Costume Contest category.

### Try it in a minute

1. [Open the app](https://partysim.app/) on a laptop. The house is a real floor plan, already at the party.
2. Tap the sun in the top pill. The house turns over to night, room by room.
3. Tap **Flow** on the left. One sentence names the night's worst spot; tap its fix and the same night replays.
4. Tap **Shop**. Every prop in the house is a real product with a price.
5. Tap **Preview my invite**. That is what each guest gets on their phone.

## What it does

**1. It simulates the night.**

- Up to 80 guests arrive with friends, queue for drinks, talk in circles, dance and jump when the reaper moves. Each has a mood and a reason when it drops.
- Flow, a heat map of the crowd, shows where people pile up. One sentence names the worst spot and offers a one-tap fix.
- The night replays on the same seed (the same guests making the same choices), so before and after compare fairly. The numbers are illustrative.

![Flow names the drinks line, one tap adds a second drinks table, and the same night replays](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/r2-the-fix-label.avif)

- **Every guest has a brain.** Thirst, hunger, space and fun, the friends they came with, and a memory of their night. They post about it as it happens; every post is a real moment from the simulation.

![The party feed: guests post about their night as it plays, "40 minutes in the drinks line. 40." with +10 feel the same, "the reaper got me and i screamed and i LOVED it", "just met Flora by the drinks table"](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/r10-feed-label.avif)

- **Ask Jack.** Jack, the co-host, reads the night and answers in plain words, with a fix you can tap and replay.

<p align="center"><img src="https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/r9-jack-story.avif" width="420" alt="Ask Jack, the co-host, what's wrong with the night: he names the dining room at 10 pm and offers to put out path lights and replay the same night"></p>

**2. You play with it.**

- Set a room's light, shut a door, push furniture to the wall, drag the drinks table and the fire pit.
- Place scare cues on the timeline (flicker a room, slam a door, roll fog) and add trouble (the ice runs out, the power trips).
- Decor goes onto a shopping list of real products with prices, buy links and a total against your budget.

![Point at a line on the shopping list and its pumpkins lift and glow in the house](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/r7-shop-glow-label.avif)

**3. The night becomes the invite.**

- Each guest gets a link with their name on it. A 22-second trailer flies through the house.
- On a phone, with no account, guests RSVP and see who else is coming.
- **Potluck:** the host lists what the party needs and each guest claims a slot.
- **Polls:** guests vote, and the bars fill in once they have.
- **Costume contest:** guests enter their costume, with a photo if they like, and vote for a favourite. The host can crown the leader, who gets the crown and confetti in the 3D party when the contest ends.
- **The wall:** guests leave a note for everyone coming.
- When a guest taps Going, a figure with their name walks up the path on the host's screen.

<p align="center"><img src="https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/r3-door.avif" width="360" alt="A guest's phone: their name on the front door, a tap, and the door swings open into the trailer"></p>

**4. It starts from your floor plan.** Upload a picture of a floor plan and its walls, rooms and doors are read from the drawn wall lines; anything uncertain is listed to check. Or draw one, or use one of three invented samples.

![A sample floor plan draws itself and the walls rise out of it; then a house gets its photos, a look dresses it, the list adds up, and night falls](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/s0-setup-v2-label.avif)

## How Kiro was used

Three Kiro surfaces built it: the **Kiro IDE** (its commits are tagged `[Kiro IDE]`), **Kiro CLI** (its spec mode wrote [the front door's spec](.kiro/specs/door-enter)), and the **Kiro Crew** (the scheduled builds below). Everything Kiro reads is in [`/.kiro`](.kiro):

| What | Count | Where |
|---|---|---|
| Specs | 32 (408 of 463 tasks ticked) | [`.kiro/specs`](.kiro/specs) |
| Steering files | 12, in all four inclusion modes | [`.kiro/steering`](.kiro/steering) |
| Hooks | 17, in 6 files (16 run a shell command, 1 asks an agent), on 8 kinds of trigger | [`.kiro/hooks`](.kiro/hooks) |
| Custom agents | 8, each with its own write scope | [`.kiro/agents`](.kiro/agents) |
| Powers | 3: Netlify Deployment (from the Kiro catalog), a read-only Convex power, and partysim-sim (the simulation's rules and property check) | [`.kiro/powers`](.kiro/powers) |
| MCP servers | 1 (Playwright, for screenshots) | [`mcp.json`](.kiro/settings/mcp.json) |
| Roadmap briefs | 65 one-page briefs | [`.kiro/roadmap`](.kiro/roadmap) |

Build and lint passed on three overnight builds that were wrong on screen, so every change is judged on pictures:

- **Specs and briefs** end in acceptance lines a screenshot can settle. Bigger features get a spec; small fixes get a one-page brief.
- **Steering** says [verify by looking](.kiro/steering/verify.md): a before and an after picture.
- **Hooks** lint on every save, build after each spec task, refuse writes to env files, trace every spec before a task runs, replay the simulation's properties when an agent stops, and check that `/.kiro` stays committed.
- **The reviewer** ([`reviewer.json`](.kiro/agents/reviewer.json)) can't edit code. It answers PASS or FAIL per acceptance line, with the pictures attached.
- **A seeded night** lets a picture prove a fix changed nothing else: the same seed replays the same numbers.
- **Correctness properties** are stated in 14 of the 32 specs (for example, "a shut door never cuts the party off"). Some are property tests written with [fast-check](https://fast-check.dev), which try a rule on generated inputs. [`scripts/sim-props.mjs`](scripts/sim-props.mjs) is a separate gate: it replays seeded nights headless and checks three of them, and a hook runs it when an agent stops. The rest are checked by hand.
- **Tests** were added in the hackathon's last week, after the picture review, because the pure layers had grown past what a picture can show. `npm test` runs 17 files and 104 tests in [`tests/`](tests), 50 of them property tests, for the plan, the simulation, the shop, the party record, Flow, Jack's reply checker and the trailer's schedule. Hooks run them after each spec task and when an agent stops. The views have no tests; they are still judged on pictures.
- **The property tests found seven bugs.** Each was fixed in its own commit. The list, with the failing example for each, is in [docs/GATES.md](docs/GATES.md#bugs-the-tests-found).
- **Gates.** Seven checks stand between a change and "done", from the spec trace to CI, and [docs/GATES.md](docs/GATES.md) says what each checks and when it runs. `npm run gates` runs the five that CI runs: build, lint, unused code, tests and the sim property check.

### The Crew

![The Kiro Crew: Dracula writes the brief, Frankenstein builds, the Grim Reaper passes or fails it on pictures, the Ferryman opens the pull request](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/crew.png)

A [Kiro Crew](docs/kiroween/kiro-crew.md) of eight Bots named for monsters works through the roadmap on a schedule, each build in its own git worktree (its own copy of the repo).

![Kiro Crew's run log, 13 November, 10:20 to 11:25 pm: Frankenstein looks for a row to build every 15 minutes, the Grim Reaper judges, the Ferryman opens pull requests every 30 minutes](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/crew-log.jpg)

The Crew opened 59 pull requests, and all 59 are on `main`. Frankenstein built 39 of them. Each of those pull requests opens with who did what ("Opened by **Ferryman**, the PartySim Crew's PR job. Built by **Frankenstein** (Kiro). Reviewed by **Grim Reaper** (Kiro): PASS.") and carries the Grim Reaper's whole review with its pictures: see [#6](https://github.com/thomasnguyen/partysim/pull/6), [#57](https://github.com/thomasnguyen/partysim/pull/57) and [#58](https://github.com/thomasnguyen/partysim/pull/58). Kiro Crew's own run log (above) shows the schedule at work: on 13 November between 10:20 and 11:25 pm, Frankenstein checked for work 5 times, the Grim Reaper judged 3 times and the Ferryman ran twice. Two examples:

- **[Pull request #6](https://github.com/thomasnguyen/partysim/pull/6).** Adding a second drinks table made the wait go from 3 minutes to 8, because guests walking to a table were not counted in its line. The brief spelled out the fix, Frankenstein applied it, and the Grim Reaper's picture shows 3 → 2 on the same night.
- **A number that told the wrong story.** With the food moved out to the lawn, the replay still counted guests stuck where the table used to stand. [Pull request #58](https://github.com/thomasnguyen/partysim/pull/58) counts plates served instead: 33 → 48 on the same night. The Grim Reaper passed it on a main-vs-branch picture.

## What's next

The guest logic is not about Halloween: friends, talk circles, lines, boredom between events, light, music and the layout work for any party. Weddings are first (Holly Trang, who art-directed PartySim, plans them), then birthdays, holiday parties and dinners at home.

## Run it locally

Needs Node 22 (the version in `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:5173
```

With no backend the app uses a sample house and keeps the party record in the browser. For the shared record, run [Convex](https://convex.dev) in a second terminal:

```bash
npm run convex     # convex dev: asks you to log in the first time
```

It writes `CONVEX_DEPLOYMENT` and `VITE_CONVEX_URL` to `.env.local`; restart `npm run dev` after.

Optional, set with `npx convex env set`: `AI_PROXY_URL`, `AI_PROXY_TOKEN`, `PLAN_READER_MODEL`, `COHOST_MODEL`. Without them the plan reader is off and Jack the co-host answers from a script.

```bash
npm run check      # build and lint
```

## Project map

```
src/
  layout/ editor/   the floor plan
  sim/              the simulation, pure TypeScript
  scene/            the 3D house and guests
  insight/ shop/    the fix, the shopping list
  trailer/ party/   the invite, the guest's replies
  ui/               host stages and guest page
convex/             backend
.kiro/              specs, steering, hooks, agents, powers, roadmap
```

See [ARCHITECTURE.md](ARCHITECTURE.md) and [docs/FEATURES.md](docs/FEATURES.md).

## License

[MIT](LICENSE)
