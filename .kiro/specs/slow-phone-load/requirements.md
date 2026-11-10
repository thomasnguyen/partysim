# Requirements Document

## Introduction

Today the production build ships one script of about 2 MB (600 KB gzipped). `src/main.tsx` imports `App.tsx`
statically, so the browser downloads and runs all of it (the scene, three.js, every stage, the plan editor, the guest
page) before `bootLocalPlan` even asks Convex for the owner's house. On an emulated 3G phone the doorway loader holds
until 8.74 s (median of 3; the house appears on the canvas then). After the app mounts, the scene's arrival gate
(`ArrivalDriver` in `src/scene/Scene.tsx`) waits up to 3 s for the image textures, which on 3G always hits the cap.

This change sends less script before the house rises and asks for the house sooner: a small entry that fires the
house query at once, the app (three, the scene) fetched beside it, the host's HUD and the guest's page as separate
chunks so neither boot downloads the other, and the plan editor and plan reader loaded only when used (the editor
is fetched in the background once the house is up). Nothing the viewer sees changes once the house is up.

Out of scope (files other sessions own): the textures and HUD icons fetched at mount, the arrival gate's 3 s cap,
`src/ui/Stages.tsx` (its static imports of stage 1 and stage 3), and the dev-only `/__local` fetch in
`src/local/houseStorage.ts`. The report says what each would buy.

## Glossary

- **Hauntplan**: the web app in this repository.
- **Entry_Chunk**: the script `index.html` loads (`src/main.tsx` and its static imports).
- **App_Chunk**: the chunk holding `src/App.tsx` (the Canvas, the scene, three.js) and `react-dom/client`.
- **Page_Chunk**: the page on top of the canvas: `Hud` (host) or `GuestPage` (guest, `?invite=1`).
- **Loader**: the doorway in `index.html` (`data-testid="boot"`), taken down by `src/ui/boot.ts`.
- **House_Up**: the first frame with the house on the canvas (`hauntplan:scene-ready`, and the canvas centre has
  contrast), measured from navigation start.
- **Throttle_3G**: CDP `Network.emulateNetworkConditions`, 300 ms latency, 1.6 Mbps down, 0.75 Mbps up.
- **Throttle_4G**: 85 ms latency, 9 Mbps down, 1.5 Mbps up.
- **Probe**: `docs/local/evidence/slow-phone-load/measure.mjs` on `vite preview --port 4223`, fresh context per run.

## Requirements

### Requirement 1

**User Story:** As a guest on a slow phone, I want the house to come up sooner, so that I am not staring at a loader.

#### Acceptance Criteria

1. WHEN the production build loads under Throttle_3G at 390x844, THE Hauntplan SHALL reach House_Up at least 30% sooner than the 8.74 s baseline (median of 3 runs, at most 6.1 s)
2. WHEN the production build loads under Throttle_3G, Throttle_4G or no throttle at 390x844 or 1440x900, THE Hauntplan SHALL reach House_Up no later than the baseline median for the same profile
3. WHEN the Entry_Chunk runs, THE Hauntplan SHALL request the owner's house before the App_Chunk has finished downloading
4. THE Entry_Chunk SHALL be at most 60 KB gzipped

### Requirement 2

**User Story:** As a host or a guest, I want only my own page downloaded before the house rises, so that my boot carries no one else's tools.

#### Acceptance Criteria

1. WHEN the URL has `?invite=1`, THE Hauntplan SHALL NOT request the Hud chunk before House_Up
2. WHEN the URL has no `?invite=1`, THE Hauntplan SHALL NOT request the plan editor chunk or the plan reader chunk before House_Up
3. WHEN House_Up has happened on the host boot, THE Hauntplan SHALL fetch the plan editor chunk without a click

### Requirement 3

**User Story:** As a host, I want everything to work as it did once the house is up, so that the faster load costs nothing.

#### Acceptance Criteria

1. THE Hauntplan SHALL boot the owner's floor plan from Convex at 390x844 and 1440x900, as before
2. THE Hauntplan SHALL keep the boot sequence in `src/main.tsx`: the saved night waits at most 2.5 s, a first visit holds the Loader up to 6 s for the owner's house, and the Loader line reads "Reading the plan" then "Warming the lamps"
3. WHEN the host opens stage 1, the plan editor, the shop sheet, the trailer or stage 3 after House_Up, THE Hauntplan SHALL show them with no missing piece and no page error
4. WHEN `/?invite=1&to=Mabel` loads, THE Hauntplan SHALL show the guest page with the guest's name and no page error
5. THE Hauntplan SHALL pass `npm run check`, and `npm run unused` SHALL report nothing new
