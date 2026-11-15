# Implementation plan: the guest's name on the trailer

- [x] 1. `CardSource.to` and the name card in `buildCards`, with the events card shortened only when a name exists
  - `first()` and `dayLine()` helpers beside `dateLine`; uppercase with `toLocaleUpperCase()`
  - Seen 2026-11-10: "MABEL. / SATURDAY, OCTOBER 31." on the guest page trailer at 1440x900 (`docs/local/evidence/name-card/mabel-1440.png`)
  - _Requirements: 1.1, 1.2, 1.5, 4.1, 4.2_

- [ ] 2. `fitCard(card, vw)` in `timeline.ts`
  - [x] 2.1 Normalise whitespace, keep the existing whole / ` · ` / balanced-wrap passes
    - Seen 2026-11-10: a 14-letter name wraps to three lines at 390x844. Fixed then: the word wrap left the ` · ` separator at a line's start ("· SATURDAY,"); `fitCard` now drops a separator at a line's edge (`long-390.png` before, `long-390-fixed.png` after)
    - _Requirements: 2.5, 2.6_
  - [ ] 2.2 Shrink `px` in 4% steps to a 60% floor when a line still does not fit
    - Code present; not yet exercised by a name that needed the shrink
    - _Requirements: 2.2_
  - [ ] 2.3 Hyphenate an unfittable word at the floor; never return an overflowing line
    - Code present; not yet exercised by a name that needed hyphenation
    - _Requirements: 2.3, 2.4_
  - [x] 2.4 `cardLines` delegates to `fitCard`
    - _Requirements: 2.1_

- [x] 3. Apply `fitCard`'s `px` in `src/ui/Cinematic.tsx` (inline font size per card) and in `src/trailer/recorder.ts` (replacing the direct `cardFontPx` call; keep the hot-card ratio)
  - Seen in both: on screen, and in the host's saved trailer MP4 (1280x720, 22.0 s) at 14.6 s, with the fictional invitee and date card fully visible (`docs/local/evidence/name-card/export-14.6.png`, `docs/local/evidence/name-card/export.mp4`).
  - _Requirements: 3.1, 3.2_

- [ ] 4. Feed the name: `useInvite.to` in stage 3, `partyDb.me()` on the guest page, read once per take
  - Seen: the guest page's `?to=` name, and the host's fallback to the first guest name in the MP4. Stage 3's addressee picker not filmed
  - _Requirements: 1.3, 1.4_

- [x] 5. Verify by looking: the three names at 390 and 1440, plus one export frame beside the screen; stills to `docs/local/evidence/trailer/name-card/`
  - `npm run build` passes; one line in `docs/local/status.md`; a decision line in `.design/decisions.md`
  - _Requirements: 1.1, 2.1, 3.1_
  - Verified 2026-11-11: three names (Jo, Priya, Maximiliano-Alejandro Fernández de la Cruz) captured at 1440x900 and 390x844 in `docs/local/evidence/tc-verify/`. Name cards show at 14s trailer time with correct text. `npm run check` clean.

- [ ]* 6. Check the fit property from `design.md` with representative short, long and accented fictitious names at 390 and 1440. Record the widest line and any failure in local evidence.
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
