# poll-change-vote: a guest can change their poll vote
- **Why:** a guest who tapped the wrong option can tap another bar and their vote moves there.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/GuestSheet.tsx` and `src/ui/guest.css` (guest-your-night edits other blocks), `src/ui/guest.css` (host-own-1, another block), `docs/FEATURES.md` Guest page section (guest-your-night adds a new line after the States line; this row edits the Drive it and Gotchas lines only)
- **Read first:**
  - `src/ui/GuestSheet.tsx`, `function Polls({ w }: { w: Who }) {` (about line 442). Look at the `mine ?` branch: `{mine ? (` then `<ul className={`poll__bars${justVoted.includes(p.id) ? ' is-new' : ''}`}>`. `pi` is the poll's index from `polls.map((p, pi) => {`.
  - `src/ui/guest.css`, the Vote block that starts `/* ---------- Vote ---------- */` (about line 333). `.poll__bar {` has `position: relative; ... overflow: hidden;`.
  - `src/party/db.ts`. Read it only. `update<T extends Doc = Doc>(c: Collection, id: string, patch: Partial<T>): void`.
  - `docs/FEATURES.md`, the `## Guest page` section (about lines 251-258).
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel&p=local" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --click jump-polls --click poll-0-bar-0 --only before`. The guest link opens on a door. Clicking it starts the trailer, and the eval ends the trailer. In the before shot, the `poll-0-bar-0` click logs "failed". That is expected.
- **Steps:**
  1. `src/ui/GuestSheet.tsx`: change the help text. Find:
     ```tsx
         <Section id="polls" label="Vote" status={`${total} ${total === 1 ? 'vote' : 'votes'}`} help="Pick one. The results show once you have.">
     ```
     Replace with:
     ```tsx
         <Section id="polls" label="Vote" status={`${total} ${total === 1 ? 'vote' : 'votes'}`} help="Pick one. The results show once you have; tap another to change it.">
     ```
  2. `src/ui/GuestSheet.tsx`: make each bar a button that moves the vote. Find:
     ```tsx
                  <li key={o} className={`poll__bar${n[oi] === top ? ' lead' : ''}${mine.option === oi ? ' mine' : ''}`} style={cssVars({ '--v': sum ? n[oi] / sum : 0, '--i': oi })}>
                    <span className="poll__fill" aria-hidden="true" />
                    <span className="poll__label">{o}</span>
                    <b>{sum ? Math.round((n[oi] / sum) * 100) : 0}%</b>
                  </li>
     ```
     Replace with:
     ```tsx
                  <li key={o} className={`poll__bar${n[oi] === top ? ' lead' : ''}${mine.option === oi ? ' mine' : ''}`} style={cssVars({ '--v': sum ? n[oi] / sum : 0, '--i': oi })}>
                    <span className="poll__fill" aria-hidden="true" />
                    <span className="poll__label">{o}</span>
                    <b>{sum ? Math.round((n[oi] / sum) * 100) : 0}%</b>
                    {/* the whole bar moves the vote: one update, so the poll's total never changes */}
                    <button
                      type="button"
                      className="poll__pick"
                      aria-label={`Vote for ${o}`}
                      aria-pressed={mine.option === oi}
                      onClick={() => {
                        if (oi !== mine.option) partyDb.update<VoteDoc>('votes', mine.id, { option: oi })
                      }}
                      data-testid={`poll-${pi}-bar-${oi}`}
                    />
                  </li>
     ```
  3. `src/ui/guest.css`: find:
     ```css
     .poll__bar.lead b { color: var(--sun-core); }
     ```
     Replace with:
     ```css
     .poll__bar.lead b { color: var(--sun-core); }
     /* the bar's button lies over the whole bar (GuestSheet Polls), so the bar's own layout is untouched */
     .poll__bar { transition: transform var(--dur-instant) var(--ease-glide); }
     .poll__bar:active { transform: scale(.98); }
     .poll__pick { position: absolute; inset: 0; z-index: 1; border-radius: inherit; }
     .poll__pick:focus-visible { outline-offset: -2px; }
     ```
  4. `docs/FEATURES.md`: find `` Vote `guest-polls`: `poll-<i>`, `poll-<i>-opt-<j>`. `` and replace it with `` Vote `guest-polls`: `poll-<i>`, `poll-<i>-opt-<j>`; once voted, `poll-<i>-bar-<j>` moves the vote to that option. ``
  5. `docs/FEATURES.md`: in the same section's Gotchas line, find ` A poll vote cannot be changed in the UI.` (it has a leading space) and delete it. Leave the rest of the line as it is.
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs`. Open docs/local/evidence/poll-change-vote/compare.png and check:
  - In the after half, the first poll ("Scary movie at 11?") has "· you" after Hereditary instead of after Scream. This "· you" mark is what the acceptance calls the ring.
  - In the after half, the percentages read Hereditary 71%, Scream 0%, The Thing 29% (before: 57%, 14%, 29%).
  - In the after half, the Vote header still reads "13 votes".
  - Unchanged: the second poll ("Theme?") and its bars look the same in both halves.
  - Unchanged: the bars have the same height, padding and label layout as before. No outline or button chrome shows.
- **Watch out:**
  - Correction: the brief said to wrap the bar's children in a `display: contents` button. Do not do that. A button laid over the bar (`position: absolute; inset: 0`) keeps the layout exactly the same. The bar already has `position: relative` and `overflow: hidden`, and no transition of its own, so the new `.poll__bar` transition rule overrides nothing.
  - Correction: the brief said to add `p.id` to `justVoted`. Do not touch `justVoted`. If you add it, `.is-new` replays the grow-from-zero animation on every bar. The fill's existing `transition: transform` already glides the bars to their new widths.
  - There is no ring style on the voter's bar. The marker is `.poll__bar.mine .poll__label::after { content: ' · you' }`. Do not add a ring.
  - `mine` is a `const`, so TypeScript keeps it narrowed inside the `onClick` closure. Do not add a `!` assertion: `typescript/no-unnecessary-type-assertion` fails lint. `VoteDoc` and `partyDb` are already imported.
  - In `docs/FEATURES.md`, edit only the Drive it line (step 4) and the Gotchas line (step 5) of `## Guest page`. Do not touch the States line: guest-your-night inserts a new line right after it, and keeping the lines apart lets both lanes merge.
- **Do not touch:** `src/party/db.ts`, `src/party/seed.ts`, the unvoted branch (`poll__opts`, which keeps `poll-<i>-opt-<j>`), `.poll__fill`, the `bar-in` animation.
- **Stop and set the row to `blocked` if:** the `<li key={o} className={`poll__bar` snippet is not in `src/ui/GuestSheet.tsx` even after grep, the change needs any file not listed here, or a write needs `convex/`.
- **Done when:** in the Vote section, tapping another bar moves the "· you" mark and the percentages, and the vote total is unchanged.
- **Report:** row id `poll-change-vote`; lane `lane/poll-change-vote`; the commit hash; evidence `docs/local/evidence/poll-change-vote/`; not verified: changing a vote against the hosted (Convex) backend, which was checked with `p=local` only.
