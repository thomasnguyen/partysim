# invite-send-kit: "Copy message" and "Copy all links" in stage 3
- **Why:** the host copies a ready-to-send invitation, or one personal link per guest, in one tap. Guests six onward are no longer hidden.
- **Size:** M · **After:** copy-says-truth (merged: `copyText` is on main, satisfied) · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes; this one edits the import, `InviteStage` above `const chips`, and the aside after the link line only), `src/ui/inviteLink.ts` and `src/ui/invite.css` (invite-where, in other lines), `docs/FEATURES.md` Stage 3 section (invite-where and host-own-1 insert their own lines elsewhere in it)
- **Read first:**
  - `src/ui/inviteLink.ts`: `export const copyText = async (text: string): Promise<boolean> => {` (about line 66), `export const inviteLink = (to: string) => {` (about line 49), the import `import { eventsLine } from '../trailer/timeline'` (line 7), `import { firstOf } from './guestKit'` (line 8), and the comment `/** what the guest page reads: the link's params first, else this device's party */` (about line 83).
  - `src/trailer/timeline.ts`. Read it only. `export const dateLine = (iso: string | undefined, startMin: number | undefined): string =>` (about line 78) and `export const eventsLine = (events: readonly PartyEvent[], startMin: number): string | null =>` (about line 102). `eventsLine` can return `null`.
  - `src/ui/Invite.tsx`: `export function InviteStage() {` (about line 193), `const chips = names.slice(0, 5).map(firstOf)` (about line 221), and `<aside className="inv__side">` (about line 237), which ends with the `inv__link` paragraph and `</aside>`.
  - `src/ui/invite.css`: `.inv__link b { color: var(--pumpkin); font-weight: 800; }` (about line 93; line 7 of inviteLink.ts import is unchanged).
- **Before you change code, shoot the before:** run both of these:
  - `node scripts/shots.mjs --url "/?stage=invite" --eval "__toyStore.getState().setGuestNames(['Mabel', 'Ozzie', 'Juniper', 'Basil', 'Hester', 'Corwin', 'Lune'])" --only before`
  - `node scripts/shots.mjs --url "/?stage=invite" --eval "__toyStore.getState().setGuestNames(['Mabel', 'Ozzie', 'Juniper', 'Basil', 'Hester', 'Corwin', 'Lune'])" --eval "navigator.clipboard.writeText = (t) => { document.body.dataset.clip = t; return Promise.resolve() }" --click invite-copy-all --eval "const p = document.createElement('pre'); p.textContent = document.body.dataset.clip || 'nothing copied'; p.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:99;margin:0;padding:8px;max-width:1100px;white-space:pre-wrap;font:12px/1.4 monospace;color:#fff;background:#000'; document.body.append(p)" --tag links --only before`
- **Steps:**
  1. Run `grep -n "export const copyText" src/ui/inviteLink.ts`. If there is no match, stop (see below).
  2. `src/ui/inviteLink.ts`: find:
     ```ts
     import { eventsLine } from '../trailer/timeline'
     ```
     Replace with:
     ```ts
     import { dateLine, eventsLine } from '../trailer/timeline'
     ```
  3. `src/ui/inviteLink.ts`: find:
     ```ts
     /** what the guest page reads: the link's params first, else this device's party */
     ```
     Replace with:
     ```ts
     /** the invitation as a message for a chat: who, when, the two headline events, then their own link */
     export const inviteMessage = (to: string): string => {
       const p = useToy.getState().party
       const events = eventsLine(p.events, p.startMin)
       return `${to ? `${to}, you're` : "You're"} invited. ${dateLine(p.date, p.startMin)}.${events ? ` ${events}.` : ''}\n${inviteLink(to)}`
     }

     /** one line per guest on the list, each with their own link: "Mabel: https://…" */
     export const allInviteLinks = (): string =>
       useToy
         .getState()
         .party.guestNames.map((n) => `${firstOf(n)}: ${inviteLink(firstOf(n))}`)
         .join('\n')

     /** what the guest page reads: the link's params first, else this device's party */
     ```
  4. `src/ui/Invite.tsx`: find:
     ```tsx
     import { inviteLink, readLink, useAddressee, useInvite } from './inviteLink'
     ```
     Replace with:
     ```tsx
     import { allInviteLinks, copyText, inviteLink, inviteMessage, readLink, useAddressee, useInvite } from './inviteLink'
     ```
  5. `src/ui/Invite.tsx`, in `InviteStage`: find:
     ```tsx
       const chips = names.slice(0, 5).map(firstOf)
     ```
     Replace with:
     ```tsx
       // the two quiet copies under the link: each says "Copied" only when the browser took it
       const [sent, setSent] = useState<{ what: 'message' | 'all'; ok: boolean } | null>(null)
       const copyOut = async (what: 'message' | 'all') => {
         const ok = await copyText(what === 'message' ? inviteMessage(to) : allInviteLinks())
         setSent({ what, ok })
         window.setTimeout(() => setSent((s) => (s?.what === what ? null : s)), 2600)
       }
       const says = (what: 'message' | 'all', idle: string) => (sent?.what === what ? (sent.ok ? 'Copied' : 'Could not copy') : idle)

       const chips = names.slice(0, 5).map(firstOf)
     ```
  6. `src/ui/Invite.tsx`, at the end of the aside: find:
     ```tsx
             {inviteLink(to).replace(/^https?:\/\//, '')}
           </p>
         </aside>
     ```
     Replace with:
     ```tsx
             {inviteLink(to).replace(/^https?:\/\//, '')}
           </p>
           {names.length > 5 && (
             <p className="inv__more" data-testid="invite-more">
               +{names.length - 5} more on the list
             </p>
           )}
           <div className="inv__send">
             <button type="button" className="inv__ghost" onClick={() => void copyOut('message')} data-testid="invite-copy-message" data-sfx="copy" aria-live="polite">
               {says('message', 'Copy message')}
             </button>
             {names.length > 0 && (
               <button type="button" className="inv__ghost" onClick={() => void copyOut('all')} data-testid="invite-copy-all" data-sfx="copy" aria-live="polite">
                 {says('all', `Copy all ${names.length} links`)}
               </button>
             )}
           </div>
         </aside>
     ```
  7. `src/ui/invite.css`: find:
     ```css
     .inv__link b { color: var(--pumpkin); font-weight: 800; }
     ```
     Replace with:
     ```css
     .inv__link b { color: var(--pumpkin); font-weight: 800; }
     /* the send kit under the link (Invite.tsx): two quiet chips, never a second orange fill */
     .inv__send { display: flex; flex-wrap: wrap; gap: 6px; }
     .inv__ghost {
       height: 32px; padding: 0 14px; border-radius: var(--r-pill); background: var(--chip); color: var(--peach);
       font-size: 13px; font-weight: 800;
       transition: background var(--dur-quick) var(--ease-glide), transform var(--dur-instant) var(--ease-glide);
     }
     .inv__ghost:hover { background: var(--chip-hover); }
     .inv__ghost:active { transform: scale(.96); }
     .inv__more { margin: -2px 0 0; font-size: 12px; font-weight: 700; color: var(--peach-dim); }
     ```
  8. `docs/FEATURES.md`, `## Stage 3` section: find `` - **Get there:** `/?stage=invite` or the stepper's `stage-invite`. `` (the whole line) and replace it with the same line plus one new line under it, so the result is exactly:
     ```md
     - **Get there:** `/?stage=invite` or the stepper's `stage-invite`.
     - **Send kit:** under the link, `invite-copy-message` copies a ready-to-send message with the link and `invite-copy-all` copies one "Name: link" line per guest-list name; each reads "Copied" or "Could not copy" for 2.6 s. `invite-more` says how many names the five chips leave out.
     ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag links`. Open docs/local/evidence/invite-send-kit/compare.png and check:
  - The after half's side column (right of the phone) shows "+2 more on the list" under the link line.
  - Under that there are two quiet chips: "Copy message" and "Copy all 7 links".
  - In compare-links.png's after half, the black box at the bottom left holds seven lines, "Mabel: http://…to=Mabel…" through "Lune: …to=Lune…".
  - Unchanged: the orange "Copy invite link" button at the top right, the five name chips and the phone frame.
- **Watch out:**
  - Correction: the earlier brief put "+N more" between the chips and the link, which is the exact spot invite-where inserts its Where field. Everything this row adds now goes after the link paragraph (`</p>` then `</aside>`), so the two lanes do not touch the same lines. If invite-where is already on main, its Where label, input and note sit above the link; leave them.
  - Correction: the FEATURES edit is a new line under "Get there", not a change to the long "Drive it" line (invite-where and host-own-1 also add lines to this section, each in a different place).
  - Correction: `button` already has a global reset in `src/index.css` (`button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }`), so `.inv__ghost` has no `border`, `font` or `cursor` lines. The addressee is `InviteStage`'s `to` (from `useAddressee()`); pass it in, do not re-derive it.
  - `onClick={() => void copyOut(...)}`: keep the `void`. Without it `typescript/no-misused-promises` fails lint. The new hooks go before `const chips`, and there is no early return in `InviteStage`, so the hook order is safe. `useState` and `firstOf` are already imported where they are used.
- **Do not touch:** the orange `invite-copy` button (`src/ui/Stages.tsx`), the phone frame (`.inv__phone`, `GuestCard`), `src/trailer/*`, `copyInvite`, `copyText`.
- **Stop and set the row to `blocked` if:** `export const copyText` is not in `src/ui/inviteLink.ts` (copy-says-truth is not merged yet), the aside snippet in step 6 is not found even after grep, or the change needs a file not listed here.
- **Done when:** with seven names, the side column shows "Copy message", "Copy all 7 links" and "+2 more on the list".
- **Report:** row id `invite-send-kit`; lane `lane/invite-send-kit`; the commit hash; evidence `docs/local/evidence/invite-send-kit/`; not verified: pasting the message into a real chat app, and the phone (390x844) layout of stage 3.
