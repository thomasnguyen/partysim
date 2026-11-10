# Requirements: the guest's name on the trailer

## Introduction

The pitch is a trailer that ends with the guest's name and the date: "PRIYA. SATURDAY THE 31ST. COME ALONE."
Today `buildCards` in `src/trailer/timeline.ts` makes five cards (title, date, events, tag, RSVP) and none of
them carries the guest. The guest page already knows who it is for (`?to=` and `partyDb.me()`), and the
host's stage 3 preview already picks a guest. This spec adds the personal card and makes every card fit any
name, on a 390 px phone and a 1440 px desktop, in the HTML layer and in the recorded MP4 alike.

## Glossary

- **Card:** a timed title in `timeline.ts`, drawn by `src/ui/Cinematic.tsx` (HTML) and `src/trailer/recorder.ts` (canvas).
- **Name card:** the new card that shows the guest's first name.
- **Fits:** every line's measured width at the card's font size is at most 86% of the viewport width (the
  rule `cardLines` already uses), and the card's line block stays inside the letterbox.

## Requirement 1: the name card exists

**User Story:** As a guest, I want to see my own name on the trailer, so that the invite feels made for me.

#### Acceptance Criteria

1. WHEN a guest name is known THE SYSTEM SHALL show a name card, kind `hot`, between the events card and the closing tag, with the text `NAME.` in capitals followed by a second line taken from the date card's day ("SATURDAY THE 31ST.").
2. WHEN no guest name is known THE SYSTEM SHALL CONTINUE TO show the trailer with no name card and the other cards at their current times.
3. WHEN the host previews the invite in stage 3 THE SYSTEM SHALL use the guest the preview is addressed to (`useInvite.to`), and SHALL show the anonymous version when the preview is set to "anyone".
4. WHEN the guest page opens from a link THE SYSTEM SHALL use `partyDb.me()`.
5. THE SYSTEM SHALL keep the trailer length `TRAILER_TOTAL` unchanged; the name card takes time from the backyard beat, not from the ending.

## Requirement 2: any name fits

**User Story:** As a host with guests named "Jo" and "Maximiliano-Alejandro", I want both trailers to look
designed, so that nobody's invite looks broken.

#### Acceptance Criteria

1. WHEN the name is between 1 and 40 characters THE SYSTEM SHALL render it so that every line fits at both 390 px and 1440 px viewport widths.
2. WHEN a single word does not fit at the card's normal font size THE SYSTEM SHALL shrink that card's font size, down to a floor of 60% of normal, before breaking the word.
3. WHEN the word still does not fit at the floor THE SYSTEM SHALL break it with a hyphen at the last position that fits, never clipping and never overflowing the letterbox.
4. WHEN the name contains diacritics, apostrophes, hyphens or non-Latin letters THE SYSTEM SHALL preserve them exactly; capitalisation uses `toLocaleUpperCase()`.
5. WHEN the name contains leading or trailing spaces, or several inner spaces THE SYSTEM SHALL trim and collapse them before measuring.
6. THE SYSTEM SHALL CONTINUE TO fit the date, events and tag cards by the same rule, so a long event label never overflows either.

## Requirement 3: the export matches the screen

**User Story:** As a host, I want the downloaded MP4 to show the same name card as the screen, so that what
I send is what I saw.

#### Acceptance Criteria

1. WHEN the trailer is recorded THE SYSTEM SHALL draw the name card with the same lines, font size and timing the HTML layer used, through the shared functions in `timeline.ts`.
2. WHEN the font size was shrunk for fit THE SYSTEM SHALL shrink it identically in the recorder.

## Requirement 4: dread, not threat

#### Acceptance Criteria

1. THE SYSTEM SHALL use closing copy from a fixed list of invented lines ("Come alone.", "Your place. After dark.") and SHALL NOT generate free text from the name.
2. THE SYSTEM SHALL NOT show the street address on any card.
