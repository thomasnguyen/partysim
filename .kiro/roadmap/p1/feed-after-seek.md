# feed-after-seek: after a jump forward, the party feed drops the old posts and says something from now
- **Why:** the feed is meant to read as the guests talking right now, with the time under each guest. After a jump forward on the timeline (a seek, a click on the track, a replay) the posts already on screen stay up to 11 s and the next post waits up to 4 s, so at 11:20 pm the feed still shows "just walked in as a cat" at 8:03 pm, and at 1:22 am "made it. the skeleton costume is ON" at 8:00 pm sits under "24 minutes in the drinks line" at 1:22 am. A jump of more than `STALE` party minutes makes every post old news: they step out, and the freshest beat posts at once.
- **Size:** S · **After:** none · **Overlaps lane:** `feed-post-key` (P2) and `textures-webp` (P1) edit other lines of `src/ui/PartyFeed.tsx` (the `Post` key and the bust imports); `place-panel-gap` edits `src/ui/feed.css` only. Separate hunks, any order.
- **Seen on 2026-11-12 (main 0c9f6e2):** `/?stage=plan`, wait for the first two posts, `seekParty(200)`: two seconds later the feed under the Vibe pill shows two posts timed 8:0x pm while the clock reads 11:2x pm.
- **Read first:**
  - `src/ui/PartyFeed.tsx` lines 32-39, the timings: `GAP = 4` (real seconds between posts at most), `LIFE = 11` (real seconds a post stays while playing), `STALE = 4` (party minutes after which a beat is old news and never posted).
  - `src/ui/PartyFeed.tsx` lines 123-170, `function tick(dt: number)`: it resets on a new world or a jump back (`w.minute < feed.minute - 0.5` calls `reset(w)`, which marks every post `leaving`), drops beats older than `STALE` from `feed.pending`, and posts the best one only when `feed.since >= GAP`. A jump forward has no branch: the old posts stay, and `feed.since` keeps counting from the last post.
  - `src/state/store.ts` (read only): `seekParty` sets `party.seeking` true until `scene/SimDriver.tsx` has stepped the world there (30 party minutes a frame, `SEEK_CHUNK`), then `endSeek` sets it false.
  - `src/ui/feed.css` (read only): a post with the `leaving` class plays its exit; `PartyFeed` removes it from the list `DUR_ARRIVE` ms later.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().seekParty(200)" --eval "new Promise((r) => setTimeout(r, 1500))" --focus party-feed --note "after a jump to 11:20 pm the feed shows posts from now, not from 8 pm" --only before`
- **Steps:**
1. `src/ui/PartyFeed.tsx`. Find:
```ts
  if (w !== feed.world || w.minute < feed.minute - 0.5) {
    reset(w)
    changed = true
  }
  feed.minute = w.minute
  const playing = useToy.getState().party.playing
```
Replace with:
```ts
  if (w !== feed.world || w.minute < feed.minute - 0.5) {
    reset(w)
    changed = true
  } else if (w.minute > feed.minute + STALE && feed.posts.some((p) => !p.leaving)) {
    // a jump forward (a seek, a replay): every post on screen is old news, and the freshest beat may post at once
    for (const p of feed.posts) p.leaving = true
    feed.since = GAP
    changed = true
  }
  feed.minute = w.minute
  const { playing, seeking } = useToy.getState().party
```
2. `src/ui/PartyFeed.tsx`. Find:
```ts
  if (feed.since >= GAP && feed.pending.length) {
```
Replace with:
```ts
  // never mid-seek: the world is still on its way to the minute the host asked for
  if (feed.since >= GAP && feed.pending.length && !seeking) {
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs --only after` (re-shoots the saved after), then the late jump: `node scripts/shots.mjs --tag late --url "/?stage=plan" --eval "__toyStore.getState().seekParty(320)" --eval "new Promise((r) => setTimeout(r, 1500))" --focus party-feed --note "at 1:20 am, nothing from 8 pm"`, then the normal night: `node scripts/shots.mjs --tag play --url "/?stage=plan" --eval "new Promise((r) => setTimeout(r, 12000))" --focus party-feed --same --note "a night just playing posts as before"`. Open `docs/local/evidence/feed-after-seek/compare.png` and check:
  - before: the feed's bubbles carry times around 8 pm (for example "8:03 pm") while the stepper's clock reads 11:2x pm.
  - after: one bubble (two at most), and every time under a guest is within a few minutes of the clock (11:1x or 11:2x pm). Its text is a real beat from then (a scare, a drinks line, a meeting).
  - In `compare-late.png`, after side: every bubble's time is 1:1x am or later; before shows at least one from 8 pm.
  - In `compare-play.png` (`--same`): with no jump, the feed looks the same on both sides: two bubbles, newest on top, times from the first minutes of the night.
  - unchanged: the bat and the "Party feed" label, the bubble style, the Vibe pill above it.
- **Watch out:**
  - A jump back already resets the feed (`reset(w)`); this adds only the forward case. Do not call `reset` for it: `reset` also rewinds the read cursor 80 beats and forgets who posted last, which a forward jump does not need.
  - The `feed.posts.some(...)` guard keeps a long seek (several 250 ms ticks of jumps) from re-marking posts that are already leaving and re-rendering for nothing.
  - `seeking` holds new posts back only while the store says a seek is under way; the insight's replay seeks in many small steps over 2.6 s, so the feed stays quiet through it and speaks once the night is there.
  - The feed runs on a `setInterval` at 4 Hz, not in `useFrame`; the `some` call and the destructuring are fine there.
  - Play speed: at 8x (lane `night-speed`) a tick covers 2 party minutes, under `STALE`, so playing fast never clears the feed.
- **Do not touch:** `src/ui/feedWords.ts`, `src/ui/feed.css`, the `Post` interface and the `k:` line (lane `feed-post-key`), the bust imports (lane `textures-webp`), `src/state/store.ts`, `src/scene/SimDriver.tsx`.
- **Stop and set the row to `blocked` if:** either Find does not match exactly once; `party.seeking` no longer exists in `src/state/store.ts`; or after the change the play shot shows no posts at all.
- **Done when:** after a jump forward the feed shows only posts timed near the clock, and a night that just plays posts as before.
- **Report:** row id `feed-after-seek`; lane `lane/feed-after-seek`; commit hash; evidence `docs/local/evidence/feed-after-seek/` (compare.png, compare-late.png, compare-play.png); not verified: a tab left in the background for minutes (the browser slows the interval, so a tick may see a jump and clear the feed once).
