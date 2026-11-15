# Design: Pumpkin eyes

## The curve (pure)

`pumpkinStare(t)` in `src/trailer/timeline.ts`, beside `SCARE_FIRE_AT`, so the timing sits with the rest of the
schedule. It starts at `SCARE_FIRE_AT - 0.1`: a 0.12 s ease-out cubic snap, a 0.6 s hold, a 0.45 s ease-in-out
sine relax. Fully on the lens by 15.47 s, back by 16.6 s.

## The turn (one uniform, in the vertex shader)

`propMats.carved` (shared by `Pumpkin.tsx` and the instanced gate pumpkins in `src/scene/decor/Decor.tsx`) gets an
`onBeforeCompile` with one uniform, `uStare`. In the vertex shader the camera's +Z (from `viewMatrix`) is taken
into the pumpkin's own space with `transpose(mat3(modelMatrix [* instanceMatrix]))`; its azimuth is the yaw
that puts the face (which faces +Z) on the camera. Position and normal turn about the local upright axis by
`uStare` of that yaw, and the face lifts 6 % off the body while it turns so it rides over the ribs. Every face
pivots about its pumpkin's centre axis: the gate pumpkins' baked translate is along Y only.

Why a shader and not group rotations: the gate pumpkins are instanced, and one uniform covers every kind of
pumpkin with no per-object work. Only the face moves; the ribbed body is round, so turning it would show nothing.

## The glow

`updatePropMaterials(h, stare, turn)` in `src/scene/props/shared.ts`: the carved emissive lerps from `#ff9016`
toward `#ffd27a` (70 %) and its intensity rises by up to 90 %. Two preallocated colours, no allocation.

## The driver

`EnvDriver` in `src/scene/Scene.tsx` (priority -2) already calls `updatePropMaterials` every frame; it now passes
`pumpkinStare(trailerTime())` while `cinematic`, and `turn = !reducedMotion`. The recorder draws the WebGL
canvas, so the MP4 gets the same frames as the screen.

## The watch pumpkins

`WATCH` in `src/scene/Animatronic.tsx`: two `<Pumpkin>`s inside the reaper's `pop` group (so they arrive, move
and rotate with it), at (-0.68, 0.36) and (0.7, 0.3) in the reaper's frame, scale 0.8 and 0.7, yaw -0.75 and
1.15 so at rest they look out to the sides and the snap is a large, readable turn.
They sit in a group with `visible={cinematic}`: the shop prices only what the host placed, so outside the trailer
the plinth shows no pumpkins the list does not carry. Hidden, they draw nothing.

Cost: 4 meshes each (body, face, stem, ground halo) and 2 shadow casters each: about +12 draw calls when the
reaper is in view. The shader adds a few instructions per face vertex.

## Dev handle

`window.__trailer` (dev only, `exposeDev`) is the trailer store, so evidence scripts can seek a take by moving
`startedAt`.
