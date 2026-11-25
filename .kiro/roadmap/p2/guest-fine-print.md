# guest-fine-print: the guest page's small print says who sees what, once and truly
- **Why:** the last line of the guest page reads "No account. The host sees your replies as you tap. The host can see when you open this." (two sentences in a row about the host). Without the hosted backend it reads "No account. Your replies stay on this device for now. The host can see when you open this.", and the second sentence is false there: the open is written to the same party record as the replies (`recordOpen` adds an `opens` doc through `partyDb`), so it stays on the guest's device too. The product's rule is that numbers and claims are honest.
- **Size:** S · **After:** none · **Overlaps lane:** jump-bring-hidden, haunt-past-hidden and where-map-nowrap edit other lines of `src/ui/Invite.tsx` (204, 208, 176); this row edits line 211 only; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Mabel`, door, Escape, scrolled to the foot: "No account. The host sees your replies as you tap. The host can see when you open this." With `&p=local` (no hosted party): "No account. Your replies stay on this device for now. The host can see when you open this."
- **Read first:**
  - `src/ui/Invite.tsx` line 211: `<p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap.' : 'No account. Your replies stay on this device for now.'} The host can see when you open this.</p>`.
  - `src/ui/Invite.tsx` lines 85-88 (read only): `recordOpen(w.who, firstLoadAt)` runs on the guest's own page.
  - `src/party/opens.ts` lines 8-20 (read only): `recordOpen` writes `partyDb.add('opens', …)`, the same record the replies use.
  - `src/party/db.ts` line 175 (read only): `HOSTED` is true only with the backend URL and a party id other than `local`; `&p=local` turns it off.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel&p=local" --phone --click guest-door --press Escape --focus ".gcard__fine" --note "without the backend the small print no longer claims the host sees the open" --only before`
- **Steps:**
1. `src/ui/Invite.tsx`. Find:
```tsx
        <p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap.' : 'No account. Your replies stay on this device for now.'} The host can see when you open this.</p>
```
Replace with:
```tsx
        {/* the open is recorded in the same party record as the replies, so the host sees it only when the replies reach them */}
        <p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap, and when you open this.' : 'No account. Your replies stay on this device for now.'}</p>
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and the hosted line: `node scripts/shots.mjs --tag hosted --url "/?invite=1&to=Mabel" --phone --click guest-door --press Escape --focus ".gcard__fine" --note "hosted: one sentence about the host"`. Open `docs/local/evidence/guest-fine-print/compare.png` and `compare-hosted.png` and check:
  - compare.png after: "No account. Your replies stay on this device for now." and nothing more; before: the same plus "The host can see when you open this."
  - compare-hosted.png after: "No account. The host sees your replies as you tap, and when you open this."; before: two sentences, "The host sees …" then "The host can see …".
  - unchanged: "Save the poster" above and "Made with PartySim" below.
- **Watch out:**
  - The hosted shot only shows the hosted line if this worktree has `VITE_CONVEX_URL` in `.env.local`; if `compare-hosted.png` shows the device-only line on both sides, say so in the report instead of changing code.
  - Both strings live inside the one `{HOSTED ? … : …}`; nothing follows the closing brace inside the `<p>` any more.
  - Keep the comment line above the `<p>` as a JSX comment (`{/* … */}`), exactly as the step shows.
- **Do not touch:** `src/party/opens.ts`, `src/party/db.ts`, `src/ui/GuestHost.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF 'The host can see when you open this.' src/ui/Invite.tsx` prints 1).
- **Done when:** at 390x844 with `&p=local` the small print reads only "No account. Your replies stay on this device for now."
- **Report:** row id `guest-fine-print`; lane `lane/guest-fine-print`; commit hash; evidence `docs/local/evidence/guest-fine-print/` (the compare pngs); not verified: the stage 3 phone preview's small print (same line, `HOSTED` on the host's device).
