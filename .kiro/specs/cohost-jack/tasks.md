# Implementation Plan

- [x] 1. Land the contract both lanes build on
  - `src/cohost/types.ts` (Actions, Reply, card, message, `CohostInputs`, `CohostState`) and a working stub of
    `src/state/cohost.ts` (`useCohost`) that answers every question with one canned line
  - Acceptance: `npm run check` passes with the stub imported nowhere yet
  - _Requirements: 3.2, 4.1_

- [ ] 2. Brain: Jack answers from the night
  - [x] 2.1 `src/cohost/context.ts`: `nightContext(inputs)`; the layer rule and `ARCHITECTURE.md` gain `cohost/`
    - Acceptance: `window.__cohost.nightContext()` in the dev console prints the house, the night, the insight and the budget in under 6000 characters
    - _Requirements: 5.1, 5.7_
  - [x] 2.2 `src/cohost/cards.ts` and `validate.ts`: `cardOf`, `canApply`, `parseReply`
    - _Requirements: 4.1, 4.5, 4.6, 3.3_
  - [x] 2.3 `src/cohost/scripted.ts`: `STARTERS`, `scriptedReply`, `nudgeOf`
    - Acceptance: each Starter returns a Reply with an Action on the boot house
    - _Requirements: 2.1, 2.3, 6.2, 6.3_
  - [x] 2.4 `src/state/cohost.ts`: gather inputs, `ask` (backend, then script), `act`, `undo`, the follow-up line from the finished beat, `exposeDev('__cohost', …)`
    - Acceptance: in the dev console, `__cohost.ask("What's wrong with my night?")` adds two messages; `act` adds the second drinks table or runs the fix; `undo` removes it
    - _Requirements: 3.2, 3.5, 3.6, 4.2, 4.3, 4.4, 4.7, 6.1_
  - [ ] 2.5 `convex/cohostPrompt.ts`, `convex/cohostQuota.ts`, `convex/cohost.ts`, the `cohostDays` table
    - Acceptance: `npx convex run cohost:ask` on the dev deployment returns `status: 'ok'` with a `say` under 60 words; a 301-character question returns `too-long`
    - Open: built and pushed to dev; `too-long` and `unavailable` checked, `ok` waits on AI_PROXY_URL and AI_PROXY_TOKEN being set on the deployment
    - _Requirements: 3.3, 3.7, 5.1, 5.2, 5.3, 5.4, 5.5, 5.6_
  - [x]* 2.6 Check Properties 1, 2, 3, 4, 6 in the dev console
    - **Property 1: The model only picks from the list**
    - **Property 3: Undo restores the night**
    - **Validates: Requirements 4.2, 4.4, 4.5, 5.5, 6.1**

- [ ] 3. Face: Jack in the rail
  - [x] 3.1 `src/assets/icons/jack.png` (fringe cleaned, 320 px) and its `prompts.json` entry
    - Acceptance: no magenta edge at 3x on the plum glass
    - _Requirements: 7.1_
  - [x] 3.2 `src/ui/BuildRail.tsx`, `rail.css`: one Decor tile and tray, the Jack_Tile below a divider; test-id callers updated
    - Acceptance: a still of the rail with seven tiles; the Decor tray holds eight toys; `grep -r "rail-scares\|tray-scares"` finds nothing
    - _Requirements: 1.1, 1.2, 1.3, 1.6, 1.7_
  - [x] 3.3 `src/ui/Cohost.tsx`, `cohost.css`, mounted in `Hud.tsx`: the panel, greeting, Starters, messages, typing, word reveal, input
    - Acceptance: stills of the open panel on the Starters and on a Reply, matching the mock's layout
    - _Requirements: 1.4, 1.5, 3.1, 3.2, 3.4, 3.6, 6.4, 7.2, 7.4, 7.5_
  - [x] 3.4 The Action_Card (rows, button, Done and Undo) and the Nudge
    - Acceptance: a clip of Nudge tap, Reply, button, the table landing in the yard, Done
    - _Requirements: 2.1, 2.2, 2.4, 4.1, 4.3, 4.4_
  - [x] 3.5 Reduced motion, phone width, the trailer
    - Acceptance: a reduced-motion still; a 390 x 844 still with no Jack; the trailer playing with no Jack
    - _Requirements: 1.1, 1.6, 7.3_

- [ ] 4. Checkpoint - both lanes together
  - `npm run check` and `npm run unused` pass; ask the three Starters and five free questions against the dev deployment and save `docs/local/evidence/cohost-jack/replies.md`; film open, ask, do
  - Ensure the build and lint pass, ask the user if questions arise.
  - _Requirements: 3.7, 5.4, 6.4_

- [ ] 5. Docs
  - `docs/FEATURES.md` (Jack: how to reach him, test ids, files, gotchas), `ARCHITECTURE.md` (the `cohost/` layer row, `useCohost` in the stores table), `.kiro/steering/structure.md` (`cohost/`, the rail), `.design/decisions.md`, the roadmap row to `in review`
  - _Requirements: 1.2, 1.3_
