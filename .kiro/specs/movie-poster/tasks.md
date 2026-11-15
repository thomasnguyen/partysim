# Tasks: the movie poster

Work only in this worktree on the movie-poster lane. Commit after each task. Each task ends with `npm run check`
passing with zero warnings. Evidence goes under `docs/local/evidence/movie-poster/` and is never committed.

- [x] 1. Move the title-card text and grain helpers out of the recorder without changing their output
  - Create `src/trailer/paint.ts` with `grainTile`, `drawVignette`, `drawCardLine`, `drawPlate` and `fitLine`.
  - Move the code from src/trailer/recorder.ts (:30-50, :98-119, :182-197, :221-242) into it unchanged.
  - Point `recorder.ts` at the helpers. Its numbers and call order stay the same.
  - Check: `npm run check` passes. Export one short trailer before and after the move with grain off, and compare the frames.
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 2. Confirm the trailer export still works
  - Press "Save trailer" in the running app and confirm an MP4 downloads and plays.
  - Save the result note under `docs/local/evidence/movie-poster/trailer-check.md`.
  - _Requirements: 8.2, 10.1_

- [x] 3. Compose the sky, the moon and the house band in a 1080x1920 canvas
  - Create `src/trailer/poster.ts` with `composePoster` for the background, moon, glow, fade and house band.
  - Use `--sky-late` to `--plum-deep` for the gradient, `--moon` for the disc (about 620 px), and a cover fit for the night still.
  - Check: a canvas of exactly 1080x1920 comes out, with no text yet. Save it and look at it at full size.
  - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.4, 3.6_

- [x] 4. Draw the name, the title and the date with shrink-to-fit
  - Draw the addressee's first name in `hot` as top billing, the title "Coming to your house." in `big`, and the date in `last`.
  - Use `fitLine` so each line stays within 86% of the width. Wait for `document.fonts.load` before drawing.
  - Draw no name line when the addressee is "Anyone".
  - Check: a named guest and "Anyone", both saved and looked at at full size.
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7, 4.8_

- [x] 5. Draw the credits block in two columns
  - Read `tonightOf(party.events)`, format each time with `formatClock`, and take each label from `EVENT_PRESETS`.
  - Lay out time and label in two columns at 40 px or more. Add "and N more" when the list does not fit.
  - Show "Nothing on the timeline yet" when there are no events. Show no simulation numbers.
  - Check: a party with six events and a party with no events, both looked at at full size.
  - _Requirements: 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_

- [x] 6. Add the vignette and grain as the last layer, and keep the poster still
  - Apply `drawVignette` and the `grainTile` pattern over the whole sheet. Keep the poster free of timers and frame loops.
  - Check: the poster looks like the trailer's dread palette and has no motion.
  - _Requirements: 3.5, 7.1, 7.2, 7.3_

- [x] 7. Add the "Save poster" button in stage 3
  - Add `data-testid="save-poster"` as a glass pill in `Invite.tsx` next to the copy CTA, using the `.trailer-export` styling and a `Save` or `Camera` icon.
  - Keep "Copy invite link" as the only orange fill on stage 3.
  - Check: a screenshot of stage 3 at 1440x900 shows the pill, and "Copy invite link" is still the only orange fill.
  - _Requirements: 1.1, 1.2, 1.3_

- [x] 8. Grab the night still at click time and download the PNG
  - On press, read the canvas at full resolution, compose the poster, call `toBlob(cb, 'image/png')`, and download it with the recorder's download pattern.
  - Name the file `coming-to-your-house-poster-<first name lowercase>.png`, or `coming-to-your-house-poster.png` for "Anyone".
  - Show "No scene to save" when there is no canvas, and "Could not save" when `toBlob` returns null.
  - Check: the button shows its states and the file name is right.
  - _Requirements: 1.4, 1.5, 1.6, 1.7, 9.3_

- [x] 9. Save a real poster and check its size and look at it
  - Checked by the lead 2026-11-10: the PNG is 1080x1920 (`sips`); name in hot orange, glowing moon, title, house band, date and two-column credits all legible (`docs/local/evidence/movie-poster/poster-2.png`); the first version was muddy and overlapped, fixed in the second Kiro pass
  - Run the app, open stage 3, press "Save poster" with `node docs/local/evidence/fleet/look.mjs --lane . --port <PORT> --path '/?stage=invite' --click '[data-testid="save-poster"]'`, and save the PNG under `docs/local/evidence/movie-poster/`.
  - Read the PNG header and confirm the size is 1080x1920.
  - Look at the PNG at full size and scaled to 390 px wide. Write one line on what each shows and what is legible.
  - _Requirements: 2.1, 6.1, 6.2, 6.3, 10.3, 10.4_

- [x] 10. Check a 14-letter guest name on the poster
  - Checked by the lead: "MAXIMILIANROSE" shrinks to fit; at 390 px wide every line is readable (`poster-long-390.png`)
  - Use the invented name "BARTHOLOMEWKIN" (14 letters) as the addressee in the running app, save the poster, and look at it at full size and at 390 px.
  - Confirm the name stays on one line within 86% of the width, and that no name is cut at the sheet edge.
  - _Requirements: 4.7, 4.8, 6.1, 9.2_

- [x] 11. Checkpoint: the build, the lint, the unused check, the trailer and the poster
  - Checked by the lead: `npm run check` clean; Save trailer still exports a 22.0 s MP4 whose name card matches the pre-refactor export (`trailer-before-after-14.6.png`)
  - Run `npm run check` and confirm zero warnings.
  - Run `npm run unused` and confirm nothing new is reported.
  - Confirm "Save trailer" still downloads an MP4 (as in task 2).
  - Write `docs/local/evidence/movie-poster/REPORT.md`: what the viewer sees now, the `npm run check` result, the commits, the screenshots that prove each acceptance criterion with one line on what each shows, and what was not verified.
  - _Requirements: 10.1, 10.2, 10.5, 8.2_

- [ ] 12. Recheck the unused layout and export failure paths.
  - Open because these paths need a fresh running-app save. Confirm the poster handles a missing canvas and a failed
    blob without downloading, then inspect the matching feedback.
  - _Requirements: 3.7, 9.1_
