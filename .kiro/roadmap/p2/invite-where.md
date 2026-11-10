# invite-where: a Where line and Map link on the guest page
- **Why:** the guest page says where the party is, with a map link.
- **Size:** M · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` (3 lanes: trailer-end-ask edits other parts of `GuestCard`, invite-send-kit edits the aside after the link line), `src/ui/inviteLink.ts` (copy-says-truth and invite-send-kit, other lines), `src/ui/invite.css` (invite-send-kit and trailer-end-ask, other lines), `docs/FEATURES.md` Stage 3 section (each lane adds its own line in a different place)
- **Read first:**
  - `src/ui/inviteLink.ts`: `interface InviteState {` (about line 11; it ends with `setTo: (to: string) => void` then `}`), `export const useInvite = create<InviteState>((set) => ({` (about line 19), `export const inviteLink = (to: string) => {` (about line 37, ends with `return `${location.origin}/?${q.toString()}``), `export const readLink = () => {` (about line 63). `partyDb` is already imported (line 9).
  - `src/ui/Invite.tsx`: `function GuestCard({ to, date, startMin, events, cover, live }` (about line 63), `<p className="gcard__when" style={cssVars({ '--i': 1 })}>` (about line 104), `export function InviteStage() {` (about line 158), `<GuestCard to={link.to} date={date} startMin={startMin} events={events} live />` (about line 269).
  - `src/party/db.ts`. Read it only. `pref(key: string): string | null` and `setPref(key: string, value: string): void`.
  - `src/ui/invite.css`: the stagger selector `.gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick {` (about line 181) and the reduced-motion block (about line 297).
- **Before you change code, shoot the before:** run both of these:
  - `node scripts/shots.mjs --url "/?stage=invite" --eval "const i = document.querySelector('[data-testid=invite-where]'); if (i) { i.focus(); i.value = '13 Hollow Lane, ring twice'; i.blur() }" --eval "const p = document.createElement('pre'); p.textContent = document.querySelector('[data-testid=invite-link]')?.title || ''; p.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:99;margin:0;padding:8px;max-width:1100px;white-space:pre-wrap;font:12px/1.4 monospace;color:#fff;background:#000'; document.body.append(p)" --only before`
  - `node scripts/shots.mjs --url "/?invite=1&to=Mabel&p=local&on=2026-11-14&at=20:00&wh=13+Hollow+Lane%2C+ring+twice" --phone --click guest-door --eval "__toyStore.getState().setCinematic(false)" --tag guest --only before`
- **Steps:**
  1. `src/ui/inviteLink.ts`, in `interface InviteState`: find:
     ```ts
       setTo: (to: string) => void
     }
     ```
     Replace with:
     ```ts
       setTo: (to: string) => void
       /** the host's Where line: saved on this device, sent in the link as `wh`, shown only on the guest page */
       where: string
       setWhere: (where: string) => void
     }
     ```
  2. `src/ui/inviteLink.ts`: find:
     ```ts
     export const useInvite = create<InviteState>((set) => ({
     ```
     Replace with:
     ```ts
     export const useInvite = create<InviteState>((set) => ({
       where: partyDb.pref('where') ?? '',
       setWhere: (s) => {
         const where = s.trim().slice(0, 80)
         partyDb.setPref('where', where)
         set({ where })
       },
     ```
  3. `src/ui/inviteLink.ts`, in `inviteLink`: find:
     ```ts
       if (ev) q.set('ev', ev)
       return `${location.origin}/?${q.toString()}`
     ```
     Replace with:
     ```ts
       if (ev) q.set('ev', ev)
       // last: the Where line rides in the link, so anyone holding the link can read it
       const wh = useInvite.getState().where
       if (wh) q.set('wh', wh)
       return `${location.origin}/?${q.toString()}`
     ```
  4. `src/ui/inviteLink.ts`, in `readLink`: find:
     ```ts
         events: q.get('ev')?.slice(0, 90) ?? undefined,
       }
     ```
     Replace with:
     ```ts
         events: q.get('ev')?.slice(0, 90) ?? undefined,
         where: q.get('wh')?.trim().slice(0, 80) || undefined,
       }
     ```
  5. `src/ui/Invite.tsx`: find:
     ```tsx
     function GuestCard({ to, date, startMin, events, cover, live }: { to: string; date: string; startMin: number; events: string | null; cover?: string | null; live?: boolean }) {
     ```
     Replace with:
     ```tsx
     function GuestCard({ to, date, startMin, events, cover, live, where }: { to: string; date: string; startMin: number; events: string | null; cover?: string | null; live?: boolean; where?: string }) {
     ```
  6. `src/ui/Invite.tsx`: find:
     ```tsx
             <p className="gcard__when" style={cssVars({ '--i': 1 })}>
               {dateLine(date, startMin)}
             </p>
     ```
     Replace with:
     ```tsx
             <p className="gcard__when" style={cssVars({ '--i': 1 })}>
               {dateLine(date, startMin)}
             </p>
             {where && (
               <p className="gcard__where" style={cssVars({ '--i': 2 })} data-testid="guest-where">
                 {where} ·{' '}
                 <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(where)}`} target="_blank" rel="noopener noreferrer" data-testid="guest-map">
                   Map
                 </a>
               </p>
             )}
     ```
  7. `src/ui/Invite.tsx`, in `InviteStage`: find:
     ```tsx
       const poster = useInvite((s) => s.poster)
       const copied = useInvite((s) => s.copied)
     ```
     Replace with:
     ```tsx
       const poster = useInvite((s) => s.poster)
       const copied = useInvite((s) => s.copied)
       const where = useInvite((s) => s.where)
       const setWhere = useInvite((s) => s.setWhere)
     ```
  8. `src/ui/Invite.tsx`: find:
     ```tsx
                 <GuestCard to={to} date={party.date} startMin={party.startMin} events={events} cover={poster} />
     ```
     Replace with:
     ```tsx
                 <GuestCard to={to} date={party.date} startMin={party.startMin} events={events} cover={poster} where={where} />
     ```
  9. `src/ui/Invite.tsx`, in the aside: find:
     ```tsx
             </div>
             <p className="inv__link" data-testid="invite-link" title={inviteLink(to)}>
     ```
     Replace with:
     ```tsx
             </div>
             <label className="scard__kicker" htmlFor="invite-where">
               Where
             </label>
             <input
               id="invite-where"
               className="inv__where"
               defaultValue={where}
               placeholder="13 Hollow Lane, ring twice"
               maxLength={80}
               autoComplete="off"
               onBlur={(e) => setWhere(e.currentTarget.value)}
               onKeyDown={(e) => {
                 if (e.key === 'Enter') setWhere(e.currentTarget.value)
               }}
               data-testid="invite-where"
             />
             <p className="inv__note">Only on the guest page, never in the trailer or the poster. Anyone with the link can see it.</p>
             <p className="inv__link" data-testid="invite-link" title={inviteLink(to)}>
     ```
  10. `src/ui/Invite.tsx`, in `GuestPage`: find:
      ```tsx
              <GuestCard to={link.to} date={date} startMin={startMin} events={events} live />
      ```
      Replace with:
      ```tsx
              <GuestCard to={link.to} date={date} startMin={startMin} events={events} where={link.where} live />
      ```
  11. `src/ui/invite.css`: find:
      ```css
      .gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick {
      ```
      Replace with:
      ```css
      .gcard__body > h2, .gcard__when, .gcard__where, .gcard__events, .gcard__body > .gstick {
      ```
  12. `src/ui/invite.css`: find:
      ```css
        .gcard__kicker, .gcard__name, .gcard__date, .gcard__rule, .gcard__play, .gcard__body > h2, .gcard__when, .gcard__events, .gcard__body > .gstick { animation: none; }
      ```
      Replace with:
      ```css
        .gcard__kicker, .gcard__name, .gcard__date, .gcard__rule, .gcard__play, .gcard__body > h2, .gcard__when, .gcard__where, .gcard__events, .gcard__body > .gstick { animation: none; }
      ```
  13. `src/ui/invite.css`: find:
      ```css
      .gcard__events { margin: -4px 0 2px; font-size: 13.5px; font-weight: 650; line-height: 1.35; color: var(--peach-dim); }
      ```
      Replace with:
      ```css
      .gcard__events { margin: -4px 0 2px; font-size: 13.5px; font-weight: 650; line-height: 1.35; color: var(--peach-dim); }
      /* the host's Where line under the date, with its Map link */
      .gcard__where { margin: -4px 0 0; font-size: 13px; font-weight: 700; line-height: 1.35; color: var(--peach-dim); overflow-wrap: anywhere; }
      .gcard__where a { color: var(--peach); text-decoration: underline; text-underline-offset: 2px; }
      /* stage 3's Where field, in the side column */
      .inv__where {
        width: 100%; height: 36px; padding: 0 12px; border: 0; border-radius: 12px; background: var(--chip); color: var(--peach);
        font: inherit; font-size: 13px; font-weight: 700;
      }
      .inv__where::placeholder { color: var(--peach-faint); }
      .inv__where:focus-visible { outline: none; box-shadow: inset 0 0 0 1.5px rgba(255, 201, 63, .6); }
      .inv__note { margin: -4px 0 0; font-size: 12px; font-weight: 600; line-height: 1.4; color: var(--peach-faint); }
      ```
  14. `docs/FEATURES.md`, `## Stage 3` section: find `poster grabbed from the canvas after about 1.4 s.` (the end of the States line) and replace it with that same text followed by a line break and one new line, so the result is exactly:
      ```md
      poster grabbed from the canvas after about 1.4 s.
      - **Where:** `invite-where` in the side column (saved on this device as the `where` pref, sent in the link as `wh`; anyone holding the link can read it). The guest page shows it under the date as `guest-where` with a `guest-map` link.
      ```
- **Check:** `npm run check` passes, then run `node scripts/shots.mjs` and `node scripts/shots.mjs --tag guest`. Open docs/local/evidence/invite-where/compare.png and check:
  - In the after half, the phone frame shows "13 Hollow Lane, ring twice · Map" right under the orange date line.
  - The side column has a "WHERE" label, the field holding the address, and the grey "Only on the guest page…" line.
  - The black box at the bottom left ends with `&wh=13+Hollow+Lane%2C+ring+twice`. Before, it had no `wh=`.
  - In compare-guest.png's after half (390x844), "13 Hollow Lane, ring twice · Map" sits under the date. Unchanged: the RSVP row and the name and date poster.
- **Watch out:**
  - Correction: steps 1 and 2 used to find the `setTo: (to) => set({ to, copied: false }),` line, which copy-says-truth rewrites. They now anchor on `setTo: (to: string) => void` / `}` in the interface and on the `create<InviteState>((set) => ({` line, which no other lane changes, so this row has no After and works whether or not copy-says-truth is on main. If you see `failed` lines in the interface or store, keep them.
  - Correction: the FEATURES edit is a new line under the States line, not a change to the long "Drive it" line (invite-send-kit and host-own-1 add their own lines elsewhere in this section). The side note class is `.inv__note`, not `.inv__more` (invite-send-kit adds `.inv__more`).
  - Correction: `scripts/shots.mjs` has no fill step. The input is uncontrolled (`defaultValue`), so the eval sets `.value` and calls `.blur()`. React's `onBlur` fires on that `focusout`. The URL encoder writes spaces as `+` (`13+Hollow+Lane`); the Map `href` uses `encodeURIComponent` (`13%20Hollow%20Lane`). Both are right.
  - The only address anywhere (code, docs, screenshots) is the invented "13 Hollow Lane, ring twice". Never `dangerouslySetInnerHTML`. React escapes `{where}`.
  - Put this line in your report as written: "The Where text travels in the link's `wh` query parameter, so anyone holding the link can read it."
- **Do not touch:** `src/trailer/*`, `src/ui/PosterButton.tsx`, `src/party/db.ts`, the title cards, the poster, the `inv__link` paragraph itself.
- **Stop and set the row to `blocked` if:** any find snippet above is not in its file even after grep, the change needs a file not listed here, or a write under `convex/` seems needed.
- **Done when:** typing "13 Hollow Lane, ring twice" in `invite-where` shows it under the date in the phone frame with a Map link, and the guest link opened at 390x844 shows `guest-where` with `guest-map`.
- **Report:** row id `invite-where`; lane `lane/invite-where`; the commit hash; evidence `docs/local/evidence/invite-where/`; the line "The Where text travels in the link's `wh` query parameter, so anyone holding the link can read it."; not verified: that the Map link opens the right place in Google Maps.
