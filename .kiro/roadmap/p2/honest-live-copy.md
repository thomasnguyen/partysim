# honest-live-copy: say the truth about where replies go
- **Why:** when the hosted party record is on, the guest page and stage 3 stop saying that replies stay on the phone.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes): one line and one import only
- **Read first:**
  - `src/party/db.ts`. Find `export const HOSTED = !!CONVEX_URL && bootPartyId !== 'local'`. It is true when `.env.local` has `VITE_CONVEX_URL` and the URL has no `p=local`.
  - `src/ui/Invite.tsx`. Find two lines:
    - `import { partyDb, useCollection } from '../party/db'`;
    - `<p className="gcard__fine">No account. Your replies stay on this device for now.</p>`, inside `GuestCard`.
  - `src/ui/GuestHost.tsx`. Find two lines:
    - `import { useCollection } from '../party/db'`;
    - `<p className="pulse__fine">Live from this browser. Replies from other phones arrive once there is a backend.</p>`.
  - `docs/FEATURES.md`, section `## Guest page`. Find the `- **Gotchas:**` line that starts with "replies live in this browser's `localStorage`".
  - `.design/decisions.md`. Read the last entry to see its shape.
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))" --eval "document.querySelector('.gcard__fine')?.scrollIntoView({ block: 'center' })" --only before`
  - `node scripts/shots.mjs --tag local --phone --url "/?invite=1&to=Mabel&p=local" --click guest-door --eval "window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))" --eval "document.querySelector('.gcard__fine')?.scrollIntoView({ block: 'center' })" --only before`
  - `node scripts/shots.mjs --tag pulse --url "/?stage=invite" --click pulse-see-all --eval "document.querySelector('.pulse__fine')?.scrollIntoView({ block: 'center' })" --only before`
- **Steps:**
  1. `src/ui/Invite.tsx`. Find:
```tsx
import { partyDb, useCollection } from '../party/db'
```
Replace with:
```tsx
import { HOSTED, partyDb, useCollection } from '../party/db'
```
  2. `src/ui/Invite.tsx`. Find:
```tsx
        <p className="gcard__fine">No account. Your replies stay on this device for now.</p>
```
Replace with:
```tsx
        <p className="gcard__fine">{HOSTED ? 'No account. The host sees your replies as you tap.' : 'No account. Your replies stay on this device for now.'}</p>
```
  3. `src/ui/GuestHost.tsx`. Find:
```tsx
import { useCollection } from '../party/db'
```
Replace with:
```tsx
import { HOSTED, useCollection } from '../party/db'
```
  4. `src/ui/GuestHost.tsx`. Find:
```tsx
          <p className="pulse__fine">Live from this browser. Replies from other phones arrive once there is a backend.</p>
```
Replace with:
```tsx
          <p className="pulse__fine">{HOSTED ? 'Live. Replies land here as guests tap.' : 'Live from this browser. Replies from other phones arrive once there is a backend.'}</p>
```
  5. `docs/FEATURES.md`, section `## Guest page`. Replace the whole line. Find this full line (it is one line in the file):
```
- **Gotchas:** replies live in this browser's `localStorage`, so a guest on another phone writes to their own copy; to demo the host seeing a reply, open the guest link in a second tab of the same browser. The page seeks the party to 10:30 pm about 2 s after the scene is ready. A poll vote cannot be changed in the UI.
```
Replace it with this full line:
```
- **Gotchas:** replies live in this browser's `localStorage` with `p=local` or no backend (a guest on another phone writes to their own copy; to demo the host seeing a reply, open the guest link in a second tab of the same browser); with the hosted party record they sync to the host. The page seeks the party to 10:30 pm about 2 s after the scene is ready. A poll vote cannot be changed in the UI.
```
  6. `.design/decisions.md`: append this entry at the very end, after one blank line. Replace `YYYY-MM-DD` with the output of `date +%F`.
```
## YYYY-MM-DD · The fine print says where replies go (honest-live-copy)

- **The guest card's foot and stage 3's Pulse follow the backend.** With the hosted party record they read "No account. The host sees your replies as you tap." and "Live. Replies land here as guests tap."; with `p=local` or no backend they keep "No account. Your replies stay on this device for now." and "Live from this browser. Replies from other phones arrive once there is a backend." Copy only: no new colour, size or motion; vetoes checked. Evidence: `docs/local/evidence/honest-live-copy/`.
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag local`
  - `node scripts/shots.mjs --tag pulse`

  Open `docs/local/evidence/honest-live-copy/compare.png` (no `p=`, hosted):
  - After half: the small line at the foot of the guest card reads "No account. The host sees your replies as you tap."
  - After half: the line keeps its size and colour. Only the words change.

  Open `compare-local.png`:
  - Unchanged: both halves read "No account. Your replies stay on this device for now."

  Open `compare-pulse.png`:
  - After half: the foot of the expanded Pulse reads "Live. Replies land here as guests tap."
- **Watch out:**
  - Correction to the old brief: step 5 now gives the whole FEATURES line, both to find and to replace, so no trailing text has to be kept by hand.
  - `HOSTED` is true only if the worktree has `.env.local` with `VITE_CONVEX_URL` (`npm run lane` links it).
    - If the hosted shots show the local line in both halves, check with `grep -c VITE_CONVEX_URL .env.local` and say so in the report.
    - That is not a failure of the code.
  - The guest page starts behind a door (`guest-door`). The click starts the trailer, and the Escape eval ends it so the card shows. Do not change `DoorLayer.tsx` to make the shot easier.
  - `HOSTED` is a plain exported constant, not a hook. Use it directly in JSX. The layer rule allows `ui/` to import `party/db`.
  - Leave the comment at the top of `Invite.tsx` ("localStorage today") alone. This task changes the two lines only.
- **Do not touch:** `src/party/db.ts`, `src/party/partyId.ts`, `convex/`, and any other line of `Invite.tsx` or `GuestHost.tsx`.
- **Stop and set the row to `blocked` if:**
  - either find text is not in the file, even after `grep -rn "stay on this device\|Live from this browser" src/ui`;
  - or `HOSTED` is not exported from `src/party/db.ts`.
- **Done when:** the foot of `/?invite=1&to=Mabel&p=local` at 390x844 reads "No account. Your replies stay on this device for now.", and in both files the code shows the hosted line behind `HOSTED`.
- **Report:**
  - row id: honest-live-copy
  - lane: lane/honest-live-copy
  - commit: <sha>
  - evidence: `docs/local/evidence/honest-live-copy/` (`compare.png`, `compare-local.png`, `compare-pulse.png`)
  - not verified: whether `HOSTED` was true in your worktree (say which line the hosted shot shows); replies actually reaching a second device.
