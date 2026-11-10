# Implementation Plan

- [x] 1. Measure the baseline
  - Build the base commit, serve it on 4223, run the Probe: 3 runs x {3G, 4G, none} x {390x844, 1440x900}
  - Acceptance: a median House_Up per profile in `docs/local/evidence/slow-phone-load/before.txt`
  - _Requirements: 1.1, 1.2_
  - Done: House_Up median 3G 8.74 s phone / 8.78 s desktop, 4G 3.95 / 3.98 s, none 1.22 / 1.29 s.

- [x] 2. Ask for the house from a small entry
  - `src/main.tsx`: drop the static `App` and `react-dom/client` imports; start them as dynamic imports beside `bootLocalPlan()`; mount when both and the existing race settle
  - `vite.config.ts`: `preloadApp()` adds modulepreload links for the App chunk so it downloads beside the entry
  - Acceptance: the Convex query leaves before the App chunk finishes, on 3G
  - _Requirements: 1.3, 1.4, 3.2_
  - Done: entry 6 KB + its static chunks about 45 KB gzipped; on 3G the query leaves at 3.66 s, the App chunk ends at 4.60 s; mount 5.50 -> 4.64 s.
  - Tried fetching the page chunk after the App chunk (so the textures start sooner on 4G): 3G went to 12.1 s, because the page chunk queued behind the textures. Reverted.

- [x] 3. Split the page on top and the late tools
  - `src/App.tsx` takes `Page`; `src/main.tsx` imports `Hud` or `GuestPage` by `isGuestBoot()`
  - `src/ui/Hud.tsx`: `Editor` lazy under Suspense; `src/main.tsx` warms it on `hauntplan:scene-ready`
  - `src/state/readPlan.ts`: `readDraft` imported when a picture is read
  - Acceptance: the guest boot never requests the Hud chunk; the host boot requests the editor only after House_Up
  - _Requirements: 2.1, 2.2, 2.3_
  - Done: the guest boot's requests have no Hud chunk; the host requests Editor and readDraft about 15 ms after scene ready.

- [ ] 4. Measure after, and walk every stage
  - [x] 4.1 Run the Probe on the new build with the same profiles; `after.txt` beside `before.txt`
    - Acceptance: every median at or below its baseline; 3G phone compared with the 30% target
    - _Requirements: 1.1, 1.2_
    - Done: 3G 7.89 s phone (-10%) / 7.95 s desktop, guest page 7.51 s (-14%); 4G 4.00 / 4.02 s (+50 ms, 1% slower); none 1.11 / 1.21 s. The 30% target is not met: after mount the reveal waits about 3.3 s on 3G for textures and HUD icons outside this scope (see REPORT.md).
  - [x] 4.2 Look: stage 1, the editor, the shop, the trailer, stage 3 and `/?invite=1&to=Mabel` at 1440x900 and 390x844
    - Acceptance: stills under `docs/local/evidence/slow-phone-load/walk/`, nothing missing, no page errors
    - _Requirements: 3.1, 3.3, 3.4_
    - Done: walk/ stills at both sizes, production build: night, shop, trailer, stage 1, editor, stage 3, guest page (Mabel); no page errors.
  - [x]* 4.3 Check Properties 1 to 3 from the Probe's waterfalls
    - **Property 1: The house query does not wait for the app**
    - **Property 2: One page per boot**
    - **Property 3: Same house, same boot**
    - **Validates: Requirements 1.3, 2.1, 2.2, 3.1**

- [x] 5. Checkpoint - `npm run check` and `npm run unused` pass; `docs/FEATURES.md` boot line says how the load is split
  - Ensure the build and lint pass, ask the user if questions arise.
  - _Requirements: 3.5_
