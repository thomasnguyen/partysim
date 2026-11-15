# Tasks: stranger's first minute

- [x] 1. Select the host page and default Night stage for the normal route.
  - Code verified: `src/main.tsx:23-29` selects the host HUD when no guest or sheet route is present; `src/state/store.ts:35-40`
    makes Night the default stage.
  - _Requirements: 1.1, 1.2_

- [x] 2. Hold the first screen to one clear action.
  - Code verified: `src/ui/Hud.tsx:86-89` enables the first-seconds treatment; `src/ui/Hud.tsx:150-166` renders the
    Preview my invite action during it; `src/ui/firstSeconds.ts:20-61` owns its release.
  - _Requirements: 1.3_

- [x] 3. Connect Preview my invite to the trailer and Invite stage.
  - Code verified: `src/ui/Hud.tsx:150-155` starts the cinematic; `src/ui/Cinematic.tsx:91-98` lands a finished host
    preview on the Invite stage.
  - _Requirements: 2.1, 2.2_

- [x] 4. Reuse the phone render tier for the same path.
  - Code verified: `src/App.tsx:23-28` sets the phone ceiling; `src/App.tsx:62-66` applies it and disables shadows.
  - _Requirements: 3.1_

- [ ] 5. Walk the flow at 1440×900 and 390×844.
  - Open because no fresh browser screenshots or trailer recording were taken for this cleanup. Check the first frame,
    CTA reachability, clipping, overflow, and the end of the trailer before ticking.
  - _Requirements: 3.2_
