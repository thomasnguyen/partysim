# host-own-2: the host asks a poll
- **Why:** the host asks the guests their own question, and it shows up under Vote on every guest's invite.
- **Size:** M · **After:** host-own-1 (merge order only: both rows edit `GuestHost.tsx` and `guest.css`; this brief does not need any host-own-1 code) · **Overlaps lane:** `src/ui/GuestHost.tsx`, `src/ui/guest.css` (host-own-1)
- **Read first:**
  - `src/ui/GuestHost.tsx`: the imports at the top (`import { useState, type ReactNode } from 'react'`, `import { HOSTED, useCollection } from '../party/db'`, `import type { CommentDoc, PollDoc, ReplyDoc, SlotDoc, VoteDoc } from '../party/seed'`, `import { cssVars } from './cssVars'`); `export function Pulse() {` and its `const polls = useCollection<PollDoc>('polls')`; inside the See all detail (`<div className="pulse__morein">`), the Polls block that starts `{polls.length > 0 && (` followed by `<div className="pulse__block">` and `<p className="pulse__label">Polls</p>`.
  - `src/ui/guest.css`: the line `.pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }` (one line, about line 471).
  - `src/ui/icons.tsx`: `export const X = () => (` (about line 33), a 12px close glyph with no props.
  - `src/party/seed.ts`: `export interface PollDoc extends Doc {` with `q: string` and `options: string[]`; `export interface VoteDoc extends Doc {` with `pollId: string`, `option: number`, `device: string`.
  - `src/party/db.ts`: `export const partyDb: PartyDb = ...`; on `PartyDb`, `list<T extends Doc = Doc>(c: Collection): T[]`, `add<T extends Doc = Doc>(c: Collection, doc: Omit<T, 'id' | 'at'> & Partial<Pick<T, 'id' | 'at'>>): T`, `remove(c: Collection, id: string): void`.
  - `src/ui/GuestSheet.tsx`: `function Polls({ w }: { w: Who }) {`, which draws the Vote section with `data-testid={`poll-${pi}`}` and keys each option `key={o}`. Read it only. Do not edit it.
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --url "/?stage=invite&p=local" --click pulse-see-all --eval "(() => { const set = (id, v) => { const el = document.querySelector('[data-testid=' + id + ']'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }; set('pulse-poll-q', 'Costume theme?'); set('pulse-poll-options', 'Witches, Ghosts, Anything') })()" --click pulse-poll-add --eval "(() => { document.querySelector('[data-testid=poll-2]')?.scrollIntoView({ block: 'center' }); document.querySelector('[data-testid=pulse-polls-edit]')?.scrollIntoView({ block: 'center' }) })()" --only before`
  then
  `node scripts/shots.mjs --tag removed --url "/?stage=invite&p=local" --click pulse-see-all --eval "(() => { const set = (id, v) => { const el = document.querySelector('[data-testid=' + id + ']'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }; set('pulse-poll-q', 'Costume theme?'); set('pulse-poll-options', 'Witches, Ghosts, Anything') })()" --click pulse-poll-add --click pulse-poll-remove-2 --eval "(() => { document.querySelector('[data-testid=poll-1]')?.scrollIntoView({ block: 'center' }); document.querySelector('[data-testid=pulse-polls-edit]')?.scrollIntoView({ block: 'center' }) })()" --only before`
  (In "before", lines like "eval ... failed" and "click pulse-poll-add failed" are expected. Those test ids do not exist yet.)
- **Steps:**
  1. `src/ui/GuestHost.tsx`, the db import. Run `grep -n "from '../party/db'" src/ui/GuestHost.tsx`. If it prints `import { HOSTED, useCollection } from '../party/db'` (main today), replace that line with:
     ```tsx
     import { HOSTED, partyDb, useCollection } from '../party/db'
     ```
     If the line it prints already contains `partyDb` (host-own-1 added it), leave it as it is.
  2. `src/ui/GuestHost.tsx`, the icons import. Run `grep -n "from './icons'" src/ui/GuestHost.tsx`.
     - If it prints nothing, find:
       ```tsx
       import { cssVars } from './cssVars'
       ```
       and replace it with (once, in the whole file):
       ```tsx
       import { cssVars } from './cssVars'
       import { X } from './icons'
       ```
     - If it prints a line and `X` is already inside its braces, leave it.
     - If it prints a line without `X`, add `, X` as the last name inside its braces (for example `import { Plus } from './icons'` becomes `import { Plus, X } from './icons'`).
  3. `src/ui/GuestHost.tsx`. Find:
     ```tsx
     export function Pulse() {
     ```
     Replace with (the last line is the same `export function Pulse() {`, unchanged):
     ```tsx
     /** "Witches, Ghosts, Anything" as a poll's answers: trimmed, no blanks or repeats, at most four, each at most 24 characters */
     const optionsOf = (s: string) => [...new Set(s.split(',').map((o) => o.trim().slice(0, 24).trim()).filter(Boolean))].slice(0, 4)

     /** the host's own questions in See all: each poll with a remove (its votes go with it), then a question to ask */
     function AskPolls({ polls }: { polls: PollDoc[] }) {
       const [q, setQ] = useState('')
       const [opts, setOpts] = useState('')
       const options = optionsOf(opts)
       const ready = q.trim().length > 0 && options.length >= 2
       const ask = () => {
         if (!ready) return
         partyDb.add<PollDoc>('polls', { by: 'host', q: q.trim(), options })
         setQ('')
         setOpts('')
       }
       const drop = (poll: PollDoc) => {
         for (const vote of partyDb.list<VoteDoc>('votes')) {
           if (vote.pollId === poll.id) partyDb.remove('votes', vote.id)
         }
         partyDb.remove('polls', poll.id)
       }
       return (
         <div className="pulse__block" data-testid="pulse-polls-edit">
           <p className="pulse__label">Ask the guests</p>
           {polls.length > 0 && (
             <ul className="pulse__ask">
               {polls.map((p, i) => (
                 <li key={p.id} className="pulse__askrow">
                   <span>{p.q}</span>
                   <button type="button" className="pulse__askx" data-testid={`pulse-poll-remove-${i}`} aria-label={`Remove ${p.q}`} onClick={() => drop(p)}>
                     <X />
                   </button>
                 </li>
               ))}
             </ul>
           )}
           <form
             className="pulse__askform"
             onSubmit={(e) => {
               e.preventDefault()
               ask()
             }}
           >
             <input className="pulse__askin" data-testid="pulse-poll-q" placeholder="Costume theme?" maxLength={60} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Question" />
             <input className="pulse__askin" data-testid="pulse-poll-options" placeholder="Witches, Ghosts, Anything" value={opts} onChange={(e) => setOpts(e.target.value)} aria-label="Answers, split by commas" />
             <button type="submit" className="pulse__askgo" data-testid="pulse-poll-add" disabled={!ready}>
               Ask
             </button>
           </form>
         </div>
       )
     }

     export function Pulse() {
     ```
  4. `src/ui/GuestHost.tsx`, inside `Pulse`'s See all detail. Find:
     ```tsx
               {polls.length > 0 && (
                 <div className="pulse__block">
                   <p className="pulse__label">Polls</p>
     ```
     Replace with:
     ```tsx
               <AskPolls polls={polls} />

               {polls.length > 0 && (
                 <div className="pulse__block">
                   <p className="pulse__label">Polls</p>
     ```
  5. `src/ui/guest.css`. Find:
     ```css
     .pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
     ```
     Replace with:
     ```css
     .pulse__fine { margin: 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
     /* the host's own polls (See all): one line per question with its remove, then the question and its answers to ask */
     .pulse__ask { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; }
     .pulse__askrow { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 5px 0; font-size: 12.5px; font-weight: 750; }
     .pulse__askrow + .pulse__askrow { box-shadow: 0 -1px 0 rgba(255, 227, 207, 0.075); }
     .pulse__askrow span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
     .pulse__askx { flex: none; width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%; background: none; color: var(--peach-dim); }
     .pulse__askx:hover { background: var(--chip); color: var(--peach); }
     .pulse__askform { display: flex; flex-direction: column; gap: 6px; }
     .pulse__askin { background: var(--chip); color: var(--peach); border: 0; border-radius: 12px; padding: 8px 12px; font: inherit; font-size: 12.5px; font-weight: 700; }
     .pulse__askin::placeholder { color: var(--peach-faint); }
     .pulse__askin:focus { outline: none; box-shadow: inset 0 0 0 1.5px rgba(255, 227, 207, 0.3); }
     .pulse__askgo { align-self: flex-end; background: var(--chip); color: var(--peach); border: 0; border-radius: 12px; padding: 8px 14px; font: inherit; font-size: 12.5px; font-weight: 800; }
     .pulse__askgo:disabled { opacity: 0.45; cursor: default; }
     ```
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag removed`. Open `docs/local/evidence/host-own-2/compare.png` and check:
  - In the after half, the Pulse panel shows an "ASK THE GUESTS" block with three rows: "Scary movie at 11?", "Theme?" and "Costume theme?", each with a small close glyph at the right.
  - Both inputs are empty again (they show their placeholders) and the Ask button is dimmed.
  - In the phone frame, under Vote, a third poll "Costume theme?" shows three buttons: Witches, Ghosts, Anything.
  - Unchanged: the first two polls in the phone frame, and the Who block at the top of Pulse.
  Then open `docs/local/evidence/host-own-2/compare-removed.png`. In the after half, "Costume theme?" is gone from both the Ask block and the phone frame, and "Scary movie at 11?" and "Theme?" are still there.
- **Watch out:**
  - Corrected: the old brief stopped unless host-own-1's `pulse-potluck-edit` block and `.pulse__x` rule were present. Neither is needed now. The block goes directly above the existing Polls results block, which is on main today, and it has its own remove class `.pulse__askx`. The brief works with or without host-own-1. Do not rename or restyle any host-own-1 class.
  - Corrected: the form submits through an inline `onSubmit` that calls `e.preventDefault()`, so the React import (`import { useState, type ReactNode } from 'react'`) stays as it is. No `FormEvent` import is needed.
  - Checked: `X` is exported from `src/ui/icons.tsx` as `export const X = () => (`, and `partyDb.add<PollDoc>('polls', { by, q, options })` matches the `add` signature (it fills `id` and `at` itself, just like `partyDb.add<SlotDoc>` in `GuestSheet.tsx`).
  - `noUnusedLocals` is on. If host-own-1 already imports `partyDb` or `X`, do not import them a second time (steps 1 and 2 handle this with grep). A duplicate import fails the build.
  - `optionsOf` removes repeats on purpose. `GuestSheet.tsx` keys each poll option by its text (`key={o}`), so two equal answers would trigger a React key warning. Verify only with `p=local`. On a hosted party, writes go to Convex, and that path is not checked here.
- **Do not touch:** `convex/`, `src/party/db.ts`, `src/party/seed.ts` (the two seeded polls stay), `src/ui/GuestSheet.tsx`, the existing Polls results block, anything host-own-1 added.
- **Stop and set the row to `blocked` if:** any "find" snippet above is not in the file even after a grep; the build needs a file not listed here; anything asks for a new package or a change under `convex/`.
- **Done when:** at 1440x900, adding "Costume theme?" with "Witches, Ghosts, Anything" shows a third poll with three options under Vote in the phone frame, and removing it takes it out of both places while "Scary movie at 11?" and "Theme?" stay.
- **Report:** host-own-2 · lane/host-own-2 · <commit sha> · docs/local/evidence/host-own-2/ (compare.png, compare-removed.png) · not verified: hosted (Convex) add and remove, only `p=local`.
