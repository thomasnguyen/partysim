---
name: sim-night
description: Change PartySim's seeded guest simulation without losing deterministic replay or reachable guest paths.
---

# Work on a PartySim night

Read `.kiro/steering/sim.md` before changing `src/sim/`, `src/scene/Crowd.tsx`, or the party slice of the store.
It is the short rule set for the hot path, seeds, grid and replay boundary.

## Before a change

1. Read the relevant simulation modules and the matching spec. Do not infer state shape from the renderer.
2. Run `node scripts/sim-props.mjs`. It bundles the pure simulation and checks the shipped layouts without the app.
3. If the change is visible, start the app and look at it at a real desktop size. Use the phone tier when the change affects crowd density or effects.

## While changing it

- Keep simulation state and random draws seeded and explicit. Do not introduce `Math.random()`, wall-clock time or React state into a replay decision.
- Preserve fixed-step work, typed-array storage and instanced rendering. A per-guest React update, allocation or draw call belongs outside the hot loop.
- Route through the grid and reachability rules. A closed door may block an opening, but an accepted closure must leave the night's required places reachable.
- Treat the renderer as a view of `World`, not a second source of party logic.

## Before handoff

1. Run `node scripts/sim-props.mjs` again. It must print PASS for every property.
2. Run `node scripts/sim-night.mjs --seeds 1031,7` when the change affects night outcomes; inspect any changed fingerprint deliberately.
3. For a visible change, film or screenshot the running result and inspect it. Run `npm run check` if TypeScript changed.

## Do not

- Tick a simulation task from a property result alone. Keep the visual or interaction check open until it has been looked at.
- Change the app's guest count, fidelity tier or performance budget without measuring the intended device tier.
- Claim a headless replay proves rendering, camera, audio or motion quality. Those are checked by eye.
