# Design: scene doors react to guests

`buildHouse` makes one `DoorSpec` for each non-front door. `House` owns one `Door` component per spec. A frame
interpolates the guests' previous and current plan positions, finds the nearest one, and damps a local ref toward open
or closed. The leaf's group is positioned at the hinge, so its rotation is the visual state.

The host's shut-door action is separate from proximity motion. A shut interior door plays its short close, then holds
closed. The sim treats that opening as a wall through the arrangement; this spec owns only the leaf's scene response.

## Data and frame path

1. `src/scene/buildHouse.ts` creates `DoorSpec` with a stable door id, plan point, dimensions, and swing direction.
2. `src/scene/House.tsx` gives each spec an `openRef` and a hinge group.
3. In `useFrame`, the leaf reads `simFrame.world.guests` and `simFrame.alpha`. It calculates a nearest distance with
   no new guest objects.
4. Under 2 m, the leaf targets open; above 3 m, closed; the band preserves the current target.
5. The host's arrangement supplies `shut`. That branch wins over proximity movement.

## Correctness and verification

The pure replay checker does not mount a Three scene, so `node scripts/sim-props.mjs` does not prove this visual
feature. Requirements 1–3 are inspected in the running scene. Requirement 4 is checked with a `?perf` run and a clip
at 1440×900; reduced motion is checked in a separate take. No test framework is added.

## Failure handling

No world yet means the leaf keeps its previous pose. A missing door specification means no leaf is drawn. A refused
shut-door action may shake the leaf, but does not change its proximity rule.
