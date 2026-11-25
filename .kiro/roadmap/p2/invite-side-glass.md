# invite-side-glass: on a phone, stage 3's For / Where / link block sits on glass, readable over the house
- **Why:** at 390x844 stage 3 puts the For chips, the Where field, its small print ("Only on the guest page, never in the trailer or the poster. Anyone with the link can see it."), the link and the copy pills straight over the lit 3D house. The 13 px help line runs across string lights and window glow and is hard to read; the Pulse card just above it has a glass backing, this block has none.
- **Size:** S · **After:** none · **Overlaps lane:** invite-island-clear also edits `src/ui/invite.css` (lines added after 67, desktop only); this row edits line 343; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?stage=invite` with names on the list (`__toyStore.getState().setGuestNames([...])`), scrolled to "FOR": the chips and the small print sit on the house's lights with no backing.
- **Read first:**
  - `src/ui/invite.css` line 343, inside `@media (max-width: 720px)`: `.inv__side { position: static; order: 3; transform: none; width: auto; margin: 16px var(--pad) 0; animation-name: inv-fade-in; }`.
  - `src/ui/guest.css` lines 393-398 (read only): `.pulse { … padding: 15px 16px 14px; border-radius: 20px; background: var(--glass-hover); backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); box-shadow: 0 18px 48px rgba(0, 0, 0, .45), var(--glass-edge); … }`, the card this block should match.
  - `src/ui/Invite.tsx` lines 293-341 (read only): `<aside className="inv__side">` holds the For chips, the Where field and note, the link, "+N more on the list" and the send kit.
  - `src/index.css` line 61 (read only): `--glass-hover: rgba(42, 17, 35, 0.88)`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --phone --eval "__toyStore.getState().setGuestNames(['Mabel','Ozzie','Juniper','Basil','Tilda','Rufus'])" --focus ".inv__side" --note "the For / Where / link block sits on the same glass card as Pulse" --only before`
- **Steps:**
1. `src/ui/invite.css`. Find:
```css
  .inv__side { position: static; order: 3; transform: none; width: auto; margin: 16px var(--pad) 0; animation-name: inv-fade-in; }
```
Replace with:
```css
  /* on a phone the side runs over the lit house: it takes Pulse's glass so its small print stays readable */
  .inv__side {
    position: static; order: 3; transform: none; width: auto; margin: 16px var(--pad) 0; animation-name: inv-fade-in;
    padding: 15px 16px 16px; border-radius: 20px; background: var(--glass-hover);
    backdrop-filter: var(--glass-blur); -webkit-backdrop-filter: var(--glass-blur); box-shadow: 0 18px 48px rgba(0, 0, 0, .45), var(--glass-edge);
  }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=invite" --focus ".inv__side" --same --note "desktop keeps its side column as it was"`. Open `docs/local/evidence/invite-side-glass/compare.png` and `compare-desk.png` and check:
  - after: the block from "FOR" to "Copy all 6 links" sits on a dark glass card with rounded corners, 16 px from the screen edges like Pulse above it; the small print reads cleanly; nothing of the house shows through sharply behind the text.
  - before: the same block straight over the lit house.
  - compare-desk.png (`--same`): the desktop side column unchanged.
- **Watch out:**
  - This is the phone media query only (`@media (max-width: 720px)`, around line 331). Do not add the backing to the desktop `.inv__side` rule at line 80.
  - Keep every property the old line had (`position: static; order: 3; transform: none; width: auto; margin: 16px var(--pad) 0; animation-name: inv-fade-in;`); the step only adds to it.
  - The help text and chips inside need no change; do not add a second card inside this one.
  - "Copy recap" stays outside the card, under it (it lives in `.inv__left`).
- **Do not touch:** `src/ui/Invite.tsx`, `src/ui/guest.css`, the desktop `.inv__side` rule, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF '  .inv__side { position: static' src/ui/invite.css` prints 1).
- **Done when:** at 390x844 `/?stage=invite` the For / Where / link block sits on a glass card like Pulse's, its small print readable.
- **Report:** row id `invite-side-glass`; lane `lane/invite-side-glass`; commit hash; evidence `docs/local/evidence/invite-side-glass/` (the compare pngs); not verified: a real phone's backdrop blur cost (one more blurred card on a screen that already has Pulse).
