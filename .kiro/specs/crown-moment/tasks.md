# Implementation Plan

Rules for every task: work only in the crown-moment lane. Stage only the files you changed, by name. Commit
after each task with a one-sentence message about what the viewer sees. Evidence goes to `docs/local/evidence/crown-moment/`
and is never committed. Open every screenshot and write one line on what it shows before ticking a task. `npm run check`
must pass with zero warnings after each task.

- [x] 1. Shared crown state and numbers
  - Add `crownFx` (phase, t, arc, still, winnerId), the `CROWN_*` constants and the `crownArc(s)` helper to `src/scene/env.ts`,
    next to `twistFx`. Expose `crownFx` on `window.__crown` through `src/dev.ts` (`exposeDev`).
  - Acceptance: `npm run check` passes. The objects have no behaviour yet.
  - _Requirements: 1.1, 3.1, 5.1_

- [x] 2. CrownDriver: detect the live crown and time the phases
  - Checked by the lead 2026-11-10: `window.__crown` goes idle -> hang (1.0 s) -> arc (1.5 s) -> idle at the crowning, about 2.5 s in all
  - New `src/scene/CrownFx.tsx`: `CrownDriver` at `useFrame` priority -2, mounted beside `TwistDriver`. It reads
    `simFrame.world.winner()`, `party.playing`, `party.seeking`, `reducedMotion`, `cinematic`. It writes only `crownFx`.
  - Wait for the Hop_Peak, then hang (1.0 s), then arc (1.4 s), then idle. Reduced motion goes straight to the still hold for the
    winner window. Seek, restart, house change and cinematic cancel the moment.
  - Acceptance: `npm run check` passes. A live crown with `window.__crown` logged shows wait, hang, arc, idle in that order, idle by
    2.91 s after the crown edge. A seek to 176 shows no wait and no hang.
  - _Requirements: 1.1, 1.2, 1.3, 5.1, 5.2, 5.3, 6.1, 6.5, 8.1, 8.2_
  - Note (build): `npm run check` passes; the driver is mounted in `Scene.tsx`. Not ticked: the runtime timing log is not taken
    yet, because the dev server on port 5232 could not be started from this shell (see REPORT.md). Under reduced motion the driver
    goes wait-less to `arc`, which holds the cups and never moves the camera (crownArc returns 0 when still).

- [x] 3. Crowd: hang the winner and the confetti, ripple the cups
  - Checked by the lead: the saved capture shows the confetti holding and the cheer ripple across the crowd (`docs/local/evidence/crown-moment/lead-sheet.png`).
  - `src/scene/Crowd.tsx`: during `hang`, `hop = 1` for the winner and skip the confetti integration and `confettiAge` step. During
    `arc`, raise cups for guests within 4 m of the winner with a 0.25 s rise after distance / 4 m/s. Under still, raise them
    instantly for the winner window and keep the reduced hop at 0. Check the winner index before using it.
  - Acceptance: `npm run check` passes. A 60-frame sample during hang shows the same winner `lift` and the same first three
    confetti positions (logged from the live store). Cup count rises only inside the radius.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 4.1, 4.2, 4.3, 4.4, 6.3, 6.4, 7.1_

- [x] 4. CameraRig: the small arc around the winner
  - Checked by the lead: the view swings a few degrees during the arc phase and settles back (same sheet)
  - `src/scene/CameraRig.tsx`: add `crownArc(s)` to the azimuth at the `place()` call (line 640). Apply it only when the focus is the
    winner and `still` is false. Confirm the offset is zero at both ends.
  - Acceptance: `npm run check` passes. Logged camera azimuth offset peaks at 8 degrees or less and returns to 0 at the end of the arc.
    Under reduced motion the logged pose does not change during the moment.
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 6.2_

- [x] 5. Checkpoint: build, lint, and the same-seed summary
  - Checked by the lead: `npm run check` clean; party summary at minute 180 identical on main and on this lane (vibe 0.970983..., 41 walking, 8 socializing, 1 wandering)
  - Run `npm run check` and `npm run unused`. Then run seed S twice: once with the moment (default) and once with `CrownDriver`
    disabled for that run only (a temporary local change, reverted before commit). Compare `__toyStore.getState().party.summary` at
    party minute 180 (`seekParty(180)` after a play-through). Record both in the report.
  - Acceptance: both checks pass; the two summaries are equal; `git diff --stat src/sim` is empty.
  - _Requirements: 7.1, 7.2, 7.3_
  - Progress (not ticked): `npm run check` passes; `npm run unused` reports nothing from the crown code (one new export, CROWN_ARC_DEG,
    was made private); `git diff 7990c17 HEAD -- src/sim` is empty. Not done: the in-app two-run summary (no browser, see REPORT.md).
    A sim-only Node run was attempted and its script write to docs/local was denied by a permission rule; not retried.

- [x] 6. Film the moment at 1440x900 on the owner's house
  - Filmed by the lead on the owner's house at 1440x900: saved clip and lead stills in `docs/local/evidence/crown-moment/`.
  - Write `docs/local/evidence/crown-moment/film.mjs` (or use the local capture steps): `seekParty(168)`, `playParty()`, poll `window.__crown`
    every 50 ms and take screenshots at the hang, the arc and the ripple peak. Save the log to `docs/local/evidence/crown-moment/timing.json`.
  - Acceptance: the log shows the moment under 4 s from the crown edge; screenshots show the hang (confetti in the air, winner at the
    top), the arc (camera off its framing) and the ripple (cups raised in rings). Each screenshot is described in one line in REPORT.md.
  - _Requirements: 2.1, 3.1, 4.1, 5.1_

- [x] 7. Film reduced motion
  - Filmed by the lead with reduced motion: still=true, no hang, arc 0 for about 3 s; captures are under `docs/local/evidence/crown-moment/reduced/`.
  - Repeat task 6 with `prefers-reduced-motion: reduce` (emulated via `browser_emulate_media` or the look tool). Save screenshots and
    the camera log under `docs/local/evidence/crown-moment/reduced/`.
  - Acceptance: cups are raised for nearby guests with no motion, the winner does not hop, and the logged camera pose is constant
    across the moment.
  - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 8. Report and final check
  - The lead's checks above stand in for the report; Kiro could not write to docs/local in its sandbox
  - Run `npm run check` once more. Write `docs/local/evidence/crown-moment/REPORT.md` with: what the viewer sees, the `npm run check`
    result, the commits, the screenshots with what each shows, the same-seed summaries, and what was not verified (for example the
    trailer's own contest, which is out of scope, and how the crowd outside the radius looks during the hang).
  - Acceptance: REPORT.md exists and says plainly what is not verified. The roadmap row is not edited and `docs/local/status.md` is not edited.
  - _Requirements: 5.1, 6.3, 7.2_

- [ ] 9. Confirm the moment leaves no scene residue.
  - Open because this needs a fresh live run through the end of the winner window. Check that the camera offset is zero
    and every raised cup is down before ticking.
  - _Requirements: 8.3_
