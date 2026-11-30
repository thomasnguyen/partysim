---
inclusion: always
---

# Project structure

```
src/
  App.tsx            one Canvas + Scene + SimDriver; guest page or HUD on top
  index.css          design tokens (colour, glass, radii, type, motion); HUD layout
  layout/            the plan model: types, three fictional samples, derive (levels, site, yard zones, courts), heights,
                     validate, ink (the plan's lines as the sheet draws them)
  editor/            plan editor: PlanEditor, ops (undo/redo), compile (plan -> Layout), geom, glyphs, readDraft
                     (a floor plan picture's reading -> HousePlan), drawnRooms (the rooms and doors its ink draws)
  plan/              Plan.tsx, the 2D thumbnail
  scene/             three.js world: Scene, House, Yard, Furniture, Features, Lighting, Atmosphere,
                     CameraRig (host camera + trailer flight), Crowd (instanced guests), Animatronic,
                     Drinks, EventStage, Heatmap, Post; buildHouse/geometry/materials/textures helpers
    props/ decor/    placeable toys and their art
  sim/               pure simulation, no React or three: types (THE contract), world, tuning (its numbers),
                     siteNav (walk grid + reachable cells), gathering (event crowd spots), grid + astar, clock,
                     host (world handle; scene/SimDriver.tsx drives it), places, names, rng, elevation,
                     games (rules, twists, supplies), runOfShow (each preset's sheet: pitch, who runs it, bring,
                     prize, cues; the merge; the night as text)
  state/store.ts     the zustand store: layout + plan, room settings, props, party, stage, contest leader
  party/             the party record: db.ts (PartyDb over localStorage), seed.ts, contest.ts
  trailer/           timeline (clock + title cards, pure data), flight (camera path), framing, recorder,
                     store; TrailerSim/TrailerExport drive the export
  ui/                HUD and stages: Hud, Stages, Setup, Timeline, BuildRail (Decor, Events, Looks, Flow, Plan, Shop, Ask Jack),
                     Cohost (Jack's panel and nudge), Vibe, ShopList, LooksTray,
                     PhotoPins/PhotoPreview, Invite (stage 3 + GuestPage), GuestSheet, GuestHost, Contest,
                     Cinematic (trailer HTML layer), tags (RoomTags, EventTag, InsightTag, AttractionTag),
                     icons.tsx (one 1.6-stroke SVG family), anchorBridge; one .css per feature
  shop/              catalog.ts (verified products), looks.ts (three looks priced from the catalog)
  insight/           analyze.ts + field.ts: what the sim says is wrong and the one-tap fix
  cohost/            Jack the co-host, pure: types (the Action list), context (the night as text), cards, validate,
                     scripted (the fallback replies, starters, nudge); his store is state/cohost.ts, his model call convex/cohost.ts
  preview/           manifest for the owner's haunted photo previews (private files)
  local/             houseStorage: saved plan + draft in localStorage, the dev-only local plan fetch
  audio/             sound: engine, beds, party cues, foley (synthesized, with recorded sounds from samples.ts where
                     picked); music.ts and dj.ts (licensed music, app only); sfx.ts wires it (useSound in App)
  assets/            brand, generated raster icons, textures, audio (the music and its LICENSE.md), plans (the sample
                     floor plan picture)
scripts/             Node tools (haunt-photo.mjs; plan-fixtures, plan-reader-eval, plan-reader-check for the plan reader)
tests/               Vitest and fast-check tests; one folder per pure layer it covers (layout, sim, editor, shop, party, insight,
                     cohost, trailer), so it mirrors them; shared/ holds the seed config and the plan-edit generators
docs/SPEC.md         the original brainstorm (not the product); docs/kiroween/ the event rules; docs/local/ private, gitignored
.design/             decisions.md (append-only log of visual decisions), vetoes.md (final, never override)
.kiro/               steering, specs, hooks, agents, skills, settings. Committed in full.
```

## Boundaries

The architecture map is available through the `features` steering file when the task needs data flow,
stores, frame order, glossary or couplings. Use the feature map when a task needs routes, test ids or
the states a viewer can reach. The import rule: `layout` <
`sim` < domain (`party`, `shop`, `insight`, pure `trailer`/`editor` modules) < stores < views (`scene`, `ui`).
Nothing imports upward; `npm run lint` flags it. The layers below the stores are tested (`npm test`, `tests/`, which imports
only from them); the views are verified by looking. `npm run gates` must pass before a step is done.

## Recipes

Each is the whole list. If the build passes after the last step, the type system has checked the rest.

- **An event preset.** 1. Add a row to `EVENT_PRESETS` in `src/sim/types.ts` (label, icon, duration,
  style, share, fun, group, blurb); `PRESET_IDS` and the library's groups derive from it. 2. A new `style`
  needs its gathering shape in `src/sim/gathering.ts` and its default spot in `eventSpotOf`
  (`src/sim/places.ts`). 3. A new `icon` needs a glyph in `src/ui/icons.tsx`. Check: add it from the Events
  tray at `/?stage=plan`, play to its time, guests gather at the ring.
- **A guest behaviour.** 1. A state in `S` (`src/sim/types.ts`); `GUEST_STATES` derives. 2. Per-guest data
  is one row in `FIELDS` (`src/sim/world.ts`), or in `GUEST_SPAWN` if the scene reads it. 3. The
  transition in `world.ts` `step()`, no allocation. 4. Its visible mark in `src/scene/Crowd.tsx`. Check:
  the same seed still replays the same party apart from the new behaviour.
- **A product.** 1. A row in `CATALOG` (`src/shop/catalog.ts`) with a real retailer URL, price and the date
  checked; `mapsTo` says which toy or yard prop it is. 2. Use it in a look in `src/shop/looks.ts`.
  3. Art for a new `mapsTo` in `src/ui/shopArt.tsx`. Check: the Shop sheet lists it and the budget adds up.
- **A decor toy (room prop).** 1. `PropKind` in `src/layout/types.ts`. 2. Its mesh in `src/scene/props/`
  and a branch in `PropVisual` (`PropsLayer.tsx`), which the compiler does not check. 3. A tile in `TOYS` (`src/ui/BuildRail.tsx`). 4. Its clearance in
  `CLEAR` (`src/shop/looks.ts`). The build fails until every `Record<PropKind, …>` has it; check the tray, a placed toy and a look.
- **A costume.** One row in `COSTUMES` (`src/sim/types.ts`). The crowd, the contest and the guest discs read it.
- **A party collection (guest-side data).** 1. Add the name to `Collection` in `src/party/db.ts` and the doc
  type beside its feature. 2. Seed invented content in `src/party/seed.ts` if the demo needs it. 3. Read and
  write only through `partyDb` / `useCollection`. 4. Once Convex is live, add its validator in `convex/`.
- **A title card.** Data in `buildCards` (`src/trailer/timeline.ts`). A new `CardKind` needs its style in
  both `src/ui/Cinematic.tsx` (screen) and `src/trailer/recorder.ts` (MP4). Check both: play it, then Save trailer.
- **A piece of chrome.** A glass pill or tile using the `--glass*` tokens, with its CSS in the component's own
  `.css` file under `src/ui/`. Glyphs from `icons.tsx`, motion from the tokens. No modals, no cards inside
  cards, no headers inside pills.
- **A shared number, colour or rule.** Grep first. If it exists, import it. If not, put it in its home from
  the table in `ARCHITECTURE.md`, never in the file that first needs it.

## Side-effect modules

These do something just by being imported; their header says what. Import order and lazy loading matter for them,
so do not tree-shake, lazy-load or re-order them without reading that line.

- `src/state/store.ts`: creating the store seeds the contest in the party record (`bootLeader`) and reads its leader.
- `src/state/cohost.ts`: polls the Flow insight every few seconds (browser only) until Jack's nudge has been shown once, then keeps that nudge in step with the Flow sentence.
- `src/party/db.ts`: listens for the browser `storage` event (other tabs' writes).
- `src/trailer/store.ts`: subscribes to the main store; the `cinematic` flag begins and ends the trailer session.
- `src/state/lookActions.ts`: forgets the look's undo snapshot when the house changes; `window.__looks` in dev.
- `src/state/placeDecor.ts`: forgets every place's dress undo when the house changes or a whole look is applied.
- Any module calling `exposeDev`: a dev-only window handle, nothing in production.

## Naming

- Components use PascalCase names, modules use camelCase names, and CSS uses feature names. Test ids and CSS
  classes use kebab-case, with BEM-ish `block__part` for inner elements.
- A file's first comment line says what it is, not who owns it. A parallel session gets its file scope in
  its brief.
- A shared number or rule lives in one place and everyone imports it: heights in `layout/heights.ts`, yard
  zones in `layout/derive.ts`, costumes and table sizes in `sim/types.ts`, clock text in `sim/clock.ts`,
  window globals in `src/dev.ts`.
- Comments explain why, not what. Short. No banners.
