# guest-your-night: a "Your night" list after Going
- **Why:** a guest who said yes sees what they signed up for and what is still open.
- **Size:** M · **After:** none (poll-change-vote, named below, is merged and its edits are already in the file) · **Overlaps lane:** `src/ui/GuestSheet.tsx` and `src/ui/guest.css` (poll-change-vote edits other blocks), `docs/FEATURES.md` Guest page section (poll-change-vote edits the Drive it and Gotchas lines; this row adds a new line after the States line)
- **Read first:**
  - `src/ui/GuestSheet.tsx`: `function Section({ id, label, status, help, children }` (about line 37, unchanged), `function Potluck({ w }: { w: Who }) {` (about line 175, unchanged; the guest's name is `w.who`), `const goTo = (el: HTMLElement | null, id: string) => {` (about line 241, unchanged; it finds `[data-section="<id>"]` inside `el.closest('.gcard')`), the comment `/** the sections, in the jump strip's order; ...` and `export function GuestSections({ w, startMin }: { w: Who; startMin?: number }) {` (about lines 548-549).
  - `src/ui/guestKit.tsx`. Read it only. `export const sameName = (a: string | null | undefined, b: string | null | undefined) =>` and `export function useSignups() {` (returns `{ all, forEvent }`).
  - `src/party/seed.ts`. Read it only. Ozzie: going, costume 'Swamp thing, with real moss', slot 'Ice', a signup on `ev-game` (Beer pong). Mabel: going, 'A very tired vampire', no slot, no signup. Basil: maybe. Tilda: cant.
  - `src/ui/guest.css`: `.pot__row {` (about line 126) and `.pot__claim:active { transform: scale(1.05, .95); }` (about line 143), both unchanged.
- **Before you change code, shoot the before:** run all three of these:
  - `node scripts/shots.mjs --url "/?invite=1&to=Ozzie&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --eval "document.querySelector('[data-testid=guest-mine]')?.scrollIntoView({ block: 'start' })" --only before`
  - `node scripts/shots.mjs --url "/?invite=1&to=Mabel&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --eval "document.querySelector('[data-testid=guest-mine]')?.scrollIntoView({ block: 'start' })" --tag mabel --only before`
  - `node scripts/shots.mjs --url "/?invite=1&to=Basil&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --eval "document.querySelector('[data-testid=guest-mine]')?.scrollIntoView({ block: 'start' })" --tag basil --only before`
- **Steps:**
  1. `src/ui/GuestSheet.tsx`: find:
     ```tsx
     /** the sections, in the jump strip's order; `startMin` is the night's start (the link's, else the store's), for the games' clock */
     ```
     Replace with:
     ```tsx
     /* ---------- Your night: what this guest said yes to, first under the RSVP row ---------- */

     /** going: what they bring, play and wear, each empty row a link to where it is chosen; maybe and can't: one line */
     function Mine({ w, startMin }: { w: Who; startMin: number }) {
       const replies = useCollection<ReplyDoc>('replies')
       const slots = useCollection<SlotDoc>('potluck')
       const { all } = useSignups()
       const events = useToy((s) => s.party.events)
       const reply = replies.find((r) => sameName(r.by, w.who))
       if (!reply) return null
       if (reply.answer === 'maybe')
         return (
           <Section id="mine" label="Your reply">
             <p className="gsec__help" data-testid="mine-maybe">
               Maybe is fine. The host sees it.
             </p>
           </Section>
         )
       if (reply.answer === 'cant')
         return (
           <Section id="mine" label="Your reply">
             <p className="gsec__help" data-testid="mine-cant">
               We'll miss you. Leave the host a line on the wall.{' '}
               <button
                 type="button"
                 className="tn__link"
                 onClick={(e) => {
                   goTo(e.currentTarget, 'wall')
                   e.currentTarget.closest('.gcard')?.querySelector<HTMLInputElement>('[data-testid="comment-input"]')?.focus({ preventScroll: true })
                 }}
                 data-testid="mine-cant-wall"
               >
                 Write on the wall
               </button>
             </p>
           </Section>
         )
       const bring = slots.filter((s) => sameName(s.claimedBy, w.who)).map((s) => s.item)
       const play = all
         .filter((s) => sameName(s.by, w.who))
         .flatMap((s) => {
           const ev = events.find((e) => e.id === s.event)
           return ev ? [`${ev.label} · ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}`] : []
         })
       return (
         <Section id="mine" label="Your night" help="What you said yes to.">
           <ul className="pot">
             <li className="pot__row" data-testid="mine-bring">
               <span className="mine__k">Bring</span>
               {bring.length ? (
                 <span className="pot__item">{bring.join(', ')}</span>
               ) : (
                 <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'potluck')}>
                   Pick a dish
                 </button>
               )}
             </li>
             <li className="pot__row" data-testid="mine-play">
               <span className="mine__k">Play</span>
               {play.length ? (
                 <span className="pot__item">{play.join(', ')}</span>
               ) : (
                 <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'tonight')}>
                   Say you're in on a game
                 </button>
               )}
             </li>
             <li className="pot__row" data-testid="mine-costume">
               <span className="mine__k">Costume</span>
               {reply.costume ? (
                 <span className="pot__item">{reply.costume}</span>
               ) : (
                 <button type="button" className="tn__link" onClick={(e) => goTo(e.currentTarget, 'contest')}>
                   Enter the contest
                 </button>
               )}
             </li>
           </ul>
         </Section>
       )
     }

     /** the sections, in the jump strip's order; `startMin` is the night's start (the link's, else the store's), for the games' clock */
     ```
  2. `src/ui/GuestSheet.tsx`: find:
     ```tsx
       const storeStart = useToy((s) => s.party.startMin)
       return (
         <>
           <Potluck w={w} />
           <Tonight w={w} startMin={startMin ?? storeStart} />
     ```
     Replace with:
     ```tsx
       const storeStart = useToy((s) => s.party.startMin)
       const start = startMin ?? storeStart
       return (
         <>
           <Mine w={w} startMin={start} />
           <Potluck w={w} />
           <Tonight w={w} startMin={start} />
     ```
  3. `src/ui/guest.css`: find:
     ```css
     .pot__claim:active { transform: scale(1.05, .95); }
     ```
     Replace with:
     ```css
     .pot__claim:active { transform: scale(1.05, .95); }
     /* Your night (GuestSheet Mine): each row opens on its caps word */
     .mine__k { flex: none; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; color: var(--peach-dim); }
     ```
  4. `docs/FEATURES.md`, `## Guest page` section: find `trailer playing (the page hides).` (the end of the States line) and replace it with that same text followed by a line break and one new line, so the result is exactly:
     ```md
     trailer playing (the page hides).
     - **Your night:** `guest-mine`, first under the RSVP row once the guest has replied. Going shows `mine-bring`, `mine-play`, `mine-costume`, each empty row a link to its section; maybe shows `mine-maybe`; can't shows `mine-cant` with `mine-cant-wall`.
     ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs`, `node scripts/shots.mjs --tag mabel` and `node scripts/shots.mjs --tag basil`. Open docs/local/evidence/guest-your-night/compare.png and check:
  - In the after half (Ozzie), "YOUR NIGHT" with "What you said yes to." and three rows: BRING Ice, PLAY "Beer pong · 9:15 pm" (or whatever time the night's start gives), COSTUME "Swamp thing, with real moss".
  - In compare-mabel.png's after half, COSTUME "A very tired vampire", plus the underlined links "Pick a dish" and "Say you're in on a game".
  - In compare-basil.png's after half, "YOUR REPLY" and "Maybe is fine. The host sees it."
  - Unchanged: the jump strip still has its five chips (no "Your night" chip), and Bring still follows with its six slots.
- **Watch out:**
  - Correction: the FEATURES edit is now a new line after the Guest page States line, not a change to the "Drive it" line, because poll-change-vote edits that same line. Do not touch the Drive it or Gotchas lines.
  - Checked: `GuestSections` renders inside `<article className="gcard ...">` (`src/ui/Invite.tsx`, `GuestCard`), and `Wall` (with `comment-input`) is one of its sections, so `closest('.gcard')` finds the wall input in both the guest page and the stage 3 phone frame.
  - Every hook (`useCollection` twice, `useSignups`, `useToy`) runs before the first `return`. Keep that order or `react/rules-of-hooks` fails. All the imports `Mine` needs are already at the top of `GuestSheet.tsx` (`useCollection`, `ReplyDoc`, `SlotDoc`, `formatClock`, `useToy`, `sameName`, `useSignups`, `Who`); `goTo` is a `const` defined above, so it is in scope. Add no import.
  - The guest's name is `w.who` (a `string`, `''` when unnamed). `sameName` returns false for `''`, so an unnamed guest sees nothing. Do not add `mine` to `JUMPS_ALL`; the jump strip stays five chips.
  - Maybe and can't render inside a `Section` (`id="mine"`, label "Your reply") so the separators and spacing match the other sections. `guest-mine` is their root too.
- **Do not touch:** `src/party/*`, `src/ui/guestKit.tsx`, `src/ui/Contest.tsx`, `JumpStrip`, `Potluck`, `Polls`.
- **Stop and set the row to `blocked` if:** `export function GuestSections` or `const goTo =` is not found even after grep, or the change needs a file not listed here.
- **Done when:** `to=Ozzie` shows "Your night" with Ice, Beer pong and its time, and his costume; `to=Basil` shows the one Maybe line.
- **Report:** row id `guest-your-night`; lane `lane/guest-your-night`; the commit hash; evidence `docs/local/evidence/guest-your-night/`; not verified: the can't line (`to=Tilda`) and its focus on the wall input, and the 1440x900 laptop pane.
