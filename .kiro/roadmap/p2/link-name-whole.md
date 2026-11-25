# link-name-whole: a long name in the link keeps whole words, never half a surname
- **Why:** the guest page cuts the link's `to=` to 24 characters wherever it falls. `to=Maximiliana%20Featherstonehaugh` greets the guest on the door as "Maximiliana Featherstone" and heads the page "MAXIMILIANA FEATHERSTONE.": a surname that is not theirs, on the page that is supposed to say their name. A cut should drop whole words from the end ("Maximiliana") and only cut inside a word when a single word is longer than 24 characters.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/ui/inviteLink.ts` is not edited by another draft)
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1&to=Maximiliana%20Featherstonehaugh`: the door's name reads "Maximiliana" / "Featherstone" on two lines. 1440x900, past the door: the pane's headline reads "MAXIMILIANA FEATHERSTONE.".
- **Read first:**
  - `src/ui/inviteLink.ts` lines 106-118: `export const readLink = () => { … return { to: (q.get('to') ?? '').slice(0, 24), … } }`. `GuestPage` (`src/ui/Invite.tsx` line 359) reads it once; the door (`DoorLayer name={to}`, line 418) and the headline (`gcard__name`) show this `to`.
  - `src/ui/guestKit.tsx` lines 14-19 (read only): `nameFrom` (for names typed on the page) already keeps only the first word, so typed names never reach this cut; only a link's `to=` does.
  - `src/party/db.ts` lines 91-93 (read only, not changed): `me()` returns the raw `to` parameter, so the trailer's name card (`src/ui/Cinematic.tsx` line 49) and the guest's replies carry the full name as typed in the link. That is a whole name, never a cut one, so it stays as it is.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1&to=Maximiliana%20Featherstonehaugh" --phone --focus ".door__name" --note "the door says Maximiliana, not Maximiliana Featherstone" --only before`
- **Steps:**
1. `src/ui/inviteLink.ts`. Find:
```ts
/** what the guest page reads: the link's params first, else this device's party */
```
Replace with:
```ts
/** at most `max` characters, cut at a space: a long name loses whole words from the end, never half a word */
const wholeWords = (s: string, max: number): string => {
  const t = s.trim()
  if (t.length <= max) return t
  const cut = t.slice(0, max + 1).lastIndexOf(' ')
  return cut > 0 ? t.slice(0, cut).trimEnd() : t.slice(0, max)
}

/** what the guest page reads: the link's params first, else this device's party */
```
2. `src/ui/inviteLink.ts`. Find:
```ts
    to: (q.get('to') ?? '').slice(0, 24),
```
Replace with:
```ts
    to: wholeWords(q.get('to') ?? '', 24),
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), the page: `node scripts/shots.mjs --tag page --url "/?invite=1&to=Maximiliana%20Featherstonehaugh" --click guest-door --press Escape --focus guest-kicker --note "the headline reads MAXIMILIANA."`, and a name that fits: `node scripts/shots.mjs --tag fits --url "/?invite=1&to=Mabel%20Moth" --click guest-door --press Escape --focus guest-kicker --same --note "a two-word name under 24 characters is kept whole"`. Open the three compare pngs in `docs/local/evidence/link-name-whole/` and check:
  - compare.png after: the door's name is "Maximiliana" on one line; before: "Maximiliana" / "Featherstone".
  - compare-page.png after: "MAXIMILIANA." over "SATURDAY NOV 28." (the date follows today's party date); before: "MAXIMILIANA FEATHERSTONE.".
  - compare-fits.png (`--same`): "MABEL MOTH." on both sides.
- **Watch out:**
  - `wholeWords` slices to `max + 1` before looking for the space: a name of exactly 24 characters followed by a space and more must keep all 24.
  - A single word longer than 24 characters still gets the hard cut at 24 (`cut > 0` is false); that is intended.
  - `.trim()` is new: a link with a stray leading space (`to=%20Mabel`) now reads "Mabel", which is also intended. Do not trim or cut anywhere else.
  - Do not change `nameFrom` or the 24-character `maxLength` of the name fields.
- **Do not touch:** `src/ui/guestKit.tsx`, `src/ui/DoorLayer.tsx`, `src/ui/Invite.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find does not match exactly once (`grep -cF "to: (q.get('to') ?? '').slice(0, 24)," src/ui/inviteLink.ts` prints 1); or `readLink` has moved out of `src/ui/inviteLink.ts`.
- **Done when:** at 390x844 `/?invite=1&to=Maximiliana%20Featherstonehaugh` the door reads "Maximiliana" and never "Featherstone".
- **Report:** row id `link-name-whole`; lane `lane/link-name-whole`; commit hash; evidence `docs/local/evidence/link-name-whole/` (the compare pngs); not verified: the trailer's name card for the long link (it reads the full `to` through `partyDb.me()`, unchanged).
