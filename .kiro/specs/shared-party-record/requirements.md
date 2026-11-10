# Requirements: shared party record

## Introduction

Today the party record (`src/party/db.ts`) is `localStorage` on whichever device opened the page. A guest's
RSVP, potluck claim, poll vote, contest entry or wall post is visible only on that device (and other tabs of
the same browser). The invite link cannot do its job for a stranger until replies reach the host's screen.
This spec replaces the storage behind the existing `PartyDb` contract with a hosted backend, keeping the
contract, the seed and every feature above it unchanged.

Backend: Convex (chosen in `docs/SPEC.md` for live updates, file storage and background jobs). The
deployment URL is public-safe and read from `VITE_CONVEX_URL`; no secret enters client code.

## Glossary

- **Party record:** one party's six collections: `replies`, `comments`, `potluck`, `polls`, `contest`, `votes`.
- **Party id:** the `?p=` value in an invite link; `local` when absent.
- **Doc:** `{ id, at, by, ...fields }` as typed in `src/party/db.ts`.
- **Adapter:** an object implementing `PartyDb`.

## Requirement 1: the contract does not move

**User Story:** As a builder of any guest-side feature, I want `partyDb` and `useCollection` to keep their
signatures, so that no component above the adapter changes when storage changes.

#### Acceptance Criteria

1. THE SYSTEM SHALL keep the `PartyDb` interface (`list`, `add`, `update`, `remove`, `subscribe`, `me`, `setMe`, `pref`, `setPref`, `deviceId`, `partyId`) unchanged.
2. WHEN the app boots THE SYSTEM SHALL export one `partyDb` instance and one `useCollection` hook from `src/party/db.ts`, as today.
3. WHEN `VITE_CONVEX_URL` is unset THE SYSTEM SHALL CONTINUE TO use the local adapter with no network calls, so `npm run dev` with no backend works exactly as before.
4. WHEN `VITE_CONVEX_URL` is set THE SYSTEM SHALL use the Convex adapter for every collection.

## Requirement 2: a reply reaches the host

**User Story:** As a host, I want to see a guest's RSVP appear on my screen within seconds of them tapping
it on their phone, so that the invite link is real and the Replies panel is live.

#### Acceptance Criteria

1. WHEN a guest adds a doc on device A THE SYSTEM SHALL show that doc in `useCollection` on device B for the same party id within 3 seconds, without a reload.
2. WHEN a doc is updated or removed on one device THE SYSTEM SHALL reflect the change on every other device for that party id within 3 seconds.
3. WHILE the device is offline THE SYSTEM SHALL keep rendering the last known list and SHALL retry when the connection returns.
4. WHEN two devices add docs at the same moment THE SYSTEM SHALL keep both; `id` values never collide.

## Requirement 3: parties are separate and unguessable

**User Story:** As a host, I want my party's replies to be reachable only through my link, so that a
stranger cannot browse other people's parties.

#### Acceptance Criteria

1. WHEN a party id is created THE SYSTEM SHALL generate it from at least 72 bits of randomness, URL-safe, and put it in the invite link as `?p=`.
2. WHEN a request names a party id THE SYSTEM SHALL return only docs with that exact party id.
3. THE SYSTEM SHALL NOT expose a query that lists party ids.
4. WHEN `?p=` is absent THE SYSTEM SHALL CONTINUE TO use the party id `local` on the local adapter only, never on the hosted one.

## Requirement 4: the demo never looks empty

**User Story:** As a host opening a brand-new party, I want the invented seed guests to be there, so that the
guest page and the Replies panel have life before anyone real replies.

#### Acceptance Criteria

1. WHEN a hosted party is opened for the first time THE SYSTEM SHALL write the seed from `src/party/seed.ts` once, and only once, for that party id.
2. WHEN the seed has already been written THE SYSTEM SHALL CONTINUE TO leave the collections alone.
3. THE SYSTEM SHALL use only names from `INVENTED_NAMES` in seeded docs.

## Requirement 5: who I am

**User Story:** As a guest, I want the page to remember my name on my phone, so that I do not retype it for
each reply.

#### Acceptance Criteria

1. WHEN `?to=` is in the link THE SYSTEM SHALL CONTINUE TO treat that as `me()`.
2. WHEN a guest types a name THE SYSTEM SHALL store it on the device only (`localStorage`), never on the server as a separate record.

## Requirement 6: nothing private leaks

#### Acceptance Criteria

1. THE SYSTEM SHALL read the deployment URL from `import.meta.env.VITE_CONVEX_URL` only.
2. THE SYSTEM SHALL keep the Convex deploy key out of the repo; it lives in `.env.local` and the hosting provider's settings.
3. THE SYSTEM SHALL store contest photos as Convex file storage references, never as data URLs in a doc, and SHALL cap uploads at 640 px square JPEG as the client already produces.

## Requirement 7: the guest sees the host's house

**User Story:** As a guest opening the invite on my own phone, I want to see the host's house and night, so
that the trailer is set in their real home and not in a sample.

Today the plan, the events, the decor and the reaper live only in the host's browser; a guest's phone falls
back to the sample cottage. The link carries only the date, start time and a line of event names.

#### Acceptance Criteria

1. WHEN the host copies an invite link for a hosted party THE SYSTEM SHALL save the party's house and night
   to the backend: the `HousePlan` (or the sample id when on a sample), date, start time, guest target,
   events, the reaper's position, the applied look, decor level, room props and yard props.
2. WHEN the host changes any of those afterwards THE SYSTEM SHALL save the change, debounced (at most once
   a second), so a guest who opens the link later sees the current night.
3. WHEN a guest opens `?invite=1&p=<id>` THE SYSTEM SHALL build the scene and the trailer from that saved
   house and night, and SHALL fall back to the link's own params and the sample house only when none is saved.
4. THE SYSTEM SHALL NOT save the host's guest list names, photos or anything from `docs/local/`; the saved
   house is geometry and settings only.

## Requirement 8: the host's night survives a reload

**User Story:** As a host, I want my events, date, guests, budget and decor to still be there when I reload,
so that planning the party is not lost.

#### Acceptance Criteria

1. WHEN the host reloads THE SYSTEM SHALL restore the night (date, start, guest target, events, reaper,
   budget, look, decor level, props, yard props) from the hosted party when there is one, else from
   `localStorage`.
2. WHEN there is no saved night THE SYSTEM SHALL CONTINUE TO boot the defaults it boots today.

