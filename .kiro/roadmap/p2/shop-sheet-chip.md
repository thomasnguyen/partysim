# shop-sheet-chip: "Setup sheet" in the shop is a chip beside Copy list and Check stock
- **Why:** at the foot of the What to buy sheet, "Setup sheet" is a tall glass pill on a row of its own, above two small chips "Copy list" and "Check stock". It borrows the top bar's `trailer-export` class (46 px tall, glass, drop shadow), so inside the sheet it looks like a different kind of control from its neighbours and takes an extra row. The same class also hides it on screens under 720 px wide (`.trailer-export { display: none; }` in `cinematic.css`), so the shop on a narrow window has no Setup sheet button at all. In the shop it should be the third chip in the same row.
- **Size:** S · **After:** none · **Overlaps lane:** sheet-total-words (same file `src/ui/SetupSheet.tsx`, a different line; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=plan`, `rail-shop`: under "Prices checked Nov 7–8, 2026 · they change" a 46 px glass pill "Setup sheet" (with its sheet glyph) sits alone; under it the chips "Copy list" and "Check stock".
- **Read first:**
  - `src/ui/SetupSheet.tsx` lines 309-317, the button:
    ```tsx
    /** the quiet glass button that opens it */
    export function SetupSheetButton() {
      const setOpen = useSheet((s) => s.setOpen)
      return (
        <button className="trailer-export" onClick={() => setOpen(true)} data-testid="setup-sheet-open">
          <Sheet /> Setup sheet
        </button>
      )
    }
    ```
  - `src/ui/Stages.tsx` line 194 (read only): stage 3's top bar also renders `<SetupSheetButton />`; there the glass pill is right and must stay.
  - `src/ui/ShopList.tsx` lines 451-466, the shop's foot:
    ```tsx
            <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
            <SetupSheetButton />
            <div className="shop__actions">
              <button className="shop__copy" onClick={() => void copyList()} data-testid="shop-copy" data-sfx="copy">
    ```
  - `src/ui/shop.css` lines 275-284 (the chip): `.shop__copy { display: inline-flex; align-items: center; margin: 10px 0 0; padding: 7px 14px; … background: var(--chip); … font-size: 13px; font-weight: 800; … }`, `.shop__copy:hover { background: var(--chip-hover); }`, `.shop__actions { display: flex; flex-wrap: wrap; gap: 8px; }`. The chip has no `gap`, so a glyph inside it would touch its words.
  - `src/ui/icons.tsx` line 131 (read only): `Sheet` is a 14x14 glyph.
  - `src/ui/cinematic.css` lines 102 and 119 (read only): `.trailer-export` and its `@media (max-width: 720px) { … .trailer-export { display: none; } }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --wait 14000 --click rail-shop --focus ".shop__foot" --note "Setup sheet is a chip in one row with Copy list and Check stock" --only before`
- **Steps:**
1. `src/ui/SetupSheet.tsx`. Find:
```tsx
/** the quiet glass button that opens it */
export function SetupSheetButton() {
  const setOpen = useSheet((s) => s.setOpen)
  return (
    <button className="trailer-export" onClick={() => setOpen(true)} data-testid="setup-sheet-open">
```
Replace with:
```tsx
/** the button that opens it: the quiet glass pill in stage 3's top bar, or a caller's class (the shop sheet's chip) */
export function SetupSheetButton({ className = 'trailer-export' }: { className?: string }) {
  const setOpen = useSheet((s) => s.setOpen)
  return (
    <button className={className} onClick={() => setOpen(true)} data-testid="setup-sheet-open">
```
2. `src/ui/ShopList.tsx`. Find:
```tsx
        <SetupSheetButton />
        <div className="shop__actions">
```
Replace with:
```tsx
        <div className="shop__actions">
          <SetupSheetButton className="shop__copy" />
```
3. `src/ui/shop.css`. Find:
```css
.shop__copy:hover { background: var(--chip-hover); }
```
Replace with:
```css
.shop__copy:hover { background: var(--chip-hover); }
/* Setup sheet's glyph sits before its words */
.shop__copy { gap: 6px; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then:
  - `node scripts/shots.mjs --tag opens --url "/?stage=plan" --wait 14000 --click rail-shop --click setup-sheet-open --note "the chip still opens the setup sheet"`
  - `node scripts/shots.mjs --tag invite --url "/?stage=invite" --wait 14000 --focus setup-sheet-open --same --note "stage 3's top bar keeps its glass Setup sheet pill"`
  Open `docs/local/evidence/shop-sheet-chip/compare.png`: after, the shop's foot ends with one row of three chips, "Setup sheet" (glyph, then words), "Copy list", "Check stock", all the same height and colour; no glass pill above them. Before, the tall pill on its own row. `compare-opens.png`: after, the paper setup sheet ("SETUP SHEET", "Sat Nov 28, 8 pm") fills the screen. `compare-invite.png` (`--same`): the pill "Setup sheet" between the sound button and "Save poster" is the same on both sides.
- **Watch out:**
  - Stage 3 (`src/ui/Stages.tsx`) calls `<SetupSheetButton />` with no prop and must keep the glass pill: that is why the prop has the default `'trailer-export'`. Do not edit `Stages.tsx`.
  - In step 2 the button moves INTO `.shop__actions`, first in the row; the old line above the row is removed.
  - The new `.shop__copy { gap: 6px; }` is a second rule for the same class; leave the first `.shop__copy { … }` rule unchanged.
  - Side effect, intended: under 720 px wide the shop now shows the Setup sheet chip (the old pill was hidden there by `cinematic.css`).
- **Do not touch:** `src/ui/Stages.tsx`, `src/ui/cinematic.css`, `src/index.css`, `src/ui/icons.tsx`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; or the invite shot's Setup sheet pill changes.
- **Done when:** the shop sheet's foot shows "Setup sheet", "Copy list" and "Check stock" as three matching chips in one row, and stage 3's glass pill is unchanged.
- **Report:** row id `shop-sheet-chip`; lane `lane/shop-sheet-chip`; commit hash; evidence `docs/local/evidence/shop-sheet-chip/` (compare.png, compare-opens.png, compare-invite.png); not verified: the shop on a phone (the chip now shows there; not shot).
