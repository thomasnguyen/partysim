# guest-past-party: a past party says so instead of asking for an RSVP
- **Why:** open an invite after its date (`on=2025-10-31`) and the kicker already says "You were invited", but the card under it still says "Coming to your house.", offers "Add to calendar" for a night that is over, and asks Going / Maybe / Can't. The Contest section already says "Voting has closed". The card should say the same plain truth: "This party has happened.", with no calendar pill and no RSVP ask.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` is also edited by guest-poster (imports, the `GuestSections` line) and trailer-end-ask (imports, `GuestCard`'s observer effect, the RSVP row at lines 148-150). This row edits three other lines of `GuestCard`: the `kicker` line (86), the `<article>` line (107) and the `<h2>` line (127). In `src/ui/invite.css` it adds one rule after `.gcard__cal svg` (line 187); guest-poster only reads `.gcard__cal`, and trailer-end-ask adds after line 216. The new rule also hides trailer-end-ask's `.gcard__ask` line, so a past party never says "Are you coming?" once that row lands (the selector matches nothing until then).
- **Seen on 2026-11-12 (main 2087c35):** 390x844 `/?invite=1&to=Mabel&on=2025-10-31&at=20:00`: "YOU WERE INVITED", "Coming to your house.", "Add to calendar", and the three RSVP buttons with Going lit.
- **Read first:**
  - `src/ui/Invite.tsx`, in `function GuestCard(` (about line 65):
    - line 85 `const away = nightsAway(date)` (whole nights from today to the party's date; negative once the date has passed; `src/sim/clock.ts` line 27)
    - line 86 `const kicker = away > 1 ? ... : 'You were invited'` (the existing past wording)
    - line 107 `<article ref={card} className={`gcard${live ? ' gcard--live' : ''}`} data-testid="guest-card">`
    - line 127 `<h2 style={cssVars({ '--i': 0 })}>Coming to your house.</h2>`
    - line 131 the calendar button `className="gcard__cal"` (`guest-calendar`), line 150 the RSVP `<div className="gcard__rsvp" role="radiogroup" aria-label="Are you coming?">` (`rsvp-going|maybe|cant`). Neither line is edited; CSS hides both.
  - `src/ui/invite.css`: lines 181-187, `.gcard__cal { ... }`, `.gcard__cal:active { ... }`, `.gcard__cal svg { width: 16px; height: 16px; }`.
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel&on=2025-10-31&at=20:00" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --focus guest-card --note "A past party: This party has happened, no calendar pill, no RSVP buttons" --only before`
  then
  `node scripts/shots.mjs --tag future --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --same --only before`
- **Steps:**
1. `src/ui/Invite.tsx`. Find:
```tsx
  const kicker = away > 1 ? `You're invited · ${away} nights away` : away === 1 ? "You're invited · tomorrow night" : away === 0 ? "Tonight. You're invited" : 'You were invited'
```
Replace with:
```tsx
  const kicker = away > 1 ? `You're invited · ${away} nights away` : away === 1 ? "You're invited · tomorrow night" : away === 0 ? "Tonight. You're invited" : 'You were invited'
  // the night is over: the card says so and drops the calendar pill and the RSVP ask; the party record below stays
  const past = away < 0
```
2. `src/ui/Invite.tsx`. Find:
```tsx
    <article ref={card} className={`gcard${live ? ' gcard--live' : ''}`} data-testid="guest-card">
```
Replace with:
```tsx
    <article ref={card} className={`gcard${live ? ' gcard--live' : ''}${past ? ' is-past' : ''}`} data-testid="guest-card">
```
3. `src/ui/Invite.tsx`. Find:
```tsx
        <h2 style={cssVars({ '--i': 0 })}>Coming to your house.</h2>
```
Replace with:
```tsx
        <h2 style={cssVars({ '--i': 0 })} data-testid="guest-headline">
          {past ? 'This party has happened.' : 'Coming to your house.'}
        </h2>
```
4. `src/ui/invite.css`. Find:
```css
.gcard__cal svg { width: 16px; height: 16px; }
```
Replace with:
```css
.gcard__cal svg { width: 16px; height: 16px; }
/* a party whose date has passed (Invite.tsx `past`): no calendar pill and no RSVP ask; .gcard__ask is trailer-end-ask's line, if merged */
.gcard.is-past .gcard__cal, .gcard.is-past .gcard__rsvp, .gcard.is-past .gcard__ask { display: none; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots both saved tags). Open `docs/local/evidence/guest-past-party/compare.png` and check:
  - after: the card's headline reads "This party has happened." on one line; "Friday, October 31 · 8 pm" stays under it.
  - after: no "Add to calendar" pill and no Going / Maybe / Can't buttons; the "6 going" chip and the Bring / Tonight / Vote / Contest / Wall strip are still there, and the gap where the buttons were is closed (no empty band).
  - unchanged: "YOU WERE INVITED", "MABEL.", "FRIDAY OCT 31.", Watch the trailer.
  - In `compare-future.png` (a party two nights away) both sides match: "Coming to your house.", the calendar pill and the three RSVP buttons are all there.
- **Watch out:**
  - `past` is `away < 0`, the same test the kicker already uses for "You were invited". After midnight on the party night itself `away` is -1, so a guest opening the link at 12:30 am sees the past state while the party is still on. That matches the kicker today; do not change `nightsAway` or the kicker.
  - Hide with the CSS rule only. Do not wrap the calendar button or the RSVP `div` in a condition: trailer-end-ask edits the RSVP lines and a wrap there would conflict.
  - The host's stage 3 phone preview uses the same `GuestCard`; with a past party date it shows the same past state. That is intended.
  - `data-testid="guest-headline"` is new; add it exactly as written (scripts will click and read it).
  - No colour, no new token, no animation. The `h2` keeps its `--i` stagger.
- **Do not touch:** the kicker wording, `nightsAway` in `src/sim/clock.ts`, the RSVP row markup (lines 148-160), `useReply`, `src/ui/Contest.tsx`, `src/ui/GuestSheet.tsx`, the `.gcard__rsvp` rules.
- **Stop and set the row to `blocked` if:** any Find block does not match exactly once (`grep -cF` each), `const away = nightsAway(date)` is no longer in `GuestCard`, or the headline wraps to two lines at 390x844.
- **Done when:** at 390x844 `/?invite=1&to=Mabel&on=2025-10-31` shows "This party has happened." (`guest-headline`) with no `guest-calendar` and no visible `rsvp-going`, and `/?invite=1&to=Mabel` is unchanged.
- **Report:** row id `guest-past-party`; lane `lane/guest-past-party`; commit hash; evidence `docs/local/evidence/guest-past-party/` (compare.png, compare-future.png); not verified: the 1440x900 laptop pane, the host's stage 3 preview with a past date, and that Bring and the Wall still take posts for a past party (they do today; this row leaves them).
