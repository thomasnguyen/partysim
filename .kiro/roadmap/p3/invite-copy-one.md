# invite-copy-one: the invite card's median line reads plainly with one answer
- **Why:** with exactly one answer, "The invite, so far" says "Half of them answered within under a minute of opening it (over 1 guest)." A median of one is just that guest's time, and "Half of them" is wrong. Say it plainly.
- **Size:** S · **After:** `invite-timing` (on main: `git grep invite-numbers-median src/ui/InviteNumbers.tsx`; else `blocked`)
- **Read first:**
  - `src/ui/InviteNumbers.tsx`: the `invite-numbers-median` paragraph, which builds the line from `s.medianMs` and `s.medianOver`.
  - `src/party/inviteStats.ts`: `inviteSummary` (`medianMs`, `medianOver` = how many guests have both an open and an answer) and `formatSpan` (returns "under a minute", "N min", "H h M min", "N days").
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --only before`, with one guest who opened and answered (invented name, e.g. Basil) and the demo guests cleared or unflagged so only that answer counts.
- **Steps:**
  1. In `InviteNumbers.tsx`, branch the `invite-numbers-median` text on `s.medianOver`:
     - `medianMs === null`: unchanged, "Opening to answering: not recorded."
     - `medianOver === 1`: `They answered within ${formatSpan(s.medianMs)} of opening it.`
     - `medianOver >= 2`: the current line, unchanged.
  2. Keep the `data-testid` and the paragraph. No change to `inviteStats.ts`, since `formatSpan` already reads well after "within".
  3. When the span is "under a minute" ("within under a minute" is a double preposition), say "They answered in under a minute of opening it." is also clumsy, so use "They answered in under a minute." For every other span use "They answered within <span> of opening it."
- **Check:** `npm run check` passes. Shots at 1440x900 on `/?stage=invite`: one answered guest shows the plain line (for example "They answered within 3 min of opening it."); two answered guests show "Half of them answered within ... (over 2 guests)." as before; no answer with an open shows "Opening to answering: not recorded." Save under `docs/local/evidence/invite-copy-one/`.
- **Watch out:** `medianOver` counts guests with both timestamps, not all answers, so one answer with no recorded open still reads "not recorded". Invented names only in shots.
- **Do not touch:** `convex/**`, `src/party/db.ts`, `src/party/seed.ts`, the other lines of the card, the sim.
