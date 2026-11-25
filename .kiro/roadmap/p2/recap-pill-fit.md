# recap-pill-fit: stage 3's "Copy recap" is a pill like the other copy buttons
- **Why:** on a desktop, "Copy recap" under Pulse stretches to the column's full 284 px, a pale bar with centred text that reads like a disabled field. Every other copy action in stage 3 ("Copy message", "Copy all 8 links") is a compact pill, and on a phone this same button is already a pill (`align-self: flex-start` in the phone media query).
- **Size:** S · **After:** none · **Overlaps lane:** name-ask-fit and guest-focus-ring also edit `src/ui/guest.css`, on other lines; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 1440x900 `/?stage=invite`: under the Pulse card a full-width faint bar holds "Copy recap" in its middle.
- **Read first:**
  - `src/ui/RecapCopy.tsx` line 75 (read only): `<button type="button" className="inv__ghost" … data-testid="recap-copy" …>`, the same class as the send kit's pills.
  - `src/ui/Invite.tsx` lines 342-346 (read only): `<div className="inv__left"> <Pulse /> <InviteNumbers /> <RecapCopy /> </div>`.
  - `src/ui/guest.css` lines 389-392: `.inv__left { position: absolute; … display: flex; flex-direction: column; gap: 12px; }` (a column stretches its children by default).
  - `src/ui/guest.css` line 533 (read only, inside `@media (max-width: 720px)`): `.inv__left > .inv__ghost { order: 3; flex: none; align-self: flex-start; margin: 12px var(--pad) 0; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --focus recap-copy --note "Copy recap is a compact pill at the column's left" --only before`
- **Steps:**
1. `src/ui/guest.css`. Find:
```css
.inv__left {
  position: absolute; right: calc(100% + 34px); top: calc(50% - min(332px, 50%)); width: 284px;
  max-height: calc(50% + min(332px, 50%)); display: flex; flex-direction: column; gap: 12px;
}
```
Replace with:
```css
.inv__left {
  position: absolute; right: calc(100% + 34px); top: calc(50% - min(332px, 50%)); width: 284px;
  max-height: calc(50% + min(332px, 50%)); display: flex; flex-direction: column; gap: 12px;
}
/* "Copy recap" is a pill like the send kit's, not a bar the column's width */
.inv__left > .inv__ghost { align-self: flex-start; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and the phone: `node scripts/shots.mjs --tag phone --url "/?stage=invite" --phone --focus recap-copy --same --note "the phone already showed a pill"`. Open `docs/local/evidence/recap-pill-fit/compare.png` and `compare-phone.png` and check:
  - after: "Copy recap" is a pill sized to its label, at the left edge of the column under Pulse, the same height and look as "Copy message".
  - before: a bar the width of the Pulse card.
  - compare-phone.png (`--same`): a pill on both sides.
- **Watch out:**
  - Add the rule outside any media query, right after `.inv__left { … }`, exactly as the step shows. The phone rule later in the file still wins on a phone (it is inside a media query and comes later).
  - Do not change `.inv__ghost` itself: it also styles "Copy message" and "Copy all N links".
- **Do not touch:** `src/ui/RecapCopy.tsx`, `src/ui/invite.css`, `.inv__ghost`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF 'position: absolute; right: calc(100% + 34px); top: calc(50% - min(332px, 50%)); width: 284px;' src/ui/guest.css` prints 1; a plain `.inv__left {` also matches the two media-query rules further down, which this row does not touch); or `RecapCopy` no longer renders inside `.inv__left`.
- **Done when:** at 1440x900 `/?stage=invite` "Copy recap" is a pill sized to its label at the column's left, not a full-width bar.
- **Report:** row id `recap-pill-fit`; lane `lane/recap-pill-fit`; commit hash; evidence `docs/local/evidence/recap-pill-fit/` (the compare pngs); not verified: the "Copied" / "Could not copy" labels (the pill grows with its text).
