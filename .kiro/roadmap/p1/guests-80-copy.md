# guests-80-copy: the docs and comments say eighty guests, as the app does
- **Why:** `MAX_GUESTS` is 80 (`src/sim/types.ts` line 8), the app's own pitch says "Rehearse it with 80 tiny guests", and `.kiro/steering/product.md` says eighty. Five places still say fifty: `PRODUCT.md`'s product truth, `DESIGN.md`'s first line, `docs/FEATURES.md`'s timeline states and its `MAX_GUESTS` (50), and two comments in `src/sim/tuning.ts`. A reader (or an agent) who meets the old number builds for the wrong crowd.
- **Size:** S · **After:** none · **Overlaps lane:** none. `unused-sim` edits other files in `src/sim/`, not `tuning.ts`.
- **Files:** `PRODUCT.md`, `DESIGN.md`, `docs/FEATURES.md`, `src/sim/tuning.ts`. Nothing else.
- **Measured for this brief (main 4150bbd):** a full night of 80 guests writes 1,085 to 1,416 story beats (`STORY_CAP` is 4,096) on the three samples, seeds 1 and 1031. That is the number step 5 quotes. The arrival comment loses its "first ~45 party minutes" because that figure was for 50 guests and was not re-measured; it keeps only the rate.
- **Leave as they are:** the 50-guest figures in `.kiro/steering/perf.md`, `.kiro/skills/perf/SKILL.md` and `src/scene/SimDriver.tsx` (`SEEK_CHUNK`'s comment) are measurements taken at 50 guests, not claims about the product.
- **Before you change code:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once.
1. `DESIGN.md`. Find:
```md

**A haunted toy you run like a town.** One open stage, a chunky roofless house with its yards, fifty tiny
guests who have a night of their own, and the host as mayor: chrome on the edges, the world in the middle,
```
Replace with:
```md

**A haunted toy you run like a town.** One open stage, a chunky roofless house with its yards, eighty tiny
guests who have a night of their own, and the host as mayor: chrome on the edges, the world in the middle,
```
2. `PRODUCT.md`. Find:
```md
## Product truth
A host turns their floor plan into a haunted 3D toy house, rehearses the party with fifty simulated guests, places the scares, sees what to buy within a budget, and sends each guest a link: a trailer of the house that ends with their name and the date, then RSVP, potluck, polls, the costume contest and a wall. The current product is described in `.kiro/steering/product.md`; `docs/SPEC.md` is the original brainstorm.

```
Replace with:
```md
## Product truth
A host turns their floor plan into a haunted 3D toy house, rehearses the party with eighty simulated guests, places the scares, sees what to buy within a budget, and sends each guest a link: a trailer of the house that ends with their name and the date, then RSVP, potluck, polls, the costume contest and a wall. The current product is described in `.kiro/steering/product.md`; `docs/SPEC.md` is the original brainstorm.

```
3. `docs/FEATURES.md`. Find:
```md
- **Keys:** Space plays or pauses, Left and Right move 10 minutes, Home goes to the start. Not while typing in a field, with a button focused, while editing the house or during the trailer.
- **States:** playing at 10:45 pm (start 8 pm, `seekParty(165)`); seeking (playhead shimmers, `.tl.seeking`); at the end (button replays); a 0-guest night; 50 guests; a custom start (6 pm shifts every label); a typed guest list (count follows the names).
- **Code:** `ui/Timeline.tsx`, `ui/nightFields.tsx`, `sim/clock.ts` (`formatClock`, `clockLabel`, `nextSaturday`, `sunsetMin`), `scene/SimDriver.tsx` (seek replays from the start going back, 900 steps per frame going ahead). Store: `party.playing`, `minute`, `seekTo`, `seeking`, `seed`, `generation`, `startMin`, `date`, `target`, `guestNames`; constants `PARTY_LENGTH_MIN` (360), `PARTY_IDLE_MIN` (405), `MAX_GUESTS` (50).
```
Replace with:
```md
- **Keys:** Space plays or pauses, Left and Right move 10 minutes, Home goes to the start. Not while typing in a field, with a button focused, while editing the house or during the trailer.
- **States:** playing at 10:45 pm (start 8 pm, `seekParty(165)`); seeking (playhead shimmers, `.tl.seeking`); at the end (button replays); a 0-guest night; 80 guests (the most); a custom start (6 pm shifts every label); a typed guest list (count follows the names).
- **Code:** `ui/Timeline.tsx`, `ui/nightFields.tsx`, `sim/clock.ts` (`formatClock`, `clockLabel`, `nextSaturday`, `sunsetMin`), `scene/SimDriver.tsx` (seek replays from the start going back, 900 steps per frame going ahead). Store: `party.playing`, `minute`, `seekTo`, `seeking`, `seed`, `generation`, `startMin`, `date`, `target`, `guestNames`; constants `PARTY_LENGTH_MIN` (360), `PARTY_IDLE_MIN` (405), `MAX_GUESTS` (80).
```
4. `src/sim/tuning.ts`. Find:
```ts

/** one guest every ~0.9 s: 50 guests spread over the first ~45 party minutes, so the timeline opens with arrivals */
export const SPAWN_MIN = 0.7
```
Replace with:
```ts

/** one guest every ~0.9 s, so the timeline opens with arrivals */
export const SPAWN_MIN = 0.7
```
5. `src/sim/tuning.ts`. Find:
```ts
/* ---------- the story log (a guest's night, told on the guest card) ---------- */
/** beats kept for the whole party; a full night of fifty guests writes well under this */
export const STORY_CAP = 4096
```
Replace with:
```ts
/* ---------- the story log (a guest's night, told on the guest card) ---------- */
/** beats kept for the whole party; a full night of eighty guests writes well under this (about 1,100 to 1,400) */
export const STORY_CAP = 4096
```
- **Check:** `npm run check` passes. `grep -rn -i "fifty" PRODUCT.md DESIGN.md docs/FEATURES.md src/sim/tuning.ts` prints nothing. Then `node scripts/shots.mjs --only after`. Open `docs/local/evidence/guests-80-copy/compare.png`: both sides are the same night (only comments and docs changed).
- **Watch out:** change only the words shown. Do not change `MAX_GUESTS`, `SPAWN_MIN`, `SPAWN_MAX` or `STORY_CAP` values.
- **Do not touch:** any other file, the perf figures listed above, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find does not match exactly once, or `MAX_GUESTS` is no longer 80.
- **Done when:** nothing in these four files says fifty guests.
- **Report:** row id `guests-80-copy`; lane `lane/guests-80-copy`; commit hash; evidence `docs/local/evidence/guests-80-copy/compare.png`.
