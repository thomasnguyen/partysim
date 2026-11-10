# Requirements: the movie poster

## Introduction

In stage 3 (The invite) the host can save a one-sheet poster for the guest they are previewing: a 1080x1920 PNG
in the style of a horror film poster. It shows the host's real house under a huge pale moon, the guest's first
name as top billing, the title "Coming to your house.", the party date and a credits block listing the night's
events with their times. The poster is for sharing in group chats and as a cover image. It reuses the trailer's
title-card type and grain so it reads as part of the same film.

The poster is a picture, not a record. It draws no real person's face or photo and no address.

## Glossary

- **Poster**: the 1080x1920 PNG one-sheet this feature produces.
- **Save poster**: the secondary button in stage 3 (`data-testid="save-poster"`) that composes and downloads the poster.
- **Night still**: the live 3D canvas (`[data-canvas-root] canvas`) read at full resolution at the moment of the click.
- **Addressee**: the guest picked in stage 3, from `useAddressee()` (src/ui/inviteLink.ts). An empty name means "Anyone".
- **Credits block**: the list of tonight's public events, each with a clock time and a label, from `tonightOf(events)`.
- **Title-card type**: the fonts, weights, tracking, colours and shadow passes the trailer's cards use (src/trailer/timeline.ts, src/trailer/recorder.ts).
- **Cover fit**: scaling the source canvas to fill a target box and cropping the overflow, as `object-fit: cover`.
- **Fold**: the faded join where the house band meets the sky.
- **Illustrative**: the simulation's numbers are not predictions. The poster shows no simulation numbers.

## Requirements

### Requirement 1: Save the poster from stage 3

**User Story:** As a host, I want to save a poster for the guest I am previewing, so that I can share it in a group chat.

#### Acceptance Criteria

1. WHEN stage 3 (The invite) is shown, THE Hauntplan app SHALL show a "Save poster" button with `data-testid="save-poster"`.
2. THE Hauntplan app SHALL style "Save poster" as a glass pill with the `.trailer-export` treatment, and SHALL NOT style it as an orange fill.
3. THE "Copy invite link" control (`data-testid="invite-copy"`) SHALL remain the only saturated orange fill on stage 3.
4. WHEN the host presses "Save poster", THE Hauntplan app SHALL grab the night still at the moment of the press, at the canvas's full drawing-buffer resolution, and SHALL NOT use the 900 px JPEG kept in `useInvite.poster`.
5. WHEN the poster has been composed, THE Hauntplan app SHALL download it as a PNG file named `coming-to-your-house-poster-<first name in lowercase>.png`, or `coming-to-your-house-poster.png` when the addressee is "Anyone".
6. WHEN the poster download starts, THE Hauntplan app SHALL revoke its object URL after the download is triggered.
7. IF no 3D canvas is present, THEN THE Hauntplan app SHALL show a short message on the button and SHALL NOT download a file.

### Requirement 2: Poster size and format

**User Story:** As a host, I want the poster to fit a phone's full-height screen, so that it looks right in a chat app.

#### Acceptance Criteria

1. THE Hauntplan app SHALL produce a PNG whose pixel size is exactly 1080 by 1920.
2. THE Hauntplan app SHALL compose the poster on a canvas of 1080 by 1920 pixels and SHALL encode it with `canvas.toBlob` as `image/png`.
3. THE Hauntplan app SHALL NOT draw the poster at a size that depends on the window size, the device pixel ratio or the canvas size.

### Requirement 3: Composition

**User Story:** As a host, I want the poster to look like a horror film one-sheet, so that the guest recognises the trailer's style.

#### Acceptance Criteria

1. THE poster SHALL fill its background with a vertical sky gradient from `--sky-late` at the top to `--plum-deep` at the bottom.
2. THE poster SHALL draw a pale moon disc in `--moon` (#cfbaff), about 620 px across, centred in the upper half, with a soft radial glow around it.
3. THE poster SHALL draw the host's house in a band in the lower-middle of the sheet, cover-cropped from the night still to about 1080 by 760 px.
4. THE poster SHALL fade the top edge of the house band into the sky over a fold, so that no hard edge shows.
5. THE poster SHALL apply the trailer's vignette and film grain over the whole sheet as the last layer.
6. THE poster SHALL NOT draw any photograph, portrait or generated face.
7. THE poster SHALL NOT draw any street address, postcode, phone number or e-mail address.

### Requirement 4: Text on the poster

**User Story:** As a guest, I want my name and the title to be the first things I read, so that the poster feels addressed to me.

#### Acceptance Criteria

1. WHEN the addressee has a name, THE poster SHALL draw the guest's first name in uppercase in the `hot` card style, very large, as top billing near the top of the sheet.
2. WHEN the addressee is "Anyone", THE poster SHALL NOT draw a name line.
3. THE poster SHALL draw the title "Coming to your house." in the `big` card style below the name, or in the top area when there is no name line.
4. THE poster SHALL draw the party date from `dateLine(date, startMin)` in the `last` card style, near the bottom of the sheet above the credits.
5. THE poster SHALL take the date and start time from `useToy.getState().party` and SHALL NOT take them from any other source.
6. THE poster SHALL use the Nunito font loaded for the trailer (`CARD_FONT`), and SHALL wait for the weights it uses to load before it draws text.
7. WHEN a text line is wider than 86% of the sheet width, THE poster SHALL reduce its font size until it fits, and SHALL wrap it onto a second line only when it cannot fit at the smallest allowed size.
8. THE poster SHALL keep a name of up to 14 letters on one line at the top billing size.

### Requirement 5: Credits block

**User Story:** As a guest, I want to see what the night holds on the poster, so that I know what to expect.

#### Acceptance Criteria

1. THE poster SHALL list the events from `tonightOf(party.events)`, in start-time order, one row per event.
2. EACH row SHALL show the clock time from `formatClock(startMin + event.at)` and the event's label from `EVENT_PRESETS`.
3. THE credits block SHALL lay the rows out in two columns, like film credits, with the time on one side and the label on the other.
4. THE credits block SHALL use a font size of at least 40 px on the 1080-wide sheet, so that it stays legible at 390 px wide.
5. IF there are more events than fit in the block, THEN THE poster SHALL show the first events that fit and a final row reading "and N more".
6. THE credits block SHALL NOT show any simulation number, guest count or score.

### Requirement 6: Legibility at phone size

**User Story:** As a host, I want the poster to read when it is scaled down to a phone, so that the guest can read it in a chat thread.

#### Acceptance Criteria

1. WHEN the poster is shown at 390 px wide, THE name, the title and the date SHALL be legible without zooming.
2. WHEN the poster is shown at 390 px wide, THE credits block's text SHALL be legible without zooming.
3. THE poster SHALL keep the name, the title, the date and the credits clear of the top and bottom 80 px of the sheet, so that the chat app's crop does not cut them.

### Requirement 7: Scary, not graphic

**User Story:** As a host, I want the poster to be scary without showing gore, because invites reach people who did not ask for them.

#### Acceptance Criteria

1. THE poster SHALL use only the existing dread palette and the trailer's type and grain.
2. THE poster SHALL NOT draw blood, wounds or any gory imagery.
3. THE poster SHALL be a static picture with no motion, and it SHALL NOT depend on `useToy.reducedMotion` to be correct.

### Requirement 8: The trailer export is unchanged

**User Story:** As a host, I want "Save trailer" to keep working exactly as before, so that the poster does not break the film.

#### Acceptance Criteria

1. WHEN the title-card text and grain helpers are moved out of `src/trailer/recorder.ts`, THE trailer export SHALL produce the same drawing commands and the same output as before the move.
2. WHEN the host presses "Save trailer", THE Hauntplan app SHALL record and download the MP4 as it did before this feature.
3. THE poster feature SHALL NOT change the trailer's timeline, cards, timing or audio.

### Requirement 9: Privacy and invented content

**User Story:** As the owner of the real house, I want the poster to show my house but not my address or anyone's face, so that I can share it safely.

#### Acceptance Criteria

1. THE poster SHALL draw only the 3D scene's pixels and the text listed in Requirements 3 to 5.
2. THE poster SHALL NOT read or write any real person's name, address or photo in code, mocks or seeds. Test names are invented.
3. THE poster's file name SHALL contain only the addressee's first name, lowercased, with non-letter characters removed.

### Requirement 10: Verification

**User Story:** As the lane owner, I want evidence that the poster meets the acceptance line, so that the roadmap row can move to review.

#### Acceptance Criteria

1. THE work SHALL pass `npm run check` with zero warnings.
2. THE work SHALL pass `npm run unused` with no new report.
3. THE work SHALL save a real poster PNG and confirm its size is 1080x1920.
4. THE work SHALL look at the poster at full size and at 390 px wide, and SHALL record what is and is not legible in the report.
5. THE work SHALL save evidence only under `docs/local/evidence/movie-poster/`.
