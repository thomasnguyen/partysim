# Implementation plan: shared party record

- [x] 1. Add Convex to the project
  - `npm install convex`, `npx convex dev` once to create `convex/` and the dev deployment
  - `convex/schema.ts` with the `docs` and `seeds` tables and both indexes
  - `.env.local` gets `VITE_CONVEX_URL`; confirm `.env*` is ignored and `.kiro/` is not
  - _Requirements: 1.4, 6.1, 6.2_

- [x] 2. Write the server functions
  - [x] 2.1 `convex/docs.ts`: `list` query ordered by `at`, scoped by party and collection
    - _Requirements: 2.1, 3.2_
  - [x] 2.2 `add`, `update`, `remove` mutations with per-collection validation and idempotent `add`
    - _Requirements: 2.2, 2.4_
  - [x] 2.3 `seedOnce` mutation, transactional, guarded by the `seeds` table
    - _Requirements: 4.1, 4.2_
  - [x] 2.4 Photo upload URL mutation and `storageId` to URL resolution in `list`
    - _Requirements: 6.3_

- [x] 3. Write the client adapter `src/party/convexDb.ts`
  - [x] 3.1 Cache per collection filled by `onUpdate`; `list` is synchronous from the cache
    - _Requirements: 1.1, 2.1_
  - [x] 3.2 Optimistic `add`/`update`/`remove` with rollback on rejection
    - _Requirements: 2.2, 2.4_
  - [x] 3.3 `me`/`setMe`, `pref`/`setPref` and `deviceId` stay on the device
    - _Requirements: 5.1, 5.2_
  - [x] 3.4 Optional `seedOnce` on `PartyDb`; `ensureSeed` uses it when present
    - _Requirements: 4.1, 4.3_

- [x] 4. Pick the adapter at boot in `src/party/db.ts`; hosted only when a URL and a real party id exist
  - _Requirements: 1.2, 1.3, 1.4, 3.4_
  - Deviation: the party id is minted and persisted at `db.ts`'s module load (`src/party/partyId.ts`), not lazily
    when stage 3 first opens. The one `partyDb` singleton binds to an adapter and id at import time and can't
    rebind later, so the id has to exist (or be minted) before that happens; generating it lazily in `inviteLink()`
    would leave the host's own writes on `'local'` while their copied link pointed guests at a different id.

- [x] 5. Party ids in the link
  - Generate a 16-char base64url id when stage 3 opens with no `?p=`; store it with the saved plan
  - `inviteLink()` in `src/ui/Invite.tsx` includes `p=`
  - _Requirements: 3.1, 3.3_
  - Deviation: stored at its own `localStorage` key (`cth.party.id` in `src/local/houseStorage.ts`) rather than
    inside the `HousePlan` JSON, so it never has to pass `isHousePlan`'s validation. `inviteLink()` reads
    `partyDb.partyId` (already resolved per task 4) rather than minting its own.

- [x] 6. Contest photos through storage instead of data URLs on the hosted adapter
  - _Requirements: 6.3_
  - Added `uploadPhoto?` as an optional `PartyDb` member (parallel to `seedOnce`) rather than a bespoke path in
    `Contest.tsx`; the local adapter omits it and keeps data URLs, matching `seedOnce`'s pattern.

- [x] 7. The house and the night travel with the party
  - [x] 7.1 `parties` table and `convex/parties.ts` `get`/`save` (upsert, size cap)
    - _Requirements: 7.1, 7.4_
  - [x] 7.2 `restoreNight(snapshot)` store action: house through the existing plan path, night in one `set`
    - _Requirements: 7.3, 8.1, 8.2_
  - [x] 7.3 `src/state/partySync.ts`: host save debounced at 1 s (hosted, else `localStorage`); boot restore; guest read-only restore
    - _Requirements: 7.1, 7.2, 7.3, 8.1_
    - Deviation: lives in `src/state/`, not `src/party/`. It reads `useToy` and `isGuestBoot` (ui/inviteLink.ts);
      `src/party/**` is lint-restricted from importing `state/*` or `ui/*` (`.oxlintrc.json`, "Domain code: no
      stores, scene or ui"). `party/db.ts` and `party/convexDb.ts` stayed put — they don't need those imports.
  - [ ] 7.4 Check: plan a night on the owner's own house, reload (it's all there), open the guest link in a private window (the same house, events and reaper)
    - _Requirements: 7.3, 8.1_
    - Not done: needs a real two-browser look, see task 8.

- [x] 8. Verify by looking: host and phone side by side, RSVP appears live; record it to `docs/local/evidence/party-live/`
  - `npm run build` passes; one line in `docs/local/status.md`
  - _Requirements: 2.1, 2.2_
  - `npm run build` and `npm run lint` pass. The visual two-browser check is not done (this session has no
    browser), but `convex/parties.ts` was hand-verified against the real dev deployment with
    `npx convex run`: `docs.add` writes and is idempotent on a duplicate `docId`, a malformed body throws and
    rolls back, `docs.seedOnce` seeds once and a second call with different docs is a true no-op, `parties.save`
    then `parties.get` round-trips a snapshot exactly. Test rows live under party ids `smoketest`/`smoketest2`
    on the dev deployment; harmless (no link references them) but worth deleting from the dashboard.
  - Two-browser check done 2026-11-09: guest context B (390×844) opened the hosted invite link, RSVPd Going
    as "Ghost Fern 918" (invented name, fresh device — not a seeded guest). Host context A (1440×900) at
    `/?stage=invite` updated live without a reload: Pulse went from 6 Going / 9 answered → 7 Going / 10
    answered; "Ghost" appeared in the Going list; stage nav badge changed to "7 going". Screenshots:
    `docs/local/evidence/party-live/host-before.png`, `phone-after-rsvp.png`, `host-after.png`.

- [ ]* 9. Hand-check the correctness properties in `design.md` (round trip, isolation, seed once) on the dev deployment
  - _Requirements: 2.4, 3.2, 4.2_
  - Round trip and seed-once hand-checked via `npx convex run` (see task 8). Isolation (two party ids never see
    each other's docs) follows directly from `by_party_collection`/`by_party_doc` always scoping on `partyId`,
    but wasn't separately exercised.

- [ ] 10. Exercise offline rendering and reconnect.
  - Open because this requires a browser with network control and two live clients. Confirm the last known list stays
    visible offline and synchronises after the connection returns.
  - _Requirements: 2.3_
