# ros-all-rows: the Run of show lists every event; "Check on the night" scrolls instead
- **Why:** at 1440x900 the Run of show panel says "6 events · tap one to edit it" but its list stops at "11:20 pm Reaper wakes": "Midnight toast" (12 am) and "Last call" (1:30 am) are cut off below, with no sign that the list scrolls, and "Check on the night" starts right under Reaper wakes. A host reads a night that ends at 11:20 pm. The panel is a flex column with a capped height; the event list is the only part that may shrink (it is the only scroll box), so it loses the 136 px the panel lacks (`scrollHeight` 443 against `clientHeight` 307). The fix lets "Check on the night" give up its room first and scroll on its own.
- **Size:** S · **After:** none · **Overlaps lane:** ros-cue-dots (same file `src/ui/runofshow.css`, a different line; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `timeline-show`: the rows are Doors open, Food's out, Beer pong, Costume contest, Reaper wakes; then CHECK ON THE NIGHT. `document.querySelector('.ros__list')` has `scrollHeight` 443, `clientHeight` 307.
- **Read first:**
  - `src/ui/runofshow.css` line 3, the panel's cap: `.tl-fpop.ros { width: 364px; max-height: calc(100vh - 190px); gap: 8px; padding-bottom: 10px; }`
  - `src/ui/runofshow.css` lines 4-8, the list is a scroll box (`overflow-y: auto`), which is what lets it shrink:
    ```css
    .ros__list {
      --rail: 70px;
      position: relative; list-style: none; margin: 0 -4px; padding: 2px 4px 2px; display: flex; flex-direction: column; gap: 2px;
      overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin;
    }
    ```
  - `src/ui/timeline.css` line 300 (read only): `.tl-fpop` is `display: flex; flex-direction: column; gap: 9px; …`, so the panel's children are flex items.
  - `src/ui/RunOfShow.tsx` line 175 (read only): `<NightCheck />` renders `<section className="nightcheck" …>` as a direct child of the panel, after the list.
  - `src/ui/nightcheck.css` line 3 (read only): `.nightcheck { display: flex; flex-direction: column; gap: 6px; padding: 10px 4px 2px; border-top: … }`, no overflow, so today it cannot shrink below its content.
  - `src/ui/runofshow.css` lines 91-93 (read only): in print the panel becomes `display: block; max-height: none; overflow: visible`, so the new flex rule does nothing on paper.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click timeline-show --focus run-of-show --note "Midnight toast and Last call show in the list; Check on the night scrolls under them" --only before`
- **Steps:**
1. `src/ui/runofshow.css`. Find:
```css
.tl-fpop.ros { width: 364px; max-height: calc(100vh - 190px); gap: 8px; padding-bottom: 10px; }
```
Replace with:
```css
.tl-fpop.ros { width: 364px; max-height: calc(100vh - 190px); gap: 8px; padding-bottom: 10px; }
/* when the panel runs out of height, "Check on the night" gives up its room first and scrolls on its own, so every event
   in the list stays in view; the list only scrolls once the check has no room left */
.tl-fpop.ros > .nightcheck { flex: 0 1000 auto; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then a short window: `node scripts/shots.mjs --tag short --url "/?stage=plan" --size 1440x720 --wait 14000 --click timeline-show --focus run-of-show --note "on a short window the panel still fits; the check shrinks first"`. Open `docs/local/evidence/ros-all-rows/compare.png`:
  - after: the list shows seven rows, ending "12:00 am Midnight toast" and "1:30 am Last call"; under them "CHECK ON THE NIGHT" with its first line or two, cut at the bottom (it scrolls); the "Print" and "Copy as text" row is still at the foot.
  - before: the list ends at "11:20 pm Reaper wakes".
  - `compare-short.png`: the panel's top edge stays below the top bar on both sides (it does not grow past its cap).
- **Watch out:**
  - The `1000` in `flex: 0 1000 auto` is the shrink weight: it makes the check give up nearly all the missing height before the list gives any. Do not change it to 1 (the list would still be cut) or 0 (the panel would overflow its cap).
  - `min-height: 0` is required: a flex item will not shrink below its content otherwise.
  - Use the child selector `.tl-fpop.ros > .nightcheck` exactly; do not edit `src/ui/nightcheck.css` (the card is also printed and its own file has print rules).
  - Do not add `flex-shrink: 0` to `.ros__list`: on a short window the panel would then grow past its `max-height`.
- **Do not touch:** `src/ui/nightcheck.css`, `src/ui/NightCheck.tsx`, `src/ui/RunOfShow.tsx`, `src/ui/timeline.css`, the print block at the foot of `runofshow.css`.
- **Stop and set the row to `blocked` if:** line 3 of `src/ui/runofshow.css` is not the `.tl-fpop.ros { width: 364px; …` rule quoted above; or the after shot still ends the list at Reaper wakes.
- **Done when:** at 1440x900 with `timeline-show` open, the Run of show's list shows "Last call" without scrolling.
- **Report:** row id `ros-all-rows`; lane `lane/ros-all-rows`; commit hash; evidence `docs/local/evidence/ros-all-rows/` (compare.png, compare-short.png); not verified: a night with nine or more events at 1440x900 (the list then scrolls, as designed), and the printed sheet (unchanged by construction: print sets `display: block`).
