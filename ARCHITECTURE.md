# Architecture

How PartySim fits together, for an agent opening the repo cold. Read `AGENTS.md` first; the steering in
`.kiro/steering/` has the rules for each area. When this file and the code disagree, the code wins and this
file gets fixed in the same commit.

## The data flow

```
HousePlan (editor, saved in localStorage)        three fictional samples (layout/samples.ts)
      │ editor/compile.ts                                   │
      ▼                                                     ▼
  Layout ──────────────── the one description of a house: rooms, walls, openings, site, yards
      │                                                     │
      │ sim/host.ts makeHandle(layout, seed)                │ scene/* builds meshes from it
      ▼                                                     ▼
  World (sim/world.ts)  typed arrays, fixed step ───▶  simFrame ───▶ Crowd, Drinks, Animatronic draw it
      │ world.summary()                                    (sim/host.ts: world, alpha, clock)
      ▼
  useToy.party.summary ───▶ HUD: Timeline, Vibe, tally, stage 3 Replies
      │
      └─▶ insight/analyze.ts + field.ts ───▶ useInsight ───▶ InsightTag, the one-tap fix, Heatmap

Party record (party/db.ts PartyDb, localStorage today, Convex next) ◀──▶ guest page, Replies, contest, game sign-ups
Trailer: trailer/timeline.ts (cards, pure) + flight.ts (camera path) ───▶ Cinematic (screen) + recorder (MP4)
Floor plan picture ─▶ state/readPlan.ts ─▶ convex/planReader.ts (vision model) ─▶ editor/readDraft.ts ─▶ HousePlan + Underlay
Jack: stores ─▶ state/cohost.ts gathers CohostInputs ─▶ cohost/context.ts (text) ─▶ convex/cohost.ts (text model) or cohost/scripted.ts
      ─▶ cohost/validate.ts + cards.ts ─▶ useCohost ─▶ ui/Cohost.tsx (panel, nudge); a card's tap runs the same store functions the trays call
```

## Layers

Lower layers never import higher ones; `npm run lint` flags it (`no-restricted-imports` in `.oxlintrc.json`).
`layout/` and `sim/` are pure: no React, three.js, store or DOM. Domain code has no stores, scene or ui, with
two allowances: `party/db.ts` exports the `useCollection` React hook, and the trailer camera math uses three's vectors.

| Layer | Folders | May import |
|---|---|---|
| 1. Plan model (pure) | `layout/` | nothing in `src/` |
| 2. Simulation (pure) | `sim/` | `layout/` |
| 3. Domain (pure) | `party/`, `shop/catalog.ts`, `shop/decorPlan.ts` (where decorations go), `shop/places.ts` (decor and the list by place), `insight/analyze.ts` + `field.ts`, `trailer/timeline.ts` + `framing.ts` + `flight.ts`, `editor/compile.ts` + `ops.ts` + `geom.ts` + `readDraft.ts` + `drawnRooms.ts`, `cohost/` (Jack's context text, cards, reply check, script) | layers 1–2 |
| 4. Stores | `state/store.ts` and the feature stores below | layers 1–3, other stores |
| 5. Views | `scene/` (inside the Canvas), `ui/` (DOM), `editor/*.tsx`, `trailer/*.tsx` | anything below |

Look data is pure (`shop/looks.ts`); applying a look to the store is `state/lookActions.ts`.

`scene/` and `ui/` talk through stores and through `ui/anchorBridge.ts` (the scene writes where a room,
event or the reaper is on screen; tags in `ui/` read it). `ui/` may import pure helpers from `scene/`
(e.g. `scene/eventSpot.ts`); `scene/` never imports `ui/`.

## Stores (zustand)

| Store | File | Owns |
|---|---|---|
| `useToy` | `state/store.ts` | the house (`layout`, `plan`, `draft`), the party (`party.*`: playing, seed, guests, events, clock, attraction, contest leader), decor and props, budget and look, stage |
| `useInsight` | `insight/store.ts` | the current insight sentence, its fix, the heat field |
| `useTrailer` | `trailer/store.ts` | trailer playback and export state |
| `useEditor` | `editor/editorStore.ts` | the plan being edited, undo/redo |
| `usePreview` | `preview/store.ts` | which haunted photo preview is open |
| `useInvite` | `ui/inviteLink.ts` | who the invite preview is addressed to |
| `useMusic` | `state/musicBeat.ts` | the speaker's, the second drinks table's and the food tables' beat (same seed replayed, dance-floor count and guests talking, drinks wait, or plates served, before and after); add, move, remove them |
| `useRoomLight` | `state/roomLightBeat.ts` | a room's light change replayed on the same seed: guests who had talked in the room by the minute, before and after |
| `useCohost` | `state/cohost.ts` | Jack's panel: open, the last 30 messages, busy, the nudge, the starters; `ask`, `act`, `undo` (the only place his actions run) |
| `useInspect` | `state/inspect.ts` | the guest whose card is open (by stable id), the guest under the pointer, the lens |
| `usePlaces` | `state/placeDecor.ts` | the yard whose place panel is open, whether every place shows its tag, which places a tap dressed (and their undo) |
| `usePlaySpeed` | `state/playSpeed.ts` | how fast the host's night plays (1x, 4x, 8x); `scene/SimDriver.tsx` scales its step budget by it, capped at `FAST_STEP_BUDGET_MS` a frame past 6 steps |
| `useGuide` | `ui/guideStep.ts` | the first-visit guide's step (arrive, jump, fix, fixed, try, over); the first-seconds hold waits on the first four |
| `useStockView` | `ui/stockView.ts` | whether the host's stock check sheet is open (from the shop sheet's Check stock chip) |

Read inside `useFrame` with `useX.getState()`, never with a hook. Don't `setState` inside `useFrame`; the one
exception is `SimDriver`'s summary push, throttled to 4 per second.

## One frame

`useFrame` callbacks run lowest priority first:

1. `PerfProbe` (−100, only with `?perf`) reads and resets the renderer's draw-call counters.
2. `EnvDriver` in `scene/Scene.tsx` (−2) eases `env.haunt` (day to night) and updates shared prop materials.
3. `SimDriver` in `scene/SimDriver.tsx` (−1) steps the world at a fixed `STEP_DT` with capped catch-up, writes
   `simFrame`, and pushes `world.summary()` into the store every 0.25 s.
4. Everything else (0): the camera rig, crowd, props, tags. They read `env`, `simFrame` and stores.

During the trailer, `trailer/TrailerSim.tsx` steps the world instead of `SimDriver`.

## Where a concept lives

| Concept | Home |
|---|---|
| Heights (floor, stage, yard, step tiers) | `layout/heights.ts` |
| Wall height and thickness | `WALL_DEFAULTS` in `layout/types.ts` |
| Street, gates, fence, front path, side passage, driveway | `layout/derive.ts` |
| Courts (open-air ground inside the footprint): which court a point is in, inside the house proper, the steps down from a court's open side | `courtAt`, `inHouse`, `courtStepsOf`, `zoneName` in `layout/derive.ts`; the ramp in `sim/elevation.ts`, the cut in the plinth ring in `sim/grid.ts` |
| A galley kitchen (narrow and long: counters down both long walls) | `isGalley`, `galleySides`, `galleyRun` in `sim/grid.ts`; drawn by `scene/Furniture.tsx`, kept to by `shop/looks.ts` |
| Guest states, gripes, emotes, costumes, event presets, `MAX_GUESTS` | `sim/types.ts` |
| Clock text ("10:45 pm") | `formatClock` in `sim/clock.ts` |
| Where the food tables stand and how their line runs (the house's default spot, the lawn spot, the line along the front) | `foodTablesOf`, `lawnFoodSpot`, `layFoodLine` in `sim/places.ts`; hunger and serving numbers in `sim/tuning.ts` |
| Where an event gathers | `eventSpotOf` in `sim/places.ts` |
| Where the food table stands by default, its line, what decor leaves clear for it | `sim/places.ts` (`foodTablesOf`, `layFoodLine`, `foodKeepOut`) |
| Where the fire pit stands | `firePitOf` in `shop/decorPlan.ts` |
| Game rules, twists, supplies | `GAME_RULES`, `rulesOf`, `twistOf` in `sim/games.ts` |
| Products and prices | `shop/catalog.ts`; looks in `shop/looks.ts` |
| Hand-typed retailer prices and stock, the counted price, staleness and the stock totals | `shop/stock.ts` (the file the owner edits; `docs/stock-instructions.md`), `shop/stockCheck.ts` (the pure rules); the host sheet `ui/StockDashboard.tsx` |
| Which place (room, front yard, back yard) a thing stands in; the list by place | `placeAt`, `shopByPlace` in `shop/places.ts`; one place dressed from a look is `dressPlace` in `shop/looks.ts` |
| Title cards | `trailer/timeline.ts` |
| The plan as ink (the stage 1 sheet's lines, widths, dashes) | `layout/ink.ts`; the cut into the night that raises the walls out of them is `scene/PlanInk.tsx`, handed the sheet through `state/planInk.ts` |
| An event's sheet (what guests read, who runs it, bring, prize, music and lights cues, contest categories, on the invite or not) | `detailOf` in `sim/runOfShow.ts` (the per-preset sheets are its `DETAILS` table); the host's changes in `PartyEvent.detail` |
| Colour, glass, radius, motion tokens | `src/index.css`; JS copies of motion in `ui/motion.ts` |
| Paper tokens (stage 1, editor), night-sky stops and event tones | `src/index.css` `:root` (`--paper*`, `--pen*`, `--polaroid*`, `--film`, `--sky-*`, `--tone-*`) |
| Media queries (phone, reduced motion) | `ui/media.ts` |
| Friends, circles and loudness (group sizes, circle sizes and lifetimes, the loud band) | `GROUP_*`, `CIRCLE_*`, `TALK_*`, `SPEAKER_LOUD`, `LOUD_*` in `sim/tuning.ts` |
| A room's light (bright, cozy, dark) and what it does to the guests | `RoomLight` in `layout/types.ts`; `roomSettings` in the store; the sim's `COZY_*`, `DARK_*` in `sim/tuning.ts`, read through `circleSpotScore` and `moodAt` in `sim/world.ts`; the lamp's look in `RoomGlow` / `WindowPane` (`scene/House.tsx`) |
| The speaker's reach, pull and dance lift; the shared song beat | `SPEAKER_*`, `DANCE_*` in `sim/tuning.ts`; `MUSIC_BPM` (half the DJ loop's 160), `beatClock`, `beatPhase`, `beatPulse` in `scene/env.ts` |
| The heatmap's lenses (label, glyph, colour ramp, what a guest adds, the caption's count) | `LENSES` in `insight/lenses.ts`; the fields in `insight/field.ts` (`heat.lens`) |
| Glyphs | `ui/icons.tsx` |
| Dev-only window globals | `src/dev.ts` (`exposeDev`) |
| Sound for a control or a store change | `audio/sfx.ts` (delegated pointerdown and click listeners, one store subscription; `data-sfx` overrides); the sounds in `audio/foley.ts` |
| A control's recorded button (which recording each kind of control plays, its level; press on pointerdown, release on click) | `BUTTONS` in `audio/buttons.ts` (Josh W. Comeau's Button Sounds, one sprite built by `docs/local/sounds/bs-build.mjs`) |
| The trailer's stingers (low hit on the date card, riser into the reaper), fired off the trailer clock | `audio/trailer.ts`, ticked from `ui/Cinematic.tsx`; the sounds in `audio/cues.ts`; the hit's `stinger` bus in `audio/engine.ts` |
| Background music (app only, never in the trailer's record tap) | `audio/music.ts`; the file and its license in `assets/audio/` |
| Recorded sounds (crickets, wind, crowd, laughs, the picked one-shots, the trailer's drone and low hit), each with a synthesized fallback until it decodes | `audio/samples.ts` (files in `assets/audio/sfx/`, sources in `assets/audio/LICENSE.md`); each level sits beside its caller (`REC` in `cues.ts` and `foley.ts`, the beds in `beds.ts`) |
| The DJ at the speaker: faint across the yard, up when the camera is in close (`scene/DjEar.tsx` writes `env.djNear`) or the DJ set is on or selected; the scene's beat follows its audio clock (`env.beatShift`) | `audio/dj.ts`, ticked from `audio/party.ts` |
| Device-local party settings and device id | `PartyDb.pref` / `deviceId` in `party/db.ts` |
| Jack the co-host: what he may do (the Action list), the night as text, his cards' numbers, the reply check, the scripted fallback, the model call | `CohostAction` in `cohost/types.ts`; `cohost/context.ts`, `cards.ts`, `validate.ts`, `scripted.ts`; `convex/cohost.ts` + `cohostPrompt.ts` + `cohostQuota.ts`; the panel `ui/Cohost.tsx` |
| Reading a floor plan picture: the prompt and answer shape; the model call; reading -> HousePlan; the rooms, walls and doors as the picture draws them; file -> underlay | `convex/planReaderPrompt.ts`; `convex/planReader.ts`; `editor/readDraft.ts`; `editor/drawnRooms.ts`; `state/readPlan.ts` (the contract the upload UI codes against) |

If you need one of these, import it. If you are about to type a number, colour or id that already exists
somewhere, stop and import that instead.

## Glossary

Words that mean one thing in this code. Use them exactly.

| Word | Means | Not to be confused with |
|---|---|---|
| **HousePlan** | the editable plan (`layout/plan.ts`), what the editor and import produce and localStorage saves | `Layout` |
| **Layout** | the compiled house the scene and sim read (`layout/types.ts`). `useToy.house` is every storey; `useToy.layout` is the storey on screen | `HousePlan` |
| **Sample** | one of the three fictional houses in `layout/samples.ts` | the default house, Juniper House (`layout/homePlan.ts`, an invented HousePlan); the owner's plan (dev only, `LOCAL_HOUSE_PLAN`) |
| **Court** | a site zone of kind `court`: open-air paved ground inside the footprint, level with the floors, open to the yard down broad steps (Lantern Court's courtyard). Outdoors for the sim, the places and the insight; no room light, no furniture | a patio (outside the footprint, on the yard) |
| **Stage** | the host's step: `'setup'` (1 Your house), `'plan'` (2 The night), `'invite'` (3 The invite). `?stage=` takes these ids | `Phase` |
| **Phase** | `'intro'` while the house rises and the camera arrives, then `'live'` | `Stage` |
| **Haunt** | 0 day to 1 night, the dial behind the flip; `env.haunt` is its eased value | `decorLevel` |
| **World** | one simulated party (`sim/world.ts`) for a (layout, seed, generation) | the scene |
| **Seed / generation** | a seed makes a replay identical; `generation` bumps to rebuild the world (restart, house change) | `arrival` (bumps to replay the intro) |
| **Target** | how many guests the host expects (≤ `MAX_GUESTS`) | guests present now (`world.guests.count`) |
| **Attraction** | the reaper animatronic: one per party, movable, startles guests | a decor prop |
| **Props / yard props** | `props`: decor toys placed in rooms (no sim effect). `yardProps`: bought things the sim reacts to (path lights, fog machine, speaker, a second drinks table) | catalog products |
| **Look** | a named decor set priced from the catalog (`shop/looks.ts`); `lookId` is the one applied | `decorLevel` (how dressed the yard is, 0–3) |
| **Event** | a timed gathering on the timeline, made from a preset in `EVENT_PRESETS` | a DOM event |
| **Hangout / gathering** | where idle guests drift (`hangouts`); where an event's guests stand (`eventSpotOf`, `planGathering`) | |
| **Mood / gripe / emote** | a guest's state of fun; the reason it dropped; the icon that pops above them | the Vibe readout (the crowd's average) |
| **Insight** | the one sentence naming the night's worst problem, with a one-tap fix (`insight/`) | the Flow heatmap (its picture) |
| **Cinematic** | the trailer playing (`useToy.cinematic`); the camera flies and cards show | the MP4 export (`trailer/recorder.ts`) |
| **Card** | one title in the trailer (`trailer/timeline.ts`), kinds `big`, `hot`, `info`, `last` | a UI card |
| **Party record** | the guest side's data: replies, comments, potluck, polls, contest, votes (`party/db.ts`) | `useToy.party` (the simulated night) |
| **Anchor** | a scene point whose screen position the HUD reads to place a tag (`ui/anchorBridge.ts`); a following anchor (`follow`) tracks a guest | |
| **Story / beat** | a guest's night as dated beats (`World.story`, `STORY` in `sim/types.ts`), told on the guest card | the trailer's title cards |
| **Group** | the guests who arrived together (1 to 4, seeded; `group` is its first guest's stable id); a group of one is a loner | an event's gathering |
| **Circle** | a conversation circle: 2 to 5 guests on a ring round a centre, facing in (`circle`, `cX`/`cY` in `sim/world.ts`); `guests.talk` marks who is talking in one now; where one may form is `circleSpotScore` | a gathering's `circle` style (a loose ring round an event) |
| **Loud** | the gripe of a guest who wants to talk inside a speaker's loud band (past its reach ring, inside `SPEAKER_LOUD`): "can't hear". A picture, never a decibel figure | the dance floor (inside the reach ring) |
| **Lens** | rings (and pins) on the ground under guests, by mood or one gripe, while the Vibe readout is open (`scene/GuestPick.tsx`) | a heatmap lens |
| **Heatmap lens** | which question the Flow heatmap's ground overlay answers: Flow, Talk, Dance, Lines, Loud, Food (`LENSES` in `insight/lenses.ts`, `useInsight.lens`); one field per lens over the same grid (`heat.lens`) | the guest lens (rings under guests) |

## Couplings

Things that must change together. Most are now enforced by a shared import; these are the ones that
aren't, or where the reason isn't obvious.

- **Title cards render twice.** `ui/Cinematic.tsx` (HTML) and `trailer/recorder.ts` (canvas, for the MP4)
  both draw from `buildCards` in `trailer/timeline.ts`. Change a card's look in both, or the export stops
  matching the screen.
- **Costumes.** `VARIANTS = COSTUMES.length` in `sim/types.ts`; the crowd, the contest and the guest discs
  all index `COSTUMES`. Add a costume by adding a row, never by appending to a local colour list.
- **Furniture positions.** The real planner is in `scene/Furniture.tsx`; `shop/looks.ts` and `sim/grid.ts`
  approximate it. Moving furniture can make a look's props or the guests' obstacles disagree with what's drawn.
- **Fence gaps.** `layout/derive.ts` `gatesOf` decides where guests can pass; `scene/Yard.tsx` draws the
  fence from `fenceRect`. Both must use the helpers.
- **Event spot.** The ring, the tag, the camera punch-in and the guests all use `eventSpotOf`. Never compute a
  gathering point locally. Pass it the yard props: a DJ set stands at the speaker, "Food's out" at the food table in
  effect (`resolveEvents` too, in `sim/host.ts`).
- **The fire pit.** `firePitOf` in `shop/decorPlan.ts` decides where it stands; `scene/decor/Decor.tsx` draws it there
  and `scene/SimDriver.tsx` hands the same spot to the world (`HostInputs.firePit`), which blocks it and keeps circles
  off it. Move it in `firePitOf`, never in the scene alone.
- **Food tables and decor.** Decor keeps clear of the food tables in effect (`foodKeepOut(layout, yardProps)`); every
  planner call (`planDecor`, `furnitureBoxes`, `dressPlace`, `freeSpot`) takes the yard props out now.
- **Side-effect modules.** Some modules subscribe or write storage when first imported (listed in
  `.kiro/steering/structure.md`). Removing an "unused" import of one can switch a feature off silently.
- **Party record shape.** Doc shapes are typed in `party/seed.ts` and `party/contest.ts`; the Convex
  validators in `convex/` must mirror them once the hosted adapter lands.
- **Test ids.** Scripts, the perf probe and demo recordings click `data-testid`s (see `docs/FEATURES.md`).
  Rename one only together with its callers.

## Boot

`main.tsx` mounts `App.tsx`: one orthographic `Canvas` (Scene, SimDriver, anchors, perf probe) and, on top,
either the host `Hud` or, when the URL has `?invite=1`, the full-screen `GuestPage`. In dev, two Vite plugins
serve the owner's private plan and previews from `docs/local/` at `/__local/*`; production never has them.

## Gates

Every check a reviewer can re-run, in order, with the file that does it: `docs/GATES.md`. `npm run gates` runs what CI
runs: build, lint, unused code, `npm test` and `scripts/sim-props.mjs`. The pure layers (`layout/`, `sim/`, the plan
editor's and the shop's non-view files, `party/`, `insight/`, `cohost/`, `trailer/timeline.ts`) are tested with Vitest and
fast-check, from the `tests/` folder; the views (`ui/`, `scene/`, every `.tsx` file) are verified by looking.
