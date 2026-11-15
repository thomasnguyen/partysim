# Design Document

## Overview

Jack is three thin layers over things the app already has. The rehearsal already names its worst problem and a
one-tap fix (`useInsight`), already replays the same seed to show a fix's before and after (`useInsight.fix`,
`state/musicBeat.ts`), and already prices everything (`shop/`). Jack reads those into a short text, asks a model
for two sentences and one Action id, and runs the Action through the same functions the trays call. The model
never produces a number the host acts on and never touches state: it picks from a fixed list.

Two lanes build it against the contract in `src/cohost/types.ts` and `src/state/cohost.ts`, which land first:

- **brain**: `convex/cohost*.ts`, `convex/schema.ts` (one table), `src/cohost/*`, the inside of `src/state/cohost.ts`.
- **face**: `src/ui/Cohost.tsx`, `src/ui/cohost.css`, `src/ui/BuildRail.tsx`, `src/ui/rail.css`, the mount in
  `src/ui/Hud.tsx`, `src/assets/icons/jack.webp` and its `prompts.json` entry, the docs.

## Architecture

```
useToy, useInsight, world.summary(), shop totals
        │  state/cohost.ts gathers plain values
        ▼
cohost/context.ts  nightContext(inputs) ─▶ Night_Context (text, ≤ 6000 chars)
        │
        ├─▶ convex cohost:ask ─▶ cohostQuota.reserve ─▶ ai-proxy /chat/completions (Workers AI, JSON schema)
        │         │ status ok: { say, action }                    status other: no text
        │         ▼
        │   cohost/validate.ts  parseReply() ─▶ CohostReply | null
        │
        └─▶ cohost/scripted.ts  scriptedReply(question, inputs) ─▶ CohostReply   (fallback, same shape)
                  │
                  ▼
state/cohost.ts  useCohost: messages, busy, nudge, ask(), act(), undo()
        │  cohost/cards.ts cardOf(action, inputs) ─▶ rows + button, from catalog and store
        │  act(): runs the Action through musicBeat / lookActions / useInsight / useToy
        ▼
ui/Cohost.tsx (Jack_Panel, Nudge)      ui/BuildRail.tsx (Jack_Tile, merged Decor tray)
```

## Components and Interfaces

**`src/cohost/` (layer 3, pure: imports `layout/`, `sim/`, `shop/` only; add the folder to the domain layer in
`.oxlintrc.json` and `ARCHITECTURE.md`).**

- `types.ts`: the contract below.
- `context.ts`: `nightContext(i: CohostInputs): string`. Plain labelled lines: house and rooms, guests target,
  start and end as clock text (`formatClock`), each event (clock, label), the Vibe summary fields that exist on
  `world.summary()`, the Flow sentence and whether it has a fix, yard props present, look applied, budget, shop
  total and what is left, the event presets (id, label, duration) and looks (id, name, price) Jack may choose.
- `scripted.ts`: `scriptedReply(question, i): CohostReply`, `STARTERS`, `nudgeOf(i)`.
- `validate.ts`: `parseReply(raw: unknown, i): CohostReply | null`. Trims `say` to 60 words, drops an Action
  whose id, look or preset is unknown, whose event time is outside the night, or that `canApply` refuses.
- `cards.ts`: `cardOf(action, i): ActionCard | null` and `canApply(action, i): boolean`.

**The Actions (the whole list).**

| Action | Applies with | Undo | Card rows |
|---|---|---|---|
| `fix` | `useInsight.getState().fix()` (only when `fixOf(action)` is set) | none in v1: the card says Done only | the fix's label and the insight's place |
| `add-bar` | `addBar()` in `state/musicBeat.ts` | `removeBars()` | "Second drinks table" |
| `add-food` | `addFood()` | `removeFoods()` | "Second food table" |
| `add-speaker` | `addSpeaker()` | `removeSpeakers()` | "Speaker" |
| `apply-look` `{ look }` | `applyLook(look)` in `state/lookActions.ts` | `undoLook()` | the look's name and `lookTotal` price, the budget left after it |
| `add-events` `{ events: { preset, at }[] }` (1 to 6) | `useToy.addEvent(preset, at)` each | `removeEvent(id)` each | one row per event: clock text, preset label |

`fix`, `add-bar`, `add-food` and `add-speaker` already start a same-seed replay; the follow-up line reads the
finished beat (`useInsight.beat`, `useMusic.beat`) and quotes its `before` and `after`.

**`src/state/cohost.ts` (layer 4): `useCohost`**, the interface in `types.ts` (`CohostState`). It is the only
module that calls Convex for Jack (`ConvexHttpClient` or the client the app already holds; see how
`state/readPlan.ts` reaches `planReader:read`) and the only one that runs Actions.

**`convex/cohost.ts`**: `ask = action({ args: { question: v.string(), context: v.string(), history: v.array(v.object({ from: v.union(v.literal('host'), v.literal('jack')), text: v.string() })) } })`
returning `CohostAnswer`. `convex/cohostPrompt.ts`: the system prompt (Jack's voice, the Action list, "use only
numbers that appear in the context", "the rehearsal is illustrative") and the JSON schema. `convex/cohostQuota.ts`:
`reserve`, copied in shape from `planReaderQuota.ts`, table `cohostDays`, `DAY_CAP = 80`. Model:
`process.env.COHOST_MODEL`, default `@cf/meta/llama-3.3-70b-instruct-fp8-fast` (measured 2 to 3 s a reply against 7 to 8 s
for Llama 4 Scout on 2026-11-12; it costs more neurons, hence the cap of 80); `temperature` 0.6,
`max_tokens` 200, one try, 12 s abort. Reuse the proxy's request shape; do not edit `planReaderProxy.ts` beyond
exporting what is needed.

**`src/ui/Cohost.tsx` + `cohost.css`**: the Jack_Panel and the Nudge, mounted from `Hud.tsx` in stage `plan`,
positioned beside the rail. Look and motion follow the mock: Jack 104 px on the panel's top edge with a candle
flicker; Jack's lines as paper bubbles (the party feed's paper); the host's as glass chips; Starters as three rows
with glyphs, shrinking to pills after the first question; Action_Card rows with the icon set's art; the button a
peach pill (never the orange fill). Test ids: `rail-jack`, `jack-panel`, `jack-nudge`, `jack-input`, `jack-send`,
`jack-starter-0..2`, `jack-do`, `jack-undo`, `jack-close`.

**`src/ui/BuildRail.tsx`**: `Group` loses `'scares'`; the Decor tray shows the room toys, a hairline, then the
yard things, with both hints. The Decor tile's art becomes `candles.png` (the pumpkin would sit above Jack). The
Jack_Tile calls `useCohost.setOpen` and closes the open tray; opening a tray closes Jack. Callers of
`rail-scares` and `tray-scares` (scripts, `docs/FEATURES.md`, steering) move to `rail-decor` and `tray-decor`.

## Data Models

```ts
// src/cohost/types.ts
export type CohostAction =
  | { id: 'fix' } | { id: 'add-bar' } | { id: 'add-food' } | { id: 'add-speaker' }
  | { id: 'apply-look'; look: LookId }
  | { id: 'add-events'; events: { preset: PresetId; at: number }[] }   // at: minutes after the party start
export interface CohostReply { say: string; action: CohostAction | null; source: 'model' | 'scripted' }
export interface CardRow { art: string; name: string; sub?: string; amount?: string; when?: string }
export interface ActionCard { rows: CardRow[]; button: string; undoable: boolean }
export interface CohostMessage { id: number; from: 'host' | 'jack'; text: string; pending?: boolean;
  action?: CohostAction; card?: ActionCard; state?: 'offered' | 'done' }
// convex/cohost.ts
export type CohostAnswer = { status: 'ok'; say: string; action: unknown } | { status: 'unavailable' | 'busy' | 'too-long' | 'failed' }
```

Convex: `cohostDays: defineTable({ day: v.string(), calls: v.number() }).index('by_day', ['day'])`.
Nothing about Jack is stored in the party record or `localStorage`.

## Correctness Properties

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover these properties: they concern reply parsing,
store undo, and the backend. Properties 1–3 are checked with the named dev handles below; Properties 4–6 require
the backend and are checked by hand on the dev deployment. Keep their evidence with the task, not a fabricated run.

*A property is a characteristic or behavior that should hold true across all valid executions of a system-essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: The model only picks from the list

*For any* object the model returns, `parseReply` yields either a Reply whose Action is one of the six ids with
known look and preset ids and event times inside the night, or a Reply with no Action, or null; it never throws.

**Validates: Requirements 4.2, 4.5, 5.5**

### Property 2: Card numbers come from the app

*For any* Action and inputs, every price, total, count and clock time in `cardOf`'s rows is computed from
`CohostInputs`; no field of the model's answer other than the Action's ids and times reaches a card.

**Validates: Requirements 4.6**

### Property 3: Undo restores the night

*For any* undoable Action applied from a card, tapping Undo leaves `yardProps`, `lookId`, `props` and
`party.events` equal to their values before the Action.

**Validates: Requirements 4.3, 4.4**

### Property 4: A dead backend still answers

*For any* question, when `cohost:ask` returns a status other than `ok`, rejects, or `VITE_CONVEX_URL` is unset,
`useCohost.ask` resolves with a Scripted_Reply within 1.5 s and `busy` returns to false.

**Validates: Requirements 6.1, 6.2, 6.3, 3.5**

### Property 5: The backend is bounded

*For any* request, `cohost:ask` makes at most one model call, none when an input is over its limit or the day's
80 are spent, and returns within 13 s.

**Validates: Requirements 5.3, 5.4, 5.5**

### Property 6: The context is clean

*For any* store state, `nightContext` is at most 6000 characters and contains room names, counts, clock times,
catalog names and prices only: no address, no photo URL, no party-record name.

**Validates: Requirements 5.1, 5.7**

## Error Handling

- Backend off, over the cap, slow or malformed: the client falls back to `scriptedReply`; the panel shows no error.
- A model Action that cannot apply now is dropped before the message is stored; the words still show.
- An event asked for on top of another slides to the nearest free slot within 90 minutes and Jack's sentence is
  corrected to that time; words that plainly offer a listed thing with no Action get that Action (`inferAction`).
- A replay that barely moved its count, or made it worse, is reported as that (`verdict` in `state/cohost.ts`).
- An Action that fails at the tap (`addBar()` returns null): the card returns to its button and Jack says he could not.
- A replay that never finishes (the host restarts the night): the follow-up line is posted without counts after 6 s.
- The schema change (`cohostDays`) needs `npx convex dev` on the dev deployment and a production deploy by the
  owner; until then production answers from the script, which is the designed fallback.

## Testing Strategy

No test framework. `npm run check` and `npm run unused` pass. Checked by looking, at 1440 x 900, saved under
`docs/local/evidence/cohost-jack/`:

- Requirements 1, 2, 3, 7: stills of the rail (idle with the Nudge, panel open on the Starters, a Reply with an
  Action_Card, Done) and one clip of open, ask, do; a still with reduced motion; a still at 390 x 844 showing no Jack.
- Properties 1, 2, 6: `window.__cohost` (`exposeDev`) exposes `parseReply`, `cardOf`, `nightContext`; feed
  `parseReply` ten malformed objects in the dev console and paste the results into the task note.
- Property 3: in the dev console, snapshot `window.__toyStore.getState()` fields, act, undo, compare with `JSON.stringify`.
- Property 4: load with `VITE_CONVEX_URL` unset (or the action name changed in dev) and ask all three Starters.
- Property 5: `npx convex run cohost:ask` with a 301-character question; read `cohostDays` after three asks.
- Requirement 3.7 and the model's behaviour: ask the three Starters and five free questions against the dev
  deployment; paste question, reply and source into `docs/local/evidence/cohost-jack/replies.md`.
