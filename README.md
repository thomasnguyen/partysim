<h1 align="center"><img src="docs/readme/banner.avif" alt="PartySim: your house, haunted. The real app at night, guests moving through the house and back yard" width="880"></h1>

<p align="center">
  <a href="https://kiroween.devpost.com/"><img src="https://img.shields.io/badge/%F0%9F%8E%83%20Kiroween-2026-ff8a3d?style=for-the-badge&labelColor=2a1526" alt="Kiroween 2026"></a>
  <a href=".kiro"><img src="https://img.shields.io/badge/%F0%9F%91%BB%20Built%20with-Kiro-cfbaff?style=for-the-badge&labelColor=2a1526" alt="Built with Kiro"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-ffc93f?style=for-the-badge&labelColor=2a1526" alt="License: MIT"></a>
  <a href="https://partysim.app"><img src="https://img.shields.io/badge/%E2%96%B6%20Live-partysim.app-e2612a?style=for-the-badge&labelColor=2a1526" alt="Live at partysim.app"></a>
</p>
<p align="center">
  <img src="https://img.shields.io/badge/React-19-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=react&logoColor=cfbaff" alt="React 19">
  <img src="https://img.shields.io/badge/three.js-r187-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=threedotjs&logoColor=ffc93f" alt="three.js r187">
  <img src="https://img.shields.io/badge/React%20Three%20Fiber-9-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=threedotjs&logoColor=cfbaff" alt="React Three Fiber 9">
  <img src="https://img.shields.io/badge/Convex-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=convex&logoColor=ffc93f" alt="Convex">
  <img src="https://img.shields.io/badge/TypeScript-7-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=typescript&logoColor=cfbaff" alt="TypeScript 7">
  <img src="https://img.shields.io/badge/Vite-8-3a1c30?style=for-the-badge&labelColor=1c0f1a&logo=vite&logoColor=ffc93f" alt="Vite 8">
  <a href="https://github.com/thomasnguyen/partysim/actions/workflows/ci.yml"><img src="https://github.com/thomasnguyen/partysim/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
</p>

**Simulate your Halloween party in your own house. The invite is a horror trailer.**

PartySim turns a host's floor plan into a toy 3D house, rehearses the Halloween party in it with up to 80 tiny guests, shows what to buy, and sends each guest a link that plays a trailer of the house with their name and the date on it.

Built with Kiro for [Kiroween 2026](https://kiroween.devpost.com/), in the Costume Contest category. A crew of Kiro agents opened 103 of this repo's 104 pull requests, and each one was reviewed on before-and-after pictures ([how Kiro was used](#how-kiro-was-used)).

New here? [FOR-REVIEWERS.md](FOR-REVIEWERS.md) is a five-minute map of the repo.

**[Open the app](https://partysim.app/)** · [A guest's invite](https://partysim.app/?invite=1&to=Mabel) · [Video](https://youtu.be/WUU5DNS0z84) · [The `.kiro` folder](.kiro)

![The same house turns from daylight to haunted night with one tap on the sun, while the guests keep walking in](docs/readme/flip.avif)

### Try it in a minute

1. [Open the app](https://partysim.app/) on a laptop. Juniper House, an invented starter plan, is at the party, paused at 9:30 pm on the drinks line.
2. Tap **Set out a second drinks table**. The same night replays with it, and the wait per drink shows before and after.
3. Tap **Flip to day**. The house turns over, room by room.
4. Tap **Shop**. Every prop in the house is a real product with a price.
5. Tap **Preview my invite**. That is what each guest gets on their phone.

## Why PartySim exists

A party is one of the few times a whole circle of friends ends up in one room. People get that less than they used to, and hosting one is hard.

1. **Friends see each other a third as much as they did.** Americans spent about **60 minutes a day** with friends in person in 2003 and about **20 minutes** in 2020. For people aged 15 to 24 the drop was **nearly 70%**, from about 150 minutes a day to 40 ([U.S. Surgeon General's advisory, 2023](https://www.hhs.gov/sites/default/files/surgeon-general-social-connection-advisory.pdf), from the American Time Use Survey as analysed by [Kannan & Veazie, 2023](https://pubmed.ncbi.nlm.nih.gov/36618547/)).
2. **Hosts worry most about the guests.** In a 2023 poll of 2,000 US adults, **3 in 4** felt stressed about hosting guests that year. The top worry was making sure everyone enjoys themselves (**32%**). **28%** felt they don't have enough space, and **27%** said their guests at least sometimes have to stand ([Talker Research, 2023](https://talker.news/2023/10/25/survey-reveals-the-most-stressful-things-about-hosting-during-the-holidays/); a commercial poll, not a study).
3. **A yes is not a guest.** At holiday parties run on RSVPify, **49%** of the guests who said yes never checked in at the door in 2021, and **41%** in 2025. Its advice is to plan for 55 to 60% of your yeses ([RSVPify](https://rsvpify.com/yes-ghost-holiday-party-rsvp-data/); one platform's events, not a national sample).
4. **People underrate how much an invite means.** Across a series of preregistered experiments, people who reached out to someone underestimated how much it was appreciated, and the gap was larger the more surprising the message and the weaker the tie ([Liu, Rim, Min & Min, 2023, *Journal of Personality and Social Psychology*](https://pubmed.ncbi.nlm.nih.gov/35816566/)).
5. **Halloween is a $13.5 billion night, and decorations are a third of it.** That is the National Retail Federation's forecast for 2026, when **74%** of Americans planned to celebrate. **78%** planned to buy decorations, for **$4.3 billion**, more than candy ($4.1 billion) and close to costumes ($4.4 billion) ([NRF, 2026](https://nrf.com/media-center/press-releases/nrf-halloween-survey-shows-consumer-spending-expected-to-reach-13-5-billion)). In 2025, **32%** planned to throw or go to a party ([NRF, 2025](https://nrf.com/media-center/press-releases/nrf-consumer-survey-finds-halloween-spending-to-reach-record-13-1-billion)).
6. **A party is many small conversations.** Conversations that form on their own top out at about **four people**, and larger groups split into new ones ([Dunbar, Duncan & Nettle, 1995, *Human Nature*](https://link.springer.com/article/10.1007/BF02734136)). With normal voices, about **five** people standing half a metre apart is the physical limit of a circle ([Dunbar, 1993, *Behavioral and Brain Sciences*](https://mnytud.arts.unideb.hu/tananyag/dunbar.htm)).

What PartySim does with this:

- **Rehearse the night before it happens.** Up to 80 guests walk your real floor plan, gather in talking circles of 2 to 5 (`CIRCLE_MAX` in `src/sim/tuning.ts`), queue for food and drinks, and complain they can't hear when they try to talk too close to the speaker. One sentence names where the night goes wrong, with a fix you can replay. The simulation is a picture, not a prediction.
- **Buy for your house, not the store aisle.** Everything you place is a real product with a price, a store link and a total against your budget.
- **Send an invite that is about them.** Each guest's link has their name on the front door and a trailer card with their name and the date. RSVP is one tap; potluck, polls, the costume contest and the wall are on the same page.

## Features

The host walks through three stages: **Your house**, **The night** and **The invite**. The guest gets one link and needs no account.

| | |
|---|---|
| **The flip** | Tap the sun or moon. The house turns from day to night over 2.8 seconds, room by room, while the party carries on. |
| **The trailer** | A 22-second camera flight over the house at night, with title cards. **Save trailer** downloads it as a video with the party's sound. |
| **The invite** | Each guest opens a link with their name on the front door. In the trailer, one card carries their name and the date, just before the scare. |
| **The picture is the shopping list** | Everything in the house is on a list of real products, with prices, store links and a total against your budget. |

### 1. Your house

- **Read a floor plan picture.** Upload a PNG, JPEG, WebP or PDF. A vision model reads its rooms, walls and doors, the picture stays under the editor as tracing paper, and anything uncertain is listed to check. It needs a model key on the backend; without one, it is off.
- **Or draw it.** The plan editor has undo and redo. The app opens on Juniper House, an invented starter plan; three more invented samples ship: Corner Cottage, Long Bungalow and Lantern Court.
- **Set the night:** the date, when the doors open, how many guests (up to 80), a guest list and a decor budget. Four photos of your rooms stay on your device.
- **Next,** and the walls rise out of the plan's ink.

![The sample floor plan picture is read into six rooms, drawn as a plan on the sheet, and its walls rise](docs/readme/setup.avif)

### 2. The night

The house stands in its yards, and the party plays from 8 pm to 2 am at one party minute a second, or 4x and 8x. Drag the playhead to jump.

- **Every guest has a night.** Guests arrive with friends, queue for drinks and food, talk in circles, dance by the speaker and jump when the reaper moves. Each has a mood and a reason when it drops. Tap a guest to read their night so far. The party feed posts real moments from the simulation in the guests' own words.
- **Flow.** A heatmap of the crowd with six lenses: Flow, Talk, Dance, Lines, Loud and Food. One sentence names the night's worst spot and offers a fix. One tap applies it and replays the same night on the same seed, so before and after compare fairly. The numbers are illustrative.
- **Events.** Drop games, moments and scares on the timeline from a library: beer pong, a costume contest, a DJ set, a midnight toast and more. Each has a time, a place, who runs it and what to bring. Cue a scare in a room (a flicker, a door slam, fog), rehearse trouble (the ice runs out, the power trips), and copy the whole night as a run of show.
- **Dress the house.** Pick a look (Pumpkin patch, Graveyard, Full haunt) or place decor one piece at a time. Set each room bright, cozy or dark. Move the drinks table, the food, the speaker and the reaper, and the guests react.
- **Ask Jack.** Jack, a jack-o'-lantern co-host, reads the night and answers in two sentences, with at most one fix you can tap. A text model writes his words when the backend has a key; otherwise he answers from a script built on the same data.
- **Shop.** The list groups products by kind or by place, ticks off what you already own, and copies as text. Point at a line and its props light up in the house.
- **Sound.** Night air, a crowd murmur, a doorbell on arrivals, screams on scares, a DJ at the speaker and recorded button clicks. Background music plays in the host's app only.

![Flow on at 9:36 pm: the lens strip, the drinks line named over the house with its one-tap fix, Jack's nudge and a guest's post in the party feed](docs/readme/night.webp)

<table>
<tr>
<td width="50%"><img src="docs/readme/fix.avif" alt="Flow names the drinks line, one tap adds a second drinks table, and the same night replays"></td>
<td width="50%"><img src="docs/readme/guest-card.avif" alt="Tap a guest in the backyard and their card opens: who they came with, who they met, and their night so far"></td>
</tr>
<tr>
<td><img src="docs/readme/shop.avif" alt="Point at the jack-o'-lanterns line on the shopping list and the pumpkins glow and lift in the house"></td>
<td align="center"><img src="docs/readme/jack.avif" width="300" alt="Ask Jack what's wrong with the night: he names the drinks line at 10 pm and offers a second drinks table"></td>
</tr>
</table>

### 3. The invite

- **Preview it.** Stage 3 shows the guest page in a phone frame. Pick who it's for, then copy the link or a ready-to-send message.
- **Pulse.** Replies come in live: who is going, the potluck, the polls, the contest and the wall.
- **The guest page.** Their name on your front door. One tap opens it and the trailer plays. Then RSVP (Going, Maybe, Can't), add it to a calendar, and:
  - **Bring:** claim a potluck slot, or add what you're bringing.
  - **Tonight:** the night's events, where they happen and what to bring. Sign up for a game.
  - **Vote:** the polls. The results show once you have voted.
  - **Contest:** enter your costume, with a photo if you like, and vote for a favourite. The host can crown the leader, who wins in the 3D party when the contest ends.
  - **Wall:** a note for everyone coming.
- **Walk-ins.** When a guest taps Going while the host is watching, a little figure with their name walks up the path on the host's screen.

<table>
<tr>
<td width="34%" align="center"><img src="docs/readme/invite.avif" alt="A guest's phone: Mabel over the front door, a tap, the door swings open into the trailer, and the card with her name and the date"></td>
<td width="66%"><img src="docs/readme/stage3.webp" alt="Stage 3: the Pulse of replies beside the guest page in a phone frame"></td>
</tr>
</table>

![The guest page on a phone: the name and date with the RSVP row, the potluck, the polls and the costume contest, and the wall](docs/readme/guest-page.webp)

## How Kiro was used

The full write-up is [docs/kiro-usage.md](docs/kiro-usage.md). In short:

Four Kiro surfaces had a part: **Kiro CLI** (its spec mode wrote [the quality-gates spec](.kiro/specs/quality-gates), and builds ran headless, one per worktree), the **Kiro Crew** (the scheduled builds below), the **Kiro IDE** (spec work on the bigger features) and Kiro Web (a quick question now and then). Everything Kiro reads is in [`/.kiro`](.kiro):

| What | Count | Where |
|---|---|---|
| Specs | 32 (408 of 449 tasks ticked) | [`.kiro/specs`](.kiro/specs) |
| Steering files | 12, in all four inclusion modes | [`.kiro/steering`](.kiro/steering) |
| Hooks | 17, in 6 files (16 run a shell command, 1 asks an agent), on 8 kinds of trigger | [`.kiro/hooks`](.kiro/hooks) |
| Custom agents | 8, each with its own write scope | [`.kiro/agents`](.kiro/agents) |
| Powers | 2 of our own: a read-only Convex power, and partysim-sim (the simulation's rules and property check). Netlify Deployment came from the Kiro catalog | [`.kiro/powers`](.kiro/powers) |
| MCP servers | 1 (Playwright, for screenshots) | [`mcp.json`](.kiro/settings/mcp.json) |
| Roadmap briefs | 118 one-page briefs | [`.kiro/roadmap`](.kiro/roadmap) |

Build and lint passed on three overnight builds that were wrong on screen, so every change is judged on pictures:

- **Specs and briefs** end in acceptance lines a screenshot can settle. Bigger features get a spec; small fixes get a one-page brief.
- **Steering** says [verify by looking](.kiro/steering/verify.md): a before and an after picture.
- **Hooks** lint on every save, build after each spec task, refuse writes to env files, trace every spec before a task runs, replay the simulation's properties when an agent stops, and check that `/.kiro` stays committed.
- **The reviewer** ([`reviewer.json`](.kiro/agents/reviewer.json)) can't edit code. It answers PASS or FAIL per acceptance line, with the pictures attached.
- **A seeded night** lets a picture prove a fix changed nothing else: the same seed replays the same numbers.
- **Correctness properties** are stated in 14 of the 32 specs (for example, "a shut door never cuts the party off"). Some are property tests written with [fast-check](https://fast-check.dev), which try a rule on generated inputs. [`scripts/sim-props.mjs`](scripts/sim-props.mjs) is a separate gate: it replays seeded nights headless and checks three of them, and a hook runs it when an agent stops. The rest are checked by hand.
- **Tests** were added in the hackathon's last week, after the picture review, because the pure layers had grown past what a picture can show. `npm test` runs 19 files and 113 tests in [`tests/`](tests), 50 of them property tests, for the plan, the simulation, the shop, the party record, Flow, Jack's reply checker and the trailer's schedule. Hooks run them after each spec task and when an agent stops. The views have no tests; they are still judged on pictures.
- **The property tests found seven bugs.** Each was fixed in its own commit. The list, with the failing example for each, is in [docs/GATES.md](docs/GATES.md#bugs-the-tests-found).
- **Gates.** Seven checks stand between a change and "done", from the spec trace to CI, and [docs/GATES.md](docs/GATES.md) says what each checks and when it runs. `npm run gates` runs the five that CI runs: build, lint, unused code, tests and the sim property check.

### The Crew

![The Kiro Crew: Dracula writes the brief, Frankenstein builds, the Grim Reaper passes or fails it on pictures, the Ferryman opens the pull request](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/crew.png)

A [Kiro Crew](docs/kiroween/kiro-crew.md) of eight Bots named for monsters works through the roadmap on a schedule, each build in its own git worktree (its own copy of the repo).

![Kiro Crew's run log, 13 November, 10:20 to 11:25 pm: Frankenstein looks for a row to build every 15 minutes, the Grim Reaper judges, the Ferryman opens pull requests every 30 minutes](https://raw.githubusercontent.com/thomasnguyen/partysim-media/main/loops/crew-log.jpg)

The Crew opened 103 of the repo's 104 pull requests, and 69 of them were merged. Frankenstein built 83. Each of those pull requests opens with who did what ("Opened by **Ferryman**, the PartySim Crew's PR job. Built by **Frankenstein** (Kiro). Reviewed by **Grim Reaper** (Kiro): PASS.") and carries the Grim Reaper's whole review with its pictures: see [#6](https://github.com/thomasnguyen/partysim/pull/6), [#52](https://github.com/thomasnguyen/partysim/pull/52) and [#54](https://github.com/thomasnguyen/partysim/pull/54). Kiro Crew's own run log (above) shows the schedule at work: on 13 November between 10:20 and 11:25 pm, Frankenstein checked for work 5 times, the Grim Reaper judged 3 times and the Ferryman ran twice. Two examples:

- **[Pull request #6](https://github.com/thomasnguyen/partysim/pull/6).** Adding a second drinks table made the wait go from 3 minutes to 8, because guests walking to a table were not counted in its line. The brief spelled out the fix, Frankenstein applied it, and the Grim Reaper's picture shows 3 → 2 on the same night.
- **A number that told the wrong story.** With the food moved out to the lawn, the replay still counted guests stuck where the table used to stand. [Pull request #58](https://github.com/thomasnguyen/partysim/pull/58) counts plates served instead: 33 → 48 on the same night. The Grim Reaper passed it on a main-vs-branch picture, and it landed from the command line as [commit `4a77226`](https://github.com/thomasnguyen/partysim/commit/4a77226), so GitHub shows the pull request as closed.

The same line is packaged as a Kiro Crew app that any web project can install: [The Haunted Crew](https://github.com/thomasnguyen/haunted-crew).

## What's next

The guest logic is not about Halloween: friends, talk circles, lines, boredom between events, light, music and the layout work for any party. Weddings are first (Holly Tran, who art-directed PartySim, plans them), then birthdays, holiday parties and dinners at home.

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

The code is under the [MIT License](LICENSE). The music, sound effects, fonts and the vendored design skill keep their own licenses, listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
