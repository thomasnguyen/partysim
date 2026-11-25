# jack-fix-words: Jack says "I can make it cozy", not "I can put out the room cozy"
- **Why:** when the Flow problem has a one-tap fix, Jack's scripted answer to "What's wrong with my night?" builds "I can put out ${fix.label}". Two fixes have labels that are not things you put out, so he says broken English: for a dark room "I can put out the room cozy and replay the same night…", and for a loud speaker "I can put out the speaker moved and replay the same night…". Both fixes already carry their own button words ("Make it cozy", "Move the speaker"); Jack should say those.
- **Size:** S · **After:** none · **Overlaps lane:** jack-flow-fine and nudge-rough-time (same file `src/cohost/scripted.ts`, other lines; any order merges clean)
- **Seen on 2026-11-25 (main e0b073b):** `/?stage=plan`, every room set dark (`setRoomLight(id, 'dark')` for each room), `seekParty(60)`, `insight-toggle`, `rail-jack`, `jack-starter-0`: the Flow card reads "Nobody stops to talk in the dark family room." and Jack replies "Nobody stops to talk in the dark family room; make it cozy. I can put out the room cozy and replay the same night so you can compare. It's a rehearsal, not a crystal ball." With a speaker added by the patio (`__music.addSpeaker()`, `seekParty(90)`) the reply read "The speaker drowns out the patio; move it to the back lawn. I can put out the speaker moved and replay …".
- **Read first:**
  - `src/cohost/scripted.ts` lines 21-26, the first branch of `whatsWrong`; line 25:
    ```ts
        return reply(`${i.insight.sentence} I can put out ${fix.label} and replay the same night so you can compare. It's a rehearsal, not a crystal ball.`, { id: 'fix' }, i)
    ```
  - `src/cohost/types.ts` line 110 (read only): `fix: { id: string; label: string; button?: string } | null`, so `fix.button` is already there.
  - `src/insight/store.ts` lines 26-85 (read only), `FIXES`: only `'move-speaker'` (label `'the speaker moved'`, button `'Move the speaker'`, lines 37-38) and `'cozy-room'` (label `'the room cozy'`, button `'Make it cozy'`, lines 49-50) have a `button`. The others (`'path lights'`, `'the food on the lawn'`, `'a second food table'`, `'a second drinks table'`) read fine after "put out" and keep it.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 12000 --eval "(() => { const s = __toyStore.getState(); s.layout.rooms.forEach((r) => s.setRoomLight(r.id, 'dark')) })()" --eval "__toyStore.getState().seekParty(60)" --eval "new Promise((r) => setTimeout(r, 4000))" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 2000))" --focus jack-panel --note "Jack says I can make it cozy, not I can put out the room cozy" --only before`
- **Steps:**
1. `src/cohost/scripted.ts`. Find:
```ts
    return reply(`${i.insight.sentence} I can put out ${fix.label} and replay the same night so you can compare. It's a rehearsal, not a crystal ball.`, { id: 'fix' }, i)
```
Replace with:
```ts
    // a fix with its own button words ("Move the speaker", "Make it cozy") is said as that verb, never "put out the speaker moved"
    const doIt = fix.button ? fix.button.charAt(0).toLowerCase() + fix.button.slice(1) : `put out ${fix.label}`
    return reply(`${i.insight.sentence} I can ${doIt} and replay the same night so you can compare. It's a rehearsal, not a crystal ball.`, { id: 'fix' }, i)
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and a path lights night, which must not change: `node scripts/shots.mjs --tag lights --url "/?stage=plan" --wait 12000 --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 4000))" --click insight-toggle --eval "new Promise((r) => setTimeout(r, 3000))" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 2000))" --focus jack-panel --same --note "a fix with no button words still reads I can put out path lights"`. Open `docs/local/evidence/jack-fix-words/compare.png` and `compare-lights.png`:
  - compare.png after: Jack's bubble reads "… make it cozy. I can make it cozy and replay the same night so you can compare. …"; before: "I can put out the room cozy". The card under it (its "Make it cozy" button) is unchanged.
  - compare-lights.png: "I can put out path lights and replay the same night …" on both sides.
- **Watch out:**
  - `fix` is already narrowed to non-null by the `if (fix && …)` above, so `fix.button` needs no `?.`. Do not add a non-null assertion (`!`): the linter rejects needless ones.
  - Lower-case only the first letter (`charAt(0).toLowerCase() + slice(1)`); do not call `.toLowerCase()` on the whole button text.
  - Leave the card's words in `src/cohost/cards.ts` alone (its row still reads "The room cozy"); that is not this row.
- **Do not touch:** `src/cohost/cards.ts`, `src/cohost/types.ts`, `src/insight/store.ts`, `src/ui/Cohost.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** `grep -cF 'I can put out ${fix.label}' src/cohost/scripted.ts` does not print 1, or the before shot's Flow card is not about a dark room (then the dark-room route did not reproduce; say what the card read).
- **Done when:** with every room dark at 9 pm, Jack's answer to "What's wrong with my night?" reads "I can make it cozy and replay the same night".
- **Report:** row id `jack-fix-words`; lane `lane/jack-fix-words`; commit hash; evidence `docs/local/evidence/jack-fix-words/` (compare.png, compare-lights.png); not verified: the speaker case ("I can move the speaker …"), which takes the same line but whose minute varies with the speaker's spot.
