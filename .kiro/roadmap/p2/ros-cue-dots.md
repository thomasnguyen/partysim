# ros-cue-dots: the Run of show's cue line puts a space before each dot
- **Why:** each event row in the Run of show ends with a faint cue line of clauses split by dots, but the dot sits hard against the word before it: "music: Loud, no slow songs· needs Party cups…" and "music: A runway beat · lights down· prize: …". The clauses are separate `<span>`s written with no space between them, and the dot (a `::before`) only has a margin on its right.
- **Size:** S · **After:** none · **Overlaps lane:** ros-all-rows (same file `src/ui/runofshow.css`, a different line; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `timeline-show`: the Beer pong row's third line reads "music: Loud, no slow songs· needs Part…"; the Costume contest row's reads "music: A runway beat · lights down· pri…".
- **Read first:**
  - `src/ui/RunOfShow.tsx` lines 164-168 (read only): the clauses, one span each, with nothing between them:
    ```tsx
                    <small className="ros__cues">
                      {cue && <span>{cue}</span>}
                      {needs && <span>needs {needs}</span>}
                      {det.prize && <span>prize: {det.prize}</span>}
                    </small>
    ```
  - `src/ui/runofshow.css` lines 49-50, the dot between them:
    ```css
    .ros__cues span::before { content: '·'; margin-right: 6px; color: var(--peach-faint); }
    .ros__cues span:first-child::before { content: none; }
    ```
    (The " · " inside one clause, as in "A runway beat · lights down", is part of the cue text itself and already spaced.)
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click timeline-show --focus ".ros__list" --note "a space on both sides of each dot: 'no slow songs · needs'" --only before`
- **Steps:**
1. `src/ui/runofshow.css`. Find:
```css
.ros__cues span::before { content: '·'; margin-right: 6px; color: var(--peach-faint); }
```
Replace with:
```css
/* the clauses are adjacent spans with no space between them: the dot carries a space on both sides */
.ros__cues span::before { content: '·'; margin: 0 6px; color: var(--peach-faint); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/ros-cue-dots/compare.png` (the close-up of the list first): after, the Beer pong row reads "music: Loud, no slow songs · needs Par…" and the Costume contest row "music: A runway beat · lights down · pr…", with the same gap on both sides of every dot; before, "songs· needs" and "down· pri". Unchanged: the first clause of every cue line has no dot in front of it, the times, names and "30 min at the long table · you run it" lines.
- **Watch out:**
  - Change `margin-right: 6px` to `margin: 0 6px` in this one rule only. Do not add spaces in the JSX in `RunOfShow.tsx`.
  - Keep the `:first-child` rule under it as it is, so the first clause still has no dot.
- **Do not touch:** `src/ui/RunOfShow.tsx`, the print block at the foot of `src/ui/runofshow.css`.
- **Stop and set the row to `blocked` if:** `.ros__cues span::before { content: '·'; margin-right: 6px; color: var(--peach-faint); }` is not found exactly once in `src/ui/runofshow.css`.
- **Done when:** in the Run of show at 1440x900, the Beer pong cue line reads "no slow songs · needs" with a space before the dot.
- **Report:** row id `ros-cue-dots`; lane `lane/ros-cue-dots`; commit hash; evidence `docs/local/evidence/ros-cue-dots/` (compare.png); not verified: the printed run of show (it uses the same rule, so its dots get the same space).
