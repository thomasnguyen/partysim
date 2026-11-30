---
name: perf
description: Frame rate and 3D performance for the web app. Read before any Three.js or React Three Fiber scene work, before adding guests, props, lights or effects, before reporting any fps or ms figure, and whenever something stutters. Carries the budget, the measure protocol (the ?perf probe and scripts/probe.mjs), the bottleneck tree, and the desktop-first, phone-tiered policy.
---

# Perf

**Speed of building comes first.** Do not measure before there is something to look at. Land the
slice, look at it, then run the probe once at the demo guest count. Optimize only a column that is
over budget. A scene that ships at 60 fps with headroom needs no more perf work.

**Desktop first.** Hosts plan on a laptop, and demos run on a laptop or a projector. The desktop scene gets the budget.
Phones get a tier, not a port: fewer guests, a lower pixel ratio, 30 fps is fine. Never claim a
real-device phone number from emulation; say "emulated" or measure on a real phone.

Rust and WASM do not make rendering faster. The bottleneck is the GPU, draw submission or the
browser's paint pipeline, and WASM speeds up none of them. Reach for it only when `simMs` is
the column that moved, and even then a Web Worker in plain TypeScript comes first (see `sim`).

## Budget

Desktop reference: Chrome, 1440x900 CSS, devicePixelRatio 2, Apple Silicon, ANGLE Metal.

| Column | Target | Floor | What it means |
|---|---|---|---|
| frame ms | 8.3 (120 Hz) | 16.6 | whole frame, rAF to rAF |
| renderMs | under 3 | 6 | CPU inside `gl.render`: draw submission, scales with draw calls |
| simMs | under 1 | 2 | CPU inside `world.step()` for the frame |
| calls | under 400 | 600 | draw calls per frame |
| tris | under 300k | 600k | triangles per frame |

Baseline on 2026-11-07, 50 guests, night, party running, M5 Pro: 8.3 ms frame, 1.34 renderMs,
0.01 simMs, 298 calls, 108k tris. The scene has roughly 10x headroom in sim and 3x in draw
submission. Guests are not the cost. The house, furniture and yard are most of the draw calls.

Phone tier (emulated 390x844, DPR capped at 1.5): 20 guests, no shadows, 30 fps acceptable.

## Measure

The app exposes a probe. Add `?perf` to the URL and a chip (`data-testid="perf"`) prints
fps, frame ms, renderMs, simMs, calls and tris. The same numbers sit on `window.__perf`.

- **Headless Chrome is vsync-capped at 60 fps.** Its fps column is never a headroom figure. Read the
  ms columns instead. For a true fps read, use a live Chrome tab (Paseo browser tools).
- `node .kiro/skills/perf/scripts/probe.mjs <url> [--guests 10,25,50] [--shot dir]` opens the
  url with `?perf`, sets each guest count through the slider, waits for the tally to settle, samples
  the probe for 4 s and prints one table row per count (median of the samples). `--shot` saves a
  1440x900 still per row so the number and the picture travel together.
- Three samples, same scene state (same layout, same time of day, party playing), same machine,
  nothing heavy running. Check `uptime` first. Say the machine and viewport in the report.

## Explain the number

Before you run: write the sentence you expect to ship ("50 guests at 8.3 ms with 300 calls"), and
the result that would change what you do next. If the run-to-run spread is bigger than the effect,
there is no effect.

After you run, answer these from the columns, not from reading code:

1. **Which column moved?** That is the limiter. renderMs up: draw calls or material switches. simMs
   up: the world step. frame ms up with both flat: GPU-bound (pixels, overdraw, shadows, post) or
   main-thread React work outside the canvas. Check the Performance panel for a yellow main thread.
2. **Did the work happen?** The tally (`data-testid="party-tally"`) reached the target, the party
   was playing, the guests were on screen. A paused party or an empty yard measures nothing.
3. **Why not double?** If you cannot say what bounds the number, you do not know what you measured.
4. **Does it reproduce?** Three samples, report the median and the range.

Report: verdict first (faster, slower, no measurable difference), then the number with unit,
sample count, range, machine, and the limiter. One number in a commit or status line; the table
goes in `docs/local/`. Never report a number you did not measure in this session.

## Bottleneck tree

| Symptom | Likely cause | Fix, cheapest first |
|---|---|---|
| calls high, renderMs high | many small meshes | merge static geometry, `InstancedMesh` for repeats, share materials |
| frame ms high, renderMs low, simMs low | GPU: pixels or overdraw | cap DPR at 1.5 to 2, drop a post effect, shrink shadow map, remove transparent overlap |
| same, but main thread yellow | React work per frame | find the `setState` in a `useFrame`, move the data to a ref or the sim buffers |
| simMs high | world step | profile `world.step()`, limit A* replans per step, stagger decisions, spatial hash for separation |
| spikes, not steady cost | allocation and GC | hunt `new`, array literals and closures inside `useFrame` and `step()` |
| fine on desktop, bad on phone | pixels | lower the tier: DPR, guests, shadows, in that order |

## Rules for scene work

- Instance anything that repeats. One mesh per guest is a hundred draw calls. One `InstancedMesh`
  per body part is one.
- No `setState` in `useFrame`. Mutate refs and buffers; publish a summary to the store at 4 Hz or less.
- No per-guest lights. Lights are the most expensive thing in the scene. One shadow-casting light.
- Shared materials. A new material per object breaks batching.
- Transforms and opacity only for CSS motion. Anything else triggers layout or paint.
- Cap `dpr` on the Canvas. Nobody can tell 2 from 3.
- No new post effect, shadow, or transparent layer lands without a before and after row from the probe.
- Keep the probe working. If you move or rename the party controls, keep the test ids the script uses.

## Growing the crowd

Guests cost almost nothing right now. To go from 50 to 100 or 200: raise `MAX_GUESTS` and the
slider max, confirm the instanced buffers size from it, and re-run the probe ladder (25, 50, 100,
200). The first thing to grow is simMs from pathfinding and the O(n²) separation pass. The `sim`
skill says what to change and when a worker earns its place.

**Reply:** the verdict, the table row, the screenshot path, the limiter.
