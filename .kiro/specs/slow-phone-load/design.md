# Design Document

## Overview

Split the one script into what the first frame needs and what it does not, and start the house query while the
first-frame script is still downloading. No visible change; the viewer gets the same house sooner.

## Architecture

```
index.html ── modulepreload (vite.config.ts preloadApp) ──▶ App chunk + react-dom + App css   (download starts at 0)
    │
    └─ Entry chunk (main.tsx: store, houseStorage, partySync, boot, inviteLink)
          ├─ bootLocalPlan()  ── house query leaves at once
          ├─ dynamically load the React DOM client and `src/App.tsx`          (already in flight from the preloads)
          ├─ import('./ui/Hud') or import('./ui/Invite')          (one page, by isGuestBoot())
          └─ all three + the house known ─▶ createRoot(...).render(<App Page={...} />)
                                             └─ on 'hauntplan:scene-ready': import('./editor/Editor') (host)
Hud: lazy(Editor) under Suspense          readPlan.ts: await import('../editor/readDraft') when a picture is read
```

## Components and Interfaces

- `src/main.tsx`: static imports shrink to the store, house storage, party sync, the loader and `isGuestBoot`. It
  starts `bootLocalPlan()` and the three dynamic imports at once, and mounts when all are in and the existing race
  (`RESTORE_WAIT_MS`, `HOUSE_WAIT_MS`) has settled. After `hauntplan:scene-ready` on a host boot it imports the editor.
- `src/App.tsx`: takes the page as a prop (`Page: ComponentType`) instead of importing `Hud` and `GuestPage`; the
  `?lineup` rule is unchanged (host with lineup shows no page).
- `src/ui/Hud.tsx`: `Editor` becomes `React.lazy` under `<Suspense fallback={null}>` (the only change there).
- `src/state/readPlan.ts`: `draftFromRead` and `guessUnderlay` come from a dynamic import inside `readPlan`.
- `vite.config.ts`: `preloadApp()` (build only) adds `<link rel="modulepreload">` for the App chunk, react-dom and
  their imports, and `<link rel="preload" as="style">` for their css, so they download beside the entry.

Side-effect modules: `state/store.ts` and `party/db.ts` now evaluate in the entry, before the scene modules; both
were already imported by everything that reads them, and none of the scene or ui modules sets anything up that the
store reads at import. `trailer/store.ts` and `state/lookActions.ts` still load inside the App/Hud chunks, as before,
before the first render.

## Data Models

None changes.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` covers only the pure party world, not loading waterfalls or
browser chunks. Properties 1–4 are checked by the network probe and real browser walks described below.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The house query does not wait for the app

*For any* first load of the production build, the Convex house query starts before the App chunk's response ends.

**Validates: Requirements 1.3**

### Property 2: One page per boot

*For any* boot, the requests made before House_Up include the Hud chunk if and only if the URL has no `?invite=1`, and never the Editor or readDraft chunk.

**Validates: Requirements 2.1, 2.2**

### Property 3: Same house, same boot

*For any* profile, the plan thumb after the load reads the owner's house ("My house ... 7 rooms downstairs"), and no page error is logged.

**Validates: Requirements 3.1, 3.2**

### Property 4: Never slower

*For any* profile in {3G, 4G, none} x {390x844, 1440x900}, the median House_Up after the change is at or below the baseline median.

**Validates: Requirements 1.1, 1.2**

## Error Handling

A failed dynamic import of the App or page chunk leaves the Loader up and its 7 s fallback takes it down (as a
failed single script did before). A failed editor import shows nothing under the Suspense until a retry; the
background warm-up swallows its own failure. A failed `readDraft` import rejects `readPlan` like any other read error.

## Testing Strategy

No test framework. The Probe records, per run, the request waterfall (Properties 1 and 2), the plan thumb text and
page errors (Property 3), and House_Up, scene ready and Loader gone, 3 runs per profile, median (Property 4), against
a build of the base commit served the same way. Walk-through by looking at 1440x900 and 390x844: stage 1, the editor,
the shop, the trailer, stage 3, and `/?invite=1&to=Mabel`. `npm run check` and `npm run unused` pass.
