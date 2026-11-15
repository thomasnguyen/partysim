# guest-list-kept: the guest list survives a reload, on the host's device
- **Why:** the host types the real guest list into setup. `snapshotOf` does not save it and the save trigger does not watch it, so a reload empties the box, stage 3 loses its `invite-for-*` links and the Replies panel loses "still to hear from". The rest of the night (drinks tables, food, speaker, events, guest count) is already saved; this row checks that too.
- **Size:** S · **After:** none · **Overlaps lane:** `src/state/partySync.ts`
- **Read first:**
  - `src/state/partySync.ts`: `restorePartyNight`, `startPartySync` (it returns early on a guest boot), `snapshotKey`, and the `EXTRA_KEY` pattern (`keepExtras`, `withExtras`): a device-local copy of fields the backend does not take.
  - `src/state/store.ts`: `setGuestNames` (it also sets `target` to the list length), `PartyState.guestNames`, `keepPlan`.
  - `src/ui/Setup.tsx`: the `setup-guest-names` textarea and what it calls on blur.
- **Decision already made:** the list lives on this device only, in `localStorage`, keyed by party id: `hauntplan.guests.<partyId>`. It is not sent to Convex. The party record is readable by every guest whose link carries the party id, and the whole list (including people who never answer) is the host's business. If the owner wants it on every device, that is a separate decision.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=setup" --eval "__toyStore.getState().setGuestNames(['Mabel','Ozzie','Juniper','Basil'])" --eval "location.reload()" --only before` (the names are gone after the reload).
- **Steps:**
  1. In `partySync.ts` add two small functions beside `readLocalSnapshot`: `readGuests(): string[]` (JSON array of strings from `hauntplan.guests.<partyId>`, else `[]`, never throws) and `writeGuests(names: string[])` (same key, try/catch for private mode; remove the key when the list is empty).
  2. In `startPartySync`, add a second subscriber, separate from the snapshot one, that calls `writeGuests(state.party.guestNames)` when `state.party.guestNames` changes by reference. It must not arm the snapshot save.
  3. In `restorePartyNight`, after `restoreNight(...)` and only when `!isGuestBoot()`, call `useToy.setState((s) => ({ party: { ...s.party, guestNames: readGuests() } }))` when the list is non-empty. Set `guestNames` directly, not through `setGuestNames`, so the restored `target` is not overwritten by the list length.
  4. Make sure a call with no saved snapshot (`if (!snapshot) return`) still restores the names: move the guests read above that return, or restore them in both paths.
  5. Reload check on the owner's house: place a second drinks table, a food table and a speaker (`__music.addBar()`, `__music.addSpeaker()`), add an event, set 40 guests, reload. Say in your report which of these came back. Fix only the guest list; report anything else that did not.
- **Check:** `npm run check` passes. Shot after: `--eval "__toyStore.getState().setGuestNames(['Mabel','Ozzie','Juniper','Basil'])" --eval "new Promise(r=>setTimeout(r,1500))" --eval "location.reload()"`, then `/?stage=invite` shows `invite-for-mabel` and the other three; `setup-guest-names` holds four lines. A guest boot (`/?invite=1&to=Mabel`) does not write or read the list.
- **Watch out:** the debounce on the snapshot save is 1 s; wait before reloading in a shot. Names are invented in every shot (Mabel, Ozzie, Juniper, Basil).
- **Do not touch:** `convex/**`, `snapshotOf`, `PartySnapshot`, the sim, `src/ui/Setup.tsx` beyond reading it.
