# Tasks: Path fog on cue

- [ ] 1. The cue on the fog machine
  - `cue?: number` on `PlacedYardProp` (`src/layout/types.ts`).
  - `FOG_CUE_DEFAULT`, `FOG_ROLL_MIN`, `FOG_HOLD_MIN`, `FOG_THIN_MIN` in `src/sim/tuning.ts`.
  - `setFogCue(id, minute | null)` on `useToy`.
  - `fogMachine(site, level, cue)` in `src/shop/looks.ts`; Graveyard and Full haunt pass the default.
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
- [ ] 2. The roll
  - `FogRoll` in `src/scene/YardProps.tsx`: route from `frontPathOf` + `openingPoint`, instanced billboard puffs,
    one material per machine, uniforms set in `useFrame` with no allocation, hidden when not showing.
  - _Requirements: 2.1 to 2.6, 3.2, 4.1 to 4.3, 5.1, 5.2_
- [ ] 3. Look at it
  - Home view at 1440x900 with Full haunt applied: before the cue, and at the door within 10 minutes.
  - Stills in `docs/local/evidence/path-fog/`.
  - _Requirements: 2.1, 2.3, 3.1_
- [ ] 4. Measure it
  - `?perf`: render ms and calls with the roll at the door vs no cue, same minute, three samples each.
  - _Requirements: 4.4_
- [ ] 5. `npm run check` with zero warnings; commit.
