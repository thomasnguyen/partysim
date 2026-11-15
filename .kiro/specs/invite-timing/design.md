# Design: invite timing

## Overview

Three small changes and one card. Everything rides on the existing party record: no new Convex table, no change to
the `PartyDb` methods, no new store.

1. A new collection name, `opens`, one doc per guest per device: `{ by, at }`.
2. Two optional fields on a reply doc: `changes` (number) and `changedAt` (ISO string).
3. `seed: true` on every seeded doc, so the summary can leave invented guests out.
4. A pure function that turns the docs into the summary, and a card that shows it in stage 3.

The layer rule holds: the pure function lives in `src/party/` (domain), the card in `src/ui/` (view). Nothing
imports upward.

## Data

```ts
// src/party/db.ts
export type Collection = 'replies' | 'comments' | 'potluck' | 'polls' | 'contest' | 'votes' | 'signups' | 'opens'

// src/party/seed.ts
export interface OpenDoc extends Doc {}                    // by = the guest's name, at = first open on that device
export interface ReplyDoc extends Doc {
  answer: Answer; costume: string; look?: number
  /** later taps that set a different answer; absent in records saved before this field */
  changes?: number
  /** ISO time of the latest change */
  changedAt?: string
}
// every doc built by buildSeedDocs and buildContestSeedDocs carries  seed: true
```

- A reply's `at` is the first-answer time. `partyDb.update` never sends `at` (local `update` patches only what it is
  given; `convex/docs.ts` `update` changes `at` only if the patch has one). The change path in
  `src/ui/Invite.tsx` `useReply` sends only `answer`, `costume`, `look`, `changes`, `changedAt`.
- An `opens` doc is written by a new function `recordOpen(name, firstLoadAt)` in a new file, src/party/opens.ts.
  It is the only writer.

### Recording the open

`GuestCard` (`src/ui/Invite.tsx`) calls `recordOpen` from an effect, once per mount, only under `live && isGuestBoot()`.
The host's stage 3 phone frame renders `GuestCard` without `live`, so it never records (Requirement 1.5). `GuestCard`
holds the guest's name, so a name typed late still records with the original load time.

```
firstLoadAt = module-level new Date().toISOString() taken when the guest page first renders
name        = partyDb.me()                    // the ?to= name, else what the guest typed
if no name:                                   // wait; the effect re-runs when the name is set
  return
if partyDb.pref('opened-' + whoKey(name)): return          // this device already told the party
partyDb.setPref('opened-' + whoKey(name), firstLoadAt)
partyDb.add('opens', { by: name, at: firstLoadAt })
```

- The pref is device-local in every adapter (`createDeviceLocal`), so a reload does not add a second doc (1.2).
- When the name arrives late (1.3), the effect fires on `setMe`; `firstLoadAt` is still the original load time. This
  needs `useWho` in `src/ui/guestKit.tsx` to expose the name as state; read it before writing the effect.
- A second device has its own pref, so it adds its own doc (1.4). The summary takes the minimum `at` per guest.
- Offline (1.6): the hosted adapter's `add` is optimistic and retried by Convex's client; the doc carries its own
  `at`, so a late write keeps the open time. If it throws, `recordOpen` clears the pref so the next load tries again.
- No `deviceId`, no user agent: the doc is `{ id, at, by, seed? }` and nothing else (Requirement 6).

### Recording the change

In `useReply.answer` (`src/ui/Invite.tsx`), the branch `if (cur) partyDb.update(...)` becomes:

```ts
if (cur) {
  if (cur.answer === a) return                                   // 2.3: same tap, nothing written
  partyDb.update<ReplyDoc>('replies', cur.id, { answer: a, costume, ...picked, changes: (cur.changes ?? 0) + 1, changedAt: new Date().toISOString() })
}
```

Today a same-answer tap still calls `update` (it re-sends costume and look). Skipping it is a visible change only
in that it no longer rewrites the reply; if the look changed on this device, the tap must still carry it, so the
early return applies only when `picked.look` equals the stored look or is absent.

### Marking the seed

`buildSeedDocs` and `buildContestSeedDocs` add `seed: true` to each doc body. The hosted `seedOnce` splits `doc`
into `{ id, at, by, ...body }`, so the flag lands in `body` with no change to `convex/docs.ts` `seedOnce`. The
local path adds the doc whole. Records seeded before this change have no flag (see Limits).

## Convex

`convex/docs.ts`, nothing else under `convex/`:

- `COLLECTIONS` gains `'opens'`. `collectionValidator` derives from it.
- `assertValidBody`: `case 'opens': return` (an `opens` body may be empty; any body field is ignored by the
  summary and not exposed by it).
- `case 'replies'`: after the existing check, `if (body.changes !== undefined && typeof body.changes !== 'number') throw` and
  `if (body.changedAt !== undefined && typeof body.changedAt !== 'string') throw`.
- No schema change: `docs.body` is `v.any()`. The index `by_party_collection` serves `opens` as it serves the rest.
- `list` keeps `take(2000)`. One `opens` doc per guest per device keeps a party far under that.
- The guidelines in `convex/_generated/ai/guidelines.md` apply: every function keeps its argument validators; no new
  function is added; no unbounded list goes into one document.
- Deploy order: `npx convex dev` pushes the dev deployment. The production push is the owner's step; until it
  happens, a production host rejects `opens` (unknown collection). `recordOpen` swallows that rejection (the
  guest page must not break) and the summary reads "not recorded".

## The summary

New file src/party/inviteStats.ts, pure: no React, no store, no `Date.now()`.

```ts
export interface InviteSummary {
  guests: number                    // distinct guest keys across opens and replies
  opened: number
  invited: number | null            // names on the host's list, or null when the list is empty
  answered: number
  going: number; maybe: number; cant: number
  changed: number                   // answered guests with changes >= 1
  medianMs: number | null           // null when nobody has both an open and an answer
  medianOver: number                // how many guests the median is over
  potluckClaimed: number; potluckSlots: number
  pollVotes: number
  wallPosts: number
}
export function inviteSummary(input: {
  opens: Doc[]; replies: ReplyDoc[]; potluck: SlotDoc[]; votes: VoteDoc[]; comments: CommentDoc[]
  invitedNames: readonly string[]
}): InviteSummary | null          // null when no real doc exists (3.8)
```

Rules, in order:

1. Drop every doc with `seed === true`, and every `comments` doc written by `'host'`. A potluck slot the host wrote and a guest claimed still counts as claimed: the claim is the guest's act.
2. Key each doc by the guest key. `opened` = distinct keys among `opens`; `openAt(key)` = the earliest `at`.
3. One reply per key (`useReply` writes one; if two exist, the one with the earlier `at` is used). `going`, `maybe`, `cant` come from the stored `answer`.
4. `changed` = replies with `(changes ?? 0) > 0`.
5. For each key with both an `openAt` and a reply: `delta = max(0, reply.at - openAt)`. A negative value means a
   phone's clock disagrees with another's; it counts as zero rather than being dropped, so the count stays honest.
6. `medianMs` = the middle delta of the sorted list (for an even count, the mean of the two middle values). `medianOver` = the list length.
7. `pollVotes` = votes with a `pollId` (contest votes have `kind === 'contest'`). `wallPosts` = non-host comments.
   `potluckClaimed` = slots with `claimedBy !== null`.
8. Return `null` when `opens`, `replies`, non-host `comments`, claimed slots and poll votes are all empty after the seed filter.

`formatSpan(ms)` (same file): under 60 s "under a minute"; under 90 min "N min"; else "N h M min"; at 48 h or more "N days".

## The card

New file src/ui/InviteNumbers.tsx with invitenumbers.css, rendered once in `Invite.tsx` under `<Pulse />`. It
uses `useCollection` for the seven collections it reads, so Convex's live subscription updates it (3.9). Copy,
with names invented:

```
The invite, so far
7 of 9 opened the invite.
6 answered: 4 going, 1 maybe, 1 can't.   1 changed their answer.
Half of them answered within 11 min of opening it (over 5 guests).
2 of 6 potluck slots claimed · 5 poll votes · 3 wall posts.
Times come from the guests' own phones, so they are approximate.
```

- The median line is "Opening to answering: not recorded." when `medianMs` is null.
- The "of 9" appears only when `invited` is not null. Without it, "7 opened the invite."
- Test ids: `invite-numbers` (card), `invite-numbers-opened`, `invite-numbers-answered`, `invite-numbers-median`,
  `invite-numbers-activity`.
- CSS: the glass tokens used by the Pulse panel; no fill, no chart. Not orange.
- The heading's "so far" depends on `party.date` (from the store) against the local date.

The guest page's foot line (Requirement 6.6) is edited where the current "No account." line is
(`src/ui/Invite.tsx`; see the `honest-live-copy` brief in `.kiro/roadmap/p2/honest-live-copy.md` for how that line is
built). The added sentence: "The host can see when you open this."

## Limits, said plainly

- Times are the guests' phone clocks, not the server's. A wrong clock skews one guest's delta; the median resists it.
- An open is "the link loaded on a device", not "the guest read it". A link-preview bot that runs the page would
  count; it does not today (the page is a client-rendered app, and no bot runs it).
- If the host opens a guest link themselves (to check it), that guest shows as opened. The card says "opened", not "read".
- Replies seeded before this change carry no `seed` flag. A record that old is a demo party; the real party is
  created after this spec lands, so its seed is flagged. The `clear-demo-guests` row handles older ones by name.
- A guest who answers on a device where the page was opened before this spec existed has no `opens` doc: counted as
  answered, left out of the median (5.2).
- Per-guest sharing of a single browser (one phone, two people) records one open for the name typed first.

## Error handling

- `recordOpen` never throws into the page: both the add and the pref write are wrapped, and a failure leaves the
  invite page as it was.
- An unknown or malformed doc in `opens` (wrong shape from some old client) is ignored by `inviteSummary`: a doc with
  no string `at` or no string `by` is skipped.
- A `changes` that is not a finite number is read as zero.

## Correctness properties (by hand; there is no test framework)

Hand-computed fixture, entered with `partyDb.add` from the browser console on a fresh `p=local` party after clearing
the seed docs. Names invented. Times are party-record `at` values on one day.

| Guest | opens `at` | reply `at` | answer | changes |
|---|---|---|---|---|
| Mabel | 18:00:00 | 18:04:00 | going | 0 |
| Ozzie | 18:10:00 | 18:12:00 | maybe → going | 1 |
| Juniper | 19:00:00 | none | none | none |
| Basil | none | 20:00:00 | cant | 0 |

Expected: opened 3, answered 3 (going 2, maybe 0, cant 1), changed 1, median over 2 guests = mean(4 min, 2 min) =
3 min, "of N" absent when the guest list is empty.

1. **Each guest once.** For any docs, `opened` is at most the number of distinct guest keys, and a guest with two
   `opens` docs counts once and uses the earlier `at`. (Fixture: add a second `opens` for Mabel at 17:55; her delta becomes 9 min; opened stays 3.)
2. **Answers add up.** `going + maybe + cant === answered`, and `answered` equals the number of distinct reply keys.
3. **Nothing invented.** With only seed docs, `inviteSummary` returns `null` and the card is absent. Every figure is a
   count of, or a difference between, docs that exist. No default, no sample, no rounding up.
4. **The first answer never moves.** After any sequence of taps, the reply's `at` equals the time of the first tap.
   `changes` equals the number of taps that set a different answer from the one before.
5. **Idempotent open.** N reloads on one device leave one `opens` doc for that guest on that device.
6. **Median.** For an odd count it is an element of the deltas; for an even count it lies between the two middle ones;
   it does not change when the docs are listed in another order.
7. **Old records.** A record with replies only (no `changes`, no `opens`) loads; opened is 0, the median reads
   "not recorded", answered counts every reply.
8. **Privacy.** An `opens` doc read back from either adapter has exactly the keys `id`, `at`, `by` (plus `seed` for
   seeded ones, never for a real open). Check in the console with `partyDb.list('opens')`.
9. **Adapters agree.** The same taps on a `p=local` party and on a hosted party give the same summary (the hosted
   party is checked on the dev deployment only).

## Verification by looking

- Phone, 390x844: `/?invite=1&to=Mabel&p=<id>`; tap through the door, tap Going, then Maybe. Desktop, 1440x900,
  `/?stage=invite&p=<id>`: the card shows Mabel opened, 1 answered, 1 changed, and a median. Screenshots at both
  widths under `docs/local/evidence/invite-timing/`.
- Old record: a `p=local` party with only seeded replies from before the change shows no card; add one real open and
  the card appears with "not recorded" for the median.
- The two-browser run uses the dev deployment, as in `shared-party-record`.
