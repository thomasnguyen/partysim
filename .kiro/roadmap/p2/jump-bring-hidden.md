# jump-bring-hidden: the jump strip has no Bring tab when the page has no Bring section
- **Why:** Bring (the potluck) only renders once the page knows the guest's name (`Potluck` returns null without one), but the jump strip always offers "Bring". On a link sent with no name, and in stage 3's preview "For: Anyone", the strip reads Bring · Tonight · Vote · Contest · Wall and a tap on Bring does nothing (`go()` finds no section and returns). The strip already drops Tonight when there is no Tonight; Bring should follow the same rule, and come back as soon as the guest gives a name.
- **Size:** S · **After:** none · **Overlaps lane:** tonight-span-pm also edits `src/ui/GuestSheet.tsx` (line 438); haunt-past-hidden, where-map-nowrap and guest-fine-print edit other lines of `src/ui/Invite.tsx` (208, 176, 211); this row edits Invite.tsx line 204 only; any order merges clean
- **Seen on 2026-11-25 (main 39d1782):** 390x844 `/?invite=1` (no `to=`), door, Escape: the strip shows five tabs starting with Bring, and the first section under it is TONIGHT; tapping `jump-potluck` scrolls nowhere. 1440x900 `/?stage=invite` ("Anyone"): the phone's strip shows Bring, then TONIGHT follows directly.
- **Read first:**
  - `src/ui/GuestSheet.tsx` lines 24-34: `JUMPS_ALL` (`potluck` labelled Bring, `tonight`, `polls`, `contest`, `wall`) and `const useJumps = () => { const hasTonight = …; return useMemo(() => (hasTonight ? JUMPS_ALL : JUMPS_ALL.filter((j) => j.id !== 'tonight')), [hasTonight]) }`.
  - `src/ui/GuestSheet.tsx` lines 63-64: `export function JumpStrip({ card, stick }: { … }) {` and `const JUMPS = useJumps()`; `--n` (the ring's width) is `JUMPS.length`, so a shorter list lays out by itself.
  - `src/ui/GuestSheet.tsx` line 197 (read only): `if (!w.who) return null` in `function Potluck(`.
  - `src/ui/Invite.tsx` line 83 (read only) `const w = useWho(to)`, and line 204 `<JumpStrip card={card} stick={stick} />`, the only caller (`grep -rn "JumpStrip" src` shows the import and this line).
  - `src/ui/guestKit.tsx` lines 147-151 (read only): `w.who` is the link's name, else the name this phone typed, else `''`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?invite=1" --phone --click guest-door --press Escape --focus jump-strip --note "no Bring tab: the strip starts at Tonight" --only before`
- **Steps:**
1. `src/ui/GuestSheet.tsx`. Find:
```tsx
const useJumps = () => {
  const hasTonight = useToy((s) => tonightOf(s.party.events).length > 0)
  return useMemo(() => (hasTonight ? JUMPS_ALL : JUMPS_ALL.filter((j) => j.id !== 'tonight')), [hasTonight])
}
```
Replace with:
```tsx
/** Bring only exists once the page knows who is reading: Potluck renders nothing without a name */
const useJumps = (named: boolean) => {
  const hasTonight = useToy((s) => tonightOf(s.party.events).length > 0)
  return useMemo(() => JUMPS_ALL.filter((j) => (j.id !== 'tonight' || hasTonight) && (j.id !== 'potluck' || named)), [hasTonight, named])
}
```
2. `src/ui/GuestSheet.tsx`. Find:
```tsx
export function JumpStrip({ card, stick }: { card: RefObject<HTMLElement | null>; stick: RefObject<HTMLElement | null> }) {
  const JUMPS = useJumps()
```
Replace with:
```tsx
export function JumpStrip({ card, stick, named }: { card: RefObject<HTMLElement | null>; stick: RefObject<HTMLElement | null>; named: boolean }) {
  const JUMPS = useJumps(named)
```
3. `src/ui/Invite.tsx`. Find:
```tsx
          <JumpStrip card={card} stick={stick} />
```
Replace with:
```tsx
          <JumpStrip card={card} stick={stick} named={!!w.who} />
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), the named guest: `node scripts/shots.mjs --tag named --url "/?invite=1&to=Mabel" --phone --click guest-door --press Escape --focus jump-strip --same --note "with a name Bring stays"`, the name given on the page: `node scripts/shots.mjs --tag typed --url "/?invite=1" --phone --click guest-door --press Escape --click rsvp-going --click name-input --press B --press a --press s --press i --press l --click name-save --focus jump-strip --note "once the guest gives a name, Bring comes back"`, and stage 3: `node scripts/shots.mjs --tag invite --url "/?stage=invite" --focus jump-strip --note "Anyone: no Bring tab in the preview"`. Open the four compare pngs in `docs/local/evidence/jump-bring-hidden/` and check:
  - compare.png after: four tabs, Tonight · Vote · Contest · Wall, filling the strip; before: five, starting with Bring.
  - compare-named.png (`--same`): Bring · Tonight · Vote · Contest · Wall on both sides.
  - compare-typed.png after: Bring is back as the first tab and a BRING section is on the page.
  - compare-invite.png after: the phone preview's strip has four tabs.
- **Watch out:**
  - `named` is a required prop on `JumpStrip` now; the build fails until `src/ui/Invite.tsx` passes it (step 3). That is the check that nothing else calls it.
  - Pass `named={!!w.who}`, not `named={!!to}`: a guest without a link name who types one on the page must get Bring back.
  - Keep the filter order of `JUMPS_ALL`; do not sort or rebuild the list.
  - In compare-typed.png the name ask may still be closing when the shot is taken; the strip is what matters.
- **Do not touch:** `Potluck` and the other sections, `src/ui/guest.css`, `src/ui/guestKit.tsx`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find does not match exactly once; or `grep -rn "<JumpStrip" src` finds a caller other than `src/ui/Invite.tsx`.
- **Done when:** at 390x844 `/?invite=1` after the door, the jump strip reads Tonight · Vote · Contest · Wall; with `to=Mabel` it still starts with Bring.
- **Report:** row id `jump-bring-hidden`; lane `lane/jump-bring-hidden`; commit hash; evidence `docs/local/evidence/jump-bring-hidden/` (the compare pngs); not verified: the hosted party's first paint before the record loads (Bring appears with the name, which comes from the link, so it should not flicker).
