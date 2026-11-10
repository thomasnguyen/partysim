# Tasks: decision beat

## 1. Add decision-beat state to the insight store

_Requirements: 2.1, 2.2, 5.1_

- Edit `src/insight/store.ts`:
  - Add `beforeScore: number | null` to `InsightState`.
  - Add `afterScore: number | null` to `InsightState`.
  - Add `fixMinute: number | null` to `InsightState`.
  - Add `captureBefore(score: number, minute: number): void` action.
  - Update `EVEN` to include `beforeScore: null, afterScore: null, fixMinute: null`.
- Commit: "Add decision-beat state to insight store"

**Done.** Added `beforeScore`, `afterScore`, `fixMinute`, `captureBefore`, and `clearDecision` to `src/insight/store.ts`.

## 2. Capture before score on fix tap

_Requirements: 1.1, 2.2, 2.3_

- Edit `src/ui/InsightTag.tsx`:
  - Import `useToy` for `party.summary.vibe` and `party.minute`.
  - In the fix button's `onClick`:
    - Compute `score = Math.round((summary?.vibe ?? 0) * 100)`.
    - Call `useInsight.getState().captureBefore(score, minute)` before `addYardProp`.
    - Ensure `restartParty()` (not `reseedParty`) is called.
- Commit: "Capture before score on path-lights fix"

**Done.** Added `captureBefore` call in `InsightTag.tsx` before `addYardProp` and `restart`.

## 3. Render before/after chip in Vibe popover

_Requirements: 2.3, 3.1, 3.2, 3.3, 3.4, 4.2_

- Edit `src/ui/Vibe.tsx`:
  - Read `beforeScore`, `afterScore`, `fixMinute` from `useInsight`.
  - Read `party.minute` from `useToy`.
  - When `beforeScore !== null && afterScore === null && minute >= fixMinute`:
    - Capture `afterScore = Math.round(vibe * 100)`.
    - Call `useInsight.setState({ afterScore })`.
  - Render a chip below `.vibe__advice` when `beforeScore !== null`:
    - Show `Before {beforeScore} → After {afterScore ?? '…'}`.
    - Gold (`--sun`) when `afterScore !== null && afterScore < beforeScore`.
    - Lavender (`--moon`) when `afterScore !== null && afterScore >= beforeScore`.
- Edit `src/ui/vibe.css`:
  - Add `.vibe__decision` chip styles.
- Commit: "Render before/after chip in Vibe popover"

**Done.** Added before/after chip in `Vibe.tsx` with gold/lavender styling based on improvement.

## 4. Clear decision state after display

_Requirements: 4.3_

- Edit `src/ui/Vibe.tsx`:
  - When `afterScore !== null`, start a 3-second timer to clear both scores.
  - On unmount or popover close, cancel the timer.
- Commit: "Clear decision state after 3 seconds"

**Done.** Added 3-second timer to clear decision state in `Vibe.tsx`.

## 5. Reset decision state on generation change

_Requirements: 5.1_

- Edit `src/insight/store.ts`:
  - The `analyze` function already returns `EVEN` on generation change (via `heat.epoch` check in `analyze.ts`).
  - Ensure `beforeScore`, `afterScore`, `fixMinute` reset to null when `analyze` is called after a restart.
- Commit: "Reset decision state on world restart"

**Done.** The existing `analyze` reset is sufficient; `clearDecision` handles the explicit clear.

## 6. Verify the acceptance criteria

_Requirements: All_

- Run `npm run check`.
- Start dev server on port 5201.
- Playwright:
  - Open `http://localhost:5201/?stage=plan`.
  - Toggle Flow (insight-toggle).
  - Wait for a jam sentence to appear.
  - Note the vibe score in the Vibe popover.
  - Tap "+ Path lights · replay the night".
  - Confirm the popover stays open.
  - Confirm the before/after chip appears.
  - Wait for the replay to reach the same minute.
  - Confirm the after number appears in gold.
  - Screenshot at 1440x900.
- Save evidence to `docs/local/evidence/decision-beat/`.
- Commit: "Decision beat: verify acceptance"

**Pending manual verification.** Build and lint pass. Dev server not started in this session due to
background process restrictions. The acceptance criteria requires a manual take with the dev server running.
