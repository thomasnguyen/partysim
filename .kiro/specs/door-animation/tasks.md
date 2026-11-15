# Tasks: scene doors react to guests

- [x] 1. Build a door specification for each drawn non-front door.
  - Code verified: `src/scene/buildHouse.ts:203-231` skips the front door and records the stable id, plan point,
    dimensions, and swing direction.
  - _Requirements: 3.1_

- [x] 2. Read interpolated guest positions into one door-local proximity state.
  - Code verified: `src/scene/House.tsx:395-407` scans the existing guest buffers, interpolates with
    `simFrame.alpha`, and applies the 2 m open / 3 m close hysteresis.
  - _Requirements: 1.1, 1.2, 1.3, 3.3, 4.2_

- [x] 3. Draw a hinged leaf and let a host-shut door override proximity motion.
  - Code verified: `src/scene/House.tsx:389-426` holds a shut leaf, uses reduced motion in that branch, and rotates the
    hinge group; `src/scene/House.tsx:456-477` positions the leaf group at the hinge without React state updates.
  - _Requirements: 2.1, 2.2, 2.3, 3.2, 4.1_

- [ ] 4. Film and measure the behaviour.
  - Open because this task needs a fresh 1440×900 clip, a reduced-motion take, and a `?perf` measurement in this
    worktree. Do not tick it from code review alone.
  - _Requirements: 4.3_
