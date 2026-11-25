# where-map-nowrap: the guest page's "· Map" link never starts a line on its own
- **Why:** when the host's Where line is long enough to wrap, the guest card breaks it right before the separator: the second line reads "· Map", a dot at the start of a line with the link hanging after it. The dot and "Map" should travel with the address's last word.
- **Size:** S · **After:** none · **Overlaps lane:** jump-bring-hidden, haunt-past-hidden and guest-fine-print edit other lines of `src/ui/Invite.tsx` (204, 208, 211); this row edits line 176 only; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Mabel&wh=13%20Hollow%20Lane%2C%20ring%20twice%20and%20wait%20by%20the%20gate%20for%20the%20bat`, door, Escape: line one "13 Hollow Lane, ring twice and wait by the gate for the bat", line two "· Map".
- **Read first:**
  - `src/ui/Invite.tsx` lines 174-181, in `GuestCard`: `{where && ( <p className="gcard__where" … data-testid="guest-where"> {where} ·{' '} <a href={…google maps…} … data-testid="guest-map">Map</a> </p> )}`.
  - `src/ui/invite.css` line 202 (read only): `.gcard__where { … overflow-wrap: anywhere; }`, which only breaks inside a word that would overflow; it does not affect this.
  - The Where line is at most 80 characters (`setWhere` in `src/ui/inviteLink.ts`), so it wraps on a phone often.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Mabel&wh=13%20Hollow%20Lane%2C%20ring%20twice%20and%20wait%20by%20the%20gate%20for%20the%20bat" --phone --click guest-door --press Escape --focus guest-where --note "the second line reads bat · Map, never · Map alone" --only before`
- **Steps:**
1. `src/ui/Invite.tsx`. Find:
```tsx
            {where} ·{' '}
```
Replace with:
```tsx
            {/* non-breaking spaces: "· Map" wraps together with the address's last word, never alone at a line start */}
            {where}
            {'\u00a0·\u00a0'}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and a short address: `node scripts/shots.mjs --tag short --url "/?invite=1&to=Mabel&wh=13%20Hollow%20Lane" --phone --click guest-door --press Escape --focus guest-where --same --note "a one-line address looks the same"`. Open `docs/local/evidence/where-map-nowrap/compare.png` and `compare-short.png` and check:
  - compare.png after: the second line starts with the address's last word, then "· Map" (for example "bat · Map"); before: the second line is "· Map" alone.
  - compare-short.png (`--same`): "13 Hollow Lane · Map" on one line on both sides.
  - "Map" is still underlined and still opens Google Maps.
- **Watch out:**
  - The new string is a JS string in braces: `{'\u00a0·\u00a0'}`, six-character escapes typed as text. Do not paste a literal non-breaking space and do not write `&nbsp;`.
  - There must be no plain space left between the address, the dot and the link: the `{' '}` after the dot goes away. JSX drops the line breaks between `{where}`, the string and `<a`.
  - Keep `data-testid="guest-where"` and `data-testid="guest-map"` as they are.
- **Do not touch:** `src/ui/invite.css`, the `<a>` element and its `href`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** the Find does not match exactly once (`grep -cF "{where} ·{' '}" src/ui/Invite.tsx` prints 1).
- **Done when:** at 390x844 with the long `wh=` above, no line of the Where text starts with "·".
- **Report:** row id `where-map-nowrap`; lane `lane/where-map-nowrap`; commit hash; evidence `docs/local/evidence/where-map-nowrap/` (the compare pngs); not verified: the desktop pane at 1440x900, where the same address fits on fewer lines (same markup).
