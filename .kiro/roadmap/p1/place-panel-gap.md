# place-panel-gap: the party feed steps aside while a place panel is open
- **Why:** opening a room's decor panel leaves the party feed under it: the "Party feed" pill's edge peeks out above the panel's top-right corner and a post's time ("…m") pokes out at its right edge. It reads as stray scraps under the Vibe pill on the screen where the host dresses a room.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-12 (main 8321a9e; re-shot on 2087c35 and the feed pill's edge still peeks above the panel's top-right corner, so the fix stands):** the fragments the 2026-11-11 sweep named ("6 i" left of Vibe, "ive" right of it) are gone, and the Vibe-to-panel gap is now 16 px (Vibe bottom 145, panel top 161), so leave the gap alone. What still peeks out is the party feed (added in 8321a9e): `.feed` (z-index 6, `top: calc(var(--pad) + 120px)`) sits right under `.place` (z-index 7, `top: calc(var(--pad) + 124px)`).
- **Read first:**
  - `src/ui/feed.css` lines 12-15:
    ```css
    .feed > * { pointer-events: auto; }
    /* the Vibe readout opens over this column: the feed steps aside */
    .vibe.open ~ .feed { opacity: 0; }
    .vibe.open ~ .feed > * { pointer-events: none; }
    ```
    `.feed` already has `transition: opacity var(--dur-base) var(--ease-glide);` (line 6), so hiding it is a fade with no new motion.
  - `src/ui/Hud.tsx` lines 128-140: `<PlacePanel />` (line 128) comes before `<Vibe />` (line 137) and `<PartyFeed />` (line 140) under the same parent, so a sibling selector from `.place` reaches `.feed`. Line 139 is the comment `{/* after the Vibe: an open readout hides the feed (feed.css, a sibling selector) */}`.
  - `src/ui/PlacePanel.tsx` line 147 (read only): `<aside className={\`place${shopOpen ? ' place--beside' : ''}\`} ... data-testid="place-panel" ...>`. It renders only while a panel is open (it returns `null` otherwise), and `.place` is used by no other element (`grep -rn "className=[{\`\"']*place[ \`\"'$]" src/ui` finds only this line).
  - `src/ui/place.css` lines 3-4 (read only): `.place { position: absolute; z-index: 7; right: var(--pad); top: calc(var(--pad) + 124px); width: 304px; ...`
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click room-tag --focus place-panel --note "no feed pill or post time peeks round the place panel" --only before`
- **Steps:**
1. `src/ui/feed.css`. Find:
```css
/* the Vibe readout opens over this column: the feed steps aside */
.vibe.open ~ .feed { opacity: 0; }
.vibe.open ~ .feed > * { pointer-events: none; }
```
Replace with:
```css
/* the Vibe readout, or a place's decor panel (PlacePanel.tsx), opens over this column: the feed steps aside instead of
   peeking out round the panel's corner. Both are earlier siblings of the feed in Hud.tsx */
.vibe.open ~ .feed, .place ~ .feed { opacity: 0; }
.vibe.open ~ .feed > *, .place ~ .feed > * { pointer-events: none; }
```
2. `src/ui/Hud.tsx`. Find:
```tsx
            {/* after the Vibe: an open readout hides the feed (feed.css, a sibling selector) */}
```
Replace with:
```tsx
            {/* after the Vibe and the PlacePanel: an open readout or place panel hides the feed (feed.css, a sibling selector) */}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the closed shot: `node scripts/shots.mjs --tag closed --url "/?stage=plan" --click room-tag --click place-close --same --note "the feed is back once the panel closes"`. Open `docs/local/evidence/place-panel-gap/compare.png` and check:
  - after: above the place panel's top-right corner (round x 1300-1400, y 150-162) no second glass pill edge shows, and nothing pokes out past the panel's right edge round y 245.
  - after: the "Party feed" pill and its paper speech bubbles are not visible anywhere while the panel is open.
  - unchanged: the Vibe pill, the place panel ("Living room about $20", the candle row, Add, "Dress it: Graveyard"), and the `room-controls` strip (Back, Bright, Cozy, Dark, Clear 1) sit where they were.
  - In `compare-closed.png`, after side: with the panel closed, the "Party feed" pill and its posts are back under the Vibe pill, as in before.
- **Watch out:**
  - The selector is `.place ~ .feed`, not `.place.open`: the panel has no `open` class, it is simply absent when closed.
  - Do not move `<PlacePanel />` below `<PartyFeed />` in `Hud.tsx`: the sibling selector only reaches later siblings.
  - Do not change the gap between Vibe and the panel (`top: calc(var(--pad) + 124px)` in `place.css`); it measures 16 px on this commit.
  - The feed is hidden on phones already (`.feed` is desktop only), so there is no phone shot.
- **Do not touch:** `src/ui/PartyFeed.tsx`, `src/ui/PlacePanel.tsx`, `src/ui/place.css`, `src/ui/vibe.css`, the order of components in `Hud.tsx`.
- **Stop and set the row to `blocked` if:** the three-line Find in step 1 is not in `src/ui/feed.css`; `<PlacePanel />` is no longer before `<PartyFeed />` in `src/ui/Hud.tsx`; or after the change the feed stays hidden with no panel open (then `.place` is on some other element).
- **Done when:** with `place-panel` open, no part of `party-feed` shows round the panel, and the feed is back when `place-close` is clicked.
- **Report:** row id `place-panel-gap`; lane `lane/place-panel-gap`; commit hash; evidence `docs/local/evidence/place-panel-gap/` (compare.png, compare-closed.png); not verified: a yard's place panel (`place-tag-yard-front` from the Decor tray), which uses the same `.place` element.
