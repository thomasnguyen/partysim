# Design: Arrival wave

## Where it lives

`src/scene/ArrivalWave.tsx`, mounted in `src/scene/Scene.tsx` beside `YardProps` under the layout-keyed group,
so the arrival gate compiles its programs with the rest of the yard. A view only: it reads `simFrame.world`
(party time and guest buffers) and `env.haunt`, and writes nothing back.

## The route (once per layout)

`routeOf(layout)` reads the street zone, `streetYOf`, `frontPathOf` (the gate is its centre), `fenceRect` (the
fence line) and the ground floor's exterior walls that run along x in the front half (the facade faces, with
their heights from `wallHeight`). No street geometry is recomputed. The car starts at the end with the longer
run to the gate and stops `CAR_HALF + 0.55 m` short of it.

## The drive (every frame, pure)

`carAt(route, minute)`: speed falls linearly to zero over `DRIVE` (minutes 0 to 5), `s = L (1 - (1 - u)^2)`.
The lateral offset is a smoothstep S from the far lane to the kerb over `SWING` (0.6 m in, 3.2 m long); the
heading comes from the S's slope and `turn` is its angle toward the house. The minute is interpolated with
`simFrame.alpha`, so the car moves in step with the guests.

## The paint

- **Beam:** one quad under the car, apex at the lamps, `wedgeTexture`, additive. It sits in its own group at
  the lamps and turns a further `LEAD x turn` toward the house: on a 2.2 m street a real swing is only ~20 degrees,
  and the lead is what makes the pool cross the fence.
- **Washes:** the beam's near edge, at `(1 + LEAD) turn + SPILL` off the street, is cast to the fence line and
  to the first facade face it meets (`hitFace`, a loop over a `Float32Array`, no allocation). Each gets a
  vertical quad of `glowTexture`, sized and faded by distance.
- **Phones:** the first eight guests, while in front of the steps: a camera-facing glow at hand height and a
  `wedgeTexture` pool on the ground opening along their sim yaw.
- **Gain:** `lerp(1, 0.6, env.haunt)`. 8 pm is still sunset, so the paint is strong there; after dark the
  ground is dark and the bloom wakes, so it backs off.

## Draws and materials

Five draws, none casting shadows: car body (`decorMat`, now exported from `Decor.tsx`, so the car takes the
same night tint and compiles no new program), a soft ground shadow (`glowTexture` in black), the beam, the
phone pools (one `InstancedMesh`), and every glow (one `InstancedMesh`: fence wash, facade wash, two lamps,
eight phone glows, colour per instance). Instance colour buffers are created on mount so the gate compiles the
program that draws. Unused instances are written at zero scale.

## Choices

- The car is not a sim entity: guests do not route round it. It stops short of the gate so the spawn point stays
  clear.
- `kit.car` takes optional body colours; the driveway car keeps its blue, the arriving car is lilac.
- Reduced motion keeps the drive (it is the party clock, not a camera move).
