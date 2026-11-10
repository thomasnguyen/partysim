# North star: Hauntplan

Owner direction, written 2026-11-08. This file is the fixed point every autonomous session steers by. Agents read it
and never edit it; only the owner changes it. The ordered work is `roadmap.md` beside it; the how is in
`.kiro/specs/`; the rules of the code are in `.kiro/steering/`.

## The north in one paragraph

**Your party invite is a horror movie trailer set in your real house.** A host turns their floor plan into a
haunted toy house, rehearses the night with fifty tiny guests, places the scares, sees what to buy, and sends every
guest a link that plays a trailer of their house with the date on it. Guests RSVP, claim a dish, vote, enter the
costume contest, sign up for a game and post on the wall, from a phone, with no account. Everything on screen
serves that sentence. Anything that does not is scope sprawl and gets cut.

## Who it is for

Anyone hosting a Halloween party who wants people to actually come and does not know what to buy. The host plans
on a laptop. The guest opens a link on a phone. A stranger with no context should understand the product in the
first minute without being told.

## The one frame

Night. The backyard full. The costume winner hopping under a crown while confetti falls, and the camera has drifted
in close enough to see it. If the product had one frame, this is it; every pass of polish asks whether that frame
got better.

## The four moments that must astonish

1. **The flip.** The same house, daylight to haunted night, room by room, on the party clock.
2. **The trailer.** A 22-second camera flight over the house with title cards, exported as an MP4 with audio.
3. **The invite.** A guest's phone, their name on the page, one RSVP tap.
4. **The picture is the shopping list.** What is in the house is what is on the list, with real prices and a total
   against the budget.

## Principles

| # | Principle | Where it lives |
|---|---|---|
| P1 | The world is the UI. Anything about a place is tagged over the place; the HUD never duplicates it. | `src/ui/anchorBridge.ts`, the tags in `src/ui` |
| P2 | One bright thing. "Preview my invite" is the only saturated orange fill; other orange is a live state. | `DESIGN.md`, `src/index.css` |
| P3 | Scary, not graphic. Invites reach people who did not ask for them. Dread, never gore. | Every copy string, every effect |
| P4 | Numbers are honest. The simulation is illustrative; tallies are captions; nothing claims what the code cannot back. | `src/sim`, `src/ui/Vibe.tsx`, the shop |
| P5 | Sample content is invented. No real name, address or photo ever lands in code, seeds or mocks. | `src/party/seed.ts`, `src/layout/samples.ts`, hook `sample-content` |
| P6 | Verify by looking. No tests; a screenshot at real size or a recording is the proof. `npm run build` and `npm run lint` must pass. | `.kiro/steering/tech.md`, hook `finish-check` |
| P7 | The frame budget is law. 50 guests, one shadow caster, no per-guest lights, no `setState` in a frame. | `.kiro/skills/perf`, `src/sim/world.ts` |
| P8 | Texture is the brand. Grained glass, clay-toy icons, a lived-in night. Richer, never cleaner. | `DESIGN.md`, `src/assets` |
| P9 | One copy of every rule. A shared number, colour or rule lives in its home and is imported. | `ARCHITECTURE.md` "Where a concept lives" |
| P10 | Secrets stay in `.env.local`. The repo is public. `.kiro/` is committed in full and never ignored. | `.gitignore`, `scripts/kiro-guard.mjs` |

## Non-goals

- Not a general event planner. No calendar sync, no ticketing, no payments.
- Not a 3D modelling tool. The editor corrects a plan; it does not draw a house from scratch.
- Not a social network. The wall is a guest book for one party.
- Not photoreal. The house is a toy and stays one.
- No accounts for guests, ever. The link is the identity.

## What done looks like

- A stranger opens the live URL, sees a sample house at night within seconds, plays the trailer, opens the invite on
  a phone and RSVPs, and the host's screen shows it.
- The host's own plan, night and decor survive a reload and reach the guest's phone.
- Every feature in `docs/FEATURES.md` works on the live URL at 1440x900 and 390x844.
- Feature work stops on 2026-11-17. After that, only fixes, the demo video and the submission.

## How an autonomous session uses this file

1. Read this file, then `roadmap.md`. The next item is the first `ready` item in the first unfinished phase.
2. If the item names a spec in `.kiro/specs/`, work the spec's `tasks.md` one unchecked task at a time. If it has no
   spec, write one first (requirements, design, tasks) and stop for the owner to read it.
3. Finish every task the way `tech.md` says: build and lint pass, a screenshot or recording saved under
   `docs/local/evidence/`, a line in `docs/local/status.md`, a commit that says what changed for the viewer.
4. Stop and ask only for: anything public (deploys, posts, flipping the repo public), spending money, deleting data
   you did not create, and a claim that may not be true. Everything else is yours to decide; log visible design
   calls in `.design/decisions.md` and obey `.design/vetoes.md`.
5. Never mark a roadmap item `done`; move it to `in review` and let the owner close it. Never edit this file.
