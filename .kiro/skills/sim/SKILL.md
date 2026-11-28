---
name: sim
description: Conventions for the party simulation, the guests, their navigation and the attractions that react to them. Read before touching src/sim/**, src/scene/Crowd.tsx, the party slice of the store, or before adding guests, a guest behaviour, a new attraction, or moving the sim to a worker. Keeps every session building the sim the same fast way.
---

# Sim

The simulation is a pure TypeScript world that owns flat typed arrays. React and Three.js only
read from it. That split is what makes 50 guests cost 0.01 ms, and it is what lets the sim
move to a Web Worker later without a rewrite. Keep it.

The code lives in `src/sim/` (world, grid, astar, rng, types, host, elevation) and
`src/scene/Crowd.tsx`. Read `types.ts` first; it is the contract.

## Shape

- **World** (`world.ts`): `createWorld(layout, seed, target)` returns `{ step(), setTarget(),
  setAttraction(), guests, attraction, summary() }`. No React, no three, no DOM.
- **Guests** are struct-of-arrays sized `MAX_GUESTS`: `x, y, px, py, yaw, speed, state, variant`
  as `Float32Array` and `Uint8Array`. Indices `0..count-1` are live. Per-guest working state
  (goals, paths, dwell timers, traits) is more arrays of the same size, allocated once in
  `createWorld`. Scratch buffers are reused every step.
- **Fixed step.** `STEP_DT = 1/30`. `scene/SimDriver.tsx` accumulates render delta, runs at most 6 steps per
  frame, then resets the accumulator so a hidden tab never catch-up-explodes. `simFrame.alpha`
  interpolates between `px,py` and `x,y` for drawing.
- **Seeded.** All randomness goes through `mulberry32(seed)`. Same layout, seed and inputs give
  the same party, so Restart (same seed) is a real comparison when the attraction moves.
- **Navigation.** A 2D walk grid from layout data (walls, closed spans, furniture footprints,
  the attraction and table blocked; doors and paths open) plus A*. Goals and starts snap to
  `grid.nearestFree` first. The attraction's trigger zone is a soft avoid for timid guests and
  falls back to a plain path if it walls off the only route.
- **States** are a byte enum `S` from `GUEST_STATES`: arriving, walking, queuing, drinking,
  socializing, wandering, startled. Transitions live in `step()`. Add a state there, not in React.
- **Publishing.** The host writes a `PartySummary` (counts per state, scares) to the zustand store
  at most 4 times a second. The HUD reads that. Nothing else in React knows a guest exists.
- **Drawing.** `Crowd.tsx` reads `simFrame.world.guests` in `useFrame` and rewrites instance
  matrices for one `InstancedMesh` per body part (body, head, eyes, variant accents, cups). Walk
  bob and lean are computed from speed and clock in that loop. No per-guest React, no per-guest
  lights, no allocation on the normal path.

## Rules

- Never `new` inside `step()` or `useFrame`. If you need a scratch array, allocate it in `createWorld`.
- Never store guest data in React state or the store. Summaries only, at low frequency.
- Every random choice goes through the world's `rng`. `Math.random()` breaks Restart.
- Blocked cells come from layout data, never hand-placed coordinates. A moved attraction calls
  `grid.setAttractionFootprint` and guests replan; prefer pause-then-replan over stale routes.
- A behaviour the camera cannot see does not exist. Pair every new state with a visible mark
  (the startle bang, a raised cup, a cluster) and check it on screen.
- Verify by tests, then by looking, then by counts. `tests/sim/` (`npm test`) covers the replay, the guest cap, reachable
  ground, the pathfinder and the clock, and `node scripts/sim-props.mjs` replays the accepted-door nights headless;
  `npm run gates` runs both, and must pass before a step is done. What the crowd looks like is still a look: no guest crosses a wall, the tally's actual count
  reaches the target, no guest is stuck for more than a few seconds, Restart replays the same arrivals.
- Keep the file ownership from the worktree status doc: world, grid, astar and rng are one
  owner; the host and store are another; Crowd is the scene owner.

## Adding a behaviour

1. Name the state and the visible mark in one line. Which beat in the video shows it?
2. Add the state to `GUEST_STATES` and `S`, a purpose if it has a destination, and any per-guest
   array it needs as one row in the `FIELDS` table in `world.ts` (it allocates, resets on arrival, swap-removes).
3. Write the transition in `step()`: when it starts, how long it dwells, what it returns to.
4. Add the mark in `Crowd.tsx` from the state byte. Reuse an existing instanced part if you can.
5. Run the `perf` probe at 50. simMs should still be under 1 ms.

## Growing past 50

Nothing in the design caps at 50 except constants. In order of what breaks first:

| Count | What changes | Why |
|---|---|---|
| 100 | `MAX_GUESTS`, slider max, spawn rate, queue length | buffers and instance counts size from the constant |
| 200 | limit A* replans per step (round-robin, a few per tick) | a burst of replans after moving the attraction is the first simMs spike |
| 500 | spatial hash for separation and startle radius | the O(n²) neighbour pass is the first thing that scales badly |
| 1000+ | vertex animation in the shader, LOD sprites far away | the renderer, not the sim, becomes the cost |

Re-run the probe ladder (25, 50, 100, 200) after each change and put the row in the status doc.

## When a worker earns its place

Move the world to a Web Worker when `simMs` stays above 2 ms at the demo guest count, not before.
The world is already pure, so the move is mechanical: run `createWorld` in the worker, back the
guest arrays with a `SharedArrayBuffer`, post commands (setTarget, setAttraction, restart) in, read
positions on the main thread. Rust or WASM only after a worker in TypeScript is still too slow,
which at these counts it will not be.

**Reply:** the behaviour or change in one line, the probe row at the demo count, the screenshot
or take showing it, and anything the camera would catch (stuck guests, wall-walkers).
