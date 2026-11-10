# Design: plan ink

## One set of lines

`src/layout/ink.ts` owns the plan as ink: `inkLines(layout)` (each wall run, window sill and doorway threshold as a
centre-line segment), `inkUnit` (one sheet px in metres), `INK_STROKE`, `INK_DASH`, `INK_PAD`. The stage 1 sheet
(`ui/Setup.tsx` `PlanLineArt`) and the cut (`scene/PlanInk.tsx`) both draw from it, so the lines cannot disagree.

## Handing over the sheet

`ui/Stages.tsx` subscribes to the store. When the stage goes from `setup` to `plan` (not under reduced motion, not in
the editor) it calls `sheetMatch()` (`ui/Setup.tsx`) inside the store's own call, before React removes the sheet:
the svg's scale (its viewBox is plan metres, fitted `xMidYMid meet`), where plan (0, 0) sits in canvas px, the paper's
box and radius, and the timing from `ui/motion.ts`. `beginPlanInk` (`state/planInk.ts`, a plain object like
`simFrame`) stores it and bumps `take`.

## The cut in the scene (`scene/PlanInk.tsx`)

- `InkDriver` (frame priority -1, before the camera and everything that draws) starts a run when it sees a new take
  (or a new trailer take): the top-down shot (az 0, polar 0.001 rad so the camera's up stays defined; zoom = the
  sheet's px per metre; target placed so plan (0, 0) lands on its pixel), `replayArrival(hold)` (the arrival clock
  goes back to -hold, so the ground, walls and wave play again with no shader warm-up), phase `intro`. The first frame
  is drawn at t = 0; after that the clock steps with the frame (the trailer's is the take's clock).
- `PlanInk` draws two things. The **sheet** is a canvas drawn once per run (gradient, the drafting grid with the CSS
  background's phase, the rooms' wash, the names at their real px size on the central baseline, the lines with the
  svg's caps and dashes, the scale, the tape, the shadow), on a plane on the floor, rendered after the post chain
  (frame priority 2) so tone mapping, grade and vignette never touch it: its colours are the page's. The **chalk** is
  the house's own lines as flat quads just over the floor slabs, in the paper's light colour, in the lit scene; the
  walls rise out of it and it fades once they stand.
- Both programs are linked on mount (the chalk into a half-float target under the scene's fog, the sheet to the
  screen), so the cut's first frame links nothing.

## The camera (`scene/CameraRig.tsx`)

A new mode `ink`: from the run's shot to the fit home view, `glide(u)` over `fly` after the hold, target and angles
lerped, zoom in log space; the orbit is off until it lands. The trailer passes the run's shot as the flight's
starting point (`flight.at(t, opener ?? home)`), so the arrive beat's own 1.5 s blend carries the camera off the sheet.

## The rest of the arrival on a standing house

The crowd waits for the wave again (`appear` is held at 0 while the clock is before `CROWD_AT`; no emote bubble on a
guest not grown in), and placed toys drop in again (`PropsLayer` un-settles when the clock goes back before the wave).
On first load both were already true, so the intro is unchanged.

## Timing

| | Stage 1 to 2 | Trailer |
|---|---|---|
| hold | `DUR_INSTANT` 0.12 s | 0.3 s |
| paper | `DUR_ARRIVE` 0.36 s | 0.45 s |
| camera | `DUR_HERO` 0.9 s, glide | the arrive beat's blend |
| walls | hold + 0.25 to 0.85 s | hold + 0.25 to 0.85 s |

The trailer's numbers are `OPENER_INK` in `trailer/timeline.ts`, beside `BEATS`.

## Dev

`window.__ink` (dev only) is the run: `paused` holds its clock, `sheetOff` lifts the sheet to shoot the chalk under it.
With `__arrivalClock.ready = false` a script can set `__ink.t` and `__arrivalClock.t` to shoot any moment.
