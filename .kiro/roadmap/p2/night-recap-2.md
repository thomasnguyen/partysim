# night-recap-2: the recap's heading is the Vibe word
- **Why:** the recap opens with the same two-word read the Vibe pill gives ("Good night", "Thirsty crowd").
- **Size:** S · **After:** night-recap-1 (merged, satisfied) · **Overlaps lane:** none
- **Read first:**
  - `src/ui/NightRecap.tsx` (made by night-recap-1): the heading `<b className="recap__word" data-testid="recap-word">` whose text is `The night is over`.
  - `src/ui/Vibe.tsx`: `type AdviceKey = Gripe | 'good' | 'flat'` (line 13); `const WORD: Record<AdviceKey, string> = { good: 'Good night', ...` (line 16); `const clamp01 = (x: number) => Math.max(0, Math.min(1, x))` (line 67); in `Vibe()`, `const adviceNow: AdviceKey = d?.topGripe ?? (vibe >= MOOD_HAPPY ? 'good' : 'flat')` (about line 174) followed by `const adviceKey = useSettled(adviceNow, 1200)`; and `const buzz = !win && adviceKey === 'good' && vibe >= 0.8` / `const word = win ? 'Costume winner' : buzz ? 'Buzzing' : WORD[adviceKey]` (about lines 189-190).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 2000))" --only before`
- **Steps:**
1. If `src/ui/NightRecap.tsx` does not exist on your branch, stop (see Stop).
2. `src/ui/Vibe.tsx`. Find:
```ts
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))
```
Replace with:
```ts
const clamp01 = (x: number) => Math.max(0, Math.min(1, x))

/** the read on the night before the pill holds it steady: the top gripe, else a good or a flat night by the mood */
const adviceKeyOf = (d: VibeData | null): AdviceKey => d?.topGripe ?? (clamp01(d?.vibe ?? 0.7) >= MOOD_HAPPY ? 'good' : 'flat')
/** buzzing: a good night with the ring at least 80 % full, and no costume winner on the pill */
const isBuzz = (d: VibeData, key: AdviceKey) => !d.costumeWinner && key === 'good' && clamp01(d.vibe) >= 0.8
/** the pill's two words for a settled read */
const wordOf = (d: VibeData, key: AdviceKey) => (d.costumeWinner ? 'Costume winner' : isBuzz(d, key) ? 'Buzzing' : WORD[key])
/** the two words the pill shows once the night has held still (the night recap's heading) */
export const vibeWordOf = (d: VibeData) => wordOf(d, adviceKeyOf(d))
```
3. `src/ui/Vibe.tsx`. Find:
```ts
  const adviceNow: AdviceKey = d?.topGripe ?? (vibe >= MOOD_HAPPY ? 'good' : 'flat')
```
Replace with:
```ts
  const adviceNow = adviceKeyOf(d)
```
4. `src/ui/Vibe.tsx`. Find:
```ts
  const buzz = !win && adviceKey === 'good' && vibe >= 0.8
  const word = win ? 'Costume winner' : buzz ? 'Buzzing' : WORD[adviceKey]
```
Replace with:
```ts
  const buzz = isBuzz(d, adviceKey)
  const word = wordOf(d, adviceKey)
```
5. `src/ui/NightRecap.tsx`. Find:
```ts
import { PARTY_LENGTH_MIN } from '../sim/types'
```
Replace with:
```ts
import { PARTY_LENGTH_MIN } from '../sim/types'
import { vibeWordOf } from './Vibe'
```
6. `src/ui/NightRecap.tsx`. Find:
```tsx
      <b className="recap__word" data-testid="recap-word">
        The night is over
      </b>
```
Replace with:
```tsx
      <b className="recap__word" data-testid="recap-word">
        {vibeWordOf(sum)}
      </b>
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs`, then the mid-night check: `node scripts/shots.mjs --tag mid --url "/?stage=plan" --eval "__toyStore.getState().seekParty(150)" --eval "__toyStore.getState().pauseParty()" --eval "new Promise((r) => setTimeout(r, 2500))"`. Open docs/local/evidence/night-recap-2/compare.png and check:
  - after: the recap heading shows the same words as the Vibe pill's second line at the top right (for example both "Good night", or both "Buzzing").
  - after: the recap captions, note and Replay are as in the before.
  - unchanged: the Vibe pill's ring, score and word are identical between before and after.
  - In `compare-mid.png`: the Vibe pill at minute 150 looks the same on both sides.
- **Watch out:**
  - Correction: the old brief's `vibeWordOf = (d) => WORD[adviceKeyOf(d)]` would read "Good night" while the pill reads "Buzzing" (good and vibe at least 0.8) or "Costume winner", which breaks the acceptance. Steps 2-4 move the buzz and winner rules into `isBuzz`/`wordOf` so both places use one copy. The `0.8` and `MOOD_HAPPY` thresholds are moved, not retyped.
  - Correction: `adviceKeyOf` stays private (no `export`). Only `vibeWordOf` is used outside the file, and `npm run unused` (knip) flags an export nobody imports.
  - The expression was pure (it reads only `d` and the `vibe` derived from it, no hook or ref), so the refactor is safe. `useSettled` stays in the component, so the pill still waits 1.2 s. The recap uses the unsettled word, which matches once the night has stopped.
  - The new consts go after `clamp01` (step 2). Do not put them above line 67.
  - `src/ui/NightRecap.tsx` importing `./Vibe` is fine (both are views). `sum` is a `PartySummary`, which satisfies `VibeData`.
- **Do not touch:** the thresholds' values, `WORD`, `ADVICE`, `useSettled`, the `?vibe=` demo code, `src/sim/*`, `src/ui/nightrecap.css`.
- **Stop and set the row to `blocked` if:** `src/ui/NightRecap.tsx` does not exist on your branch (night-recap-1 not merged); the `adviceNow` or `buzz`/`word` lines differ from the snippets after `grep -n "adviceNow\|const buzz\|const word" src/ui/Vibe.tsx`; or they read anything other than `d`, `vibe`, `win` and `adviceKey`.
- **Done when:** at the end of the night the recap heading and the `vibe` pill show the same two words, and the mid-night Vibe pill looks as before.
- **Report:** row id `night-recap-2`; lane `lane/night-recap-2`; commit hash; evidence `docs/local/evidence/night-recap-2/` (compare.png, compare-mid.png); the words both showed; not verified: a night that ends during a costume-winner moment, and the `?vibe=` demo mode (the recap ignores it).
