# Implementation plan: the guest's name on the trailer

- [ ] 1. `CardSource.to` and the name card in `buildCards`, with the events card shortened only when a name exists
  - `first()` and `dayLine()` helpers beside `dateLine`; uppercase with `toLocaleUpperCase()`
  - _Requirements: 1.1, 1.2, 1.5, 4.1, 4.2_

- [ ] 2. `fitCard(card, vw)` in `timeline.ts`
  - [ ] 2.1 Normalise whitespace, keep the existing whole / ` · ` / balanced-wrap passes
    - _Requirements: 2.5, 2.6_
  - [ ] 2.2 Shrink `px` in 4% steps to a 60% floor when a line still does not fit
    - _Requirements: 2.2_
  - [ ] 2.3 Hyphenate an unfittable word at the floor; never return an overflowing line
    - _Requirements: 2.3, 2.4_
  - [ ] 2.4 `cardLines` delegates to `fitCard`
    - _Requirements: 2.1_

- [ ] 3. Apply `fitCard`'s `px` in `src/ui/Cinematic.tsx` (inline font size per card) and in `src/trailer/recorder.ts` (replacing the direct `cardFontPx` call; keep the hot-card ratio)
  - _Requirements: 3.1, 3.2_

- [ ] 4. Feed the name: `useInvite.to` in stage 3, `partyDb.me()` on the guest page, read once per take
  - _Requirements: 1.3, 1.4_

- [ ] 5. Verify by looking: the three names at 390 and 1440, plus one export frame beside the screen; stills to `docs/local/evidence/trailer/name-card/`
  - `npm run build` passes; one line in `docs/local/status.md`; a decision line in `.design/decisions.md`
  - _Requirements: 1.1, 2.1, 3.1_

- [ ]* 6. `scripts/fit-check.mjs`: the fit property from `design.md` over a few hundred generated names at 390 and 1440 in a headless page; prints failures with the name and the widest line
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
