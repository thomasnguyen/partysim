# jack-under-budget-look: Jack offers no look the money left cannot pay for
- **Why:** ask Jack "What can I buy with what is left?" while the list is still under budget but no look fits, and his scripted reply offers a card "Dress it: Graveyard" ($570) whose second row reads "Over budget by $270". The money left is $8. Numbers are honest: he offers only an action that fits what is left, or none with a plain line. The same branch answers at the app's default $400 budget on the owner's house ($312 list, $88 left; every look costs more than $400 on its own), and "What to buy" is one of the three starters on the first open, so a stranger meets it in the first minute.
- **Size:** S · **After:** none · **Overlaps lane:** none (`jack-starters-row` and `jack-reply-top` are on main; they do not touch `src/cohost/scripted.ts`'s `whatToBuy`)
- **Seen on 2026-11-13 (main 40f4c79):** `setBudget(320)`, `rail-jack`, `jack-starter-1` at 1440x900 on the owner's house: "You have $8 left of $320. The smallest look, Graveyard, is about $570 and would put the list $270 over." with a card: Graveyard $570, "Over budget by $270", button "Dress it: Graveyard".
- **Read first:**
  - `src/cohost/scripted.ts` lines 42-53, `function whatToBuy(i: CohostInputs): CohostReply {`. Line 46 `const fits = open.find((l) => l.totalAfter <= i.budget)` picks the fullest look that fits and offers it (line 48); when none fits, line 52 offers the cheapest anyway:
    ```ts
      return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}. The smallest look, ${cheapest.name}, is about ${dollars(cheapest.price)} and would put the list ${dollars(cheapest.totalAfter - i.budget)} over.`, { id: 'apply-look', look: cheapest.id }, i)
    ```
  - `src/cohost/scripted.ts` line 15 (read only): `const reply = (say: string, action: CohostAction | null, i: CohostInputs): CohostReply => ({`; passing `null` as the action shows no card.
  - `src/cohost/cards.ts` lines 102-110 (read only): `case 'apply-look': {` builds the card; line 108 is the row `{ art: 'bag', name: left >= 0 ? 'Budget left after it' : 'Over budget by', amount: dollars(Math.abs(left)) }`.
  - `src/cohost/validate.ts` line 9 (read only): `const SAY_WORDS_MAX = 60`; the new line is 35 words.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().setBudget(320)" --click rail-jack --click jack-starter-1 --eval "new Promise((r)=>setTimeout(r,2500))" --focus jack-panel --note "under budget with no look that fits, Jack says so and offers no card" --only before`
- **Steps:**
1. `src/cohost/scripted.ts`. Find:
```ts
  return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}. The smallest look, ${cheapest.name}, is about ${dollars(cheapest.price)} and would put the list ${dollars(cheapest.totalAfter - i.budget)} over.`, { id: 'apply-look', look: cheapest.id }, i)
```
Replace with:
```ts
  // numbers are honest: no card for a look the money left cannot pay for, only the plain sum
  return reply(`You have ${dollars(left)} left of ${dollars(i.budget)}. The smallest look, ${cheapest.name}, is about ${dollars(cheapest.price)} and would put the list ${dollars(cheapest.totalAfter - i.budget)} over, so I won't add one. Raise the budget in the shop and ask me again.`, null, i)
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag fits --url "/?stage=plan" --eval "__toyStore.getState().setBudget(1200)" --click rail-jack --click jack-starter-1 --eval "new Promise((r)=>setTimeout(r,2500))" --focus jack-panel --same --note "with room in the budget Jack still offers the look that fits, with Budget left after it"`

  Open `docs/local/evidence/jack-under-budget-look/compare.png` and check:
  - before: Jack's newest bubble reads "You have $8 left of $320. The smallest look, Graveyard, is about $570 and would put the list $270 over." and under it a card with "Graveyard $570", "Over budget by $270" and the button "Dress it: Graveyard".
  - after: the bubble reads "You have $8 left of $320. The smallest look, Graveyard, is about $570 and would put the list $270 over, so I won't add one. Raise the budget in the shop and ask me again." with no card and no `jack-do` button under it; the starter pills follow the bubble.
  - unchanged: the greeting bubble, the question bubble, the starter pills, the input, the rail, the budget chip "$312 of $320".
  - In `compare-fits.png` (`--same`): both sides show "You have $888 left of $1,200. Pumpkin patch costs about $1,165 on this house and still leaves $15." and the card "Pumpkin patch $1,165", "Budget left after it $15", "Dress it: Pumpkin patch".
- **Watch out:**
  - If the lane boots a sample house instead of the owner's (no `.env.local` linked), the dollar figures differ; check the shape instead: before has a card with "Over budget by", after has the same sentence plus ", so I won't add one. …" and no card.
  - The reply is revealed word by word for up to 2 s; the `--eval "new Promise((r)=>setTimeout(r,2500))"` step waits for it and the card. Keep it.
  - Change only this one line and add the one comment line above it. The other branches of `whatToBuy` (over budget already, a look that fits, the look already on) are right as they are.
  - The model's replies (`convex/cohost.ts`, checked by `src/cohost/validate.ts`) are not touched by this row; a model reply may still offer a look. That is a separate question for the owner.
- **Do not touch:** `src/cohost/cards.ts`, `src/cohost/types.ts` (the Action list), `src/cohost/validate.ts`, `src/cohost/context.ts`, `src/state/cohost.ts`, `src/ui/Cohost.tsx`, `STARTERS` in `src/cohost/scripted.ts`, anything under `convex/` (prompts and quota).
- **Stop and set the row to `blocked` if:** the Find line is not in `src/cohost/scripted.ts` exactly once (`grep -cF "would put the list" src/cohost/scripted.ts` must print 1); or the after shot still shows a card under the reply.
- **Done when:** under budget with no look that fits, Jack's "What to buy" reply says the plain sum and shows no card, and with room in the budget he still offers the look that fits.
- **Report:** row id `jack-under-budget-look`; lane `lane/jack-under-budget-look`; commit hash; evidence `docs/local/evidence/jack-under-budget-look/` (compare.png, compare-fits.png); not verified: a model (Convex) reply on the same question.
