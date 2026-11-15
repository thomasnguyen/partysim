# night-notes: after the party the host writes what really happened against each prediction
- **Why:** a prediction only means something next to what happened. The host stands in the real house on the night and afterwards wants one short note per prediction, kept.
- **Size:** S · **After:** `night-check-card` (on main: `git grep night-check src/ui/NightCheck.tsx`). If it is absent, set this row to `blocked` and stop.
- **Read first:** `src/ui/NightCheck.tsx` (from `night-check-card`), `src/party/db.ts` (`pref`, `setPref`: device-local in every adapter), `src/ui/RunOfShow.tsx` (the `PREP_KEY` pref pattern: a JSON value in `partyDb.pref`).
- **Owner decided, 14 Nov:** host-only data (the guest list, these notes, the door ticks) stays on the host's device and never goes in the party record guests can read. Notes go in `partyDb.pref('night-notes')`. The card says so in one line: "Notes stay on this device."
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click timeline-show --only before`
- **Steps:**
  1. In `NightCheck.tsx`, under each of the three prediction lines, a single-line input `data-testid="night-note-busiest"`, `night-note-drinks`, `night-note-home`, `maxLength={80}`, placeholder "What happened". Save on blur and on Enter into one JSON object `{ busiest, drinks, home }` under `partyDb.pref('night-notes')`; read it back on mount with a try/catch that treats bad JSON as empty.
  2. In print, a note shows as plain text where the blank box was; an empty note keeps the blank box.
  3. Add one line under the card: "Notes stay on this device."
- **Check:** `npm run check` passes. Shot: type "Line was about 8 people" in the drinks note, press Tab, reload, and it is back. A guest boot (`/?invite=1&to=Mabel`) shows no notes anywhere.
- **Watch out:** a pref that cannot be written (private mode) must not throw; the note then lasts the session, as `setPref` already does.
- **Do not touch:** `convex/**`, `src/party/db.ts`, the Collection list, the prediction maths.
