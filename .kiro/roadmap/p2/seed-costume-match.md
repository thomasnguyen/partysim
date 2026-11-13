# seed-costume-match: Mabel wears one costume on her own invite
- **Why:** on the demo invite (`to=Mabel`) the page tells Mabel two different costumes. Open "6 going" and the list says "Mabel (you) · A very tired vampire"; scroll to Contest and her own "You" tile says "The Moth Queen", while Ignatius's tile also says "A very tired vampire". The seed's reply and the seed's contest entry disagree. One line in the reply seed makes them agree, and leaves the vampire to Ignatius alone.
- **Size:** S · **After:** none · **Overlaps lane:** `src/party/seed.ts` is read, not edited, by guest-your-night, host-own-1 and host-own-2; guest-your-night's "Read first" describes Mabel as 'A very tired vampire', and its `to=Mabel` shot (tag `mabel`) will show "The Moth Queen" once this lands. Nothing in that brief depends on the vampire wording. No queued brief edits this line.
- **Seen on 2026-11-12 (main 2087c35):** 390x844 `/?invite=1&to=Mabel`, `who-toggle` open: "Mabel (you) · A very tired vampire"; Contest: "Mabel · The Moth Queen" (You) and "Ignatius · A very tired vampire".
- **Read first:**
  - `src/party/seed.ts`: line 42 `const [MABEL, OZZIE, JUNIPER, ...] = Array.from({ length: 9 }, (_, i) => first(i))` (Mabel is `INVENTED_NAMES[0]`); line 58 `    [MABEL, 'going', 'A very tired vampire', 47],` in the `replies` list.
  - `src/party/contest.ts` (read only): line 93 `const SEED_COSTUMES = ['Haunted lighthouse', 'A very tired vampire', 'The Moth Queen', 'Swamp thing, formal', 'The last pumpkin']` and line 95 `SEED_NAMES = [INVENTED_NAMES[10], INVENTED_NAMES[11], INVENTED_NAMES[0], ...]`: the third entry is Mabel, "The Moth Queen"; the second is Ignatius, "A very tired vampire".
  - `src/ui/GuestSheet.tsx` (read only): line 166 `<span>{r.answer === 'maybe' ? 'maybe' : r.costume || 'costume tbd'}</span>` is where the who-list shows the reply's costume.
- **Before you change code, shoot the before:** run both:
  `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --click who-toggle --eval "document.querySelector('[data-testid=who-toggle]').scrollIntoView({ block: 'start' })" --eval "new Promise((r) => setTimeout(r, 600))" --note "Mabel (you) reads The Moth Queen, as on her contest tile" --only before`
  `node scripts/shots.mjs --tag contest --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --eval "document.querySelector('[data-testid=contest-entry]').scrollIntoView({ block: 'start' })" --eval "new Promise((r) => setTimeout(r, 600))" --same --only before`
- **Steps:**
1. `src/party/seed.ts`. Find:
```ts
    [MABEL, 'going', 'A very tired vampire', 47],
```
Replace with:
```ts
    [MABEL, 'going', 'The Moth Queen', 47],
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots both saved tags; each shot is a fresh browser, so the seed runs again). Open `docs/local/evidence/seed-costume-match/compare.png`:
  - after: the who-list row reads "Mabel (you)" and "The Moth Queen".
  - unchanged: every other row (Ozzie "Swamp thing, with real moss", Juniper "Haunted houseplant", Rufus, Petra, Wendell, Clementine and Basil "maybe"), the "6 going" count.
  - In `compare-contest.png` both sides match: Mabel "The Moth Queen" with the You badge, Hazel "Haunted lighthouse" with the crown, Ignatius "A very tired vampire".
- **Watch out:**
  - The seed runs once per browser and party (`ensureSeed` checks the `seeded` pref). A browser that already opened the app keeps the old text; to see the change by hand, clear the `hauntplan.party.local.*` keys in localStorage first. A hosted party that was already seeded keeps its stored docs; this row does not migrate them.
  - Change only the costume string. Keep `MABEL`, `'going'` and `47` (the hours ago) as they are; the order of the `replies` list decides the who-list order.
  - Do not edit `SEED_COSTUMES` in `src/party/contest.ts`: the contest seed, its votes and the seeded winner Hazel stay as they are.
  - Scary, not graphic: "The Moth Queen" is the contest seed's own wording; add no new costume text.
- **Do not touch:** `src/party/contest.ts`, any other row of the `replies` list, `src/ui/GuestSheet.tsx`, `src/ui/Contest.tsx`.
- **Stop and set the row to `blocked` if:** `grep -cF "    [MABEL, 'going', 'A very tired vampire', 47]," src/party/seed.ts` is not 1, or `'The Moth Queen'` is no longer the third entry of `SEED_COSTUMES` with `INVENTED_NAMES[0]` third in `SEED_NAMES`.
- **Done when:** at 390x844 `/?invite=1&to=Mabel` the who-list (`who-toggle`) and the contest (`contest-entry`) both say Mabel is "The Moth Queen", and only Ignatius is "A very tired vampire".
- **Report:** row id `seed-costume-match`; lane `lane/seed-costume-match`; commit hash; evidence `docs/local/evidence/seed-costume-match/` (compare.png, compare-contest.png); not verified: hosted parties seeded before this change (they keep the old text), and stage 3 Pulse's See all list (it shows the reply costume only as a hover title).
