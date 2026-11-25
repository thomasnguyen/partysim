# haunt-past-hidden: a party that has happened stops offering "Haunt someone else"
- **Why:** open an invite after its date and the card says "This party has happened." and drops the calendar pill and the RSVP ask, but right under them the guest is still offered "Haunt someone else", which makes a fresh invite link to a night that is over.
- **Size:** S · **After:** none · **Overlaps lane:** jump-bring-hidden, where-map-nowrap and guest-fine-print edit other lines of `src/ui/Invite.tsx` (204, 176, 211); this row edits line 208 only; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Mabel&on=2026-11-01`, door, Escape: "YOU WERE INVITED", "This party has happened.", the "6 going" chip, the jump strip, then the "Haunt someone else" pill (`haunt-open`).
- **Read first:**
  - `src/ui/Invite.tsx` lines 121-124, in `function GuestCard(`: `const away = nightsAway(date)`, the kicker, and `const past = away < 0` (with its comment: "the night is over: the card says so and drops the calendar pill and the RSVP ask").
  - `src/ui/Invite.tsx` line 208: `{live && <HauntSomeone />}`.
  - `src/ui/HauntSomeone.tsx` (read only): shows its pill only after a trailer has played on the page; it does not know the date.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel&on=2026-11-01" --phone --click guest-door --press Escape --focus guest-rsvp --note "a past party: no Haunt someone else pill under the strip" --only before`
- **Steps:**
1. `src/ui/Invite.tsx`. Find:
```tsx
        {live && <HauntSomeone />}
```
Replace with:
```tsx
        {live && !past && <HauntSomeone />}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and an upcoming party: `node scripts/shots.mjs --tag upcoming --url "/?invite=1&to=Mabel" --phone --click guest-door --press Escape --focus haunt-open --same --note "an upcoming party still offers Haunt someone else"`. Open `docs/local/evidence/haunt-past-hidden/compare.png` and `compare-upcoming.png` and check:
  - compare.png after: under the jump strip comes "YOUR NIGHT" directly; before: the "Haunt someone else" pill sits between them.
  - compare-upcoming.png (`--same`): the pill is there on both sides.
- **Watch out:**
  - Use the `past` constant that already exists in `GuestCard`; do not compute the date again or import `nightsAway` into `HauntSomeone.tsx`.
  - A party happening tonight (`away === 0`) is not past and keeps the pill.
- **Do not touch:** `src/ui/HauntSomeone.tsx`, `src/ui/haunt.css`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF '{live && <HauntSomeone />}' src/ui/Invite.tsx` prints 1); or `const past = away < 0` is not in `GuestCard`.
- **Done when:** at 390x844 a past invite (`on=2026-11-01`) shows no "Haunt someone else" pill; an upcoming one still does.
- **Report:** row id `haunt-past-hidden`; lane `lane/haunt-past-hidden`; commit hash; evidence `docs/local/evidence/haunt-past-hidden/` (the compare pngs); not verified: the hosted case where the host's night (not the link) sets the date; same `past` value.
