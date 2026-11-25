# guest-skip-copy: the guest's trailer offers "Skip trailer", not "Skip preview"
- **Why:** the pill over the trailer says "Skip preview" everywhere. For the host in stage 2 or 3 the trailer is a preview of the invite; for the guest it is the invite itself, so "preview" is the wrong word on their phone.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/ui/Cinematic.tsx` is not edited by another draft)
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Mabel`, `guest-door`, then a tap or pointer move while the trailer plays: the bottom-right pill reads "Skip preview".
- **Read first:**
  - `src/ui/Cinematic.tsx` lines 207-209: `<button className="cine__skip" onClick={…}>` `{recording ? 'Stop' : 'Skip preview'}` `</button>`.
  - `src/ui/Cinematic.tsx` line 8 (read only): `import { isGuestBoot, useInvite } from './inviteLink'` (already imported; line 97 uses it).
  - `src/ui/Cinematic.tsx` line 22 and lines 68-83 (read only): the pills fade after 2.4 s without a pointer move, which is why the shot sends one.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel" --phone --click guest-door --eval "window.dispatchEvent(new PointerEvent('pointermove'))" --focus ".cine__skip" --note "the guest's pill reads Skip trailer" --only before`
- **Steps:**
1. `src/ui/Cinematic.tsx`. Find:
```tsx
        {recording ? 'Stop' : 'Skip preview'}
```
Replace with:
```tsx
        {recording ? 'Stop' : isGuestBoot() ? 'Skip trailer' : 'Skip preview'}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and the host: `node scripts/shots.mjs --tag host --url "/?stage=invite" --click guest-trailer --eval "window.dispatchEvent(new PointerEvent('pointermove'))" --focus ".cine__skip" --same --note "the host's preview still says Skip preview"`. Open `docs/local/evidence/guest-skip-copy/compare.png` and `compare-host.png` and check:
  - compare.png after: the pill reads "Skip trailer"; before: "Skip preview".
  - compare-host.png (`--same`): "Skip preview" on both sides.
- **Watch out:**
  - Keep `'Stop'` first: while the host records the MP4 the pill must still say Stop.
  - Do not add a new import; `isGuestBoot` is already imported in this file.
  - If the pill has faded by the time of the shot, the close-up shows nothing: add a second `--eval "window.dispatchEvent(new PointerEvent('pointermove'))"` right before the shot and say so in the report.
- **Do not touch:** `src/ui/cinematic.css`, `src/ui/inviteLink.ts`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF "{recording ? 'Stop' : 'Skip preview'}" src/ui/Cinematic.tsx` prints 1).
- **Done when:** at 390x844 on the guest page the trailer's pill reads "Skip trailer"; in stage 3 the host's still reads "Skip preview".
- **Report:** row id `guest-skip-copy`; lane `lane/guest-skip-copy`; commit hash; evidence `docs/local/evidence/guest-skip-copy/` (the compare pngs); not verified: a screen reader's reading of the pill (it reads the same text).
