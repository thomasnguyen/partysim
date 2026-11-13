# food-fix-plates: the second food table's replay counts plates served, not guests standing by the table
- **Why:** when Flow says "Guests go hungry … set out a second food table", the tap replays the same night with the table, then counts guests who stood within 2 m of the first table for a minute or more. A second table does not empty that spot (people still fill plates there), so the verdict can call a fix that worked a failure. On the house the app boots with, at 1:22 am: "A second food table made the food table worse this night. stuck here by 1:22 am 43 → 46", while the same replay served 103 → 113 plates and took the hungry guests from 4 to 0. The food table's own tag already counts plates served for this reason (`state/musicBeat.ts`: "a wait would flatter food nobody can get to"). Count the same thing here.
- **Size:** S · **After:** none · **Overlaps lane:** `drinks-line-fix` comes after this row and adds a fifth measure on the same lines; `room-phrase` edits other lines. Jack's panel lanes edit `src/ui/Cohost.tsx`, not `src/state/cohost.ts`.
- **Seen on 2026-11-12 (main 0c9f6e2):** `/?stage=plan`, `insight-toggle`, `seekParty(320)`, then `insight-action-add-food`: the verdict above, in the lavender "not better" style. At `seekParty(105)` the same tap reads "fewer guests get stuck at the food table … 16 → 14" while plates went 28 → 37.
- **Read first:**
  - `src/insight/store.ts` lines 68-72, the fix:
    ```ts
      'add-food': {
        label: 'a second food table',
        apply: () => putSecondFood() !== null,
        measure: 'stuck',
      },
    ```
    and lines 87-88 in `interface Beat`: `/** what the counts are: … */` then `measure: 'stuck' | 'loud' | 'talk'`. `'cozy-room'` (lines 48-59) is the model: a `count` read off the world, and a measure where more is better.
  - `src/ui/InsightTag.tsx` lines 18-35, `function verdict(b: Beat)` (one block of three sentences per measure), line 90 `const better = …` and line 100, the count's words (`"couldn't hear by"`, `'talked in here by'`, `'stuck here by'`).
  - `src/state/cohost.ts` lines 158-173, `function insightLine(b: Beat)`: a `switch (b.measure)` with a `never` default, so the build fails until the new measure has a case. `verdict(before, after, lowerIsBetter)` is line 146. Only add the case; leave the rest of the file alone.
  - `src/sim/types.ts` (read only): `PartySummary.fed`, plates served tonight.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(320)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-add-food --eval "new Promise((r) => setTimeout(r, 6000))" --focus insight-sentence --note "the second food table's replay counts plates served" --only before`
- **Steps:**
1. `src/insight/store.ts`. Find:
```ts
    apply: () => putSecondFood() !== null,
    measure: 'stuck',
```
Replace with:
```ts
    apply: () => putSecondFood() !== null,
    // plates served from the start of the night to the minute: a second table does not clear the first one's spot, it feeds more
    count: (w) => w.summary().fed,
    measure: 'fed',
```
2. `src/insight/store.ts`. Find:
```ts
  measure: 'stuck' | 'loud' | 'talk'
```
Replace with:
```ts
  measure: 'stuck' | 'loud' | 'talk' | 'fed'
```
3. `src/ui/InsightTag.tsx`. Find:
```tsx
  if (b.measure === 'loud') {
```
Replace with:
```tsx
  if (b.measure === 'fed') {
    if (b.after > b.before) return `With ${b.fix}, more plates go out this night.`
    if (b.after === b.before) return `${cap(b.fix)} served no more plates this night.`
    return `${cap(b.fix)} served fewer plates this night.`
  }
  if (b.measure === 'loud') {
```
4. `src/ui/InsightTag.tsx`. Find:
```tsx
  const better = !!beat?.done && (beat.measure === 'talk' ? beat.after > beat.before : beat.after < beat.before)
```
Replace with:
```tsx
  const better = !!beat?.done && (beat.measure === 'talk' || beat.measure === 'fed' ? beat.after > beat.before : beat.after < beat.before)
```
5. `src/ui/InsightTag.tsx`. Find:
```tsx
              {beat.measure === 'loud' ? "couldn't hear by" : beat.measure === 'talk' ? 'talked in here by' : 'stuck here by'} {clockLabel(beat.minute, startMin)}
```
Replace with:
```tsx
              {beat.measure === 'loud' ? "couldn't hear by" : beat.measure === 'talk' ? 'talked in here by' : beat.measure === 'fed' ? 'plates served by' : 'stuck here by'} {clockLabel(beat.minute, startMin)}
```
6. `src/state/cohost.ts`. Find:
```ts
      return `Same night, replayed to ${at}: ${b.before} guests had talked in ${b.place} before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
```
Replace with:
```ts
      return `Same night, replayed to ${at}: ${b.before} guests had talked in ${b.place} before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
    case 'fed':
      return `Same night, replayed to ${at}: ${b.before} plates served before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then the earlier tap: `node scripts/shots.mjs --tag early --url "/?stage=plan" --click insight-toggle --eval "__toyStore.getState().seekParty(105)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-add-food --eval "new Promise((r) => setTimeout(r, 6000))" --focus insight-sentence --note "at 9:45 pm the replay counts plates too"`. Open `docs/local/evidence/food-fix-plates/compare.png` and check:
  - before: "A second food table made the food table worse this night." over "stuck here by 1:2x am 43 → 46" (the second number lavender).
  - after: "With a second food table, more plates go out this night." over "plates served by 1:2x am N → M" with M larger than N and M in gold (dry run: 103 → 113 at 1:25 am).
  - after: the note under it still reads "Same seed, same minute · illustrative simulation", and the pill sits where the before's did.
  - In `compare-early.png`, after side: "plates served by 9:4x pm N → M", M larger, gold (dry run: 31 → 36 at 9:50 pm; before: "fewer guests get stuck at the food table", stuck 16 → 14).
  - The lens pill beside the Flow tile may cover the left end of the pill at this minute in both shots (the camera has moved for last call); that overlap is not this row's.
  - unchanged: the house, the second food table standing on the back lawn in both, the timeline.
- **Watch out:**
  - If the tap's test id is missing in a shot ("click insight-action-add-food failed"), Flow said something else at that minute. Run `__insight.getState().analyze().sentence` at a few minutes near 320 and 105 (the food sentence needs 3 or more hungry guests) and use a minute where it starts "Guests go hungry"; say which in the report.
  - Only `add-food` changes. `move-food` keeps counting guests stuck at the jam; `pathlights`, `move-speaker` and `cozy-room` are untouched.
  - The count reads `w.summary()` in the replay's animation frame, as `move-speaker` already does. That is not a `useFrame` and not `step()`, so the allocation is fine there.
  - Numbers are captions: no new styles. `better` drives the existing gold or lavender on the second number.
  - The simulation does not change: same seed, same night. Only what the beat counts and says.
- **Do not touch:** `src/state/musicBeat.ts` (its food beat already counts plates), `src/insight/analyze.ts`, `src/ui/insight.css`, `src/ui/Cohost.tsx`, anything else in `src/state/cohost.ts`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `PartySummary` has no `fed`; or the after shot still says "stuck here by" after the tap.
- **Done when:** the second food table's replay reads "plates served by … N → M" with a verdict that matches the two numbers, at 1:2x am and at 9:4x pm.
- **Report:** row id `food-fix-plates`; lane `lane/food-fix-plates`; commit hash; evidence `docs/local/evidence/food-fix-plates/` (compare.png, compare-early.png); not verified: Jack's follow-up line after he runs the same fix (it uses the new `'fed'` case).
