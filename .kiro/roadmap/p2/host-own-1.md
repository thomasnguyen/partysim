# host-own-1: the host writes potluck slots
- **Why:** the host asks for their own dishes instead of living with the sample ones.
- **Size:** M · **After:** none · **Overlaps lane:** `src/ui/guest.css` (poll-change-vote and guest-your-night edit other blocks); `docs/FEATURES.md` Stage 3 section (invite-send-kit and invite-where add their own lines in other places); host-own-2 builds on this block
- **Read first:**
  - `src/ui/GuestHost.tsx`: the imports (lines 4-13, starting `import { useState, type ReactNode } from 'react'`), `export function Pulse() {` (about line 41), `const [open, setOpen] = useState(false)` (about line 51), `<div className="pulse__more" aria-hidden={!open} inert={!open}>` (about line 171), and inside it the See all Potluck block that ends `Open: {slots.filter((s) => !s.claimedBy).map((s) => s.item).join(', ')}` (about lines 207-221).
  - `src/party/seed.ts`. Read it only. `export interface SlotDoc extends Doc { item: string; claimedBy: string | null }` (line 16; `by` comes from `Doc`).
  - `src/ui/icons.tsx`. Read it only. `export const X = () => (` (about line 33) is the close glyph.
  - `src/ui/guest.css`: `.gadd { display: flex; gap: 6px; min-width: 0; }` (about line 146) is the shared input-plus-button row; `.pulse__more`/`.pulse__morein` (about lines 455-462) collapse the See all part; `.pulse__fine { ... }` (about line 471).
- **Before you change code, shoot the before:** run both of these:
  - `node scripts/shots.mjs --url "/?stage=invite&p=local" --click pulse-see-all --eval "const i = document.querySelector('[data-testid=pulse-slot-input]'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Pumpkin bread'); i.dispatchEvent(new Event('input', { bubbles: true })) }" --click pulse-slot-add --eval "document.querySelector('[data-testid=pulse-potluck-edit]')?.scrollIntoView({ block: 'center' })" --eval "document.querySelector('.inv__screen [data-testid=guest-potluck]')?.scrollIntoView({ block: 'start' })" --only before`
  - `node scripts/shots.mjs --url "/?stage=invite&p=local" --click pulse-see-all --eval "const i = document.querySelector('[data-testid=pulse-slot-input]'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'Pumpkin bread'); i.dispatchEvent(new Event('input', { bubbles: true })) }" --click pulse-slot-add --click pulse-slot-remove-6 --eval "document.querySelector('[data-testid=pulse-potluck-edit]')?.scrollIntoView({ block: 'center' })" --eval "document.querySelector('.inv__screen [data-testid=guest-potluck]')?.scrollIntoView({ block: 'start' })" --tag removed --only before`
- **Steps:**
  1. `src/ui/GuestHost.tsx`: find:
     ```tsx
     import { useState, type ReactNode } from 'react'
     import { HOSTED, useCollection } from '../party/db'
     ```
     Replace with:
     ```tsx
     import { useState, type FormEvent, type ReactNode } from 'react'
     import { HOSTED, partyDb, useCollection } from '../party/db'
     ```
  2. `src/ui/GuestHost.tsx`: find:
     ```tsx
     import { cssVars } from './cssVars'
     import { inviteLink } from './inviteLink'
     ```
     Replace with:
     ```tsx
     import { cssVars } from './cssVars'
     import { X } from './icons'
     import { inviteLink } from './inviteLink'
     ```
  3. `src/ui/GuestHost.tsx`, in `Pulse`: find:
     ```tsx
       const [open, setOpen] = useState(false)
     ```
     Replace with:
     ```tsx
       const [open, setOpen] = useState(false)
       // the host's own potluck: a slot they ask for lands unclaimed under Bring on every guest's page
       const [slot, setSlot] = useState('')
       const addSlot = (e: FormEvent) => {
         e.preventDefault()
         const item = slot.trim().slice(0, 60)
         if (!item) return
         partyDb.add<SlotDoc>('potluck', { by: 'host', item, claimedBy: null })
         setSlot('')
       }
     ```
  4. `src/ui/GuestHost.tsx`: find:
     ```tsx
                   {slots.length > claimed.length && (
                     <p className="pulse__fine">
                       Open: {slots.filter((s) => !s.claimedBy).map((s) => s.item).join(', ')}
                     </p>
                   )}
                 </div>
               )}
     ```
     Replace with:
     ```tsx
                   {slots.length > claimed.length && (
                     <p className="pulse__fine">
                       Open: {slots.filter((s) => !s.claimedBy).map((s) => s.item).join(', ')}
                     </p>
                   )}
                 </div>
               )}

               <div className="pulse__block" data-testid="pulse-potluck-edit">
                 <p className="pulse__label">Your potluck</p>
                 {slots.length > 0 && (
                   <ul className="pulse__rows">
                     {slots.map((s, i) => (
                       <li key={s.id} className="pulse__row">
                         <span className="pulse__item">{s.item}</span>
                         {s.claimedBy && (
                           <small className="pulse__by">
                             <Disc name={s.claimedBy} /> {s.claimedBy}
                           </small>
                         )}
                         <button type="button" className="pulse__x" onClick={() => partyDb.remove('potluck', s.id)} aria-label={`Remove ${s.item}`} data-testid={`pulse-slot-remove-${i}`} data-sfx="remove">
                           <X />
                         </button>
                       </li>
                     ))}
                   </ul>
                 )}
                 <form className="gadd pulse__add" onSubmit={addSlot}>
                   <input value={slot} maxLength={60} placeholder="Pumpkin bread" aria-label="A dish to ask for" onChange={(e) => setSlot(e.target.value)} data-testid="pulse-slot-input" />
                   <button type="submit" disabled={!slot.trim()} data-testid="pulse-slot-add">
                     Add
                   </button>
                 </form>
               </div>
     ```
  5. `src/ui/guest.css`: find:
     ```css
     .pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
     ```
     Replace with:
     ```css
     .pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
     /* the host's own list in See all (GuestHost.tsx): one row per item, a hairline between, a quiet remove */
     .pulse__rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
     .pulse__row { display: flex; align-items: center; gap: 8px; min-height: 32px; font-size: 12.5px; font-weight: 750; }
     .pulse__row + .pulse__row { box-shadow: 0 -1px 0 rgba(255, 227, 207, .075); }
     .pulse__item { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
     .pulse__by { flex: none; display: inline-flex; align-items: center; gap: 5px; font-size: 12px; font-weight: 700; color: var(--peach-dim); }
     .pulse__by .disc { width: 18px; height: 18px; font-size: 9.5px; box-shadow: none; }
     .pulse__x {
       flex: none; display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: none; color: var(--peach-dim);
       transition: background var(--dur-quick) var(--ease-glide), color var(--dur-quick) var(--ease-glide);
     }
     .pulse__x:hover { background: var(--chip); color: var(--peach); }
     .pulse__add input, .pulse__add button { height: 34px; }
     ```
  6. `docs/FEATURES.md`, `## Stage 3` section: find `two polls, four comments).` (the end of the Code line) and replace it with that same text followed by a line break and one new line, so the result is exactly:
     ```md
     two polls, four comments).
     - **Host's potluck:** inside `pulse-see-all`, `pulse-potluck-edit` lists every slot with `pulse-slot-remove-<i>`, and `pulse-slot-input` + `pulse-slot-add` ask for a new one; it lands unclaimed under Bring on the guest page. Removing a claimed slot drops that guest's claim.
     ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag removed`. Open docs/local/evidence/host-own-1/compare.png and check:
  - In the after half, Pulse (left of the phone) shows "YOUR POTLUCK" with seven rows. The last is "Pumpkin bread" with no name. Each row has a small × at its right. Ice shows Ozzie's disc and name.
  - Under the rows there is an empty input with the placeholder "Pumpkin bread" and a dimmed Add button.
  - In the after half, the phone frame's Bring section shows "Pumpkin bread" as an unclaimed row with "I'll bring it", and its status reads "3 of 7".
  - In compare-removed.png's after half, "Pumpkin bread" is gone from both Pulse and the phone's Bring, which reads "3 of 6".
  - Unchanged: the existing "POTLUCK" block above "YOUR POTLUCK", and Pulse's counts and lines above "Less".
- **Watch out:**
  - Checked: the new block goes inside `<div className="pulse__morein">`, which sits in `<div className="pulse__more" aria-hidden={!open} inert={!open}>`; closed, `.pulse__more` is `grid-template-rows: 0fr` and `.pulse__morein` has `overflow: hidden; opacity: 0`, so the closed Pulse does not show it. Keep the block between the Potluck block and the `{games.some(` Play block, never outside `pulse__morein`.
  - Correction: the earlier brief edited the Stage 3 "Drive it" line in `docs/FEATURES.md`. invite-send-kit and invite-where also add to that section, so each lane now adds its own new line in a different place; this one goes after the Code line. Do not touch the Drive it line.
  - Correction: the repo already has `.gadd` in `guest.css` for this one-line input plus Add row (the guest's own potluck and wall use it), so the form reuses it and only shrinks the height (`.pulse__add`). No card inside a card. `useState` is already imported; only `FormEvent` (type-only, inside the existing braces as `type FormEvent`, which `verbatimModuleSyntax` needs), `partyDb` and `X` are new. `Disc` and `SlotDoc` are already imported.
  - `scripts/shots.mjs` has no fill step. The eval uses the native value setter plus an `input` event, so React's `onChange` sees the text. A plain `i.value = ...` does not update React state.
  - host-own-2 will reuse `.pulse__rows`, `.pulse__row`, `.pulse__item`, `.pulse__x` and `.pulse__add`, so keep those names. Verify with `p=local` only. If a write fails without it (the hosted backend), say so in your report and change nothing under `convex/`.
- **Do not touch:** `convex/`, `src/party/db.ts`, `src/party/seed.ts`, the existing Who / Potluck / Play / Polls / Contest / Wall blocks, the guest page's `Potluck` in `GuestSheet.tsx`.
- **Stop and set the row to `blocked` if:** the Potluck block snippet in step 4 is not found even after grep, `X` is not exported from `src/ui/icons.tsx`, the change needs a file not listed here, or anything under `convex/` seems needed.
- **Done when:** adding "Pumpkin bread" in See all shows it in `pulse-potluck-edit` and under Bring in the phone frame.
- **Report:** row id `host-own-1`; lane `lane/host-own-1`; the commit hash; evidence `docs/local/evidence/host-own-1/`; not verified: adds and removes against the hosted (Convex) validators, which were checked with `p=local` only.
