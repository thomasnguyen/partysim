# event-tag-food-clear: a yard event's tag and the Food table caption never cover each other
- **Why:** when an event runs in the yard near the food table, its tag ("DJ set · 50 dancing · 21 min left") is drawn on top of the "Food table · 0 in line · 4 eating · illustrative" caption and neither can be read. The yard captions already stack round each other (`yard-tags-stack`), but the event tag has no band, so the stacking never sees it.
- **Size:** S · **After:** `yard-tags-stack` (its Find below is the code after that change) · **Overlaps lane:** `scare-tag-rail` (ready) edits other lines of `src/ui/AnchorFrame.tsx` and `src/ui/anchorBridge.ts`; a test merge of `yard-tags-stack`, this brief and `scare-tag-rail` was clean and `npm run check` passed.
- **Seen on 2026-11-13 (main 40f4c79):** the owner's house at 1440x900, Follow off (the view a host has after any wheel or drag), a DJ set added at minute 110 and played 18 minutes in (no speaker, so the booth stands on the open back lawn by the food table): `event-tag` at x 835-1090, y 197-233 and `food-tag` at x 861-1041, y 214-272; the tag hides the caption's "Food table" line. With Follow on, the punch-in puts the two pills edge to edge (y 327-363 and 361-418). The default night's beer pong did not reproduce it on this house (its tag and the caption stand 190 px apart).
- **Read first:**
  - `src/ui/anchorBridge.ts` lines 20-21 and 28:
    ```ts
      /** hidden while its pill would stand under `cover` (the open Looks tray), instead of peeking out half covered at its edge */
      under?: boolean
    ```
    ```ts
    export const eventAnchor: Anchor = { el: null, point: null, height: 1.6 }
    ```
    The registry (line 32) is `[roomAnchor, attractionAnchor, eventAnchor, insightAnchor]`; the yard captions (`src/ui/YardTag.tsx` lines 83-89, read only) register after it with `registerAnchor`, so the event tag is always placed before them each frame.
  - `src/ui/eventtag.css` line 5 (read only): `.evtag { … --tag-lift: 14px; }`: the event pill's foot stands 14 px above its point.
  - `src/ui/AnchorFrame.tsx` after `yard-tags-stack`, lines 71-97: the stacking block. `placed` holds each caption already placed this frame (left, top, right, bottom); a later flip caption that would overlap one moves up, or down when there is no room above. Its last lines are:
    ```ts
            if (nPlaced < MAX_PLACED) {
              const o = nPlaced++ * 4
              placed[o] = px - half
              placed[o + 1] = top
              placed[o + 2] = px + half
              placed[o + 3] = top + h
            }
          }
    ```
  - `src/ui/EventTag.tsx` lines 49-56 (read only): the tag hands itself to `eventAnchor` only while it shows, so a hidden event tag blocks nothing.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "(()=>{const s=__toyStore.getState();s.setFollow(false);const id=s.addEvent('dj',110);s.selectEvent(null);s.seekParty(__toyStore.getState().party.events.find((e)=>e.id===id).at+18)})()" --focus food-tag --note "the Food table caption stands clear of the DJ set tag, both readable" --only before`
- **Steps:**
1. `src/ui/anchorBridge.ts`. Find:
```ts
  /** hidden while its pill would stand under `cover` (the open Looks tray), instead of peeking out half covered at its edge */
  under?: boolean
```
Replace with:
```ts
  /** hidden while its pill would stand under `cover` (the open Looks tray), instead of peeking out half covered at its edge */
  under?: boolean
  /** a pill with no band that the captions placed after it (the flip anchors) still stack clear of; the number is its
   *  tether, the px between its foot and its point (the event tag's --tag-lift in eventtag.css) */
  blocks?: number
```
2. `src/ui/anchorBridge.ts`. Find:
```ts
export const eventAnchor: Anchor = { el: null, point: null, height: 1.6 }
```
Replace with:
```ts
export const eventAnchor: Anchor = { el: null, point: null, height: 1.6, blocks: 14 }
```
3. `src/ui/AnchorFrame.tsx`. Find:
```ts
          placed[o + 1] = top
          placed[o + 2] = px + half
          placed[o + 3] = top + h
        }
      }
```
Replace with:
```ts
          placed[o + 1] = top
          placed[o + 2] = px + half
          placed[o + 3] = top + h
        }
      } else if (a.blocks !== undefined && pill && nPlaced < MAX_PLACED) {
        // the event tag stays on its spot; the yard captions placed after it stack round its pill instead of covering it
        const o = nPlaced++ * 4
        placed[o] = px - half
        placed[o + 1] = py - a.blocks - pill.offsetHeight
        placed[o + 2] = px + half
        placed[o + 3] = py - a.blocks
      }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag punch --url "/?stage=plan" --eval "(()=>{const s=__toyStore.getState();const id=s.addEvent('dj',110);s.selectEvent(null);s.seekParty(__toyStore.getState().party.events.find((e)=>e.id===id).at+18)})()" --focus food-tag --note "with Follow on (the punch-in) the caption stands above the DJ set tag with a gap"`
  - `node scripts/shots.mjs --tag pong --url "/?stage=plan" --eval "__toyStore.getState().seekParty(80)" --same --note "beer pong's tag and the Food table caption, already apart, stand where they did"`

  Open `docs/local/evidence/event-tag-food-clear/compare.png` and check:
  - before: the "DJ set · N dancing · M min left" tag lies across the "Food table" caption at the top of the back lawn; the caption's "Food table" line is hidden under the tag and only "0 in line · N eating · illustrative" shows below it.
  - after: the "Food table" caption stands whole just above the DJ set tag (its top about y 134 at 1440x900), a small gap between them, both readable; the DJ set tag has not moved and the caption shows no pin.
  - In `compare-punch.png`: before, the two pills touch edge to edge; after, the caption stands above the DJ set tag with a gap, both whole.
  - unchanged: the Living room tag, the rail, the Vibe pill, the party feed, the timeline.
  - In `compare-pong.png` (`--same`): the "Beer pong · Blackout · N playing" tag and the "Food table" caption stand in the same places on both sides.
- **Watch out:**
  - The event tag itself never moves; it only joins `placed` so the captions placed after it step round it. Moving the event tag would pull it off the ring on the ground it names.
  - `else if` hangs off the `if (a.flip && pill) {` block that `yard-tags-stack` wrote; the room tag and the yard captions (all flip anchors) never reach the new branch.
  - No allocation in this loop: four writes into the existing `Float32Array`. Do not add arrays or objects here; it runs every frame.
  - `14` must match `--tag-lift: 14px` in `src/ui/eventtag.css`. If that value is different when you build this, use the CSS value and say so in the report.
  - The Flow sentence (`insightAnchor`) is a flip anchor placed after the event tag, so it now steps round a live event's tag too. That is intended.
  - The DJ set lands at the first free slot from minute 110; the recipe seeks 18 minutes into it wherever it lands. If your before shot shows no overlap (a sample house, no `.env.local` linked), re-shoot on the owner's house rather than change the recipe, or report it as not reproduced.
- **Do not touch:** the `a.flip` band code (lines 46-67) and the stacking block `yard-tags-stack` wrote, except the one `else if` added after it; `src/ui/EventTag.tsx`, `src/ui/eventtag.css`, `src/ui/YardTag.tsx`, `src/ui/yardtag.css`, the `cover` lines of `src/ui/AnchorFrame.tsx`, anything under `src/sim/`.
- **Stop and set the row to `blocked` if:** the step 3 Find is not in `src/ui/AnchorFrame.tsx` exactly once (it is there only once `yard-tags-stack` is on main: `grep -c "placed\[o + 3\] = top + h" src/ui/AnchorFrame.tsx` must print 1); either Find in `src/ui/anchorBridge.ts` is not there exactly once; or in the after shot the caption and the tag still overlap.
- **Done when:** with a DJ set live by the food table, the `food-tag` caption and the `event-tag` pill stand apart and readable, and beer pong's tag and caption are unchanged.
- **Report:** row id `event-tag-food-clear`; lane `lane/event-tag-food-clear`; commit hash; evidence `docs/local/evidence/event-tag-food-clear/` (compare.png, compare-punch.png, compare-pong.png); not verified: the speaker's and second bar's captions beside a live event (the same rule, not shot), and 1280x800.
