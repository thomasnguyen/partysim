# Tasks: phone render tier

- [x] 1. Set a bounded tier at Canvas boot.
  - Code verified: `src/App.tsx:23-28` derives `PHONE_TIER` from the shared query and selects 1.5 or 2 as the ceiling;
    `src/App.tsx:62-66` sends that ceiling to the Canvas and disables shadows for the phone tier.
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 2. Keep adaptive resolution inside the selected tier.
  - Code verified: `src/App.tsx:40-56` clamps each DPR change between `DPR_MIN` and `DPR_MAX`; `src/App.tsx:43-45`
    stops changes during a cinematic take.
  - _Requirements: 2.1, 2.2_

- [ ] 3. Capture a current phone-tier probe and still.
  - Open because no fresh 390×844 measurement was run for this cleanup. Record it as emulated if it uses headless
    Chrome; do not infer numbers from the tier settings.
  - _Requirements: 3.1, 3.2_
