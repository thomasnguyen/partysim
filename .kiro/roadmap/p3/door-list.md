# door-list: on the night, the host ticks who arrived
- **Why:** the recap can say "5 said going" but not how many came. The host stands at the door on the night and can tick names as people arrive, on their phone.
- **Size:** M · **After:** `guest-list-kept` and `invite-timing` (both on main; else `blocked`)
- **Open question for the owner, decided here for now:** ticks stay on the host's device (`partyDb.pref('door-ticks')`, a JSON array of guest keys), not in the party record, because the record is readable by every guest. The owner may want them on a second phone (a co-host at the door); that needs a decision about who can read it.
- **Read first:** `src/ui/GuestHost.tsx` (`Pulse`, the Replies panel and `waiting`), `src/ui/guestKit.tsx` (`whoKey`, `sameName`), `src/party/inviteStats.ts`, the `PREP_KEY` pref pattern in `src/ui/RunOfShow.tsx`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --phone --only before`
- **Steps:**
  1. In `Pulse`, a "At the door" fold (`data-testid="door-list-toggle"`) that lists each guest who answered Going, plus guests on the host's list who did not answer, each with a checkbox `door-tick-<key>` of at least 44 px height. A walk-in not on the list can be added with one input `door-add` ("Added at the door"), stored the same way.
  2. Ticks are saved on change in `partyDb.pref('door-ticks')`. Show "2 of 5 here" (ticked among Going) as a caption.
  3. `recapText` (from `party-recap-share`, if on main) gains a line "5 said going, 2 came" when any tick exists. If it is not on main, leave the recap alone and say so.
- **Check:** `npm run check` passes. Shot at 390x844: three Going guests, two ticked, "2 of 3 here"; reload and the ticks are back.
- **Watch out:** names are keys by first name (`whoKey`), the same way replies match; two guests with one first name tick together, so say so in the report rather than fix it here. Invented names only in shots.
- **Do not touch:** `convex/**`, `src/party/db.ts`, the sim, the guest page.
