# sheet-total-words: the setup sheet's total reads "Total of a $400 budget", not "Total, of about $400 budget"
- **Why:** the shopping list on the printed setup sheet ends with "Total, of about $400 budget ……… about $312". The comma breaks the phrase, and "about" hedges the budget, which is the exact amount the host set (only the prices are estimates; the right-hand "about $312" already says so). The shop sheet says the same thing plainly: "about $312 of $400 budget".
- **Size:** S · **After:** none · **Overlaps lane:** shop-sheet-chip (same file `src/ui/SetupSheet.tsx`, a different line; merges clean)
- **Seen on 2026-11-25 (main 39d1782):** `/?sheet=1`, scroll the sheet to its foot: the bold total row reads "Total, of about $400 budget" on the left and "about $312" on the right.
- **Read first:**
  - `src/ui/SetupSheet.tsx` lines 293-296, the total row:
    ```tsx
              <p className="sheet__total" data-testid="setup-sheet-total">
                <span>Total, of about ${Math.round(budget).toLocaleString('en-US')} budget</span>
                <b>{about(total)}</b>
              </p>
    ```
    The `$` before `{Math.round(…)}` is a literal dollar sign in the JSX text, not a template string.
  - `src/ui/ShopList.tsx` (read only): the shop sheet's foot reads "about $312 of $400 budget" (`shop-total`), the wording this matches.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?sheet=1" --wait 9000 --focus setup-sheet-total --note "the total reads 'Total of a $400 budget'" --only before`
- **Steps:**
1. `src/ui/SetupSheet.tsx`. Find:
```tsx
<span>Total, of about ${Math.round(budget).toLocaleString('en-US')} budget</span>
```
Replace with:
```tsx
<span>Total of a ${Math.round(budget).toLocaleString('en-US')} budget</span>
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/sheet-total-words/compare.png` (the total row close-up first): after, "Total of a $400 budget" on the left and "about $312" on the right; before, "Total, of about $400 budget". Unchanged: the shopping list rows above, "Prices checked Nov 7–8, 2026; they change." under it.
- **Watch out:**
  - Keep the `$` right before `{Math.round(budget)…}`: it is the dollar sign the reader sees.
  - Keep "about" in front of the total on the right (`{about(total)}`): prices are estimates, the budget is not.
  - Change only the words before the number: "Total, of about " becomes "Total of a ".
- **Do not touch:** `src/ui/setupSheet.css`, `src/ui/ShopList.tsx`, the `SetupSheetButton` function in the same file.
- **Stop and set the row to `blocked` if:** the Find is not found exactly once in `src/ui/SetupSheet.tsx`.
- **Done when:** on `/?sheet=1` the total row reads "Total of a $400 budget" beside "about $312".
- **Report:** row id `sheet-total-words`; lane `lane/sheet-total-words`; commit hash; evidence `docs/local/evidence/sheet-total-words/` (compare.png); not verified: the printed PDF (same markup).
