# unused-sim: the simulation exports only what other files use
- **Why:** `npm run unused` (knip) lists 47 unused exports and 9 unused exported types on main, and the steering says to run it before every commit, so real findings drown in old ones. Six exports and two exported types in the pure simulation are read by nothing outside their own file, and two of them (`duskProgress`, `EMOTES`) are read by nothing at all. This row clears src/sim so knip's list shrinks to what is left elsewhere. Nothing a viewer sees changes.
- **Size:** S · **After:** none · **Overlaps lane:** none. The other `unused-*` rows and `guests-80-copy` edit other files (`guests-80-copy` edits `src/sim/tuning.ts`, which this row does not touch). A test apply of every row on main 4150bbd passed `npm run check` together and alone.
- **Files:** `src/sim/clock.ts`, `src/sim/grid.ts`, `src/sim/types.ts`, `src/sim/astar.ts`. Nothing else.
- **Read first:**
  - `knip.json` and `package.json`'s `unused` script (read only).
  - Each Find below. Every symbol it un-exports is used only inside its own file (`grep -rnw <name> src scripts convex` shows only that file, apart from words in comments and `w.cueLog`, which is the world's own field, not this symbol).
  - Deleted outright, because nothing reads them at all: `duskProgress` in `src/sim/clock.ts` and `EMOTES` / `EmoteName` in `src/sim/types.ts` (nothing reads them; the build fails with "declared but never read" if they stay without `export`).
- **Before you change code:**
  - `mkdir -p docs/local/evidence/unused-sim && npx knip > docs/local/evidence/unused-sim/knip-before.txt; true`
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once. Apply them in order.
1. `src/sim/astar.ts`. Find:
```ts

export type AvoidFn = (x: number, y: number) => boolean

```
Replace with:
```ts

type AvoidFn = (x: number, y: number) => boolean

```
2. `src/sim/clock.ts`. Find:
```ts

/** 0 before sunset, 1 from 50 minutes after it: how dark the sky is at a party minute (for the sky clock) */
export const duskProgress = (iso: string, startMin: number, minute: number): number => {
  const t = startMin + minute
  // a party running past midnight is still the same evening's dark
  const sunset = sunsetMin(iso)
  return Math.max(0, Math.min(1, (t - sunset) / 50))
}

```
Delete it (replace with nothing).
3. `src/sim/grid.ts`. Find:
```ts

export const CELL = 0.25

```
Replace with:
```ts

const CELL = 0.25

```
4. `src/sim/grid.ts`. Find:
```ts
/** a lit cell costs this much to walk through: guests prefer a lit route that is up to ~1.6x longer */
export const LIT_COST = 0.6
/** half-width of the lit corridor either side of a run's centreline (the stakes stand inside it; their pools reach this far) */
export const LIT_HALF = 1.0

```
Replace with:
```ts
/** a lit cell costs this much to walk through: guests prefer a lit route that is up to ~1.6x longer */
const LIT_COST = 0.6
/** half-width of the lit corridor either side of a run's centreline (the stakes stand inside it; their pools reach this far) */
const LIT_HALF = 1.0

```
5. `src/sim/types.ts`. Find:
```ts
export const PARTY_START_MIN = 20 * 60
export const PARTY_END_MIN = 26 * 60 // 2:00 am
export const PARTY_LENGTH_MIN = PARTY_END_MIN - PARTY_START_MIN
```
Replace with:
```ts
export const PARTY_START_MIN = 20 * 60
const PARTY_END_MIN = 26 * 60 // 2:00 am
export const PARTY_LENGTH_MIN = PARTY_END_MIN - PARTY_START_MIN
```
6. `src/sim/types.ts`. Find:
```ts
export const GRIPES = Object.keys(GRIPE) as GripeName[]
/** the emote byte: what floats over a guest's head; EMOTES[byte] names it */
export const EMOTE = { none: 0, love: 1, thirsty: 2, squeezed: 3, bored: 4, thrilled: 5, cheer: 6, talk: 7, loud: 8, hungry: 9 } as const
export type EmoteName = keyof typeof EMOTE
export const EMOTES = Object.keys(EMOTE) as EmoteName[]
/** mood bands */
```
Replace with:
```ts
export const GRIPES = Object.keys(GRIPE) as GripeName[]
/** the emote byte: what floats over a guest's head */
export const EMOTE = { none: 0, love: 1, thirsty: 2, squeezed: 3, bored: 4, thrilled: 5, cheer: 6, talk: 7, loud: 8, hungry: 9 } as const
/** mood bands */
```
- **Check:** `npm run check` passes. Then:
  - `npx knip > docs/local/evidence/unused-sim/knip-after.txt; true` and compare it with `knip-before.txt`: "Unused exports" goes from 47 to 41 and "Unused exported types" from 9 to 7. Every line that disappeared is in src/sim; no new line appears.
  - `node scripts/shots.mjs --only after`

  Open `docs/local/evidence/unused-sim/compare.png` and check: both sides show the same night at 10 pm (the house, the guests, the timeline, the Vibe pill). The guests are at the same spots because the same seed replays the same night.
- **Watch out:**
  - Drop only the word `export ` (with its space). Leave doc comments, types and bodies as they are, except the deletions listed in Read first.
  - If `npm run check` says a symbol is "declared but its value is never read" and it is not in the delete list above, stop: the code moved since this brief was written.
- **Do not touch:** any file not listed in Files, `knip.json`, `package.json`, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; knip's counts before are not 47 and 9; or the after shot differs from the before.
- **Done when:** knip no longer lists anything in src/sim, and the app looks the same.
- **Report:** row id `unused-sim`; lane `lane/unused-sim`; commit hash; evidence `docs/local/evidence/unused-sim/` (compare.png, knip-before.txt, knip-after.txt); the two knip counts before and after.
