# yard-tags-stack: the speaker, drinks and food captions stack instead of piling up
- **Why:** put out the speaker and a second drinks table (the two fixes the night keeps suggesting) and three captions land on one spot at the top of the backyard: "With two tables, the drinks line moves faster. average wait 28 min → 8 min", "Food table · 1 in line · 10 eating" and "Dance floor · 21 dancing now …" are drawn over each other and none of them can be read. That comparison is the payoff of the fix; it has to read.
- **Size:** S · **After:** none · **Overlaps lane:** none (`looks-tray-tags` edits `src/ui/AnchorFrame.tsx` line 8 and lines 92-93; this brief edits lines 71-90 only. A test merge of the two is clean; any order works.)
- **Seen on 2026-11-12 (main 0c9f6e2):** `seekParty(110)`, `__music.addSpeaker()`, `__music.addBar()` at 1440x900: `bar-tag` 300x109 at y 115-224 hangs below its table (`data-below="1"`), `speaker-tag` at y 171-228 and `food-tag` at y 108-165 all inside x 681-1086. The stacking in `AnchorFrame.tsx` only moves a caption up, and only if it still clears the stepper (y 96); near the top of the yard there is no room above, so nothing moves. A caption hanging below its prop is skipped by the stacking altogether.
- **Read first:**
  - `src/ui/AnchorFrame.tsx` lines 11-14 (read only): `placed` holds each caption already placed this frame as left, top, right, bottom; `GAP = 6`.
  - `src/ui/AnchorFrame.tsx` lines 46-67 (read only): a `flip` anchor's `py` is the bottom of its pill, or with `data-below="1"` its top (the pill hangs under its point); `data-held="1"` marks a caption held off its point.
  - `src/ui/AnchorFrame.tsx` lines 71-91, the block this brief replaces:
    ```ts
          // two captions over props that stand close together: the later one stacks above the earlier, off its pin
          if (a.flip && pill && el.dataset.below !== '1') {
            const h = pill.offsetHeight
    ```
  - `src/ui/YardTag.tsx` line 83 (read only): `const FLIP = { top: 96, bottom: 120, height: 0.1, lift: 12 }`, the band the yard captions keep to; line 7 of `src/ui/yardtag.css` (read only): `.insight-anchor[data-held='1'] .insight-tag__pin { visibility: hidden; }`, so a moved caption drops its pin by itself.
  - `src/state/musicBeat.ts` line 204 (read only): `exposeDev('__music', { ... addSpeaker, ... addBar, ... })`, the dev handles the shots use.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(110)" --eval "__music.addSpeaker()" --eval "__music.addBar()" --focus bar-tag --note "the drinks, dance floor and food captions stand apart, each line readable" --only before`
- **Steps:**
1. `src/ui/AnchorFrame.tsx`. Find:
```ts
      // two captions over props that stand close together: the later one stacks above the earlier, off its pin
      if (a.flip && pill && el.dataset.below !== '1') {
        const h = pill.offsetHeight
        for (let k = 0; k < nPlaced; k++) {
          const o = k * 4
          if (px + half > placed[o] && px - half < placed[o + 2] && py > placed[o + 1] && py - h < placed[o + 3]) {
            const up = placed[o + 1] - GAP
            if (up - h >= a.flip.top) {
              py = up
              if (el.dataset.held !== '1') el.dataset.held = '1'
            }
          }
        }
        if (nPlaced < MAX_PLACED) {
          const o = nPlaced++ * 4
          placed[o] = px - half
          placed[o + 1] = py - h
          placed[o + 2] = px + half
          placed[o + 3] = py
        }
      }
```
Replace with:
```ts
      // captions over props that stand close together never cover each other: the later one stacks above the earlier,
      // off its pin, or under it when there is no room above (near the top of the yard). One hanging below its prop
      // (data-below) takes part too, by the box it really covers
      if (a.flip && pill) {
        const h = pill.offsetHeight
        const below = el.dataset.below === '1'
        let top = below ? py : py - h
        for (let k = 0; k < nPlaced; k++) {
          const o = k * 4
          if (px + half > placed[o] && px - half < placed[o + 2] && top + h > placed[o + 1] && top < placed[o + 3]) {
            const up = placed[o + 1] - GAP - h
            const down = placed[o + 3] + GAP
            if (up >= a.flip.top) top = up
            else if (down + h <= size.height - a.flip.bottom) top = down
            else continue
            if (el.dataset.held !== '1') el.dataset.held = '1'
          }
        }
        py = below ? top : top + h
        if (nPlaced < MAX_PLACED) {
          const o = nPlaced++ * 4
          placed[o] = px - half
          placed[o + 1] = top
          placed[o + 2] = px + half
          placed[o + 3] = top + h
        }
      }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag flow --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --click insight-toggle --same --note "the Flow sentence and the lone food caption stand where they did"`
  - `node scripts/shots.mjs --tag card --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --eval "(()=>{const g=__inspect.guests().map(r=>[r[0],...__project(r[1],r[2])]).filter(r=>r[1]<1330&&r[2]>120&&r[2]<700).sort((a,b)=>b[1]-a[1]);__inspect.store.getState().open(g[0][0]);return g[0]})()" --note "a guest card hanging under its guest steps below the food caption instead of covering it"`

  Open `docs/local/evidence/yard-tags-stack/compare.png` and check:
  - before: the "With two tables, the drinks line moves faster." caption, the "Food table" caption and the "Dance floor" caption overlap at the top of the backyard and their lines run through each other.
  - after: three separate glass captions, top to bottom "Food table", "Dance floor", then "With two tables, the drinks line moves faster. / average wait by … N min → M min / Same seed, same minute · illustrative simulation", with a small gap between each and every word readable. The moved captions show no pin.
  - unchanged: the Vibe pill, the party feed, the "Living room +" tag, the timeline.
  - In `compare-flow.png` (`--same`): the Flow sentence ("The dining backs up …", with its Path lights button) and the lens pill stand in the same place on both sides.
  - In `compare-card.png` (a change, on purpose): before, the open card's top-left corner covers the end of the "Food table" caption ("illustrati…"); after, the card stands a little lower, under the caption, and both read whole.
- **Watch out:**
  - The test `top + h > placed[o + 1] && top < placed[o + 3]` is the old `py > placed[o + 1] && py - h < placed[o + 3]` written with the pill's top, so a caption above its point stacks exactly as before when there is room above. Only the "no room above" case and the hanging captions are new.
  - `else continue` leaves the caption where it is when it fits neither above nor below; do not drop that branch, or the caption would be marked held without moving.
  - No allocation in this loop: `top` and `below` are numbers and a boolean, `placed` is the existing `Float32Array`. Do not add arrays or objects here; it runs every frame.
  - The guest card is a flip anchor too, so a card hanging under its guest now also steps clear of a caption it would cover (the card shot above). That is intended; its tether hides while it is held, as it already does.
  - The event tag ("Beer pong · 25 playing") has no `flip` and stays outside the stacking; if your after shot lands on an event in the yard, re-shoot rather than change the event tag.
- **Do not touch:** the `a.flip` band code above line 68 (lines 46-67), line 8 and lines 92-93 of `src/ui/AnchorFrame.tsx` (`looks-tray-tags` edits them), `src/ui/YardTag.tsx`, `src/ui/yardtag.css`, `src/ui/anchorBridge.ts`, `src/state/musicBeat.ts`, anything under `src/sim/`.
- **Stop and set the row to `blocked` if:** the Find block is not in `src/ui/AnchorFrame.tsx` exactly once; `__music` has no `addSpeaker` or `addBar`; or in the after shot any two of the three captions still overlap.
- **Done when:** with a speaker and a second drinks table out, the `bar-tag`, `speaker-tag` and `food-tag` captions stand apart and readable, and the Flow sentence is unchanged.
- **Report:** row id `yard-tags-stack`; lane `lane/yard-tags-stack`; commit hash; evidence `docs/local/evidence/yard-tags-stack/` (compare.png, compare-flow.png, compare-card.png); not verified: 1280x800 (less room under the stepper, so more captions go below), and the frame cost (one more subtraction per caption per frame, no allocation).
