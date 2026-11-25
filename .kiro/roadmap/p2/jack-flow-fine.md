# jack-flow-fine: Jack stops saying "Flow looks fine" while the Flow card names a jam
- **Why:** asked "What's wrong with my night?", Jack's scripted answer falls through to the speaker offer whenever the Flow problem has no one-tap fix and the lines are short, and that offer always opens with "Flow looks fine, but nobody has a dance floor yet." With Flow on, the card over the house says the opposite on the same screen: "The bar backs up around 11:45 pm." beside Jack's "Flow looks fine, …". The same happens while a fix's replay is running. Numbers and words are honest: Jack may only say Flow is fine when the Flow card names no problem.
- **Size:** S · **After:** none · **Overlaps lane:** jack-fix-words and nudge-rough-time (same file `src/cohost/scripted.ts`, other lines; any order merges clean)
- **Seen on 2026-11-25 (main e0b073b):** `/?stage=plan`, `seekParty(120)`, `insight-toggle`, `insight-action-pathlights` (path lights out, the replay runs), wait 20 s, `seekParty(260)`, `rail-jack`, `jack-starter-0`: the Flow card reads "The bar backs up around 11:45 pm." and Jack replies "Flow looks fine, but nobody has a dance floor yet. A speaker on the back lawn gives them one. Gourd vibes only." Also seen right after tapping the fix, while the card reads "Replaying the same night with path lights…".
- **Read first:**
  - `src/cohost/scripted.ts` lines 21-40, `whatsWrong`. Line 34 is the speaker offer:
    ```ts
        return reply(`Flow looks fine, but nobody has a dance floor yet. A speaker on the back lawn gives them one. Gourd vibes only.`, { id: 'add-speaker' }, i)
    ```
  - `src/cohost/types.ts` lines 103-112 (read only): Jack's `insight` has `place: string | null`. It is copied from `useInsight` (`src/state/cohost.ts` line 74, `place: ins.place`), and `src/insight/analyze.ts` line 45 says it is `the named place, e.g. "the side gate"; null when the flow is even`. So `place` is null exactly when the Flow sentence is the even one ("Flow looks even; no jams so far.").
  - `src/cohost/scripted.ts` lines 36-39 (read only): the two later branches already lead with `i.insight.sentence`, so they never claim Flow is fine.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --click insight-action-pathlights --eval "new Promise((r) => setTimeout(r, 20000))" --eval "__toyStore.getState().seekParty(260)" --eval "new Promise((r) => setTimeout(r, 5000))" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 2000))" --focus jack-panel --note "with the Flow card naming a jam, Jack's reply no longer says Flow looks fine" --only before`
- **Steps:**
1. `src/cohost/scripted.ts`. Find:
```ts
    return reply(`Flow looks fine, but nobody has a dance floor yet. A speaker on the back lawn gives them one. Gourd vibes only.`, { id: 'add-speaker' }, i)
```
Replace with:
```ts
    // "Flow looks fine" only when the Flow card names no problem (place is null); otherwise it contradicts the card on screen
    const opener = i.insight.place ? 'Nobody' : 'Flow looks fine, but nobody'
    return reply(`${opener} has a dance floor yet. A speaker on the back lawn gives them one. Gourd vibes only.`, { id: 'add-speaker' }, i)
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and an even night, which must not change: `node scripts/shots.mjs --tag even --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(20)" --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 2000))" --focus jack-panel --same --note "no Flow problem yet: Jack still says Flow looks fine"`. Open `docs/local/evidence/jack-flow-fine/compare.png` and `compare-even.png`:
  - compare.png after: Jack's last bubble starts "Nobody has a dance floor yet. A speaker on the back lawn gives them one."; before: "Flow looks fine, but nobody has a dance floor yet." The speaker card under it is unchanged.
  - compare-even.png: "Flow looks fine, but nobody has a dance floor yet." on both sides.
- **Watch out:**
  - Keep the `{ id: 'add-speaker' }` action and the `if` above it exactly as they are; only the words change.
  - `opener` is a plain `const` inside the `if` block, before the `return`. Do not move it outside `whatsWrong`.
  - If the before shot's Flow card at 11:45 pm names another place, that is fine: the check is only that Jack's reply does not say "Flow looks fine" while a Flow card with a place is showing. If Jack answers with the drinks or food line instead (a line of 4 or more), add `--eval "new Promise((r) => setTimeout(r, 3000))"` before `--click rail-jack` once and say so in the report.
- **Do not touch:** `src/cohost/cards.ts`, `src/cohost/types.ts`, `src/state/cohost.ts`, `src/ui/Cohost.tsx`, anything under `convex/` (the model's prompt is not this row).
- **Stop and set the row to `blocked` if:** `grep -cF "Flow looks fine, but nobody has a dance floor yet" src/cohost/scripted.ts` does not print 1.
- **Done when:** with the Flow card reading "The bar backs up around 11:45 pm.", Jack's answer to "What's wrong with my night?" begins "Nobody has a dance floor yet."
- **Report:** row id `jack-flow-fine`; lane `lane/jack-flow-fine`; commit hash; evidence `docs/local/evidence/jack-flow-fine/` (compare.png, compare-even.png); not verified: the model's own replies when the backend answers an open question (they do not use this line).
