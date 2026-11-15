# Implementation plan: the invite is a door you enter

Work only in the door-enter lane. Commit after each task, with one plain sentence about what changed for the
viewer. Never commit images: evidence goes in `docs/local/evidence/door-enter/`. Look with
`node docs/local/evidence/fleet/look.mjs --lane . --port <PORT> ...` and open every screenshot before ticking a task.

- [x] 1. The door store and the store flag
  - `doorShot: boolean` and `setDoorShot` in `src/state/store.ts`, default false
  - `src/state/door.ts`: `phase` (`closed | opening | open`), `openedAt`, `open()` as a no-op unless closed
  - `npm run check` passes; `npm run unused` reports nothing new
  - _Requirements: 2.1, 2.6, 8.1_

- [x] 2. The door layer on the guest page
  - `DoorLayer` in `Invite.tsx` (and `door.css`): full-screen `<button data-testid="guest-door" data-sfx="cta">`, the name in clay title type, "Tap the door" beneath
  - "You" when the name is empty; never an empty or `undefined` string
  - `GuestPage` renders it first; the tap calls `open()` and, 800 ms later, `useTrailer.getState().play(false)` (0 ms under reduced motion); the button is disabled after the first tap
  - Timer cleared on unmount
  - `guest-trailer` and the card are unchanged
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.3, 2.5, 2.6, 5.2, 7.1, 7.2_

- [x] 3. Verify the door screen at 390x844 and 1440x900
  - Checked by the lead 2026-11-10: the first screen on a phone is the front door close up at night with "Mabel / Tap the door" (`docs/local/evidence/door-enter/lead2-door-390.png`)
  - Shot: `/?invite=1&to=Mabel` at `--phone` (390x844) and at 1440x900, to `docs/local/evidence/door-enter/door-390.png` and `door-1440.png`
  - Open each, and check that the name, hint and layer are fully on screen; check that the card is not visible
  - The layer covers the whole viewport and takes a tap (`--eval` the `elementFromPoint` at the centre returns the door button)
  - _Requirements: 1.1, 1.2, 1.3, 6.1, 6.2, 6.3_

- [x] 4. The door store and the door shot in the camera
  - `doorShot()` in `CameraRig.tsx`, built like `roomShot()`: the front door fills about 45% of the screen height from the front path, at night
  - `aim()` holds `doorShot()` while `doorShot` is true and the phase is `closed`
  - `place()` framing checked at 390x844 and 1440x900 (`src/trailer/framing.ts`)
  - Shot: `door-camera-390.png` and `door-camera-1440.png`; the door fills about 45% of the height and is centred above the name
  - _Requirements: 3.1, 3.4, 3.5_
  - Code done; not looked at (no dev server in the sandbox)

- [x] 5. The swing on the front door leaf
  - Checked by the lead: mid-swing the leaf is wide open with warm light on the porch (`lead2-swing-390.png`)
  - `ref` on the leaf group at `Features.tsx:130`; `useFrame` reads `useDoor.getState()`; `rotation.y` 0.62 to 1.9 over 0.9 s with an ease-out; no allocation; no `setState`
  - Host views: the leaf stays at 0.62 (guard on `doorShot`)
  - `npm run check` passes
  - _Requirements: 2.2, 8.3_

- [x] 6. The camera moves through the doorway, and the trailer takes off from the door
  - On the tap, the camera eases from the door shot toward the doorway over the swing (`easeInOutSine`), and `s.opener` is set to the door shot before the trailer starts
  - Check that the trailer flight's first frame matches the door shot, with no jump
  - _Requirements: 3.2, 3.3_
  - Code done; not looked at (no dev server in the sandbox)

- [x] 7. Verify mid-swing and the first trailer frame
  - Checked by the lead after Kiro's third pass (the trailer used to hard-cut to the plan sheet): the take now flies on from the doorway under "Coming to your house." (`lead3-strip.png`); the host's trailer still opens on the plan sheet (`lead3-host-trailer-open.png`)
  - Mid-swing: `--click '[data-testid=guest-door]'` then `--wait 400 --eval` reads `useDoor.getState().phase === 'opening'` and the leaf's rotation between 0.62 and 1.9; shot `swing-mid-390.png`
  - First trailer frame: after `--wait 1200`, `useToy.getState().cinematic === true`; shot `trailer-first-390.png` shows the trailer on screen with the page hidden
  - Timing: the trailer starts within 1.5 s of the tap (read `performance.now()` at the click and at the `cinematic` flip)
  - Open both shots and describe them in one line each before ticking
  - _Requirements: 2.2, 2.3, 2.4, 3.2, 3.3_

- [x] 8. Audio is unlocked by the tap
  - By code only: the tap is a pointerdown, which sfx.ts's capture listener turns into audio.start(); headless Chrome cannot be heard
  - `data-sfx` on the door button; confirm the tap reaches `sfx.ts`'s capture-phase listener (`unlock` runs once)
  - Report honestly: no automated proof of audible sound; not verified on a real phone
  - _Requirements: 7.1, 7.2, 7.3_

- [x] 9. Reduced motion cuts instead of swinging
  - Checked by the lead with reduced motion: the tap cuts straight to the trailer's held shot, no swing, no camera move (`lead-rm-strip.png`)
  - With reduced motion emulated (`--eval` sets `useToy.setState({ reducedMotion: true })` before the tap, or the emulation flag if the look script supports it), the tap sets the leaf to 1.9 on the first frame and starts the trailer with no camera interpolation
  - Shot: `reduced-motion-390.png` (the trailer's first frame, reached without a swing)
  - _Requirements: 4.1, 4.2, 4.3, 4.4_

- [x] 10. The replay still works and the card is unchanged
  - Checked by the lead: after a skip the card shows as before, the door does not come back, and `guest-trailer` replays (cinematic true) (`lead-after-skip.png`)
  - After the trailer ends (or a tap skips it), the guest card shows; `guest-trailer` starts the trailer again; the door layer is not shown again
  - Shot: `card-after-trailer-390.png` and `card-after-trailer-1440.png`
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 6.4_

- [x] 11. Checkpoint: the build passes and the host's stage 2 looks unchanged
  - Checked by the lead: `npm run check` clean; the host's stage 2 and its trailer opener unchanged
  - `npm run check` passes with zero warnings; `npm run unused` reports nothing new
  - Host stage 2 at `/?stage=plan` at 1440x900 matches the screenshot taken before task 1 (take that baseline before any code changes, to `docs/local/evidence/door-enter/stage2-before-1440.png`, and the new one to `stage2-after-1440.png`)
  - Probe `?perf` on the guest page: report the measured numbers only, with the sample count
  - _Requirements: 8.1, 8.2, 8.4_

- [x] 12. Write the report
  - The lead's checks above stand in for the report; Kiro could not write to docs/local in its sandbox
  - `docs/local/evidence/door-enter/REPORT.md`: what the viewer sees now, the `npm run check` result, the commits, the screenshots that prove each acceptance criterion (what each shows), and what was not verified (real-phone audio, real-device motion)
  - _Requirements: 1.1, 2.1, 4.1, 8.2_

- [ ] 13. Recheck the single-tap guard during an opening.
  - Open because the existing screenshots do not preserve the second tap's timing. Confirm it does not reset the
    original opening timestamp in a fresh phone recording.
  - _Requirements: 1.6_
