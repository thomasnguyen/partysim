---
inclusion: fileMatch
fileMatchPattern: ["src/sim/**", "src/scene/Crowd.tsx", "src/scene/EventStage.tsx", "src/insight/**"]
---

# The party simulation

The simulation is a pure, seeded TypeScript world. React and Three.js read its buffers; they do not own
guest state. Keep that split so a replay stays stable and a future worker remains mechanical.

## Rules that hold the night together

- Start with `src/sim/types.ts`: its state and preset tables are the contract. Add a guest state there and
  transition it in `world.ts`; do not invent state in a component.
- `world.ts` owns fixed-size typed arrays. Allocate fields and scratch buffers in `createWorld`, never in
  `step()`. The hot path has no `new`, array literal or closure.
- A world advances at the fixed `STEP_DT`; `SimDriver.tsx` caps catch-up and draws with `simFrame.alpha`.
  Keep those responsibilities separate.
- Route every random decision through the world's seeded RNG. The same layout, seed and inputs must replay
  the same night. `Math.random()` makes Restart dishonest.
- Build navigation from the layout's walls, openings, furniture and active obstacles. Snap starts and goals
  to `nearestFree`. An attraction may make guests avoid an area, but it must fall back to a route that does
  not cut the party off.
- Publish a small `PartySummary` through the host at most four times a second. Never put per-guest data in
  a store or React state.
- `Crowd.tsx` draws the arrays with shared, instanced meshes. Add a visible mark for every behaviour; no
  per-guest components, materials or lights.

## Change sequence

1. Name the on-screen beat and the state it needs.
2. Extend the type table, world field table and `step()` transition together.
3. Put the visible mark in `Crowd.tsx` or the owning scene feature.
4. Replay a seeded night and check that guests do not cross walls, get stuck, or lose their route after an
   obstacle moves. Run `node scripts/sim-props.mjs` for the headless invariants, then look at the beat.
5. If the crowd size or pathfinding changed, measure the sim column with the perf probe before reporting a
   performance claim.
