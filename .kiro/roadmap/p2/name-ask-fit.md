# name-ask-fit: the name ask shows its name field and six round swatches
- **Why:** a guest who opened a link with no name and taps Going (or "I'm in", Bring, Post, Enter) gets the name ask, but its field is squeezed to one letter: the phone shows only "F" of the placeholder "First, your first name" in a 30 px pill, then six tall coloured ovals and "That's me". The ovals are the look picker's swatches: `.gadd button` (the ask's own submit style: `height: 40px; padding: 0 16px`) outranks `.gcostume` (22 px circles), so each swatch grows into a 32x40 pill and the row has no room left for the field. The guest cannot see what they type.
- **Size:** S · **After:** none · **Overlaps lane:** guest-focus-ring and recap-pill-fit also edit `src/ui/guest.css`, on other lines (165, 60/143/234 and 389-392); any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1` (no name), `guest-door`, Escape, then `rsvp-going`: under the jump strip one row holds a gold-ringed pill showing "F", six ovals and a faded "That's me". The same ovals show in a game tile's ask (`signup-<id>` on Beer pong), where the field already takes its own line (`.game .gadd--name input`). At 1440x900 the desktop pane shows the same squeezed row.
- **Read first:**
  - `src/ui/guestKit.tsx` lines 166-196 (read only): `NameAsk` renders `<form className="gadd gadd--name">` with the `<input … data-testid="name-input" />`, a `<div className="gcostumes">` of `<button … className="gcostume" style={cssVars({ background: c.body, color: c.ink })}>` (one per costume), and the submit `<button type="submit" … data-testid="name-save">That's me</button>`.
  - `src/ui/guest.css` line 160: `.gadd button {` `flex: none; height: 40px; padding: 0 16px; border: 0; border-radius: var(--r-pill); background: var(--peach); …` (meant for the submit buttons of every `.gadd` row).
  - `src/ui/guest.css` line 168-169: `.gadd--name { flex-wrap: wrap; … }` and `.gadd--name input { box-shadow: inset 0 0 0 1.5px rgba(255, 201, 63, .5); }`.
  - `src/ui/guest.css` lines 171-178: `.gcostumes { display: flex; gap: 5px; align-items: center; flex: none; }`, then `.gcostume {` `width: 22px; height: 22px; border-radius: 50%; padding: 0; flex: none;` … and `.gcostume[aria-checked="true"] { … transform: scale(1.12); }`.
  - `src/ui/guest.css` lines 273-276: the game tile's version of the fix, `.game .gadd--name input { flex: 1 0 100%; }` and `.game .gadd--name button[type="submit"] { margin-left: auto; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1" --phone --click guest-door --press Escape --click rsvp-going --focus name-ask --note "the name field takes its own line and the six swatches are small round discs" --only before`
- **Steps:**
1. `src/ui/guest.css`. Find:
```css
.gadd--name input { box-shadow: inset 0 0 0 1.5px rgba(255, 201, 63, .5); }
```
Replace with:
```css
/* the name takes its own line; the look picker and "That's me" share the next (the RSVP row is too narrow for all three) */
.gadd--name input { flex: 1 0 100%; box-shadow: inset 0 0 0 1.5px rgba(255, 201, 63, .5); }
.gadd--name button[type="submit"] { margin-left: auto; }
```
2. `src/ui/guest.css`. Find:
```css
.gcostume {
  width: 22px; height: 22px; border-radius: 50%; padding: 0; flex: none;
```
Replace with:
```css
/* scoped by .gcostumes so `.gadd button` (the ask's "That's me" style) cannot stretch a swatch into a 40 px pill */
.gcostumes .gcostume {
  width: 22px; height: 22px; border-radius: 50%; padding: 0; flex: none;
```
3. `src/ui/guest.css`. Find:
```css
/* the name ask inside a game tile: the tile is narrow, so the name takes a full line and the look picker and "That's me" the next */
.game .gadd--name { margin-top: -2px; }
.game .gadd--name input { flex: 1 0 100%; }
.game .gadd--name button[type="submit"] { margin-left: auto; }
```
Replace with:
```css
/* the name ask inside a game tile sits a little closer to the tile's text */
.game .gadd--name { margin-top: -2px; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), the game tile: `node scripts/shots.mjs --tag game --url "/?invite=1" --phone --click guest-door --press Escape --eval "document.querySelector('[data-testid^=signup-]').click()" --focus name-ask --note "the game tile's ask: same field line, round swatches"`, and the desktop pane: `node scripts/shots.mjs --tag desk --url "/?invite=1" --click guest-door --press Escape --click rsvp-going --focus name-ask --note "desktop pane: field on its own line, round swatches"`. Open `docs/local/evidence/name-ask-fit/compare.png`, `compare-game.png` and `compare-desk.png` and check:
  - after: a full-width gold-ringed field reading "First, your first name"; under it six 22 px round swatches on the left (the first one ringed and a little larger) and "That's me" on the right.
  - before: the field shows only "F" and the swatches are tall ovals.
  - unchanged: the RSVP row, the jump strip and the "Haunt someone else" pill above and below.
- **Watch out:**
  - The swatch rule must read `.gcostumes .gcostume {` (two classes). A single `.gcostume` loses to `.gadd button` and nothing changes.
  - Do not edit `.gadd button` itself: it styles the Add, Post and Enter buttons of the potluck, wall and contest rows too.
  - Step 3 removes two game-tile lines that step 1 makes general; keep `.game .gadd--name { margin-top: -2px; }`.
  - In a game tile "That's me" may drop to a third line on its own at the right; that is fine (the tile is narrow).
  - Leave `.gcostume:active` and `.gcostume[aria-checked="true"]` as they are: they already win over `.gadd button`.
- **Do not touch:** `src/ui/guestKit.tsx`, `src/ui/contest.css`, the `.gadd button` rule, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find does not match exactly once (`grep -cF '.gadd--name input { box-shadow' src/ui/guest.css` must print 1); or the after still shows ovals.
- **Done when:** at 390x844 `/?invite=1`, door, Escape, `rsvp-going`: the name field spans the row and the swatches are six small circles.
- **Report:** row id `name-ask-fit`; lane `lane/name-ask-fit`; commit hash; evidence `docs/local/evidence/name-ask-fit/` (the compare pngs); not verified: the wall's and the contest's name asks (same form, same CSS).
