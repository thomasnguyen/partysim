# invite-island-clear: stage 3's phone preview shows the whole kicker below the camera island
- **Why:** in stage 3 on a desktop, the phone preview's first line is cut in half by the drawn dynamic island: it reads "YOU'RE INVI[island]HTS AWAY", so "3 NIGHTS AWAY", the countdown the kicker exists for, is hidden. The island sits 10-34 px into the screen and the poster's cover starts its text 18 px down.
- **Size:** S · **After:** none · **Overlaps lane:** invite-side-glass also edits `src/ui/invite.css` (line 343, inside the phone media query); this row adds lines after line 67; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 1440x900 `/?stage=invite`: the phone's kicker reads "YOU'RE INVI" and "HTS AWAY" on either side of the island, with "Anyone" picked and with a guest picked ("OZZIE." headline) alike. At 390x844 stage 3 drops the frame and the island (`.inv__island { display: none }`), and the kicker is whole.
- **Read first:**
  - `src/ui/invite.css` lines 63-67: `.inv__island { position: absolute; z-index: 3; top: 19px; … height: 24px; … }` (19 px from the device edge = 10 px into the screen, which starts after the 9 px bezel; its foot is 34 px into the screen), then `.inv__glass { position: absolute; z-index: 2; inset: 9px; … }`.
  - `src/ui/invite.css` lines 111-114: `.gcard__cover { position: relative; height: 340px; … padding: 18px 18px 16px; … }`, the poster block that holds the kicker, the name and "Watch the trailer".
  - `src/ui/invite.css` lines 331-343 (read only): `@media (max-width: 720px)` removes the frame on a phone (`.inv__phone::before, .inv__phone::after, .inv__island, .inv__glass { display: none; }`), so a phone needs no change.
  - `src/ui/Invite.tsx` lines 285-289 (read only): the frame is `<div className="inv__phone">`, `<span className="inv__island" />`, `<div className="inv__screen"><GuestCard … /></div>`. The guest's own page never has `.inv__screen`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --focus ".inv__phone" --note "the kicker YOU'RE INVITED · 3 NIGHTS AWAY sits whole under the island" --only before`
- **Steps:**
1. `src/ui/invite.css`. Find:
```css
.inv__glass { position: absolute; z-index: 2; inset: 9px; border-radius: 37px; overflow: hidden; pointer-events: none; }
```
Replace with:
```css
.inv__glass { position: absolute; z-index: 2; inset: 9px; border-radius: 37px; overflow: hidden; pointer-events: none; }
/* in the desktop frame the poster's kicker starts below the island (its foot is 34 px into the screen), not behind it;
   a phone has no frame and no island, so it keeps the cover's own 18 px */
@media (min-width: 721px) {
  .inv__screen .gcard__cover { padding-top: 44px; }
}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), a picked guest: `node scripts/shots.mjs --tag guest --url "/?stage=invite" --eval "__toyStore.getState().setGuestNames(['Mabel','Ozzie'])" --click invite-for-ozzie --focus ".inv__phone" --note "with a name: kicker whole, OZZIE. and the date below it"`, and the phone: `node scripts/shots.mjs --tag phone --url "/?stage=invite" --phone --focus guest-kicker --same --note "a phone has no island: the cover keeps its 18 px top"`. Open `docs/local/evidence/invite-island-clear/compare.png`, `compare-guest.png` and `compare-phone.png` and check:
  - after: "YOU'RE INVITED · 3 NIGHTS AWAY" reads whole on one line just under the island; the headline, the orange rule and "Watch the trailer" sit about 26 px lower and still inside the picture of the house.
  - before: the island covers "TED · 3 NIG".
  - compare-phone.png (`--same`): identical on both sides.
- **Watch out:**
  - Put the new rule inside its own `@media (min-width: 721px) { … }` exactly as the step shows. Without the media query the phone layout (which keeps `.inv__screen` but hides the island) would gain a 26 px gap at its top.
  - Do not move the island or change `.gcard__cover`'s own padding: the guest's real page uses `.gcard__cover` too and must not change.
  - The kicker's text depends on today's date ("3 NIGHTS AWAY" on 2026-11-25); any countdown text is fine as long as it is whole.
- **Do not touch:** `src/ui/Invite.tsx`, `.gcard__cover` and `.inv__island` rules, the `@media (max-width: 720px)` block, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF '.inv__glass { position: absolute' src/ui/invite.css` prints 1); or the after shows "Watch the trailer" cut off at the cover's foot.
- **Done when:** at 1440x900 `/?stage=invite` the phone preview's kicker reads whole, below the island.
- **Report:** row id `invite-island-clear`; lane `lane/invite-island-clear`; commit hash; evidence `docs/local/evidence/invite-island-clear/` (the compare pngs); not verified: a 1280x800 laptop (same frame, smaller `--phone-h`).
