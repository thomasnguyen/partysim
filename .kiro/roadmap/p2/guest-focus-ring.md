# guest-focus-ring: Tab shows the gold focus ring on the guest page's jump tabs and pill buttons again
- **Why:** commit 7e9e00b removed the tap box from guest buttons with rules like `.jump button:focus { outline: none; }`. Its message says keyboard users keep `:focus-visible`, but `:focus` also matches during keyboard focus, and `.jump button:focus` (two classes' worth) outranks the global `:focus-visible { outline: 2px solid var(--sun) }` in `src/index.css`. So a keyboard guest who tabs to Bring/Tonight/Vote/Contest/Wall, "I'll bring it", "I'm in" or the Add/Post/Enter/That's me buttons sees no ring at all: `getComputedStyle(document.activeElement).outlineStyle` is `none`. The RSVP buttons kept theirs because `invite.css` adds its own `:focus-visible` rule after.
- **Size:** S · **After:** none · **Overlaps lane:** name-ask-fit and recap-pill-fit also edit `src/ui/guest.css`, on other lines; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 1440x900 `/?invite=1&to=Mabel`, door, Escape, `jump-potluck`, then Shift+Tab and Tab onto "I'll bring it": `document.activeElement` is the `pot__claim` button and its `outlineStyle` is `none`; nothing on screen shows where the keyboard is. Same for a jump tab reached with Tab.
- **Read first:**
  - `src/index.css` line 102 (read only): `:focus-visible { outline: 2px solid var(--sun); outline-offset: 3px; }`, the ring every control should wear on a keyboard focus.
  - `src/ui/guest.css`, the four rules from commit 7e9e00b: line 60 `.jump button:focus { outline: none; }`, line 143 `.pot__claim:focus { outline: none; }`, line 165 `.gadd button:focus { outline: none; }`, line 234 `.game__in:focus { outline: none; }`.
  - `src/ui/guest.css` line 158 `.gadd input:focus { outline: none; }` (read only, not changed): the inputs show focus with their own `:focus-visible` box-shadow on line 159.
  - `src/ui/invite.css` lines 220-223 (read only): the RSVP buttons pair `:focus { outline: none; }` with a later `:focus-visible { outline: … }`, which is why they still ring.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel" --click guest-door --press Escape --click jump-potluck --eval "document.querySelector('[data-testid^=potluck-claim]').focus()" --press Shift+Tab --press Tab --focus ".pot__claim" --note "the keyboard-focused I'll bring it wears the gold ring" --only before`
- **Steps:**
1. `src/ui/guest.css`. Find:
```css
.jump button:focus { outline: none; }
```
Replace with:
```css
.jump button:focus:not(:focus-visible) { outline: none; }
```
2. `src/ui/guest.css`. Find:
```css
.pot__claim:focus { outline: none; }
```
Replace with:
```css
.pot__claim:focus:not(:focus-visible) { outline: none; }
```
3. `src/ui/guest.css`. Find:
```css
.gadd button:focus { outline: none; }
```
Replace with:
```css
.gadd button:focus:not(:focus-visible) { outline: none; }
```
4. `src/ui/guest.css`. Find:
```css
.game__in:focus { outline: none; }
```
Replace with:
```css
.game__in:focus:not(:focus-visible) { outline: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), the jump tabs: `node scripts/shots.mjs --tag jump --url "/?invite=1&to=Mabel" --click guest-door --press Escape --eval "document.querySelector('[data-testid=rsvp-cant]').focus()" --press Tab --press Tab --press Tab --focus jump-strip --note "a jump tab reached with Tab wears the gold ring"`, and the mouse: `node scripts/shots.mjs --tag mouse --url "/?invite=1&to=Mabel" --click guest-door --press Escape --click jump-polls --focus jump-strip --same --note "a click on a jump tab still shows no box"`. Open `docs/local/evidence/guest-focus-ring/compare.png`, `compare-jump.png` and `compare-mouse.png` and check:
  - after: a 2 px gold ring around the first "I'll bring it" pill (compare.png) and around one jump tab (compare-jump.png).
  - before: no ring on either.
  - compare-mouse.png (`--same`): after a click, Vote is lit by the strip's own sliding ring on both sides, with no extra box.
- **Watch out:**
  - Replace only the selector: `:focus` becomes `:focus:not(:focus-visible)`. Do not delete the rules: without them Chrome draws its box after a tap, which is what 7e9e00b removed.
  - Do not touch `.gadd input:focus` (line 158); inputs have their own focus style.
  - Do not add new `:focus-visible` rules: the global one in `src/index.css` is the ring wanted.
  - The second Tab in the jump shot may land on the "6 going" chip first; the third reaches a jump tab. If the shot shows the ring on a different control, add or remove one `--press Tab` and say so in the report.
- **Do not touch:** `src/index.css`, `src/ui/invite.css`, `src/ui/GuestSheet.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any of the four Finds does not match exactly once (each `grep -cF` prints 1).
- **Done when:** at 1440x900 a keyboard focus on "I'll bring it" or a jump tab shows the 2 px gold ring; a mouse click shows none.
- **Report:** row id `guest-focus-ring`; lane `lane/guest-focus-ring`; commit hash; evidence `docs/local/evidence/guest-focus-ring/` (the compare pngs); not verified: Safari's `:focus-visible` on buttons; the game tile's "I'm in" (same rule).
