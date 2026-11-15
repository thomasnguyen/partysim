# clear-demo-guests: one tap removes the invented guests before the real invites go out
- **Why:** `ensureSeed` fills every new party with nine invented guests, six potluck slots, polls, sign-ups, wall posts and a contest. For the demo that is right. For the real party the host's Replies panel starts at "5 going" with people who do not exist, and the guests' Bring list shows slots already claimed by them.
- **Owner decided, 14 Nov:** the invented demo guests stay for anyone trying the app (the seed is unchanged). The host removes them with one tap before real invites go out; this row is that tap.
- **Size:** S · **After:** `invite-timing` task 1 (the `seed: true` flag on every seeded doc). Check `git grep "seed: true" src/party/seed.ts` on main; if it is not there, set this row to `blocked` and stop.
- **Read first:**
  - `src/party/seed.ts`: `buildSeedDocs`, `ensureSeed`; `src/party/contest.ts`: `buildContestSeedDocs`.
  - `src/ui/GuestHost.tsx`: `Pulse` (the Replies panel), where a small control fits.
  - `src/party/db.ts`: `partyDb.list`, `partyDb.remove`; `src/party/convexDb.ts`: `remove` is optimistic with rollback.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --only before`
- **Steps:**
  1. In `GuestHost.tsx` `Pulse`, count the docs with `seed === true` across `replies`, `comments`, `potluck`, `polls`, `votes`, `signups` and `contest` (use `useCollection` for each; `signups` and `contest` may already be read in this component).
  2. When that count is above zero, show one text button under the Replies heading: `data-testid="invite-clear-demo"`, "Clear the demo guests". It is a ghost button, not orange.
  3. First tap changes its label to "Remove the demo guests, slots, polls and posts? Tap again" and arms it for 4 s (no modal). The second tap calls `partyDb.remove(collection, id)` for each flagged doc, then the button disappears (the count is zero).
  4. It removes only docs with `seed === true`. A slot, poll or post the host wrote after seeding stays. A doc without the flag (a party seeded before `invite-timing`) stays.
  5. Do not re-seed: the hosted `seeds` row and the local `pref('seeded')` already stop `ensureSeed` from running twice. Check this by reloading after clearing.
- **Check:** `npm run check` passes. Shots at 1440x900: before, the Replies panel with nine seeded guests; after the two taps, "0 going" and no `invite-clear-demo`; after a reload it stays empty. Then `/?invite=1&to=Rosalind` at 390x844 shows an empty Bring list.
- **Watch out:** a contest entry that carries a photo keeps the file in storage on a hosted party; removing the doc is enough to hide it. Say in the report that stored photo files are not deleted (no function for that exists, and this row does not add one).
- **Do not touch:** `convex/**`, the seed itself, the contest board, the sim.
