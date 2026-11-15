# Design: shared party record

## Overview

Add a Convex backend with one table, `docs`, and a client adapter that implements the existing `PartyDb`
interface. `src/party/db.ts` picks the adapter at boot: hosted when `VITE_CONVEX_URL` is set, local
otherwise. Everything above the adapter (`useCollection`, `seed.ts`, `contest.ts`, the guest page, the
Replies panel, the store's contest leader) is untouched.

```
GuestPage / Replies / Contest ──▶ useCollection(c) ──▶ partyDb (PartyDb)
                                                        ├── createLocalDb()   localStorage (today)
                                                        └── createConvexDb()  Convex client, live queries
                                                                ▲
                                                 convex/docs.ts: list, add, update, remove, seedOnce
```

## Backend

`convex/schema.ts`

```ts
docs: defineTable({
  partyId: v.string(),
  collection: v.string(),   // 'replies' | 'comments' | 'potluck' | 'polls' | 'contest' | 'votes'
  docId: v.string(),        // the client-side id (newDocId) so optimistic docs match server docs
  at: v.string(),           // ISO time
  by: v.string(),
  body: v.any(),            // the rest of the Doc; validated per collection in the mutation
}).index('by_party_collection', ['partyId', 'collection'])
  .index('by_party_doc', ['partyId', 'collection', 'docId'])

seeds: defineTable({ partyId: v.string() }).index('by_party', ['partyId'])
```

`convex/docs.ts`

| Function | Kind | Args | Behaviour |
|---|---|---|---|
| `list` | query | `partyId, collection` | docs for that party and collection, ordered by `at` |
| `add` | mutation | `partyId, collection, doc` | insert; reject a duplicate `docId` silently (idempotent) |
| `update` | mutation | `partyId, collection, docId, patch` | merge `patch` into `body` and top-level `by`/`at` if present |
| `remove` | mutation | `partyId, collection, docId` | delete |
| `seedOnce` | mutation | `partyId, docs[]` | if no row in `seeds` for `partyId`: insert all docs and the `seeds` row, in one transaction |

Per-collection validation in `add`/`update` mirrors the TypeScript shapes in `seed.ts` and `contest.ts`
(a `votes` doc is `{ kind: 'contest', entryId, device }` or `{ pollId, option, device }`; a `contest` doc
is `{ costume, photo?, device }`). Photos: the client uploads the 640 px JPEG to Convex storage via a
generated upload URL and stores the `storageId` in `body.photo`; `list` resolves it to a URL.

There is no `listParties`. Party ids are generated client-side as 12 bytes from `crypto.getRandomValues`,
base64url (16 chars), when the host first opens stage 3 and the link has no `?p=`. The id is stored in the
host's saved plan (`src/local/houseStorage.ts`) so the same party survives a reload.

## Client adapter

`src/party/convexDb.ts`

- One `ConvexClient` (the plain client, not the React provider, so `useCollection` stays as is).
- An in-memory cache per collection, filled by `client.onUpdate(api.docs.list, { partyId, collection }, cb)`.
  `list(c)` returns the cache synchronously, which is what `useCollection`'s `useState` initialiser expects.
- `subscribe(c, fn)` registers `fn`; the `onUpdate` callback writes the cache and calls every `fn`.
- `add` builds the full doc with `newDocId()` and `at` exactly as the local adapter, writes it to the cache
  and emits immediately (optimistic), then calls the `add` mutation. On error it removes the doc from the
  cache and emits again.
- `update`/`remove` are optimistic the same way.
- `me()`/`setMe()`, `pref()`/`setPref()` and `deviceId()` stay on `localStorage` (Requirement 5); reuse the local adapter's.
- Offline: the Convex client reconnects on its own; the cache keeps rendering.

`src/party/db.ts` changes only at the bottom:

```ts
const url = import.meta.env.VITE_CONVEX_URL as string | undefined
export const partyDb: PartyDb = url && partyIdFromLocation() !== 'local'
  ? createConvexDb(url, partyIdFromLocation())
  : createLocalDb()
```

`seed.ts`'s `ensureSeed` already builds the docs; it calls `partyDb.seedOnce(docs)` when the adapter has
one, else its existing local check. (`seedOnce` is an optional method on `PartyDb`, so the interface gains
one optional member and nothing above it breaks.)

## The house and the night (Requirements 7, 8)

`convex/schema.ts` gains one table:

```ts
parties: defineTable({
  partyId: v.string(),
  house: v.union(v.object({ sample: v.string() }), v.object({ plan: v.any() })), // HousePlan, validated client-side by validateLayout
  night: v.object({ date: v.string(), startMin: v.number(), target: v.number(), events: v.any(),
                    attraction: v.object({ x: v.number(), y: v.number(), yaw: v.number() }) }),
  decor: v.object({ lookId: v.union(v.string(), v.null()), decorLevel: v.number(), props: v.any(), yardProps: v.any(), budget: v.number() }),
  updatedAt: v.number(),
}).index('by_party', ['partyId'])
```

`convex/parties.ts`: `get` (query by `partyId`) and `save` (mutation, upsert, size-capped at 200 KB).

Client: `src/state/partySync.ts` (a store-layer module, imported for its side effect from `main.tsx`):

- **Host:** subscribes to `useToy` for the fields above and calls `save` debounced at 1 s once the party has
  an id. Without a backend it writes the same snapshot to `localStorage` (`hauntplan.night`).
- **Boot:** before the first render settles, restores the snapshot (hosted `get` for `?p=`, else
  `localStorage`) through one store action, `restoreNight(snapshot)`, which applies the house through the
  existing plan path (`applyPlan` or the sample switch) and the night in one `set`.
- **Guest:** `?invite=1&p=` restores the same snapshot read-only; the link's `on`/`at`/`ev` params remain
  the fallback.

## Error handling

- No URL: local adapter, no change in behaviour.
- Mutation rejected (validation): roll back the optimistic doc, emit, and `console.warn` once. The UI shows
  the previous state; no modal, no toast.
- Network down: live query pauses; cache renders; writes queue in the Convex client until reconnect.

## Deployment

- `npx convex dev` for local, `npx convex deploy` for prod. `VITE_CONVEX_URL` goes in `.env.local` and in
  the host's environment settings. The deploy key never enters the repo.
- `convex/` is committed. `.env.local` is already ignored by `.env*`.

## Correctness properties worth checking by hand

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover the adapter or a live deployment. Round trip,
isolation, and seed-once are checked with the two-browser dev-deployment run below; record the observed party ids and
counts only in private evidence.

- Round trip: for any doc the local adapter accepts, the hosted adapter returns an equal doc from `list`.
- Isolation: two party ids never see each other's docs.
- Seed once: opening a hosted party N times leaves exactly one seed.

## Verification by looking

Two browsers side by side at 1440x900 (host, stage 3 Replies panel) and 390x844 (guest, `?invite=1&p=<id>&to=Priya`).
Tap RSVP on the phone; the Replies count changes on the host within a breath. Record it.
