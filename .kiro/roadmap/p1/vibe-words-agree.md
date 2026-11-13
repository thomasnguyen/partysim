# vibe-words-agree: the Vibe pill's words and its numbers tell one story
- **Why:** the Vibe pill sits top right on every frame of the night, and late on it contradicts itself: a score of 97 beside "Thirsty crowd", a 98 beside "Nothing on", and the readout listing "happy 80" next to "bored 35" with nothing saying those are the same 80 guests. A gripe is what a guest still wants; the mood is how their night is going, and a guest can be happy and bored at once. Today any gripe shared by three or more guests names the whole night, whatever the score says. After this change a gripe names the night only while the score is under 80 (under that, the gripe is the likely reason); at 80 or more the pill says "Buzzing", and the readout says the gripe as a share of the same guests: "Good night so far, though 35 of the 80 here have nothing to do. Drop a game at the playhead." with its fix button. The simulation's numbers do not change; only the words that sit beside them.
- **Size:** M · **After:** none · **Overlaps lane:** none (`vibe-escape`, `night-recap-1` and `night-recap-2` are on main; `src/ui/NightRecap.tsx` reads `vibeWordOf`, which changes with the pill, so the recap heading and the pill keep saying the same two words)
- **Seen on 2026-11-13 (main 40f4c79):** the house the app boots with, seed 1031, 80 guests, `/?stage=plan`, paused. `seekParty(180)` (11 pm): `vibe` reads "97 · Thirsty crowd" with thirsty 3, happy 79. `seekParty(302)` (1:02 am): "98 · Nothing on" with happy 80, bored 35, thirsty 10. `seekParty(320)`: "96 · Thirsty crowd" with thirsty 30, happy 80. At `seekParty(60)` it reads "76 · Thirsty crowd" with thirsty 15 of 60, happy 44: that one is honest and must stay.
- **Read first:**
  - `src/ui/Vibe.tsx` line 16, `WORD` (the pill's two words per key), and lines 18-26, `ADVICE` (the readout's line and its event button per key).
  - `src/ui/Vibe.tsx` lines 69-76, the rule this brief changes:
    ```ts
    /** the read on the night before the pill holds it steady: the top gripe, else a good or a flat night by the mood */
    const adviceKeyOf = (d: VibeData | null): AdviceKey => d?.topGripe ?? (clamp01(d?.vibe ?? 0.7) >= MOOD_HAPPY ? 'good' : 'flat')
    ```
    `isBuzz` (line 72) turns a good night at 0.8 or more into "Buzzing"; `vibeWordOf` (line 76) is what `src/ui/NightRecap.tsx` line 24 shows.
  - `src/ui/Vibe.tsx` lines 127-136, `useSettled` (holds a value 1.2 s so the 4 Hz summary does not flicker the words), lines 196-201 (`d`, `gripes`, `adviceNow`, `adviceKey`), line 213 (`const advice = ADVICE[adviceKey]`), lines 218-224 (`act` adds `advice.preset`), and lines 294-301, the readout's advice block (`<p>{advice.line}</p>` and the `vibe-action` button).
  - `src/sim/world.ts` lines 2750-2758 (read only): `topGripe` is the gripe more than two guests share, with no regard to the score; `vibe` (line 2770) is the mean guest mood. Both stay as they are.
  - `src/sim/types.ts` line 239 (read only): `MOOD_HAPPY = 0.66`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(302)" --eval "new Promise((r) => setTimeout(r, 3000))" --click vibe --focus vibe-popover --note "the Vibe word and the counts tell one story" --only before`
- **Steps:**
1. `src/ui/Vibe.tsx`. Find:
```ts
/** the read on the night before the pill holds it steady: the top gripe, else a good or a flat night by the mood */
const adviceKeyOf = (d: VibeData | null): AdviceKey => d?.topGripe ?? (clamp01(d?.vibe ?? 0.7) >= MOOD_HAPPY ? 'good' : 'flat')
/** buzzing: a good night with the ring at least 80 % full, and no costume winner on the pill */
const isBuzz = (d: VibeData, key: AdviceKey) => !d.costumeWinner && key === 'good' && clamp01(d.vibe) >= 0.8
```
Replace with:
```ts
/** the ring at least this full is a buzzing night: the score says the crowd is happy, so no gripe names the night */
const BUZZ = 0.8
/**
 * the read on the night before the pill holds it steady: the top gripe while the score is under BUZZ (a 97 beside
 * "Thirsty crowd" told two stories), else a good or a flat night by the mood
 */
const adviceKeyOf = (d: VibeData | null): AdviceKey => {
  const v = clamp01(d?.vibe ?? 0.7)
  if (d?.topGripe && v < BUZZ) return d.topGripe
  return v >= MOOD_HAPPY ? 'good' : 'flat'
}
/** buzzing: a good night with the ring at least BUZZ full, and no costume winner on the pill */
const isBuzz = (d: VibeData, key: AdviceKey) => !d.costumeWinner && key === 'good' && clamp01(d.vibe) >= BUZZ
/** on a good night the top gripe is what some of the same guests still want: said as a share of them, with its fix */
const SOME: Record<Gripe, string> = {
  thirsty: 'are waiting on a drink. A toast or a table game clears the line.',
  crowded: 'feel crowded. A game on the back lawn spreads them out.',
  bored: 'have nothing to do. Drop a game at the playhead.',
  loud: "can't hear over the music. Move the speaker away from where people chat.",
  hungry: 'are hungry. Drag the food table somewhere roomier, or set out a second one.',
}
```
2. `src/ui/Vibe.tsx`. Find:
```tsx
  const adviceKey = useSettled(adviceNow, 1200)
```
Replace with:
```tsx
  const adviceKey = useSettled(adviceNow, 1200)
  const want = useSettled(d?.topGripe ?? null, 1200)
```
3. `src/ui/Vibe.tsx`. Find:
```tsx
  const advice = ADVICE[adviceKey]
```
Replace with:
```tsx
  // a good night with a gripe still about: the advice names it as a share of the guests the moods count, with its fix
  const aside = adviceKey === 'good' && want ? want : null
  const advice = ADVICE[aside ?? adviceKey]
```
4. `src/ui/Vibe.tsx`. Find:
```tsx
          <div className="vibe__advice" key={adviceKey}>
            <p>{advice.line}</p>
```
Replace with:
```tsx
          <div className="vibe__advice" key={aside ?? adviceKey}>
            <p data-testid="vibe-advice">{aside ? `Good night so far, though ${gripes[aside]} of the ${d.total} here ${SOME[aside]}` : advice.line}</p>
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then:
  - `node scripts/shots.mjs --tag eleven --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(180)" --eval "new Promise((r) => setTimeout(r, 3000))" --click vibe --focus vibe-popover --note "a 97 no longer sits beside Thirsty crowd"`
  - `node scripts/shots.mjs --tag early --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(60)" --eval "new Promise((r) => setTimeout(r, 3000))" --click vibe --focus vibe-popover --same --note "under 80 the gripe still names the night"`
  - `node scripts/shots.mjs --tag recap --url "/?stage=plan" --eval "__toyStore.getState().seekParty(405)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "the end of the night reads the same"`

  Open `docs/local/evidence/vibe-words-agree/compare.png` and check:
  - before: the pill reads "98 · Nothing on"; the readout "Nothing on. Drop a game at the playhead." beside happy 80, bored 35.
  - after: the pill reads "98 · Buzzing"; `vibe-advice` reads "Good night so far, though 35 of the 80 here have nothing to do. Drop a game at the playhead." with the "+ Dance-off now" button (`vibe-action`) under it. The tallies (happy 80, okay 0, grumpy 0, thirsty 10, crowded 0, bored 35, loud 0, hungry 2) and "21 talking · 0 dancing · 73 met someone new" are the same numbers as the before.
  - In `compare-eleven.png`, after side: "97 · Buzzing" (before: "97 · Thirsty crowd"); `vibe-advice` "Good night so far, though 3 of the 80 here are waiting on a drink. A toast or a table game clears the line." with "+ Toast now".
  - In `compare-early.png` (`--same`): both sides read "76 · Thirsty crowd", thirsty 15, and "The bar line is long. A toast or a table game clears it." with "+ Toast now".
  - In `compare-recap.png` (`--same`): both sides read "61 · Thirsty crowd" on the pill and the same `night-recap` strip.
  - unchanged: the ring's fill and colour, the ten little guests on the pill, the lens rows' order and swatches, the popover's width (it may grow a line taller) and the two lines under the advice.
- **Watch out:**
  - The numbers must not change: this brief touches only `src/ui/Vibe.tsx`. If a tally differs between before and after at the same minute, something else changed; stop.
  - `want` is a second `useSettled`; it must sit next to `adviceKey`, above `if (!d || hidden) return null` (line 203), or React's hook order breaks.
  - `aside` is set only when the pill's key is `good`, which with a gripe about now means the score is 80 or more. Under 80 the gripe still names the night and the old advice line shows, as in the early shot.
  - The sentence's "N of the M here" reads `gripes[aside]` and `d.total` from the same summary, so N can never exceed M.
  - `loud` and `hungry` have no `preset`, so on a good night with those the readout shows the sentence and no button, as it does today.
  - In dev, `?vibe=demo` and `?vibe=<scene>` still work: every demo scene that has a top gripe scores under 0.8, so its word is unchanged.
  - The `vibe__num` and `vibe__state` keys are left as they are, so the number and word animate on the same changes as before.
- **Do not touch:** `src/sim/**` (the score and the gripes stay as the sim computes them), `src/ui/NightRecap.tsx`, `src/ui/vibe.css`, `WORD` and `ADVICE`, the Escape handler and the lens rows in `src/ui/Vibe.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `topGripe` or `MOOD_HAPPY` is no longer what `src/ui/Vibe.tsx` reads; or the after shot at `seekParty(302)` shows any tally different from the before.
- **Done when:** no score of 80 or more sits beside a gripe word, the readout says a good night's gripe as "N of the M here", and a night under 80 reads as before.
- **Report:** row id `vibe-words-agree`; lane `lane/vibe-words-agree`; commit hash; evidence `docs/local/evidence/vibe-words-agree/` (compare.png, compare-eleven.png, compare-early.png, compare-recap.png); not verified: the phone readout at 390x844 (the advice line is a few words longer).
