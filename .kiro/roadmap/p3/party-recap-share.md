# party-recap-share: a recap the host can copy and share
- **Why:** after the party the host wants to send the group one message: how the invite did and how the night matched the rehearsal. Today nothing summarises either.
- **Size:** M · **After:** `invite-timing` and `night-notes` (check both are on main: `git grep inviteSummary src/party/inviteStats.ts` and `git grep night-notes src/ui/NightCheck.tsx`; if either is absent set this row to `blocked` and stop)
- **Read first:** `src/party/inviteStats.ts` (`inviteSummary`, `formatSpan`), `src/ui/InviteNumbers.tsx`, `src/ui/NightCheck.tsx`, `src/ui/inviteLink.ts` (`copyText` returns false when the browser refuses, and `invite-send-kit`'s `says(...)` pattern in `src/ui/Invite.tsx` for a button that says "Copied" only when the write landed), `src/sim/clock.ts` (`dateLabel`).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --only before`
- **Steps:**
  1. New file `src/party/recap.ts` (pure): `recapText({ date, summary, check, notes }): string`. It returns plain text, no markdown, no links, no guest names. Shape:
     ```
     The night of Sat Nov 14
     The invite: 7 of 9 opened it, 6 answered (4 going, 1 maybe, 1 can't), 1 changed their mind.
     Half answered within 11 min of opening it.
     2 of 6 potluck slots claimed, 5 poll votes, 3 wall posts.
     The rehearsal said, and the night said:
     Busiest place at 10 pm: the side gate (about 9:40 pm). Night: <the host's note, or "no note">
     Drinks line at 10 pm: 6 guests, about 4 min each. Night: <note>
     First guest home: about 11:20 pm. Night: <note>
     The rehearsal is an illustrative simulation, not a forecast.
     ```
     A part with no data is left out, not filled in. No summary and no check: the button does not render.
  2. In stage 3, under `InviteNumbers`, a ghost button `data-testid="recap-copy"`, "Copy recap". It reads "Copied" for 2.6 s only when `copyText` returned true, else "Could not copy" (the `copy-says-truth` rule).
  3. Names: the recap never lists a guest's name. The invite figures are counts.
- **Check:** `npm run check` passes. Shot at 1440x900 after copying: the button reads "Copied"; paste the clipboard text into the report. With `navigator.clipboard.writeText` stubbed to reject, it reads "Could not copy".
- **Watch out:** every figure in the text is the card's figure; if the card shows "not recorded", the text says "not recorded". Do not round a median up. The notes come from the device pref, so a recap copied from another device has "no note" for each.
- **Do not touch:** `convex/**`, the sim, `src/party/db.ts`, the poster and trailer code.
