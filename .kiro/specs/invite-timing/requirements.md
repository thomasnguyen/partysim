# Requirements: invite timing

## Introduction

The next Halloween party is the first real test of the invite. Today the party record keeps a guest's answer
(`replies`), but not when the guest first opened their link, and not whether they changed their mind. The host
cannot tell afterwards whether the invite worked: who opened it, who answered, how quickly, and what they did
once they were in (potluck claims, poll votes, wall posts).

This spec records two moments per guest (first open, first answer) and one flag (changed their answer), and adds a
short "the invite" summary to stage 3 that is computed from the party record and nothing else. It works on both
adapters (`src/party/convexDb.ts` and the local one in `src/party/db.ts`), and records written before this spec
still load.

## Glossary

- **Open:** a guest's first load of their own invite page (`?invite=1`) on any device, recorded once per guest per device.
- **Answer:** the guest's reply doc (`replies`, one per guest): Going, Maybe or Can't. Its `at` is the first answer.
- **Change:** a later tap that sets a different answer from the one stored.
- **Real doc:** a doc written by a person using the party, not by the demo seed (`ensureSeed`) and not by the host.
- **Summary:** the figures in "the invite" card, computed by one pure function from the party record's docs.
- **Guest key:** a guest's first name, lower-cased and trimmed, as `whoKey` in `src/ui/guestKit.tsx` computes it. Two docs by "Mabel" and "mabel Hollow" are one guest.

## Requirement 1: the first open is recorded

**User Story:** As a host, I want to know which guests opened their invite and when, so that I can tell an invite
nobody saw from an invite nobody answered.

#### Acceptance Criteria

1. WHEN a guest's invite page loads and the guest's name is known THE SYSTEM SHALL add one `opens` doc for that guest, with the load time as its `at`.
2. WHEN the same guest loads the page again on the same device THE SYSTEM SHALL NOT add another `opens` doc.
3. WHEN the page loads with no name and the guest types their name afterwards THE SYSTEM SHALL record the open once, with the time the page first loaded as its `at`.
4. WHEN the same guest opens the link on a second device THE SYSTEM SHALL accept a second `opens` doc, and the summary SHALL use the earliest `at` for that guest.
5. THE SYSTEM SHALL NOT record an open from the host's stage 3 phone frame, the host's views, the trailer, the movie poster or the setup sheet.
6. WHEN the hosted backend is unreachable THE SYSTEM SHALL CONTINUE TO show the invite page, and the open is written when the connection returns, with its original `at`.

## Requirement 2: the first answer and any change are recorded

**User Story:** As a host, I want to see how fast guests answer and who changed their mind, so that I know how
firm the head count is.

#### Acceptance Criteria

1. WHEN a guest answers for the first time THE SYSTEM SHALL create their reply doc, whose `at` is the first-answer time.
2. WHEN a guest taps a different answer from the one stored THE SYSTEM SHALL update the reply's answer, add one to its `changes` field and set its `changedAt` to now, and SHALL NOT alter the reply's `at`.
3. WHEN a guest taps the answer already stored THE SYSTEM SHALL CONTINUE TO leave the reply doc unchanged.
4. THE SYSTEM SHALL NOT count a guest's first answer as a change.
5. WHEN a reply doc has no `changes` field THE SYSTEM SHALL read it as zero changes.

## Requirement 3: the summary is computed from the record

**User Story:** As a host, I want a short account of how the invite did, so that I can judge it and plan the next one.

#### Acceptance Criteria

1. THE SYSTEM SHALL report how many guests opened their invite, counting each guest once, and out of how many names on the host's guest list when the list is not empty.
2. THE SYSTEM SHALL report how many guests answered and how many of those said Going, Maybe and Can't, counting each guest once.
3. THE SYSTEM SHALL report how many answered guests changed their answer at least once.
4. THE SYSTEM SHALL report the median time from a guest's first open to their first answer, over the guests who have both, and the number of guests it is over.
5. WHEN no guest has both an open and an answer THE SYSTEM SHALL show the median as "not recorded" rather than as zero.
6. THE SYSTEM SHALL report the potluck slots claimed by a guest, the poll votes cast (contest votes excluded) and the wall posts written by guests.
7. THE SYSTEM SHALL exclude every seed doc and every doc written by the host from all figures.
8. WHEN the party record has no real doc THE SYSTEM SHALL show no summary.
9. WHILE the host has stage 3 open THE SYSTEM SHALL update the summary when a doc arrives, without a reload.

## Requirement 4: where and how it shows

**User Story:** As a host, I want the numbers beside the replies I already read, in the same plain style, so that
nothing looks like an analytics dashboard.

#### Acceptance Criteria

1. THE SYSTEM SHALL show the summary in stage 3, below the Replies panel (`Pulse`), as one card.
2. WHEN the party's date is today or later THE SYSTEM SHALL head the card "The invite, so far", and from the day after THE SYSTEM SHALL head it "The invite".
3. THE SYSTEM SHALL write each figure as a caption in a sentence, not as a large number.
4. THE SYSTEM SHALL say, in one line, that times come from the guests' own phones and are approximate.
5. THE SYSTEM SHALL NOT add an orange fill, a chart, a modal or a new page.
6. THE SYSTEM SHALL give the card and each line a `data-testid` so a screenshot run can find them.

## Requirement 5: old records and both adapters

**User Story:** As a host with a party already underway, I want nothing to break when I update, so that replies
from before still show.

#### Acceptance Criteria

1. WHEN a record has replies with no `changes`, no `changedAt` and no `opens` docs THE SYSTEM SHALL load it and show the summary with opens "not recorded" and the answers counted.
2. WHEN a guest has an answer but no `opens` doc THE SYSTEM SHALL count them as answered, SHALL NOT count them as opened, and SHALL leave them out of the median.
3. WHEN the app runs with no `VITE_CONVEX_URL` THE SYSTEM SHALL record and summarise through the local adapter with the same results as the hosted one.
4. THE SYSTEM SHALL CONTINUE TO expose `PartyDb` with the same methods; only the `Collection` name list gains `opens`.
5. THE SYSTEM SHALL validate `opens` docs and the new reply fields in `convex/docs.ts`, and SHALL CONTINUE TO accept every doc the older validator accepted.
6. THE SYSTEM SHALL mark every doc the demo seed writes with `seed: true`, on both adapters, so the summary can leave them out.

## Requirement 6: no personal data beyond the guest's name

**User Story:** As a guest, I want my invite to tell the host only what I would tell them myself, so that opening
a link is not a thing I have to think about.

#### Acceptance Criteria

1. THE SYSTEM SHALL store in an `opens` doc only the guest's name, the party id and a time.
2. THE SYSTEM SHALL NOT store or send an IP address, user agent, screen size, location, referrer, device id or any other fingerprint with an open.
3. THE SYSTEM SHALL record nothing about a guest's activity on any page but their own invite page.
4. THE SYSTEM SHALL record no scroll, tap, dwell or trailer-watch measure.
5. THE SYSTEM SHALL send nothing to any service other than the party record's own backend.
6. THE SYSTEM SHALL describe, in one line on the guest page's foot, that the host sees when the link was opened.
