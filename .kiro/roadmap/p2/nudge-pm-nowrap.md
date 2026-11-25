# nudge-pm-nowrap: Jack's nudge keeps "10:30 pm" together
- **Why:** Jack's nudge beside his tile wraps its time in two, leaving "pm." alone on the second line: "Psst. The hall & stairs jams around 10:30" / "pm." / "Want the fix?". It happens on most nights of the house the app boots with ("…jams around 9:53" / "pm.", "…around 11:21" / "pm."). The time comes from `formatClock`, which joins the number and "pm" with a plain space.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `seekParty(150)`, wait a few seconds: `jack-nudge` reads "Psst. The hall & stairs jams around 10:30" on its first line and "pm." alone on the second. Also seen at `seekParty(120)` ("Psst. The dining room jams around 9:53" / "pm.") and `seekParty(200)` ("Psst. The drinks line jams around 11:21" / "pm.").
- **Read first:**
  - `src/cohost/scripted.ts` lines 115-126, `nudgeOf`, the nudge's text; line 123 is the "jams" sentence:
    ```ts
            : `Psst. ${cap(place)} jams${i.insight.minute !== null ? ` around ${clockAt(i, i.insight.minute)}` : ''}.`
    ```
  - `src/cohost/cards.ts` line 10 (read only): `export const clockAt = (i: Pick<CohostInputs, 'startMin'>, minute: number) => formatClock(i.startMin + minute)`. `clockAt` also writes the times in Jack's replies and in the night's text for his model, so leave it as it is and change only the nudge.
  - `src/ui/Cohost.tsx` lines 96-111 (read only): the nudge button prints `{nudge.text}` then `<small>{nudge.ask}</small>`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --eval "__toyStore.getState().seekParty(150)" --eval "new Promise((r) => setTimeout(r, 6000))" --focus jack-nudge --note "the nudge's time stays whole: '10:30 pm.' on one line" --only before`
- **Steps:**
1. `src/cohost/scripted.ts`. Find:
```ts
        : `Psst. ${cap(place)} jams${i.insight.minute !== null ? ` around ${clockAt(i, i.insight.minute)}` : ''}.`
```
Replace with:
```ts
        : // a non-breaking space keeps "10:30 pm" together, so "pm." never wraps onto a line of its own
          `Psst. ${cap(place)} jams${i.insight.minute !== null ? ` around ${clockAt(i, i.insight.minute).replace(' ', '\u00a0')}` : ''}.`
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/nudge-pm-nowrap/compare.png` (the nudge close-up first): after, the nudge reads "Psst. The hall & stairs jams around" / "10:30 pm." / "Want the fix?"; before, "…around 10:30" / "pm.". Unchanged: the nudge's paper, its place beside the Ask Jack tile, the "Want the fix?" link. If the house's insight at minute 150 names another place, the check is the same: the time and "pm." are on one line.
- **Watch out:**
  - Type the escape as `'\u00a0'` inside the JS string (six characters in the source). Do not paste a literal non-breaking space and do not write `&nbsp;`.
  - `.replace(' ', '\u00a0')` with a plain string replaces only the first space, which is the one between the time and "pm" ("10:30 pm" has exactly one).
  - Change only line 123. The other two nudge sentences (lines 120 and 122) carry no time.
  - Do not edit `clockAt` in `src/cohost/cards.ts`: Jack's replies and his model's context also use it.
- **Do not touch:** `src/cohost/cards.ts`, `src/ui/Cohost.tsx`, `src/ui/cohost.css`, `src/sim/clock.ts`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the line quoted in step 1 is not found exactly once in `src/cohost/scripted.ts`; or no `jack-nudge` shows in the before shot (then add one more `--eval "new Promise((r) => setTimeout(r, 6000))"` and try once; if it still does not show, stop).
- **Done when:** at `seekParty(150)` the `jack-nudge` shows "10:30 pm." whole on one line.
- **Report:** row id `nudge-pm-nowrap`; lane `lane/nudge-pm-nowrap`; commit hash; evidence `docs/local/evidence/nudge-pm-nowrap/` (compare.png); not verified: the same nudge when Jack answers "How do I fix …?" (his reply text is built elsewhere and is unchanged).
