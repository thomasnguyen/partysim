# guest-card-feed: the party feed steps aside while a guest card is open
- **Why:** click a guest in the backyard (the right half of the screen, where the party is) and their card opens under the party feed: the paper bubbles cover the guest's name, the "Came with …" line, the "Chatting in the backyard." line and the card's close button. Reading a guest's night is one of the first things a host tries; the card must read whole. The Vibe readout already makes the feed step aside the same way.
- **Size:** S · **After:** none · **Overlaps lane:** none (`place-panel-gap` edits the feed's rule in `src/ui/feed.css`; this brief adds its rule to `src/ui/guestcard.css` instead, so any order works)
- **Seen on 2026-11-12 (main 0c9f6e2):** at `/?stage=plan`, minute 120, opening the rightmost guest (Alistair Mosswell on the owner's house) puts the card at x 1013-1275, y 205-585; the feed's bubbles (z-index 6 against the card's 2) cover "Mosswell", "Fitz and Odette", "backyard." and the card's ×.
- **Read first:**
  - `src/ui/feed.css` lines 3-4 and 12-15 (read only): `.feed { position: absolute; top: calc(var(--pad) + 120px); right: var(--pad); z-index: 6; ...` and the existing step-aside rule:
    ```css
    .feed > * { pointer-events: auto; }
    /* the Vibe readout opens over this column: the feed steps aside */
    .vibe.open ~ .feed { opacity: 0; }
    .vibe.open ~ .feed > * { pointer-events: none; }
    ```
    `.feed` already has `transition: opacity var(--dur-base) var(--ease-glide);` (line 6), so hiding it is a fade with no new motion.
  - `src/ui/Hud.tsx` lines 136-140 (read only): `<GuestCard />` (line 136) comes before `<PartyFeed />` (line 140) under the same parent, so a sibling selector from the card's anchor reaches `.feed`.
  - `src/ui/GuestCard.tsx` lines 330-334 (read only): on a desktop the card renders as `<div ref={cardRef} className="tag-anchor guestcard-anchor" style={{ opacity: 0 }}>` only while a card is open; on a phone it is `<div className="guestcard-dock">` instead (and the feed is desktop only).
  - `src/ui/guestcard.css` line 2: `.guestcard-anchor { z-index: 2; }`, the line this brief adds under.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --eval "(()=>{const g=__inspect.guests().map(r=>[r[0],...__project(r[1],r[2])]).filter(r=>r[1]<1330&&r[2]>120&&r[2]<700).sort((a,b)=>b[1]-a[1]);__inspect.store.getState().open(g[0][0]);return g[0]})()" --focus guest-card --note "the guest card reads whole: no party feed bubble over its name or its line" --only before`
  (the second `--eval` opens the card of the guest furthest right on screen; type it exactly, in double quotes, as one word.)
- **Steps:**
1. `src/ui/guestcard.css`. Find:
```css
.guestcard-anchor { z-index: 2; }
```
Replace with:
```css
.guestcard-anchor { z-index: 2; }
/* the party feed (feed.css) shares the right-hand column: while a guest's card is open the feed steps aside, as it does
   for the Vibe readout, so a card opened in the backyard never sits under its paper bubbles. GuestCard comes before
   PartyFeed in Hud.tsx, so a sibling selector reaches it */
.guestcard-anchor ~ .feed { opacity: 0; }
.guestcard-anchor ~ .feed > * { pointer-events: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the closed shot: `node scripts/shots.mjs --tag closed --url "/?stage=plan" --eval "__toyStore.getState().seekParty(120)" --eval "(()=>{const g=__inspect.guests().map(r=>[r[0],...__project(r[1],r[2])]).filter(r=>r[1]<1330&&r[2]>120&&r[2]<700).sort((a,b)=>b[1]-a[1]);__inspect.store.getState().open(g[0][0]);return g[0]})()" --click guest-card-close --focus party-feed --same --note "the feed is back once the card closes"`. Open `docs/local/evidence/guest-card-feed/compare.png` and check:
  - before (close-up): paper speech bubbles lie over the card's name line and its "Chatting in …" line, and the card's × is hidden.
  - after (close-up): the whole card reads: the full name, "Came with …", the doing line, the five bars, the story and "One rehearsal of the night, not a forecast"; the × shows at its top-right.
  - after (full frame): no "Party feed" pill and no paper bubble anywhere while the card is open.
  - unchanged: the card's place and size, the Vibe pill, the food table caption, the timeline.
  - In `compare-closed.png` (`--same`), after side: the "Party feed" pill and its bubbles are back under the Vibe pill, as in before.
- **Watch out:**
  - The selector is `.guestcard-anchor ~ .feed`: the anchor div exists only while a card is open on a desktop, so nothing else needs to switch it off. The guest's hover name (`.gname-anchor`) is a different class and must not hide the feed.
  - Put the rule in `guestcard.css`, not `feed.css`: `place-panel-gap` rewrites the rule at `feed.css` lines 13-15, and two edits there would conflict.
  - `.guestcard-anchor ~ .feed > *` (two classes) outranks `.feed > * { pointer-events: auto; }` (one class) whatever order the two files load in.
  - Do not raise the card's z-index instead: the bubbles would still peek out round the card's edges.
  - The guest picked depends on the house on screen (the owner's house in a lane with `.env.local`); if the card in your before shot is not under the feed, change `r[1]<1330` to `r[1]<1300` in both commands and say so in the report.
- **Do not touch:** `src/ui/feed.css`, `src/ui/PartyFeed.tsx`, `src/ui/GuestCard.tsx`, the order of components in `src/ui/Hud.tsx`, `src/ui/Vibe.tsx`.
- **Stop and set the row to `blocked` if:** `.guestcard-anchor { z-index: 2; }` is not in `src/ui/guestcard.css`; `<GuestCard />` is no longer before `<PartyFeed />` in `src/ui/Hud.tsx`; or the feed stays hidden in the closed shot.
- **Done when:** with a `guest-card` open no part of `party-feed` shows, the card reads whole, and the feed is back after `guest-card-close`.
- **Report:** row id `guest-card-feed`; lane `lane/guest-card-feed`; commit hash; evidence `docs/local/evidence/guest-card-feed/` (compare.png, compare-closed.png); not verified: the 1280x800 size (the same rule applies), and a guest hovered (not clicked) next to the feed.
