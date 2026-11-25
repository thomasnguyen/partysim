# feed-under-panels: the party feed steps aside under the run of show, the event library and the Decor tray
- **Why:** the party feed (the bat pill and the guest's paper bubble at top right) draws on top of the timeline's Run of show panel and its "+ Event" library, and pokes out past the Decor tray's right edge. With Run of show open, the bubble "Juniper / just met Petra in the living room" and the "Party feed" pill sit over the "Doors open" and "Food's out" rows and hide their text ("the drinks", "30 min at the long table"). With "+ Event" open, the bubble covers "The power trips" in the Trouble column. With the Decor tray open, the end of the bubble ("in the") sticks out at the tray's right edge. The feed already steps aside for the Vibe readout, a place panel and a guest card; these three panels need the same.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan` at 1440x900, wait for the scene, then `timeline-show`: the feed pill and bubble are drawn over the top two rows of the Run of show. Same with `timeline-add` (over the Trouble column) and `rail-decor` (the bubble's tail shows right of the tray, at about x 1250, y 228).
- **Read first:**
  - `src/ui/feed.css` lines 14-17, how the feed already steps aside (a sibling selector, so it only works for panels that come before the feed in `Hud.tsx`):
    ```css
    /* the Vibe readout, or a place's decor panel (PlacePanel.tsx), opens over this column: the feed steps aside instead of
       peeking out round the panel's corner. Both are earlier siblings of the feed in Hud.tsx */
    .vibe.open ~ .feed, .place ~ .feed { opacity: 0; }
    .vibe.open ~ .feed > *, .place ~ .feed > * { pointer-events: none; }
    ```
  - `src/ui/Hud.tsx` line 133 (read only): the HUD's wrapper is `<div className={\`hud…\`}`; line 191 `<PartyFeed />` comes BEFORE line 193 `<Timeline />`, which is why a sibling selector cannot reach the timeline's panels. `<BuildRail />` is line 153.
  - `src/ui/RunOfShow.tsx` line 90 (read only): the Run of show is `<div className="tl-fpop ros" … data-testid="run-of-show">`.
  - `src/ui/Timeline.tsx` line 295 (read only): the event library is `<div className="tl-menu tl-menu--lib" data-testid="timeline-menu">`.
  - `src/ui/BuildRail.tsx` line 211 (read only): the Decor tray is `<div className="tray tray--decor" data-testid="tray-decor" …>`.
  - `src/ui/cohost.css` line 181 (read only), the same idea with `:has`: `body:has(.rail .tray) .jack-nudge { visibility: hidden; pointer-events: none; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click timeline-show --focus run-of-show --note "the party feed no longer covers the Run of show's top rows" --only before`
- **Steps:**
1. `src/ui/feed.css`. Find:
```css
.vibe.open ~ .feed > *, .place ~ .feed > * { pointer-events: none; }
```
Replace with:
```css
.vibe.open ~ .feed > *, .place ~ .feed > * { pointer-events: none; }
/* the Decor tray, the timeline's event library and the run of show also open over this corner, but they are not earlier
   siblings of the feed (or the feed is drawn above them): while one is open the feed steps aside the same way */
.hud:has(.tray--decor, .tl-menu--lib, .tl-fpop.ros) .feed { opacity: 0; }
.hud:has(.tray--decor, .tl-menu--lib, .tl-fpop.ros) .feed > * { pointer-events: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag add --url "/?stage=plan" --wait 14000 --click timeline-add --focus timeline-menu --note "no feed bubble over the Trouble column"`
  - `node scripts/shots.mjs --tag decor --url "/?stage=plan" --wait 14000 --click rail-decor --focus tray-decor --note "no bubble tail right of the Decor tray"`
  - `node scripts/shots.mjs --tag plain --url "/?stage=plan" --wait 14000 --focus party-feed --same --note "with nothing open the feed shows as before"`
  Open `docs/local/evidence/feed-under-panels/compare.png`: after, the Run of show's "Doors open" and "Food's out" rows read whole and there is no "Party feed" pill or paper bubble over the panel; before, both cover the rows. In `compare-add.png` the Trouble column ("The ice runs out", "The power trips") has no bubble over it after. In `compare-decor.png` nothing sticks out right of the tray after. In `compare-plain.png` (`--same`) the "Party feed" pill is at top right on both sides.
- **Watch out:**
  - Use `.hud:has(…)`, not a `~` sibling selector: the timeline is rendered after the feed, so `~` cannot see it.
  - Write the three selectors exactly: `.tray--decor` (only the wide Decor tray; the narrow Looks and Flow trays never reach the feed), `.tl-menu--lib`, `.tl-fpop.ros` (not every `.tl-fpop`: the date popover sits at the other end of the timeline).
  - Keep the existing two lines above unchanged; add the new lines under them.
  - The feed already fades with `transition: opacity var(--dur-base) var(--ease-glide)` (line 7), so no new motion is needed.
- **Do not touch:** `src/ui/Hud.tsx`, `src/ui/PartyFeed.tsx`, `src/ui/timeline.css`, `src/ui/rail.css`, `src/ui/runofshow.css`, `src/ui/guestcard.css`.
- **Stop and set the row to `blocked` if:** `.vibe.open ~ .feed > *, .place ~ .feed > * { pointer-events: none; }` is not found exactly once in `src/ui/feed.css`; or the after shot still shows the feed over the Run of show.
- **Done when:** at 1440x900 with `timeline-show` open, no part of `party-feed` is drawn over the Run of show panel.
- **Report:** row id `feed-under-panels`; lane `lane/feed-under-panels`; commit hash; evidence `docs/local/evidence/feed-under-panels/` (compare.png, compare-add.png, compare-decor.png, compare-plain.png); not verified: narrower desktop widths where the Events tray might also reach the feed.
