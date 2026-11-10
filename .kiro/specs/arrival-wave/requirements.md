# Requirements: Arrival wave

## Introduction

Roadmap row: "Arrival wave: a headlight sweep across the facade and fence, one car stopping at the gate, a group
walking up the path with phone lights." Acceptance: one uninterrupted take from the street at 8 pm; no new
light rig, the headlight pool is painted.

The party starts at 8:00 pm with guests stepping off the street at the gate one by one. This spec dresses the
first minutes: a car drives in along the street, swings in to the kerb so its headlights sweep across the fence
and the front of the house, and stops at the gate; the first guests walk up the front path holding phone
lights. Everything is a picture driven by the party clock. The simulation does not change.

## Glossary

- **Party minute:** minutes since the start; `world.time * MINUTES_PER_SECOND` (`src/sim/types.ts`). While the
  party plays, one party minute passes per second.
- **Street, gate, front path, fence:** `streetYOf`, `frontPathOf`, `fenceRect` and the street zone of
  `siteOf(layout)` in `src/layout/derive.ts`.
- **Facade:** the street faces of the ground floor's exterior walls that run along the street.
- **Painted light:** a textured quad with additive blending. No `THREE.Light`.
- **Phone group:** the first eight guests to arrive (stable spawn ids 0 to 7).

## Requirement 1: the car

1.1 The scene shall draw one car on the street for the whole night, built from the decor kit's car in its own
colour, sharing the decor statics' material.
1.2 When the party minute is 0, the car shall stand at the end of the street with the longer run to the gate,
on the far lane, headlights on.
1.3 Between party minutes 0 and 5, the car shall drive toward the gate, slowing to a stop with its front bumper
short of the gate, so guests stepping off at the gate walk out in front of it.
1.4 Early in the drive the car shall swing from the far lane in to the kerb, turning its nose toward the house.
1.5 While it brakes over the last metres, its nose shall dip and settle.
1.6 Between party minutes 7 and 7.8 its headlights shall fade out; it stays parked for the rest of the night.
1.7 The car's place shall be a pure function of the party minute, so a seek or a replay shows the right moment.
1.8 Where the site has no street at least 8 m long, the scene shall draw no car.

## Requirement 2: the headlight sweep

2.1 The headlights shall be a painted pool on the ground ahead of the car, reusing `wedgeTexture`.
2.2 While the car swings in to the kerb, the pool shall turn further than the car (a painted lead), so its
spill crosses the fence onto the front lawn.
2.3 Where the beam's near edge meets the fence line, the fence shall get a painted wash that fades with distance.
2.4 Where that edge meets the facade, the facade shall get a painted wash at least as tall as a door, fading
with distance; as the car swings in and straightens, the wash shall travel along the front of the house.
2.5 The lamps themselves shall show as small camera-facing glows.
2.6 The paint shall be strong enough to read in the 8 pm sunset and shall soften as the night darkens.

## Requirement 3: phone lights

3.1 While a guest of the phone group is in the front yard or on the street, a small cool glow shall show at hand
height just ahead of them, and a painted pool shall open on the ground ahead of them along their heading.
3.2 A guest's phone light shall fade out as they reach the front steps.
3.3 The phone lights shall fade out across the night between party minutes 10 and 14.

## Requirement 4: cost

4.1 The wave shall add no lights and no shadow casters.
4.2 Each kind shall use one shared material: the car body (decor material), the car's ground shadow, the beam,
the phone pools (one instanced mesh) and the glows (washes, lamps and phone glows in one instanced mesh).
4.3 There shall be no allocation inside `useFrame`.
4.4 Render ms from the `?perf` probe at 8:01 pm shall stay inside the perf skill's budget.

## Requirement 5: the sim and the take

5.1 The wave shall not change the simulation: spawn times, paths and the replay of a seed stay the same.
5.2 From a street-side view at 1440x900, a sequence of stills from 8:00 to 8:06 pm, and one uninterrupted clip,
shall plainly show the sweep, the car stopping at the gate and the group with phone lights on the path.
