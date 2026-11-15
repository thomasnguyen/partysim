# Implementation plan: invite timing

Work in a lane (`npm run lane -- invite-timing`). Commit after each task with one plain sentence about what changed
for the viewer. Never commit images: evidence goes in `docs/local/evidence/invite-timing/`. No unit tests; each
task ends with `npm run check`, and the last ones are checked by looking.

- [x] 1. The shapes and the seed flag
  - `Collection` in `src/party/db.ts` gains `'opens'`; its header comment lists it
  - `src/party/seed.ts`: `OpenDoc`, and `changes?` and `changedAt?` on `ReplyDoc`
  - `buildSeedDocs` and `buildContestSeedDocs` (`src/party/contest.ts`) put `seed: true` on every doc body
  - `npm run check` passes; `npm run unused` reports nothing new
  - _Requirements: 5.4, 5.6_

- [x] 2. The backend accepts them
  - [x] 2.1 `convex/docs.ts`: `'opens'` in `COLLECTIONS`; `assertValidBody` accepts an `opens` body
    - read `convex/_generated/ai/guidelines.md` first; no new function, every function keeps its validators
    - _Requirements: 5.5_
  - [x] 2.2 `convex/docs.ts`: the `replies` case checks `changes` (number) and `changedAt` (string) when present
    - a reply with neither still passes
    - _Requirements: 5.5, 5.1_
  - [x] 2.3 Push to the dev deployment (`npm run convex`); the production push waits for the owner
    - _Requirements: 5.5_

- [x] 3. Record the first open
  - [x] 3.1 New file src/party/opens.ts: `recordOpen(name, firstLoadAt)` with the pref guard, wrapped so it never throws into the page
    - the doc holds only `by` and `at`
    - _Requirements: 1.1, 1.2, 1.6, 6.1, 6.2_
  - [x] 3.2 `GuestCard` (under `live && isGuestBoot()`) in `src/ui/Invite.tsx` calls it from an effect, once per mount, only when `isGuestBoot()` is true; a name typed late fires it with the original load time
    - the stage 3 phone frame (`GuestCard` alone) records nothing
    - _Requirements: 1.3, 1.5, 6.3, 6.4, 6.5_
  - [x] 3.3 A second device adds its own doc; check the summary will take the earliest
    - _Requirements: 1.4_

- [x] 4. Record a change of mind
  - `useReply` in `src/ui/Invite.tsx`: a different answer sends `changes + 1` and `changedAt`; the same answer writes nothing new (unless the look changed); `at` is never sent
  - A first answer adds the reply with no `changes`
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_

- [x] 5. The summary function
  - New file src/party/inviteStats.ts: `inviteSummary` and `formatSpan`, pure, rules 1 to 8 of the design
  - Check by hand against the fixture table in `design.md`
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 5.2_

- [x] 6. The card in stage 3
  - [x] 6.1 New files src/ui/InviteNumbers.tsx and src/ui/invitenumbers.css; reads the seven collections with `useCollection` and the guest list from the store
    - _Requirements: 3.9, 4.3, 4.5, 4.6_
  - [x] 6.2 Render it under `<Pulse />` in `src/ui/Invite.tsx`; heading "The invite, so far" or "The invite" by the party's date; the approximate-times line
    - _Requirements: 4.1, 4.2, 4.4_
  - [x] 6.3 The guest page's foot line gains "The host can see when you open this."
    - _Requirements: 6.6_
  - [x] 6.4 Screenshots at 1440x900 (`/?stage=invite`) and 390x844 (the guest page foot); open each and check nothing clips and nothing is orange-filled
    - _Requirements: 4.3, 4.5_

- [ ] 7. Check by looking: old records, local and hosted
  - [x] 7.1 Local, `p=local`: type the fixture from `design.md` into the console, read the card against the expected line; clear the demo guests first
    - _Requirements: 5.3, 3.7_
  - [x] 7.2 An old-shaped record (replies only): the card says "not recorded" for the median and counts the answers
    - _Requirements: 5.1, 5.2_
  - [x] 7.3 Dev deployment, two browsers: open the guest link on the phone width, tap Going then Maybe; the laptop's card changes without a reload
    - Verified headless: Playwright, party `kiro-p3-test-*`; the card appeared on open and read "1 answered: 1 going", then "1 maybe. 1 changed their answer." with no reload. `docs/local/evidence/invite-timing/hosted-two-browser.json` and the two screenshots.
    - _Requirements: 1.1, 2.2, 3.9_
  - [x] 7.4 Console: `partyDb.list('opens')` shows only `id`, `at`, `by`; the network tab shows no request to any other host
    - Verified headless (evidence file opens-check, under docs/local/evidence/invite-timing): the open doc has only `id`, `at`, `by`; requests went to localhost and the app's own Convex host only. A scripted browser, not the devtools network tab.
    - _Requirements: 6.1, 6.2, 6.5_
  - [x] 7.5 Log the result and one honest miss in `docs/local/status.md`; roadmap row to `in review`, never `done`
    - _Requirements: 3.8_
