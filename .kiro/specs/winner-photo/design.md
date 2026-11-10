# Design: winner photo on stage

## Data

- `useToy.party.contestLeader`: `{ name, costume, photo? }` from `currentLeader` in `party/contest.ts`. The photo is a
  data URL locally, a Convex storage URL when hosted.
- The clock: `party.summary.minute`. The contest: the event with `kind === 'costume'` (`revealOf` in EventStage).

## Why the first two attempts showed nothing

The seeded photo was a truncated JPEG with no image data, so it never decoded: the load error reset the URL and the
next frame started the load again, every frame. The photo also only showed while the contest was live, so it was gone
by 10:55 pm. The seed is now an SVG data URL (a drawn lighthouse costume); a failed load is remembered and not retried.

## EventStage

1. `reveal = revealOf(events, minute)` when the leader has a photo, the phase is live and no trailer plays.
2. The ring shows `shownEvent(...)` as before; when that is null, it shows the reveal's contest, live.
3. A new leader object: `new Image()` (crossOrigin anonymous), drawn into a Polaroid canvas (`polaroid()`), one
   `CanvasTexture`; the old texture is disposed when the new one lands. A failed decode is remembered per leader.
4. The sprite sits at the ring's spot, at the event tag's anchor height (1.6 m). Its size and offset are laid out in
   screen px through `sprite.center` (the camera is orthographic, so px map linearly to metres): above the tag's pill,
   or beside it when the stepper would cover it. One module-level vector projects the anchor; nothing is allocated per frame.
5. Fade with `ph.vis` (0.7 s in, 0.22 s out), a 16 px rise skipped under reduced motion.

## Crowd

The 110 px unframed photo billboard above the winner's tag is removed (texture loader, sprite, material). The stage's
reveal replaces it; two photos of the same person a few px apart read as a bug.

## Perf

One sprite and one material for the component's life; one texture per leader change; no lights; no per-frame allocation.
