# copy-says-truth: copy buttons admit when the clipboard fails
- **Why:** a host on a locked-down browser is no longer told the link was copied when it was not.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Stages.tsx` (2 lanes); `src/ui/inviteLink.ts` (invite-where adds `where` lines in other places of the same interface and store; invite-send-kit comes after this one and uses `copyText`)
- **Read first:**
  - `src/ui/inviteLink.ts`: `interface InviteState {` (about line 11), `export const useInvite = create<InviteState>((set) => ({` (about line 19), `export const copyInvite = async () => {` (about line 50). Today it sets `copied: true` even when `writeText` threw.
  - `src/ui/Stages.tsx`: `export function StageCta() {` (about line 170) and the `invite-copy` button inside it.
  - `src/ui/RunOfShow.tsx`: `const copy = async () => {` (about line 38) and the `ros-copy` button (about line 111).
- **Before you change code, shoot the before:** run all three of these:
  - `node scripts/shots.mjs --url "/?stage=invite" --eval "navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))" --click invite-copy --only before`
  - `node scripts/shots.mjs --url "/?stage=plan" --click timeline-show --eval "navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'))" --click ros-copy --tag ros --only before`
  - `node scripts/shots.mjs --url "/?stage=invite" --click invite-copy --tag ok --only before`
- **Steps:**
  1. `src/ui/inviteLink.ts`, in `interface InviteState`: find:
     ```ts
       copied: boolean
     ```
     Replace with:
     ```ts
       copied: boolean
       /** the last copy did not reach the clipboard (no permission, an insecure origin): the button says so instead of "copied" */
       failed: boolean
     ```
  2. `src/ui/inviteLink.ts`, in the store: find:
     ```ts
       copied: false,
       poster: null,
     ```
     Replace with:
     ```ts
       copied: false,
       failed: false,
       poster: null,
     ```
  3. `src/ui/inviteLink.ts`: find:
     ```ts
       setTo: (to) => set({ to, copied: false }),
     ```
     Replace with:
     ```ts
       setTo: (to) => set({ to, copied: false, failed: false }),
     ```
  4. `src/ui/inviteLink.ts`: find:
     ```ts
     export const copyInvite = async () => {
       const link = inviteLink(addresseeOf(useInvite.getState().to, useToy.getState().party.guestNames))
       try {
         await navigator.clipboard.writeText(link)
       } catch {
         // no clipboard (an insecure origin): the link is still printed under the phone for a long-press copy
       }
       useInvite.setState({ copied: true })
       window.setTimeout(() => useInvite.setState({ copied: false }), 2600)
     }
     ```
     Replace with:
     ```ts
     /** put text on the clipboard; false when the browser refused (no permission, an insecure origin, no clipboard at all) */
     export const copyText = async (text: string): Promise<boolean> => {
       try {
         await navigator.clipboard.writeText(text)
         return true
       } catch {
         return false
       }
     }

     export const copyInvite = async () => {
       const link = inviteLink(addresseeOf(useInvite.getState().to, useToy.getState().party.guestNames))
       // only a write the browser confirmed says "copied"; a refused one points at the printed link for a long-press copy
       const ok = await copyText(link)
       useInvite.setState({ copied: ok, failed: !ok })
       window.setTimeout(() => useInvite.setState({ copied: false, failed: false }), 2600)
     }
     ```
  5. `src/ui/Stages.tsx`: find:
     ```tsx
       const copied = useInvite((s) => s.copied)
       if (stage === 'setup')
     ```
     Replace with:
     ```tsx
       const copied = useInvite((s) => s.copied)
       const failed = useInvite((s) => s.failed)
       if (stage === 'setup')
     ```
  6. `src/ui/Stages.tsx`: find:
     ```tsx
             <button className={`cta stage-copy${copied ? ' done' : ''}`} onClick={() => void copyInvite()} data-testid="invite-copy">
               {copied ? (
                 <>
                   Link copied <Check size={16} strokeWidth={1.75} />
                 </>
               ) : (
     ```
     Replace with:
     ```tsx
             <button className={`cta stage-copy${copied ? ' done' : ''}`} onClick={() => void copyInvite()} data-testid="invite-copy" aria-live="polite">
               {copied ? (
                 <>
                   Link copied <Check size={16} strokeWidth={1.75} />
                 </>
               ) : failed ? (
                 'Hold the link below to copy'
               ) : (
     ```
     The `<>Copy invite link <Link /></>` branch below it stays the same.
  7. `src/ui/RunOfShow.tsx`: find:
     ```tsx
     import { cssVars } from './cssVars'
     import './runofshow.css'
     ```
     Replace with:
     ```tsx
     import { cssVars } from './cssVars'
     import { copyText } from './inviteLink'
     import './runofshow.css'
     ```
  8. `src/ui/RunOfShow.tsx`: find:
     ```tsx
       const [copied, setCopied] = useState(false)
       const sorted = [...events].sort((a, b) => a.at - b.at)
       const copy = async () => {
         const text = runOfShowText(events, startMin, `${dateLabel(date)} · from ${formatClock(startMin, { minutes: 'nonzero' })}`)
         try {
           await navigator.clipboard.writeText(text)
         } catch {
           /* no clipboard on an insecure origin: the sheet is still on screen */
         }
         setCopied(true)
         window.setTimeout(() => setCopied(false), 2600)
       }
     ```
     Replace with:
     ```tsx
       const [copied, setCopied] = useState(false)
       const [failed, setFailed] = useState(false)
       const sorted = [...events].sort((a, b) => a.at - b.at)
       const copy = async () => {
         const text = runOfShowText(events, startMin, `${dateLabel(date)} · from ${formatClock(startMin, { minutes: 'nonzero' })}`)
         // "Copied" only when the browser took it; a refusal says so (the sheet is still on screen to read off)
         const ok = await copyText(text)
         setCopied(ok)
         setFailed(!ok)
         window.setTimeout(() => {
           setCopied(false)
           setFailed(false)
         }, 2600)
       }
     ```
  9. `src/ui/RunOfShow.tsx`: find:
     ```tsx
             <button type="button" className={`tl-fpop__ghost ros__copy${copied ? ' is-copied' : ''}`} onClick={() => void copy()} data-testid="ros-copy">
               {copied ? <Check /> : <Link />}
               {copied ? 'Copied' : 'Copy as text'}
             </button>
     ```
     Replace with:
     ```tsx
             <button type="button" className={`tl-fpop__ghost ros__copy${copied ? ' is-copied' : ''}`} onClick={() => void copy()} data-testid="ros-copy" aria-live="polite">
               {copied ? <Check /> : <Link />}
               {copied ? 'Copied' : failed ? 'Could not copy' : 'Copy as text'}
             </button>
     ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs`, `node scripts/shots.mjs --tag ros` and `node scripts/shots.mjs --tag ok`. Open docs/local/evidence/copy-says-truth/compare.png and check:
  - In the after half, the orange button at the top right reads "Hold the link below to copy" with no check mark. Before, it read "Link copied".
  - In the after half, the link line in the side column has no "Copied ·" prefix.
  - In compare-ros.png's after half, the run-of-show button reads "Could not copy".
  - Unchanged: in compare-ok.png both halves read "Link copied" with the check mark. That is the real clipboard, with no stub.
  - Unchanged: the orange fill, size and place of the `invite-copy` button.
- **Watch out:**
  - Correction: the earlier brief replaced the whole `InviteState` interface and store in one find. Steps 1-3 are now three small finds, so they still match if invite-where landed first (it adds a `where` field after `setTo: (to: string) => void` and `where`/`setWhere` lines right under `create<InviteState>((set) => ({`). If you see those lines, keep them.
  - Correction: the brief planned a Playwright `addInitScript`. `scripts/shots.mjs` has no such option. The `--eval` step that replaces `navigator.clipboard.writeText` before the click does the same job.
  - `copyText` is exported and used by `RunOfShow.tsx`, so knip (`npm run unused`) stays quiet. Do not inline it back into `copyInvite`. invite-send-kit reuses it too.
  - Keep `setTo` clearing `failed` as well, or a refusal shown for one guest stays up after the host picks another. If the `ok` tag shows "Hold the link below to copy" in the after half, headless Chrome refused the clipboard. Do not change code because of it. Say so in your report.
  - No red and no new colour. The failure is words only.
- **Do not touch:** colours and classes of both buttons, the rest of `src/ui/Stages.tsx` (stepper, `useStepperGlide`, `PosterButton`), `runOfShowText`.
- **Stop and set the row to `blocked` if:** `export const copyInvite = async () => {` or `const copy = async () => {` is not found even after grep, or the change needs a file not listed here.
- **Done when:** with the clipboard stubbed to reject, `invite-copy` reads "Hold the link below to copy" and `ros-copy` reads "Could not copy".
- **Report:** row id `copy-says-truth`; lane `lane/copy-says-truth`; the commit hash; evidence `docs/local/evidence/copy-says-truth/`; not verified: an actual insecure origin (http on a LAN IP), only the stubbed rejection.
