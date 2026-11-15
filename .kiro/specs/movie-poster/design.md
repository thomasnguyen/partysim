# Design: the movie poster

## Overview

Stage 3 gets a "Save poster" button. On press it reads the live 3D canvas at full resolution, composes a
1080x1920 one-sheet on a 2D canvas, and downloads it as a PNG. The composition is a pure 2D drawing in a new
module, `src/trailer/poster.ts`. Its text and grain come from helpers moved out of the trailer recorder into a
shared module, so the poster and the MP4 use the same type and grain. The trailer's output does not change.

The feature touches four areas: the shared paint helpers (moved out of `recorder.ts`), the poster composer (new),
the stage 3 button (`Invite.tsx`), and the download helper (copied from `recorder.ts`'s download code).

## Current code this design relies on

- The 3D canvas is `document.querySelector('[data-canvas-root] canvas')`. It has `preserveDrawingBuffer: true`
  (src/App.tsx:36), so it can be drawn from a click handler at any time.
- `src/trailer/recorder.ts` draws that canvas with a cover fit (:67, :87-93), draws a vignette (:98-119), draws
  film grain from `grainTile()` (:30-50) at `GRAIN_OPACITY`, and draws title cards inside its private `draw()`
  closure, with fonts `` `${weight} ${px}px ${CARD_FONT}` `` (:182-183, :221-222), `letterSpacing = tracking * px`,
  four shadow passes per line (:224-242) and the `PLATE` dark ellipse behind cards (:186-197).
- `src/trailer/timeline.ts` holds the card styles (:189-197): `hot` weight 1000, tracking -0.025, #ff9a4d, glow
  rgba(255,122,51,.45); `big` #ffd9b4 at 900; `info` peach at 850; `last` 750, tracking .22, uppercase,
  rgba(255,217,180,.86). The eyebrow is 800, tracking .26, uppercase. `CARD_FONT` is at :162. `fitCard(card, vw)`
  wraps at 86% of width. `dateLine(iso, startMin)` (:78-84) and `dayLine(iso)` (:126) give the date text.
- `useAddressee()` (src/ui/inviteLink.ts:30-34) returns the picked name or the first guest name, and '' for "Anyone".
  `firstOf` (src/ui/guestKit.tsx:14) gives a first name.
- `tonightOf(events)` (src/sim/runOfShow.ts:94-95) lists the public events sorted by time. `formatClock` is in
  src/sim/clock.ts. `EVENT_PRESETS` (src/sim/types.ts:114-131) gives labels.
- `grabPoster()` (src/ui/Invite.tsx:141-154) grabs a 900 px JPEG for the link preview. The poster does not use it.
- The moon is not a mesh in the scene. The only moon in the 3D scene is the Backdrop glow (src/scene/Lighting.tsx:122-140).
  The poster draws its moon in 2D. The raster src/assets/icons/moon.png is available if the disc needs a texture,
  but the design uses a plain disc.
- Download pattern: recorder.ts:277-284 (`URL.createObjectURL(blob)`, a temporary `<a download>`, click, revoke).

## Architecture

```
stage 3 "Save poster" click (Invite.tsx)
   │ grabNightStill()        reads [data-canvas-root] canvas now, full buffer size
   ▼
composePoster(input)        src/trailer/poster.ts   1080x1920 2D canvas, pure except for canvas drawing
   │  uses paint.ts          shared: cover fit, vignette, grain tile, card text with shadows, fit-to-width
   ▼
toBlob as PNG  ──▶ downloadBlob(blob, name)   the same download as recorder.ts
```

Layers: `poster.ts` is a domain-side module that reads the pure party data and the addressee passed in as
arguments. It does not import the store. The button's component reads `useToy` and `useAddressee`, then calls
`composePoster`. This keeps `src/trailer/poster.ts` inside layer 3 and keeps its import rules.

## Components and interfaces

### `src/trailer/paint.ts` (new, shared)

Helpers moved out of `recorder.ts` without changing their output:

- `grainTile(): HTMLCanvasElement | null`: the warm speckle tile, moved as is.
- `drawVignette(ctx, W, H, scale, alpha)`: the radial vignette, moved as is from :98-119.
- `drawCardLine(ctx, text, style, px, x, y, opts)`: one card line with its font, tracking, four shadow passes
  and glow, moved from :221-242 with the same arguments in the same order.
- `drawPlate(ctx, card-style, W, H)`: the dark ellipse behind a card, from :186-197.
- `fitLine(ctx, text, style, maxPx, maxWidth)`: returns the largest px at or below `maxPx` where the line fits
  `maxWidth`, down to a minimum px. Used by the poster for shrink-to-fit. The recorder does not use it.

`recorder.ts` imports these helpers. Its `draw()` keeps the same calls with the same numbers. The move is
mechanical: no value changes.

### `src/trailer/poster.ts` (new)

A function `composePoster(input)` that returns a `HTMLCanvasElement` of 1080x1920, plus a small
`downloadPoster(canvas, name)` (or the same download helper shared with the recorder).

Input (plain data, no store):

- `still`: the night still canvas (any size).
- `name`: the addressee's first name, or '' for "Anyone".
- `dateText`: the string from `dateLine(date, startMin)`.
- `credits`: rows of `{ time: string, label: string }`, already in order, plus an optional `more: number`.

Layout, top to bottom, all in sheet pixels:

| Band | y (px) | Content |
|---|---|---|
| top margin | 0 to 80 | empty (kept clear for the chat crop) |
| name | 120 to 420 | `name` in `hot`, from 330 px down to 200 px; top billing |
| moon | 170 to 790 (centred at y ≈ 480) | disc about 620 px across, `--moon`, with a soft glow |
| title | 900 to 1000 | "Coming to your house." in `big` at about 110 px, shrink-to-fit |
| house band | 1000 to 1760 | night still cover-cropped to 1080x760, top 180 px faded into the sky |
| date | 1760 to 1800 | `dateText` in `last`, shrink-to-fit |
| credits | ... | see below |
| bottom margin | 1840 to 1920 | empty |

The layout bands overlap and need tuning in the build. The design fixes the order and the rule: the name
is top billing, the moon sits above the house, the house band fills the lower middle, and the date and
credits sit at the bottom.

The credits block is two columns of rows. Each row is a time (left column, right-aligned) and a label
(right column, left-aligned). The font is at least 40 px. A row is one line. If the events do not fit
in the block at 40 px, the composer drops the events at the end and writes "and N more" as its last row.

Alternatively, if the block cannot fit at 40 px for many events, the credits move to two columns of 40 px rows
with the first six events, which is the rule the composer applies.

### Sky and moon

The sky is a vertical linear gradient from `--sky-late` (#1f1b4a) to `--plum-deep` (#1c0f1a). The moon is a
filled circle in `--moon` (#cfbaff), about 620 px across, with a radial gradient glow of `--moon` at low
alpha around it. No moon image is needed.

### House band

The night still is drawn with a cover fit into the 1080x760 box. The top 180 px fade from transparent to
opaque with a linear alpha mask, so the house appears to come up out of the sky.

### Stage 3 button (`src/ui/Invite.tsx`, `src/ui/Stages.tsx`, `src/ui/cinematic.css` or `invite.css`)

- A glass pill, `data-testid="save-poster"`, using the `.trailer-export` styling (46 px, `--glass-fill`,
  `--glass-edge`, `--shadow-float`, peach-dim text). It carries the `Save` or `Camera` icon from
  `src/ui/icons.tsx`.
- Placed beside the copy CTA in `.topright` or under the link in `aside.inv__side`. The copy CTA stays the
  only orange fill.
- On press it calls `grabNightStill()`, then `composePoster`, then the download. It shows a short state
  ("Saving…", "Saved", or "No scene to save") and then returns to its label.

## Data flow for the press

1. Read `useAddressee()` for the name. '' means no name line.
2. Read `useToy.getState().party` for `date`, `startMin`, `events`.
3. Compute `dateText = dateLine(date, startMin)` and `credits` from `tonightOf(events)` with `formatClock`.
4. Grab the canvas: `document.querySelector('[data-canvas-root] canvas')`. If it is missing, stop.
5. Await `document.fonts.load` for the weights used (800, 850, 900, 1000 and 750 in `CARD_FONT`).
6. `composePoster`, then `toBlob` as PNG, then download.

## Correctness properties

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover poster composition or image output. The poster
properties are checked by rendering the named inputs, inspecting the resulting image at real size, and recording the
file and source evidence with the task.

These are the properties the tasks check. Each one names how it is checked by looking.

1. **Size.** The downloaded PNG is exactly 1080 by 1920. Check: open the file and read its pixel size.
2. **Addressee.** The top billing is the stage's addressee's first name, uppercase. For "Anyone", no name
   line is drawn. Check: poster for a named guest and for "Anyone".
3. **Date.** The date line is `dateLine(party.date, party.startMin)`. Check: the text equals the one on the
   invite page for the same party.
4. **Fit.** Every text line is no wider than 86% of 1080 px. Check: the composer's fit result is recorded
   and a visual check at full size.
5. **No people, no address.** The sheet draws only the scene's pixels and the listed text. Check: visual
   review and a read of the composer's input list.
6. **Trailer unchanged.** Recorder output is the same as before the helper move. Check: export one trailer
   before and after the move and compare frames with grain turned off, and check the trailer plays in the
   same places.
7. **Single orange.** "Copy invite link" is still the only orange fill on stage 3. Check: screenshot.
8. **Stillness.** The poster has no motion. Check: the code path has no timers or frame loops.

## Error handling

- No 3D canvas: the button shows "No scene to save" and nothing downloads.
- Fonts not loaded in time: the composer still draws, using the fallback font, and the report notes it. The
  `document.fonts.load` await is the guard. If the load rejects, the composer draws with the fallback and
  records that in the state.
- `toBlob` returns null: the button shows "Could not save" and does not download.
- A name longer than fits: shrink-to-fit reduces it; at the minimum size the line wraps.
- Zero events: the credits block shows a single row, "Nothing on the timeline yet", no simulation numbers.

## Testing strategy

The repo has no test framework, and none is wanted. Verification is by building and looking:

- `npm run check` passes with zero warnings after each task.
- `npm run unused` reports nothing new.
- Save a real poster from the running app with `node docs/local/evidence/fleet/look.mjs`, using `--eval` to set
  the addressee and `--click [data-testid="save-poster"]` to save.
- Check the PNG's size (1080x1920) by reading the file's header.
- Look at the poster at full size, and scaled to 390 px wide.
- Run a 14-letter invented name through the poster and look at the result.
- Run Save trailer after the helper move and confirm an MP4 downloads.
- Store all evidence under `docs/local/evidence/movie-poster/`. Images are never committed.

## Decisions and vetoes

- The moon is a 2D disc, not a mesh, because the scene has no moon mesh.
- The poster grabs the canvas at click time, not from `useInvite.poster`, so it is at full resolution.
- The helpers move out of `recorder.ts` without changes, so the trailer's output does not change.
- The poster and any log entry go in `.design/decisions.md` if a visible choice is made. Check `.design/vetoes.md` first.
