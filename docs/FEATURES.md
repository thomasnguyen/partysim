# Feature map

Every feature as a user meets it, with how to reach it, how a browser script drives it, and the code behind it. Paths are entry points: open them and follow the imports.
Every test id, URL param and store field here was read in the code; change one in code, change it here in the same commit. Anything not checked is marked *(unconfirmed)*.

## Journeys

- **Host, stage 1 "Your house"** `/?stage=setup`: pick or import a plan, fix it in the editor, add four photos, set date, start, guests, budget. `setup-next` goes to stage 2.
- **Host, stage 2 "The night"** `/` (the default; also `/?stage=plan`): the 3D house. Play the night, add events, move the reaper, dress the house, read Vibe and Flow, open the shop, play or save the trailer (`preview-invite`).
- **Host, stage 3 "The invite"** `/?stage=invite`: the guest page in a phone frame, who it's for, Copy invite link, live Pulse of replies.
- **Guest** `/?invite=1&to=Mabel&on=2026-10-31&at=20:00&ev=…`: full screen invite over the house at night. Trailer, RSVP, Bring, Tonight, Vote, Contest, Wall. No HUD, no account.
- The stepper (`stage-setup` / `stage-plan` / `stage-invite`) and the wordmark (`wordmark`, back to stage 2) move between host stages. The 3D house stays mounted behind all three.
- The night always plays at 1 party minute per real second (`MINUTES_PER_SECOND`), so 8 pm to 2 am takes 6 minutes. Seek instead of waiting.

## Quick reference

| Feature | Open it | Main test ids | Entry files |
|---|---|---|---|
| Stepper + stage 1 | `/?stage=setup` | `stage-stepper`, `setup-house`, `setup-photos`, `setup-night`, `setup-next` | `ui/Stages.tsx`, `ui/Setup.tsx` |
| Plan editor | `setup-fix-plan` or `edit-house` | `editor`, `editor-done`, `editor-plan` | `editor/Editor.tsx`, `editor/PlanEditor.tsx` |
| Samples + import | `plan-button` or stage 1 | `plan-picker`, `plan-cottage`, `plan-import-file`, `setup-plan-import` | `ui/PlanThumb.tsx`, `layout/samples.ts` |
| Floor plan reader | upload flow (UI lane, *unconfirmed*) | none yet | `state/readPlan.ts`, `editor/readDraft.ts`, `convex/planReader.ts`, `convex/planReaderProxy.ts` |
| Day to night | `/`, scrub 0 to 50 min | `sky-clock` | `ui/SkyClock.tsx`, `scene/Scene.tsx` |
| Timeline | `/` | `party-toggle`, `timeline-track`, `timeline-date`, `timeline-guests` | `ui/Timeline.tsx`, `ui/nightFields.tsx` |
| Party sim + moods | `/` | `party-tally` | `sim/world.ts`, `scene/SimDriver.tsx`, `scene/Crowd.tsx` |
| Guest card + lens | click a guest; `vibe` | `guest-card`, `guest-card-thought`, `guest-card-story`, `guest-card-last`, `guest-card-close`, `guest-hover-name`, `vibe-lens-<row>` | `ui/GuestCard.tsx`, `ui/guestStory.ts`, `scene/GuestPick.tsx`, `state/inspect.ts` |
| Events | `timeline-add` or `rail-events` | `timeline-event-<id>`, `event-editor`, `event-tag`, `follow-events`, `event-twist-<twistId>` (`event-twist-classic`), `event-twist-roll`, `event-twist-text`, `event-howto`, `event-notes`, `event-notes-left`, `event-tag-twist`, `evlib-card`, `evlib-add`, `evlib-twist-<twistId>`, `event-details`, `event-pitch`, `event-runby-<name>`, `event-bring`, `event-prize`, `event-music`, `event-lights-<cue>`, `event-categories`, `event-secret-on|off`, `event-details-reset` | `ui/EventLibrary.tsx`, `ui/EventPopover.tsx`, `ui/EventTag.tsx` |
| Run of show | `timeline-show` | `run-of-show`, `ros-<eventId>`, `ros-copy` | `ui/RunOfShow.tsx`, `sim/runOfShow.ts` |
| Reaper | `rail-scares` → `toy-reaper` | `attraction-controls`, `attraction-rotate-left` | `scene/Animatronic.tsx`, `ui/AttractionTag.tsx` |
| Vibe | `/` | `vibe`, `vibe-popover`, `vibe-action` | `ui/Vibe.tsx` |
| Flow + insight | `insight-toggle` | `insight-sentence`, `insight-action-pathlights` | `ui/InsightTag.tsx`, `insight/analyze.ts`, `scene/Heatmap.tsx` |
| Decor + rooms | `rail-decor` | `toy-pumpkin`, `room-tag`, `room-light`, `room-clear` | `ui/BuildRail.tsx`, `ui/RoomTags.tsx`, `scene/House.tsx` |
| Looks | `rail-looks` | `look-graveyard`, `look-applied`, `look-clear` | `ui/LooksTray.tsx`, `shop/looks.ts` |
| Shop + budget | `rail-shop` or `budget-pill` | `shop-sheet`, `shop-total`, `shop-line-<id>`, `shop-link-<id>`, `shop-group-games`, `shop-subtotal-games` | `ui/ShopList.tsx`, `ui/BudgetChip.tsx`, `shop/catalog.ts` |
| Photo pins + preview | owner's dev setup only | `photo-pin-<kind>`, `photo-preview`, `photo-handle` | `ui/PhotoPins.tsx`, `ui/PhotoPreview.tsx`, `preview/manifest.ts` |
| Trailer + Save | `preview-invite`, `trailer-export` | `cinematic`, `trailer-save`, `trailer-recording` | `ui/Cinematic.tsx`, `trailer/*` |
| Sound | `/` (every host stage) | `sound-toggle` | `audio/sfx.ts`, `audio/foley.ts`, `audio/music.ts`, `ui/SoundToggle.tsx`, `audio/party.ts` |
| Invite + Pulse | `/?stage=invite` | `invite-copy`, `invite-link`, `invite-for-anyone`, `pulse` | `ui/Invite.tsx`, `ui/inviteLink.ts`, `ui/GuestHost.tsx` |
| Guest page | `/?invite=1&to=Mabel` | `guest-page`, `rsvp-going`, `jump-strip`, `comment-post`, `guest-tonight`, `jump-tonight`, `tonight-list`, `tonight-<eventId>`, `game-<eventId>`, `signup-<eventId>`, `signups-<eventId>`, `howto-<eventId>`, `categories-<eventId>`, `tonight-enter-<eventId>`, `tonight-bring-<eventId>` | `ui/Invite.tsx`, `ui/GuestSheet.tsx`, `party/db.ts` |
| Costume contest | guest page Contest, stage 3 Pulse | `contest-enter`, `contest-vote-<slug>`, `contest-crown` | `ui/Contest.tsx`, `party/contest.ts` |
| Perf probe | `/?perf` | `perf` | `ui/PerfProbe.tsx`, `.claude/skills/perf/scripts/probe.mjs` |
| Dev globals | `npm run dev` | n/a | `src/dev.ts` |

**Waiting for the scene, any feature:** `window.__sceneReady` is set (and `hauntplan:scene-ready` fires) when shaders are compiled; tags and the sim wait for the arrival to finish (`useToy.phase === 'live'`). In any build, `room-tag` becoming visible on stage 2 means live.

## Stepper and stage 1 setup

The three-stage spine, and stage 1's one screen: the plan card, a strip of four photos, the night card.
- **Get there:** `/?stage=setup`, or `stage-setup` in the stepper. `setup-next` ("Next: plan the night") goes to stage 2.
- **Drive it:** plan card `setup-house` (line art `setup-plan-art`, `setup-fix-plan` (reads "Check N things" after a read with doubts); the house tiles `setup-houses`: `setup-plan-cottage`, `setup-plan-longhouse`, `setup-plan-mine` once a plan exists, else the dashed `setup-plan-new` drop tile with `setup-plan-import` (opens the file input `setup-plan-file`: PNG, JPG, WebP, PDF or a JSON plan) and `setup-plan-draw` (opens the editor on the sample); `setup-plan-sample-picture` reads the bundled fictional floor-plan picture). The paper `setup-plan-drop` and the Polaroids `setup-photos-drop` take drops; while a picture is read the sheet is `setup-reading` (`data-phase` preparing|reading|drawing) with the line `setup-reading-line`, and `setup-read-trace` skips the wait into the editor's tracing paper. Dev: `?mockread=ok|unreadable|failed|slow` swaps in a pretend reader (`ui/readFlow.ts`). Photos `setup-photo-front|living|dining|back` open a file picker or take a drop; several files dropped on `setup-photos-drop` fill the empty frames in order. Night: date pills `setup-date` (`setup-date-<iso>` for the next four weekend nights, `setup-date-other` opens the hidden native input `setup-date-input`), hour pills `setup-start` (`setup-start-18..22`; a second tap on the chosen hour takes the half hour), `setup-guest-count` (range 0..50), `setup-guest-names` (textarea, applied on blur), budget pills `setup-budget-pills` (`setup-budget-pills-200|400|600|800`; the amount reads in `setup-budget`). Status line `setup-readiness`; the active pill's status `stepper-status`.
- **Boot and first visit:** `index.html` paints the loader (`boot`: the doorway, the wordmark, one line) before any script; `src/ui/boot.ts` takes it down on `hauntplan:scene-ready` (the brand flies onto the HUD wordmark) or after 7 s. `main.tsx` waits at most 2.5 s for the saved night. On the night stage a sample house shows the one-time hint `first-visit-hint` over the plan thumb (pref `sample-hint-seen` in the party record's device prefs); clicking it opens stage 1.
- **States:** desktop (three cards open); phone 390x844 (accordion, one card at a time: `setup-open-plan|photos|night`); photos 0 of 4 vs 4 of 4; date in the past ("needs a date"); 0 guests ("needs guests").
- **Code:** `ui/Stages.tsx` (`STAGES`, `StageCta`, sets `haunt` 0.12 on stage 1), `ui/Setup.tsx`, `ui/nightFields.tsx` (shared with the timeline), `local/photos.ts` (`SLOTS`). Store: `useToy.stage`, `setStage`, `party.date`, `party.startMin`, `party.target`, `party.guestNames`, `budget`.
- **Gotchas:** The stepper pills are `stage-*`; the stage screens are `setup-screen` and `invite-screen`. "Plan ✓" is always ticked. Dropped photos stay in this browser only and do not make haunted previews (those come from an offline script on the owner's machine). `setStage` puts down any selected room, toy, open shop or event. Stage 1 to 2 is a match cut (`scene/PlanInk.tsx`): the night opens top-down on the sheet where it was, the paper goes, the walls rise out of the lines (chalk on the floor) and the camera eases home in about 1.3 s; reduced motion skips it. `__ink` (dev) holds and moves its clock.

## Plan editor

A 2D correction editor: resize rooms by dragging walls, add doors, split, merge, set yard margins; Done puts it in the 3D house.
- **Get there:** stage 1 `setup-fix-plan`, or stage 2 rail `edit-house` ("Plan" tile). Works on a sample too (it opens as an editable copy).
- **Drive it:** `editor-plan` is the SVG; rooms `editor-room-<roomId>`, wall segments `editor-edge-<segId>` (drag), openings `editor-opening-<id>`. Room inspector: `editor-room-name`, `editor-room-kind`, `editor-confirm`, `editor-split-v`, `editor-split-h`, `editor-merge`, `editor-delete-room`. Opening inspector: `editor-opening-kind-door|arch|window`, `editor-front`, `editor-back`, `editor-delete-opening`. Tools: `editor-add-door` then click a wall, `editor-undo`, `editor-redo` (also ⌘Z, ⇧⌘Z), floors `editor-level-0|1`. Yard: `editor-margin-west|east|back|front` (metres). Files: `editor-reset`, `editor-trace-picture` (file input `editor-trace-file`, an image laid under the plan with no read), `editor-import`, `editor-export`, `editor-sample`. Tracing paper (when a picture is under the plan, `editor-trace` in the SVG): the row `editor-trace-bar` with `editor-trace-move` (drag the sheet to slide the picture), nudges `editor-trace-left|right|up|down` (0.1 m; arrow keys while the row has focus, Shift for 0.5 m), `editor-trace-smaller|bigger` (3 %), `editor-trace-opacity`, `editor-trace-toggle`, `editor-trace-remove`. A plan read from a picture opens `editor-guesses` ("Things to check", boxes `editor-check-<i>`). Commit with `editor-done`.
- **States:** clean ("Guests can walk this house." in `editor-problems`); fatal problems (Done shakes, "Fix N problems to preview"); upstairs empty ("Sketch an upstairs"); phone (panel covers the bottom).
- **Code:** `editor/Editor.tsx`, `editor/PlanEditor.tsx`, `editor/editorStore.ts` (`useEditor.working`, `past`, `future`, `problems`), `editor/ops.ts`, `editor/compile.ts` (`compilePlan`, `planFromLayout`). Store: `editing`, `setEditing`, `previewHouse`, `applyPlan`, `clearHouse`.
- **Gotchas:** opening the editor pauses the party and hides the stepper. There is no cancel: the only ways out are Done (blocked while a fatal problem stands) and `editor-sample`, which forgets the imported house; Escape and the wordmark do nothing while editing. Upstairs is plan only, never rendered. A wall drag needs real pointer moves on the SVG (pointer capture), not a store call.

## Sample houses and plan import

Two invented houses ship (Corner Cottage `cottage`, the default, and Long Bungalow `longhouse`); a host can import their own plan as JSON.
- **Get there:** stage 2 bottom-left `plan-button` opens `plan-picker`; or stage 1's plan card.
- **Drive it:** `plan-cottage`, `plan-longhouse`, `plan-my-house` (only once a plan exists), `plan-import` opens the file input `plan-import-file` (`setInputFiles` on it directly). Stage 1: `setup-plan-<id>`, `setup-plan-import`. Reset: clear `cth.house.plan` and `cth.house.draft`, or `editor-sample` ("Use a sample instead").
- **States:** sample ("Fictional sample · Corner Cottage"); imported ("My house · Estimated from your photos"); a bad file (error under the thumb, 4 s); a plan with fatal problems (opens straight in the editor).
- **Code:** `layout/samples.ts` (`layouts`, `defaultLayoutId`), `local/houseStorage.ts` (`parsePlanFile`, `savePlan`, `fetchLocalPlan`), `layout/plan.ts` (`isHousePlan`). Store: `layout`, `house`, `plan`, `draft`, `setLayout`, `loadPlan`.
- **Gotchas:** switching house rebuilds the party, re-seeds props (a candle in the living room, a ghost in the hall or entry) and replays the arrival. In the owner's dev setup the app boots on the owner's private plan instead of the cottage, and clearing the house keys brings it back on the next load. The plan drawings have no test id; click `plan-button`.

## Floor plan reader

A picture of a floor plan (PNG, JPEG, WebP, or a PDF's first page) becomes a draft HousePlan, and the picture stays under the editor as tracing paper, lined up with the plan by construction.
- **Get there:** the upload flow calls `readPlan(file, onPhase)` from `state/readPlan.ts`; the button, the "Try a sample floor plan" picture (`src/assets/plans/sample-floorplan.png`, the Long Bungalow drawn as a listing plan) and the underlay in the editor are the UI lane's *(unconfirmed until wired)*.
- **Drive it:** `node scripts/plan-reader-check.mjs --url http://localhost:5421 --out <dir> <files>` runs the real `readPlan` in headless Chrome and saves the underlay with the plan drawn on it; `--mock <read.json>` answers the action with a saved reading, so the drawing path runs with no key. `node scripts/plan-reader-eval.mjs --evidence <dir>` re-reads the fixtures through the `claude` CLI and scores them; `--provider cloudflare` (with `AI_PROXY_URL` and `AI_PROXY_TOKEN` in the shell) reads them through the ai-proxy with both Workers AI vision models, twice each (`--models`, `--runs`), into `<evidence>/cloudflare/<model>/run<n>/` and `<evidence>/cloudflare/summary.md`. `node scripts/plan-reader-mock-proxy.mjs` stands in for the proxy (port 8799; saved Opus readings rewritten in the open models' shape, with deliberate faults on the first try) so that path runs with no token. `scripts/plan-fixtures.mjs` draws the fixtures and their ground truth.
- **States:** `ok` (plan, underlay, doubts); `unavailable` (neither `AI_PROXY_URL` + `AI_PROXY_TOKEN` nor `ANTHROPIC_API_KEY` in the Convex deployment, the proxy refused the token or the model, or no `VITE_CONVEX_URL`): the underlay comes back placed by where the ink is, sized as a 14 m house; `unreadable` (not a floor plan, or a file that will not open); `too-large` (over 30 MB); `failed` (timeout after 180 s, a refusal, a bad answer). Every non-`ok` answer still carries the underlay when the picture loaded. Phases: `preparing` (open, rasterize, size for the model), `reading` (the action), `drawing` (snap, tile, compile).
- **Code:** `convex/planReader.ts` (action `planReader.read`; the provider is the deployment's env: `AI_PROXY_URL` + `AI_PROXY_TOKEN` read through the owner's Cloudflare ai-proxy with `PLAN_READER_MODEL`, default `@cf/meta/llama-4-scout-17b-16e-instruct`; else `ANTHROPIC_API_KEY` reads with Claude Opus 5.5, medium effort, structured output), `convex/planReaderPrompt.ts` (the Opus prompt and schema and the `RawPlanRead` shape, shared by the action, the client and the eval script), `convex/planReaderProxy.ts` (`readViaProxy`: the open models' smaller ask, rooms as named boxes on a 0-1000 grid and doors by room name, guided JSON then one repair try, turned into `RawPlanRead` in pixels; the eval script runs this same code), `editor/readDraft.ts` (`draftFromRead`: turn, snap walls to the picture, scale from labels, tile, doors, compile; `guessUnderlay`), `state/readPlan.ts` (pdf.js loaded only for a PDF).
- **Gotchas:** a plan whose front door is not at the bottom comes back with the picture turned (the underlay `src` is the turned picture) so the front faces the street; the host sees the drawing upside down or sideways. Upstairs drawn beside the ground floor is laid over it by its top-left corner and does not line up with the picture. The action is public and each read costs money (or Workers AI credits) once a provider is set; there is no rate limit yet. On the proxy path the reading has no windows, no model doubts and no scale of its own (`draftFromRead` takes it from the labels, the printed area, or its 14 m guess), and a box more than about 0.3 m off its wall is past the snapping's reach. `llama-3.2-11b-vision-instruct` needs Meta's licence accepted once per Cloudflare account (`prompt: "agree"`) before its first read. The returned plan's id is `picture`.

## Day to night (the haunt)

The same house goes from daylight to haunted night as the party's first 50 minutes pass.
- **Get there:** stage 2. The sun or moon glyph, time and phase ("sunset", "dusk", "nightfall", "after dark") sit in the stage 2 pill, `sky-clock`.
- **Drive it:** scrub `timeline-track` from the left edge to about a seventh of its width, or (dev) `__toyStore.getState().seekParty(0)` then `seekParty(50)`. Pause first to hold a frame.
- **States:** minute 0 (full sun), 12 to 30 (dusk), 50 and on (full night). Stage 1 forces near-day (0.12), stage 3, the guest page and the trailer force full night.
- **Code:** `ui/SkyClock.tsx` (drives `useToy.haunt` from `party.minute`), `scene/Scene.tsx` `EnvDriver` (eases `env.haunt`), `scene/Lighting.tsx`, `scene/env.ts`. Store: `haunt`, `setHaunt`.
- **Gotchas:** there is no sun to drag; it is a read-out of the party clock. On stage 2 a `setHaunt` call is overwritten the next time the minute changes (4 times a second while playing). With reduced motion the light snaps instead of easing.

## Timeline

The night as one bar: play/pause, restart, new guests, a six-hour scrub track with event pins, add event, date and guest panels, and a tally caption.
- **Get there:** stage 2, bottom of the screen (`timeline`).
- **Drive it:** `party-toggle` (aria-label "Play party" / "Pause party" / "Replay the night"), `party-restart` (same seed), `party-reseed` (new guests). Scrub: pointer down/move/up on `timeline-track`; the minute is `(x - left) / width * 360`. Read time from `timeline-clock`, playhead `timeline-playhead`. Date panel: `timeline-date` → `timeline-date-input`, `timeline-start-select`, `timeline-nights-away`. Guests panel: `timeline-guests` → `party-count` (range), `timeline-guests-text`, `timeline-guests-apply`, count `timeline-guests-count`; the pill shows `party-target`. Tally `party-tally` (click for detail), note `party-tally-note`. Dev: `seekParty(m)`, `pauseParty()`, `setStartMin(min)`, `setPartyDate('2026-10-31')`, `setGuestTarget(n)`, `setGuestNames([...])`.
- **States:** playing at 10:45 pm (start 8 pm, `seekParty(165)`); seeking (playhead shimmers, `.tl.seeking`); at the end (button replays); a 0-guest night; 50 guests; a custom start (6 pm shifts every label); a typed guest list (count follows the names).
- **Code:** `ui/Timeline.tsx`, `ui/nightFields.tsx`, `sim/clock.ts` (`formatClock`, `clockLabel`, `nextSaturday`, `sunsetMin`), `scene/SimDriver.tsx` (seek replays from the start going back, 900 steps per frame going ahead). Store: `party.playing`, `minute`, `seekTo`, `seeking`, `seed`, `generation`, `startMin`, `date`, `target`, `guestNames`; constants `PARTY_LENGTH_MIN` (360), `PARTY_IDLE_MIN` (405), `MAX_GUESTS` (50).
- **Gotchas:** `party-count` only exists while the guests panel is open. The sim only steps while `phase === 'live'`, not during the trailer (which steps its own copy) and not while editing. Nothing in the party persists: a reload resets events, date, start, guests and budget.

## Party simulation, guest moods and emotes

Up to fifty tiny costumed guests arrive from the street, queue for drinks, mingle, join events, get startled and leave after last call.
- **Get there:** stage 2, press play (it plays on load).
- **Drive it:** read `party-tally` ("12 here · 3 scares", details on click). Dev: `__toyStore.getState().party.summary` (`total`, `byState`, `vibe`, `moods`, `gripes`, `topGripe`, `leaving`, `leftEarly`, `attending`, `costumeWinner`); `__emotes()` lists guests with a bubble up as `[x, y, emote, mood]`.
- **States:** arrivals (minute 0 to 30); full party (minute 90 to 200); a scare (default "Reaper wakes" at 11:20 pm, minute 200); leaving after last call (1:30 am, minute 330); empty house at the end. Emotes: love, thirsty, squeezed, bored, thrilled, cheer.
- **Code:** `sim/types.ts` (the contract: `S` states, `GRIPE`, `EMOTE`, `COSTUMES`, `MOOD_HAPPY`, `MOOD_GRUMPY`, `PartySummary`), `sim/world.ts`, `sim/host.ts` (`makeHandle`, `simFrame`), `scene/SimDriver.tsx`, `scene/Crowd.tsx` (instanced guests, bubbles), `scene/emotes.ts`, `sim/names.ts` (`INVENTED_NAMES`).
- **Gotchas:** the sim is deterministic per seed, so the same seek always shows the same frame; `party-reseed` changes it. Numbers are illustrative; never show them as hero figures. Read the sim through `getState()`, never by subscribing inside a frame.

## Events: library, editor, stage and Follow

Drop games, moments and scares on the night, edit each in a popover over its pin, see where it gathers, and let the camera lean in as it starts.
- **Get there:** stage 2 `timeline-add` (opens `timeline-menu`) or rail `rail-events` (opens `tray-events`). Default events: `ev-food` Food's out 8:30 pm, `ev-game` beer pong 9:15 pm, `ev-costume` 10:30 pm, `ev-scare` 11:20 pm, `ev-toast` midnight toast, `ev-last` last call 1:30 am.
- **Drive it:** library rows `timeline-preset-<presetId>` / `rail-preset-<presetId>`, plus `timeline-new-game` / `rail-new-game`. A new event lands at the playhead (next free 10-minute slot) and opens `event-editor`. Pins `timeline-event-<eventId>`: click to edit, drag to move (5-minute snap). Editor: `timeline-event-label`, `event-icon-<iconId>`, `event-at-earlier`, `event-at`, `event-at-later`, `event-at-playhead`, `event-duration-shorter`, `timeline-event-duration`, `event-duration-longer`, `event-place` (select), `event-pinned` / `event-unpin`, `event-share-few|half|all`, `event-share-count`, `event-fun-chore|fun|highlight`, `event-jump`, `event-duplicate`, `timeline-event-delete`, `event-close`. Over the scene: `event-tag` (click to edit, drag to pin it in the yard). `follow-events` toggles the camera lean-in. Dev: `addEvent(presetId, minute)`, `updateEvent`, `removeEvent`, `focusEvent(id)`, `setFollow(false)`.
- **States:** an event live (tag shows "N playing · M min left", pumpkin ring on the ground); the punch-in (`event-jump` or Follow on an event start); a pinned event; a drag over the house ("Keep it in the yard"); the scare editor (no where/who/fun rows); phone (editor is a bottom sheet, Follow hidden, the camera always follows).
- **Game rules:** every event carries `preset` (its library row; `fromPreset` sets it, so `addEvent` and the five defaults have it), and a game may carry `twist` (a `Twist` id) and `notes` (a custom game's own how-to, cut to `NOTES_MAX` = 280 by `updateEvent`). `sim/games.ts` holds `GAME_RULES` for the nine games (players, setup, three steps, two or three Halloween twists, supplies by `SupplyId`); `rulesOf(event)` and `twistOf(event)` read them, and return nothing for moments, scares and `custom`. Guests' "I'm in" is the `signups` party collection: one `SignupDoc` `{ event, by }` per (event, guest), tap again to remove; the seed adds five to `ev-game`. Supplies reach the shop through catalog products with `mapsTo 'supply:<SupplyId>'`, one unit per game event that lists it.
- **The sheet ("On the night"):** every event carries a run-of-show sheet: `pitch` (the line guests read), `runBy` ('' is the host), `bring`, `prize`, `music`, `lights` (`as-is|down|off|up`), `categories` (the costume contest's), `secret` (off the invite; the scare's default). `sim/runOfShow.ts` holds a full default per preset in `DETAILS`; `detailOf(event)` is the preset under the host's `event.detail`, and `withDetail` keeps `detail` down to what differs (so the editor's "Back to the preset" empties it). The editor's fold `event-details` opens the sheet (pitch textarea, Run by chips from the first four guest names plus `event-runby-input` for any other, Bring / Prize / Music, the Lights stops, Judged for the contest, the Invite pair); a changed field wears a gold dot. The tag over the spot reads the sheet: planned, "10:30 pm · lights down · Juniper"; live, "… · Ozzie runs it". `timeline-show` opens the Run of show (`run-of-show`): Doors open, then one row per event in order (time, toy, twist, where, who runs it, cues, needs, prize; a scare is marked SURPRISE), the row the clock is inside lit orange, past rows dimmed; a row's toy (`ros-<id>`) opens its editor; `ros-copy` puts `runOfShowText` on the clipboard. Guests read the same sheet under Tonight (below). The sheet travels in `party.events` (the night snapshot, `events: v.any()` in Convex), so no schema change.
- **Twist effects in the house:** while a game with an `fx` twist is live, `scene/TwistFx.tsx` changes the house and fades it in over the game's first second and out over its last (also over ~1 s on a seek or a new pick). `TwistDriver` writes the dials in `twistFx` (`scene/env.ts`); the light rig, the lamps, the crowd and the ring read them. The dark twists land like a power cut (every room lamp dips once, `powerDip`) and their darkness closes in on the spot from outside the frame over the first second instead of cross-fading (`TRAVEL_M`); the dark scales with `env.haunt`, so a twist at dusk lays no indigo over a lit sky. Recipe for each: `const s = __toyStore.getState(); const id = s.addEvent('<preset>', 110); s.updateEvent(id, { twist: '<twistId>' }); s.seekParty(114)`. Evidence script: `docs/local/evidence/twistfx/scene/twist-shoot.mjs`.
  - `blackout` (beer pong Blackout; the default night, `seekParty(80)`): the night pools dark around the table, the house's rooms turn down to 40 %, the path lights, porch and the ring's lamp drop to embers, five pale-green glow balls lob low and wide over the table (under the tag), and the ring's light turns pale green over the table so the nearest players catch it. The string lights (`decor/Decor.tsx`) do not read `twistFx.yard` yet.
  - `glow-only` (dance-off Glow only): the yard goes dark around the circle, the rooms turn down, and every socializing guest within it waves a pale-green glow stick overhead, with a short trail; the ring's light is pale green over them.
  - `lights-out` (scavenger hunt Lights out): each room's lamp switches off in turn, windows go lavender, the hunters (the event's share of the crowd) carry one glow stick each once they are inside the house footprint; the lamps catch back on with the flip's stutter. Hunters walk room to room during any scavenger hunt (seven clues in ten indoors, `HUNT_*` in `sim/tuning.ts`), so at a 25-guest hunt about 20 are inside twenty minutes in.
  - `spotlight` (mummy wrap Haunted runway, karaoke Duet or die): a thin peach shaft (only its silhouette rim glows) and floor pool on the spot, the ring's light lifted overhead as its light, the rest of the yard and the rooms a notch darker; the shaft breathes.
  - `flash` (photo booth Mugshot, Family portrait, Caught on camera): a white-peach pop at the spot every 3 to 5 s, 120 ms decay, with the moon and sky lights spiking for the blink.
  - `sync` (dance-off Thriller round): guests at the game hop and sway on one 116 bpm beat, a cream light pops over each dancer's head on the beat (so it reads through the pergola), the ring thumps on it, and the dark around the game lifts on every beat.
  - `brew` (beer pong Witch's brew, `seekParty(80)` after `updateEvent('ev-game', { twist: 'witch-brew' })`; apple bobbing Poison apple): a sick green pool and green light under the spot, bubbles rising slowly out of it.
  - `flicker` (karaoke Lyric curse): in irregular bursts the whole house drops together for two or three hard dips of 60 to 120 ms (`powerSag`), one room in three stutters on its own between them (`roomFlicker`), and the outdoor lamps and the whole night sag with it.
  - Reduced motion stills the balls, bubbles, sway, beat, flashes and the flicker's stutter, and keeps every darkness. The scene costs nothing extra when no twist is live (every mesh hidden; probe 412 calls idle, 355 with Blackout live). Glow sprites are one additive `Points` material with depth test off, so a glow shows through the pergola's slats. Evidence: `docs/local/evidence/twistfx/scene/r2/`.
- **Code:** `sim/types.ts` (`EVENT_PRESETS`, `PRESET_IDS`, `PLACES`, `ICONS`, `defaultEvents`), `sim/games.ts` (`GAME_RULES`, `rulesOf`, `twistOf`, `NOTES_MAX`), `sim/places.ts` (`eventSpotOf`), `ui/EventLibrary.tsx`, `ui/EventChip.tsx` (`EventPin`), `ui/EventPopover.tsx`, `ui/EventTag.tsx`, `scene/EventStage.tsx`, `scene/TwistFx.tsx` (`TwistDriver`, `twistFx` in `scene/env.ts`), `scene/eventSpot.ts`, `scene/CameraRig.tsx` (focus mode, `leansIn`, 1.5 s cool-off after a wheel or drag). Store: `party.events`, `selectedEventId`, `focusEventId`, `follow`.
- **Gotchas:** Follow only leans in while playing, not seeking, and never for "Scavenger hunt" (style `none`). Any wheel, pinch or drag hands the camera back and clears `focusEventId`. Clicking anywhere outside the editor closes it. A pin cannot start later than 360 minus its length (capped at 60).

## The reaper

An animatronic in the yard that startles guests who wander close; select it to drag or turn it.
- **Get there:** stage 2 rail `rail-scares` → `toy-reaper`, or click the reaper in the 3D yard.
- **Drive it:** once selected, `attraction-controls` floats over it with `attraction-rotate-left` / `attraction-rotate-right` (45° each) and a close button. Drag: pointer down on the reaper mesh and move; the sim pauses while dragging and replans on drop. Dev: `setAttraction(x, y, yaw)`, `selectAttraction(true)`, read `party.attraction`.
- **States:** idle; selected (trigger ring and footprint show); dragging over a bad spot (ring turns red, it stays at the last good spot); firing (guests in the `startled` state, a scream if sound is on).
- **Code:** `scene/Animatronic.tsx` (look, drag gesture), `ui/AttractionTag.tsx`, `ui/anchorBridge.ts` (`attractionAnchor`). Store: `party.attraction`, `attractionSelected`, `dragging`, `rotateAttraction`, `setAttractionDragging`.
- **Gotchas:** the drag is a 3D raycast, so a script needs screen coordinates (the controls tag sits just above it). `setAttraction` does not check the spot the way the drag does. Escape deselects it.

## The speaker, the dance floor and a second bar

A party speaker in the yard with a gold reach ring; guests standing inside it dance on one beat, and guests deciding what next within earshot head for it. Moving it replays the same seed to the same minute and shows how many guests had danced by then, before and after. Illustrative; no loudness figure anywhere.
A second drinks table (`toy-bar`) splits the drinks line: a guest off for a drink heads for the shorter line. Putting it out or moving it replays the same night and shows the average wait for a drink, before and after.
- **Get there:** stage 2 rail `rail-scares` (labelled Yard) → `toy-speaker` puts one on the back lawn, `toy-bar` a second table across the lawn from the first (tap again to take either away). Drag either in the 3D yard to move it.
- **Drive it:** dev `__music.addSpeaker()`, `__music.moveSpeaker(id, x, y)` (runs the same-seed beat once the night is past 20 minutes), `__music.removeSpeakers()`, `__music.addBar()` / `moveBar(id, x, y)` / `removeBars()`, `__music.useMusic.getState().beat` (`kind` 'dance' or 'bar'); `party.summary.dancing` (on the floor now), `.danced` (guests who have danced tonight), `.barLine` (the longest line now), `.served` and `.waited` (drinks served, minutes waited in all).
- **States:** no speaker; the floor (`speaker-tag` → `speaker-live`: "N dancing now · M so far · illustrative"); the beat replaying and done (`speaker-beat`, `speaker-count`); dragging over a bad spot (ring turns lavender, it stays at the last good spot). The second table: `bar-tag` → `bar-live` ("longest line N · illustrative") or `bar-beat` / `bar-count`.
- **Code:** `sim/world.ts` (`danceCall`, `stepDance`, `PURPOSE.dance`, `guests.dance`), `sim/tuning.ts` (`SPEAKER_*`, `DANCE_*`), `scene/Speaker.tsx` (cabinet, ring, ripples), `scene/SecondBar.tsx` (the site's `Drinks` station at the prop), `scene/yardDrag.ts` (the drag for both), `scene/Crowd.tsx` (the hop), `state/musicBeat.ts`, `ui/YardTag.tsx`. The lines: `queues`, `headForBar`, `reslot` in `sim/world.ts`.
- **Gotchas:** no catalog row yet (no retail page could be opened and priced), so the shop leaves the speaker off. The sim only draws randomness for it while a speaker is out, so a night without one replays exactly as before. Guests at an event never count as dancing. A "bar" event (the toast, last call) still gathers at the site's own table. Taking the second table away sends its line to the back of the first.

## Vibe readout

The night's mood as a ring and score, a two-word state ("Good night", "Thirsty crowd", "Bunching up", "Nothing on", "A bit flat", "Buzzing", "Costume winner"), and a popover with one fix.
- **Get there:** stage 2, `vibe` pill.
- **Drive it:** hover with a mouse to peek, click to pin `vibe-popover`; `vibe-action` adds the suggested event at the playhead ("Toast now", "Flip cup now", "Dance-off now"). Dev only: `?vibe=demo` scripts the moods by party minute; `?vibe=thirsty|crowded|bored|flat|good|winner` holds one; `window.__vibeDemo = {...}` overrides fields.
- **States:** good, each gripe, flat, sour (over 20 % grumpy: lavender ring), costume winner; hidden during the trailer and the editor; hidden until the first summary arrives.
- **Code:** `ui/Vibe.tsx` (`WORD`, `ADVICE`), fed by `party.summary.vibe`, `moods`, `gripes`, `topGripe`, `leftEarly`.
- **Gotchas:** the state word waits 1.2 s before changing, so it lags the sim on purpose.

## Guest card, the story log and the lens

Click any guest to read their night; open the Vibe readout to see every guest's mood on the ground, and point at a tally row to find exactly those guests.
- **Get there:** stage 2, click a guest in the 3D house (the pointer turns to a hand and their name shows over them on hover). The lens: open `vibe`.
- **Drive it:** the card is `guest-card` (name `guest-card-name`, thought `guest-card-thought`, beats `guest-card-story`, `guest-card-close`; Escape or a click on empty canvas closes it). After a restart or a scrub back with a card open, `guest-card-last` shows how the same guest's night had gone ("Last run, by 9:42 pm: Fed up: still no drink · grumpy"). Lens rows `vibe-lens-happy|okay|grumpy|thirsty|crowded|bored`: hover narrows the rings to those guests and pins their heads; click holds it (touch). Dev: `__inspect.store.getState().open(id)`, `.setLens('thirsty')`; `__inspect.guests()` lists `[id, x, y, mood, doing]` (`DOING` in `sim/types.ts`), and `window.__project(x, y, 0.9)` puts one on screen.
- **States:** a guest in the drinks line ("4th in line. So thirsty."); at an event; on a hunt ("Scavenger hunt: searching in the kitchen."); going home early; the card near the top of the screen hangs below the guest, and either way stays between the stepper and the timeline; a guest behind a wall keeps a faint ring through it; phone 390x844 (the card docks over the timeline, the ring marks the guest). The fix loop: open a thirsty guest at 9:40 pm, add a toast at 8:52 pm, restart, seek back: `docs/local/sims/fix.mjs` finds the guest whose night improved most and shoots both.
- **Code:** `sim/world.ts` writes the story (`tell`, `STORY` beats: arrived, drink with minutes waited, joined, startled, gripe, happy, grumpy, won, early, home, fog) into `World.story`, a ring of typed arrays; `World.inspect(i, out)` fills `GuestReadout` (needs read off the same numbers the mood model drains from, so a bar's half mark is where that need starts to cost mood). No rng draws: a story never changes the night. `scene/GuestPick.tsx` draws the invisible hit capsules (one instanced mesh, `visible={false}`, raycast only), the selection, hover and lens rings and the lens pins. `ui/anchorBridge.ts` anchors gained `follow` (a moving point) and `flip` (above or below, kept inside the bars).
- **Gotchas:** the card follows a guest by stable id, so it survives slot shuffles and seeks; it closes when the guest has gone home, and waits (hidden) when the guest has not arrived yet. One popover at a time: opening the event editor, a room or the reaper closes the card, and clicking a guest closes them. The lens is off unless the Vibe readout is open.

## Flow heatmap, insight tag and the one-tap fix

Toggle a heatmap of where guests bunch up; a pill over the worst jam says what is wrong and, when it can, offers a one-tap fix.
- **Get there:** stage 2 rail `insight-toggle` ("Flow").
- **Drive it:** after toggling, wait 2 s for the first analysis; `insight-sentence` appears over the jam with its count `insight-count` ("22 guests stuck here by 9:15 pm · illustrative"). When the advice is a fix the sim models (path lights), `insight-action-pathlights` ("+ Path lights · replay the night") places a light run, restarts the night on the same seed and fast-forwards it to the same minute over 2.6 s: the decision beat `decision-beat` (`data-done` false while replaying) with its count row `decision-count` ("stuck here by 9:15 pm 22 → 4"). Dev: `__insight.getState()` (`show`, `sentence`, `place`, `severity`, `hot`, `action`, `stuck`, `beat`), `__insight.getState().analyze()`, `__insight.getState().fix()`, `__insightDebug`, `__heat`.
- **States:** even flow ("Flow looks even; no jams so far.", no count, no chip); a hard jam (severity ≥ 0.6, hot style); replaying; the result (gold when fewer got stuck, lavender when not; it stands until a seek, a restart, a house change or 20 minutes of play).
- **Code:** `insight/analyze.ts` (`actionFor`, `EVEN`, `STUCK_RADIUS`), `insight/field.ts` (`stuck`, `stuckNear`), `insight/store.ts` (`useInsight`, `FIXES`, `fix`, the replay loop), `scene/SimDriver.tsx` (feeds the field every step, so seeks leave an insight), `scene/Heatmap.tsx` (re-analyses every 2 s while shown), `ui/InsightTag.tsx`, `ui/anchorBridge.ts` (`insightAnchor`).
- **Gotchas:** only `pathlights` is in `FIXES`; `move-bar`, `open-front`, `prop-gate` and the advice without an id are words only, because the sim does not model them. Seed 1031: Corner Cottage at `seekParty(75)` shows the back door, 22 → 4; Long Bungalow at `seekParty(105)` 27 → 21. A count is distinct guests held up for a party minute or more within 2 m of the jam's cell, since the start.

## Decor tray, placing props and room tags

Pick a toy (pumpkin, candles, ghost, fog), tap a room to drop it; select a room to switch its lights or clear it.
- **Get there:** stage 2 rail `rail-decor` opens `tray-decor`.
- **Drive it:** `toy-pumpkin|candle|ghost|fog` picks one up (the canvas gets a placing cursor, Escape puts it down), then click a room in the 3D house. A drop shows "Dropped a … in the …" in the tray hint. Room tag `room-tag` ("Living room +") frames that room close up (the camera glides in, a veil dims the rest of the screen) and opens `room-controls` led by `room-back` (Back, or Escape, or any wheel or drag, glides home), with `room-light` and `room-clear` ("Clear N"). A room selected by a floor click shows `room-closeup` ("Look in") instead of Back. Dev: `closeUpRoom(id)`; the veil is `scene/roomVeil.ts`. Dev: `setActiveProp('ghost')` then `placeProp(roomId, x, y)` (plan metres); `selectRoom(id)`, `toggleRoomLight(id)`, `clearRoom(id)`.
- **States:** a toy held; just dropped (landing squash); a room selected; lights off (cool and dark at night).
- **Code:** `ui/BuildRail.tsx` (`TOYS`), `scene/House.tsx` (room click → `placeProp` or `selectRoom`), `scene/props/PropsLayer.tsx`, `ui/RoomTags.tsx`. Store: `activeProp`, `props`, `lastPlacedId`, `selectedRoomId`, `roomSettings`.
- **Gotchas:** room ids differ per house (`living`, `kitchen`, `entry`, `study` in the cottage). A single prop cannot be removed from the UI, only a whole room (`removeProp` has no caller). Tags hide while a toy is held.

## Looks

Three one-tap dressings for the house and yard, each priced from the catalog.
- **Get there:** stage 2 rail `rail-looks` opens `tray-looks` / `looks-tray`.
- **Drive it:** `look-pumpkin-patch`, `look-graveyard`, `look-full-haunt`; tapping the lit one again undoes it (`look-applied` badge on the active card); `look-clear` strips the house bare. Dev: `__looks.applyLook('graveyard')`, `__looks.clearLook()`, `__looks.undoLook()`, `__looks.LOOKS`.
- **States:** none applied; applied (props drop in over about 0.6 s, instant with reduced motion); cleared (bare house, yard decor level 0).
- **Code:** `shop/looks.ts` (`LOOKS`, `lookTotal`), `state/lookActions.ts` (`applyLook`, `toggleLook`, `clearLook`, `undoLook`), `ui/LooksTray.tsx`, `shop/decorPlan.ts`, `scene/decor/Decor.tsx`. Store: `lookId`, `decorLevel`, `props`, `yardProps`.
- **Gotchas:** placing or removing anything by hand sets `lookId` back to null. Switching house forgets the undo snapshot.

## Shop sheet and budget chip

"What to buy": every placed thing as a real product with price and retailer link, grouped Inside, Yard, Scares, against a budget.
- **Get there:** stage 2 rail `rail-shop`, or the `budget-pill` ("$318 of $400") by the plan caption (in the timeline's foot row on a phone).
- **Drive it:** `shop-sheet`; groups `shop-group-inside|yard|scares` with `shop-subtotal-*`; lines `shop-line-<productId>` and links `shop-link-<productId>` (e.g. `shop-line-reaper`, `shop-line-jack-o-lanterns`); `shop-total`; click `shop-budget` to type in `shop-budget-input` (Enter commits); `shop-over` when over; `shop-close` or Escape. Budget also on stage 1 (`setup-budget`). Dev: `setBudget(n)`, `setShopOpen(true)`.
- **States:** default (seed props plus the reaper); a look applied (many lines; check `shop-over`); over budget (lavender line, "$N over"); phone (bottom sheet); a line just added pulses.
- **Code:** `shop/catalog.ts` (`CATALOG`, `linesFor`, `countsFor`, `PRICES_CHECKED`), `ui/ShopList.tsx` (`useShopLines`), `ui/BudgetChip.tsx`, `ui/shopArt.tsx`. Store: `shopOpen`, `budget` (default 400).
- **Gotchas:** the reaper is always on the list, so the sheet's empty state never shows; the Inside group shows its own empty row. Tapping a prop in the 3D house does not open its product; the sheet is the only way in. Links open retailer sites in a new tab.

## Photo pins and photo preview

Haunted before/after photos of the host's own rooms, pinned on the map, with a drag-to-compare lightbox and the products in the picture.
- **Get there:** stage 2, camera pins `photo-pin-<kind>` (`front`, `back`, or a room kind) over the imported house.
- **Drive it:** click a pin → `photo-preview`; drag in `photo-frame` or arrow keys on `photo-handle` to move the split; `photo-look-<lookId>` switches looks; products `photo-items` / `photo-item-<id>`; `photo-close`, Escape or the scrim to close. Dev: `window.__preview.getState().open('front')`.
- **States:** a fresh preview (made in the last hour: gold ring); one look vs several.
- **Code:** `preview/manifest.ts` (`usePreviews`), `preview/store.ts` (`usePreview`, `openPreview`), `ui/PhotoPins.tsx`, `ui/PhotoPreview.tsx`; the files come from `/__local/previews/` (a dev-only Vite plugin in `vite.config.ts`) made by `scripts/haunt-photo.mjs`.
- **Gotchas:** only shows real data in the owner's dev setup: it needs the dev server, the owner's private files, and the imported house (`layout.source === 'imported'`). Everywhere else, including every build and both samples, nothing renders. Never film it for the public video without permission for the photos.

## Trailer playback and Save trailer

A 22 s camera flight over the house at night with title cards from the party's own date and headline events; saved as a video with the party's sound.
- **Get there:** stage 2 `preview-invite` ("Preview my invite") plays it; `trailer-export` ("Save trailer", just left of it) plays it in record mode. Guest card `guest-trailer` plays it too.
- **Drive it:** `cinematic` is the overlay; in it, `trailer-save` restarts the take in record mode, `trailer-recording` shows "Recording · N s", and a button named "Skip preview" (or "Stop" while recording) ends it. Escape or any click on the overlay ends it too. The file downloads at the end as `coming-to-your-house-trailer.mp4` (or `.webm`). Dev: `useTrailer` is not on window; use the buttons.
- **States:** the opener (0 to about 1.2 s: the plan on its sheet top-down, the paper goes as the walls rise, `OPENER_INK`); the beats (arrive 0 to 4 s, inside 4 to 9, backyard 9 to 15, scare 15 to 18 with the reaper firing at 15.45 s, night 18 to 22); recording; "Trailer saved" for 3 s after; reduced motion (cards and camera without moves).
- **Code:** `trailer/timeline.ts` (`TRAILER_TOTAL`, `BEATS`, `buildCards`, `eventsLine`, `dateLine`), `trailer/flight.ts`, `trailer/store.ts` (`useTrailer`, session save and restore, `fireTrailerScare`), `trailer/TrailerSim.tsx`, `trailer/recorder.ts` (1280x720, `pickMime`), `trailer/TrailerExport.tsx`, `ui/Cinematic.tsx`, `scene/CameraRig.tsx`.
- **Gotchas:** a stray click on the overlay skips the take, and a skipped recording is thrown away. Save is hidden where `MediaRecorder` or `canvas.captureStream` is missing. The video has sound unless the host muted it (sound starts on the first press anywhere). An early or finished party is fast-forwarded to 9:08 pm (minute 68) for the take and put back after. The cards never show the guest's name; the name is on the guest card.

## Sound

Synthesized sound: night ambience, crowd murmur, doorbell on arrivals, screams on scares, event stings, a drone under the trailer; foley for the chrome (wooden toks, toy-chest drawers, a music box) and the night's moments (the flip, a look landing, the insight fix, the contest winner, twists: power cut, flicker buzz, flash, brew). One file: background music in the host's app ("Halloween Music" by NastelBom, Pixabay; `assets/audio/LICENSE.md`), a 62.6 s seamless loop under the party. It plays in the app only, never in the trailer MP4 and never on the guest page.
- **Get there:** every host stage, top right, `sound-toggle` (round speaker button). The guest page has no button: it gets the night air and the chrome's foley (RSVP, buttons), never the crowd, doorbells or screams.
- **Drive it:** nothing sounds on load. The first press anywhere (pointer, key, touch) starts the audio inside that gesture unless the host muted it before; the toggle mutes and unmutes (`aria-pressed`) and the choice persists. Reset: clear `cth.audio.muted`.
- **States:** silent until the first gesture, on, muted. The music: fetched on the first gesture, fades in over 3 s; -28 LUFS by day, steps down 5 dB at night (under the wind and crickets); dips 4 to 7 dB under the doorbell, a scare, an event's sting, the flip and the contest winner; fades out while the trailer plays on screen and comes back after; off while muted. The daytime birds stay quiet while it plays.
- **Code:** `audio/sfx.ts` (the one wiring point, `useSound` in `App.tsx`: the unlock, one delegated click listener, one store subscription), `audio/foley.ts` (the chrome's and the moments' sounds), `audio/party.ts` (`audio.start`, `setMuted`, `toggle`, `play`), `audio/engine.ts` (busses: bed, crowd, sfx, ui), `audio/beds.ts`, `audio/cues.ts`, `audio/music.ts` (the track: its own path to the speakers, its levels and ducks), `audio/audition.ts` (dev: `renderCue` renders any cue or mix offline to a WAV, `music-*` and `mix-*` include the music; `startSpeakers`/`stopSpeakers` record what the speakers hear, music included).
- **Sound a control:** nothing to do for most: a button taps, `aria-expanded` opens and closes a drawer, `aria-pressed`/`role="radio"`/a checkbox toggles. A control that needs another sound takes `data-sfx="tap|toggle|open|close|copy|cta|fix|dice|remove|none"`, or a row in `BY_TESTID` (`audio/sfx.ts`). What changes in the house (a toy set down, a look, the stage, the sheet, the flip, an event dropped on the night) is voiced from the store, not the click.
- **Gotchas:** browsers only unlock audio on a real gesture, so a script must click something, not call `audio.start()`. A script that clicks `sound-toggle` after another click mutes (the first click already turned sound on). Hovers never sound. The flip sounds on a haunt step of 0.35 or more in one update (stage change, restart, long seek), not on the clock's slow drift; under reduced motion it drops the whoosh and keeps the bell. **The music never reaches the record tap:** it connects to the context's destination beside `out`, not through it, so Save trailer and any recording from `engine.record` (the demo's sound) have no music. Keep it that way: the track is Content ID registered, and the video must not carry it. To film the app with the music, record with `startSpeakers()`.

## Stage 3: invite preview, Copy invite link, Pulse

The guest page inside a phone frame, who it is addressed to, the link that carries the night, and a live read of every reply.
- **Get there:** `/?stage=invite` or the stepper's `stage-invite`.
- **Drive it:** the phone holds `guest-card` (same controls as the guest page). Pick the guest: `invite-for-<firstname lowercase>` (first five guest-list names) or `invite-for-anyone`. Link text `invite-link`; `invite-copy` copies it ("Link copied" for 2.6 s). Pulse `pulse`: `replies-going|maybe|cant`, `pulse-potluck`, `pulse-poll-<pollDocId>`, `pulse-contest` (with `contest-crown`), `pulse-wall`; `pulse-see-all` expands (`contest-host` standings, `replies-comments`).
- **States:** no guest list (only "Anyone", the card shows the date alone); a named guest ("MABEL." over the date); a fresh reply bumps its count; poster grabbed from the canvas after about 1.4 s.
- **Code:** `ui/Invite.tsx` (`InviteStage`, `GuestCard`), `ui/inviteLink.ts` (`useInvite`, `inviteLink`, `copyInvite`), `ui/GuestHost.tsx` (`Pulse`), `party/seed.ts` (`ensureSeed`: nine invented replies, six potluck slots, two polls, four comments).
- **Gotchas:** an early party is fast-forwarded to 10:30 pm (minute 150) on entering and put back on leaving. Tapping RSVP in the phone preview writes a real reply as that guest. Pulse updates live from another tab in the same browser only; there is no server yet.

## RSVP walk-ins

A guest's Going tap sends one painted pawn, in their look, from the gate up the front path and in at the front door on the host's screen, under a flag with their first name.
- **Get there:** host at `/?stage=plan` with a party id (`p=<id>`), a guest at `/?invite=1&to=<name>&p=<id>` taps `rsvp-going`. Only replies that arrive while the host watches walk; the ones there at load never do.
- **Drive it:** dev `__walkIn('Foglet', look?)` queues one by hand; `__walkIns()` gives `queued`, the `route` (plan x, y pairs) and a `log` of `{ name, look, heard, shown }` in `Date.now()` ms. The two-browser timing script is `docs/local/evidence/rsvp-walks-in/accept.mjs`.
- **States:** one walker; three on the path, 1.6 s apart, more waiting; held while the trailer plays; none on the guest page.
- **Code:** `scene/RsvpWalkIns.tsx`, `party/seed.ts` (`ReplyDoc.look`), `ui/Invite.tsx` (`useReply` writes it), `party/db.ts` (`PartyDb.loaded`). Spec `.kiro/specs/rsvp-walks-in/`.
- **Gotchas:** with Follow events on, the camera may be leaned in on an event and the front path off screen. The walker is a picture, not a sim guest: the tally and the Vibe do not count it.

## Guest page

What a guest opens: their name, the date, the trailer, RSVP, and four sections over the house at night.
- **Get there:** `/?invite=1`, with `to=<first name>`, `on=YYYY-MM-DD`, `at=HH:MM`, `ev=<events line>` (all optional; Copy invite link writes them). `p=<id>` picks a separate party record.
- **Drive it:** `guest-page` → `guest-card`; `guest-trailer`; sticky `guest-rsvp` with `rsvp-going|maybe|cant`; `who-toggle` opens `who-list`; `jump-strip` with `jump-potluck|tonight|polls|contest|wall`. Tonight `guest-tonight` (`tonight-list`): Doors open, then every event the host did not mark a surprise, in order, with a stacked time in the gutter, the toy on a rail, the pitch, chips for where and who runs it, Bring (gold), the prize line, the contest's categories (`categories-<id>`, `tonight-enter-<id>` scrolls to the contest), Food's out's `tonight-bring-<id>` (to the potluck); a game row (`game-<id>`) keeps the twist, `signup-<id>`, `signups-<id>` and `howto-<id>`; other rows are `tonight-<id>`. Bring `guest-potluck`: `potluck-claim-<i>`, `potluck-undo-<i>`, `potluck-input` + `potluck-add`. Vote `guest-polls`: `poll-<i>`, `poll-<i>-opt-<j>`. Contest (below). Wall `guest-wall`: `wall-list`, `comment-input` + `comment-post`. Without `to`, the first action that needs a name opens `name-ask` (`name-input`, `name-save`).
- **States:** phone 390x844 (house behind, card over it); laptop (glass pane left, house right); named vs nameless; after voting (bars instead of options); trailer playing (the page hides).
- **Code:** `ui/Invite.tsx` (`GuestPage`, `isGuestBoot`), `ui/GuestSheet.tsx`, `ui/guestKit.tsx` (`useWho`), `party/db.ts` (`partyDb`, `useCollection`), `party/seed.ts`, `App.tsx` (no HUD when `invite=1`).
- **Gotchas:** replies live in this browser's `localStorage`, so a guest on another phone writes to their own copy; to demo the host seeing a reply, open the guest link in a second tab of the same browser. The page seeks the party to 10:30 pm about 2 s after the scene is ready. A poll vote cannot be changed in the UI.

## Costume contest

Guests enter their costume (with an optional photo) and vote; the host can crown the leader, who wins in the 3D party when the contest ends.
- **Get there:** guest page Contest section (`contest-entry`, or `jump-contest`); host standings in stage 3 Pulse; the winner on stage 2 at the end of the "Costume contest" event (default 10:30 to 10:55 pm).
- **Drive it:** guest: `contest-costume`, `contest-photo` (a label wrapping the file input), `contest-enter`; vote on a tile `contest-vote-<name slug>` (one vote per device, can be moved); `contest-votes-in` counts. Host: `contest-crown` switch, `contest-host` list, `contest-standing-<slug>`. To film the crown: `seekParty(168)` and play about 10 s; watch `timeline-winner` ("winner: Hazel"). Reset: clear `hauntplan.party.local.contest`, `.votes`, `.contest-seeded`, `.crown`.
- **States:** seeded board (five invented entries, Hazel leads); "You" tile after entering; voting closed (the party's real date and contest time have passed, tiles disabled); crown off ("The party picks its own winner"); winner in 3D (hop, crowned name tag, confetti) for 3 party minutes; the leader's photo in a Polaroid frame over the contest ring from 5 party minutes before the contest ends until 10 after (`seekParty(172)` or `(180)`; the seeded Hazel has a drawn lighthouse costume photo).
- **Code:** `party/contest.ts` (`ensureContestSeed`, `standings`, `currentLeader`, `crownOn`, `vote`, `enter`), `ui/Contest.tsx` (`ContestEntry`, `useContestBoard`, `CrownSwitch`), `sim/world.ts` (`votedWinner`), `scene/Crowd.tsx` (winner tag), `scene/EventStage.tsx` (the photo reveal, `revealOf`). Store: `party.contestLeader`, `setContestLeader`; summary `costumeWinner`; `WINNER_MINUTES`.
- **Gotchas:** with no costume event on the night nothing is crowned. If no guest at the party has the leader's name, the first guest on the stage takes it. The contest seeds when the host page loads, not only on the guest page, and only once per browser: an older seed has no photo (clear the keys above). The photo stands above the event tag, or beside it when the stepper would cover it. A photo that will not decode shows nothing and is not retried.

## Perf probe

A frame-time chip and `window.__perf` numbers for any build, including a production preview.
- **Get there:** add `?perf` to any URL (it matches any query containing "perf").
- **Drive it:** chip `perf`; read `window.__perf` (`fps`, `ms`, `renderMs`, `simMs`, `calls`, `tris`, `samples`). Ladder: `node .claude/skills/perf/scripts/probe.mjs <url> [--guests 10,25,50] [--shot dir] [--settle 12] [--sample 4]`.
- **States:** n/a beyond the guest count; headless Chrome caps at 60 fps, so read the ms columns.
- **Code:** `ui/PerfProbe.tsx` (`useFrame` at −100), `.claude/skills/perf/SKILL.md`, `.claude/skills/perf/scripts/probe.mjs`.
- **Gotchas:** the probe sets guests through `party-count`, which only exists while the timeline's guests panel is open, so as written it falls back to one "scene" row; open `timeline-guests` first or use `setup-guest-count` on stage 1. It imports Playwright from a hard-coded local path.

## Dev globals for scripts

Handles a script can use on `npm run dev` (all no-ops in a build except `__sceneReady` and `__perf`).
- `__toyStore`: the main store (`getState()`, `setState`, every action above). `__insight`, `__insightDebug`, `__heat`: the Flow insight. `__looks`: `applyLook`, `clearLook`, `undoLook`, `LOOKS`, `lookTotal`. `__emotes()`: guests with a bubble up. `__arrivalClock`: set `ready = false` to freeze the arrival for exact shots. `__rig`: the host camera's refs. `__walkIns()`, `__walkIn(name)`: RSVP walk-ins. `__ink`: the plan-ink cut (`paused` holds it, `t` moves it, `sheetOff` lifts the sheet).
- Set outside `src/dev.ts`: `window.__preview` (`preview/store.ts`, dev only) and `window.__vibeDemo` (read by `ui/Vibe.tsx` with `?vibe=`).
- **Reset to a clean demo:** clear the keys below, reload, wait for `room-tag`. Reduced motion is read once at boot, so emulate it before the page loads.

## Local storage keys

| Key | Holds | Resets |
|---|---|---|
| `cth.house.plan` | the current, corrected imported plan | sample vs My house; the editor's work |
| `cth.house.draft` | the plan as first imported ("Reset to draft") | Reset to draft target |
| `hauntplan.photo.<front\|living\|dining\|back>` | a dropped photo, 960 px JPEG data URL | stage 1 photo slots |
| `hauntplan.party.<partyId>.<replies\|comments\|potluck\|polls\|contest\|votes>` | the party record (`partyId` is `?p=` or `local`) | guest page, Pulse, contest |
| `hauntplan.party.<partyId>.me` | the name a guest typed | name ask |
| `hauntplan.party.<partyId>.seeded` / `.contest-seeded` | the invented replies and contest were written once | clear with the collections to re-seed |
| `hauntplan.party.<partyId>.crown` | the host's crown switch (`'0'` = off) | contest crown |
| `hauntplan.party.<partyId>.device` | this browser's id for one vote per device | poll and contest votes |
| `cth.audio.muted` | `'1'` muted, `'0'` not | sound toggle |

Nothing else persists: events, date, start, guest list, budget, props, looks and the reaper's spot reset on reload.
