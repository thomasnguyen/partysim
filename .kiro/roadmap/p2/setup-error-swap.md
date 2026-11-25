# setup-error-swap: a plan picture that will not read no longer pushes the plan card over the headline
- **Why:** on stage 1 with a sample house showing, the plan card already reaches up to just under the headline. When a dropped or chosen file fails ("That picture does not look like a floor plan. A PNG, JPG or WebP picture can still be traced by hand."), its two-line error is added under the "No plan handy? Try a sample floor plan picture →" line, the bottom-anchored card grows upward by that much, and for the error's five seconds it covers "The plan, a few photos, the night. Then watch it happen." The error answers the file the host just gave; the sample offer can wait those five seconds.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=setup&mockread=unreadable` at 1440x900, `setup-plan-cottage`, then a PNG on `setup-plan-file`: the plan card's top is at y 124 and the headline's second line ends at y 144; only "The plan," is left visible. A broken JSON file (one-line error "Could not read that file as JSON.") puts the card's top at y 140, touching the line.
- **Read first:**
  - `src/ui/Setup.tsx` lines 397-406, the foot of the plan card:
    ```tsx
          {!mine && !reading && (
            <button className="setup__trysample" onClick={() => void trySample()} data-testid="setup-plan-sample-picture">
              No plan handy? Try a sample floor plan picture <span aria-hidden="true">→</span>
            </button>
          )}
          {error && (
            <p className="setup__error" role="alert">
              {error}
            </p>
          )}
    ```
  - `src/ui/Setup.tsx` lines 203-207 (read only): the error clears itself after 5 s, and the sample line comes back.
  - `src/ui/setup.css` lines 39-41 (read only): `.setup__cards` is anchored at the bottom, so the card grows upward.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=setup&mockread=unreadable" --click setup-plan-cottage --eval "(() => { const i = document.querySelector('[data-testid=setup-plan-file]'); const dt = new DataTransfer(); dt.items.add(new File([new Uint8Array([137, 80, 78, 71])], 'plan.png', { type: 'image/png' })); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })) })()" --eval "new Promise((r) => setTimeout(r, 3000))" --focus ".stage-hero" --note "with the error showing, the headline's second line reads whole above the plan card" --only before`
- **Steps:**
1. `src/ui/Setup.tsx`. Find:
```tsx
      {!mine && !reading && (
        <button className="setup__trysample"
```
Replace with:
```tsx
      {/* an error takes this line's place for its five seconds, so the plan card does not grow up over the headline */}
      {!mine && !reading && !error && (
        <button className="setup__trysample"
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the calm card: `node scripts/shots.mjs --tag calm --url "/?stage=setup" --click setup-plan-cottage --focus setup-house --same --note "with no error the sample line still shows under the tiles"`. Open `docs/local/evidence/setup-error-swap/compare.png` and `compare-calm.png`:
  - after: "Start with your house." and "The plan, a few photos, the night. Then watch it happen." read whole; the plan card's top edge is below them; at the card's foot the purple error line shows and the "No plan handy?" line does not.
  - before: the card's top edge covers the second headline line from "a few photos" on.
  - calm (`--same`): "No plan handy? Try a sample floor plan picture →" shows under the house tiles, as before.
- **Watch out:**
  - The Find is the condition line plus the first line of the button; change only the condition (add `&& !error`) and the comment above it. The button itself stays as it is.
  - `error` is the `PlanBody` component's own state (line 186 `const [error, setError] = useState<string | null>(null)`), already in scope here; do not add a new state.
  - `?mockread=unreadable` is a dev-only pretend reader; the shot needs the dev server that shots.mjs starts.
- **Do not touch:** `src/ui/setup.css`, `src/ui/readFlow.ts`, the error's 5 s timer.
- **Stop and set the row to `blocked` if:** `grep -cF "{!mine && !reading && (" src/ui/Setup.tsx` does not print 1.
- **Done when:** at 1440x900 with a sample house and a picture that will not read, the headline's second line reads whole above the plan card.
- **Report:** row id `setup-error-swap`; lane `lane/setup-error-swap`; commit hash; evidence `docs/local/evidence/setup-error-swap/` (compare.png, compare-calm.png); not verified: a drop (the shots use the file input, which runs the same `start`).
