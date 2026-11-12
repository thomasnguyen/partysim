# Requirements Document

## Introduction

Today the host reads the night from the Vibe pill, the Flow sentence and the shop sheet, and has to know which
tray holds the fix. This spec adds Jack, a jack-o'-lantern co-host at the foot of the left rail. The host taps
him, asks a question in plain words, and Jack answers in character from the rehearsal on screen, with at most one
thing he can do for the host in one tap (add a second drinks table, apply a look, put events on the timeline).
The Decor and Yard tiles become one Decor tile so Jack has a slot.

Jack's words come from a text model on Cloudflare Workers AI through the owner's existing ai-proxy (the one the
floor plan reader uses). When that is off, busy or over its daily limit, Jack answers from a scripted set built
on the same data, so the live link never shows a dead chat.

Out of scope: the guest page, phones (Jack is hidden below the phone width, like the party feed), voice, memory
across reloads, more than one monster, and any action that is not in the fixed list in `design.md`. The click-through
mock this spec was drawn from is `docs/local/mocks/monster-chat/index.html` (private).

## Glossary

- **Hauntplan**: the web app in this repository.
- **Jack**: the co-host character, a clay jack-o'-lantern with a plum bow tie.
- **Jack_Tile**: the rail tile labelled "Ask Jack" at the foot of the build rail (`data-testid="rail-jack"`).
- **Jack_Panel**: the chat panel that opens beside the rail from the Jack_Tile.
- **Nudge**: the one speech bubble Jack shows beside his tile before the host has opened him.
- **Starter**: one of three suggested questions shown in an empty Jack_Panel.
- **Reply**: Jack's answer to one question: a sentence or two, and at most one Action.
- **Action**: a change to the host's night from the fixed list in `design.md`, each backed by a store function that
  exists today.
- **Action_Card**: the rows and the one button under a Reply that carries an Action.
- **Night_Context**: the text summary of the house, the night, the rehearsal and the budget that is sent with a question.
- **Cohost_Backend**: the Convex action `cohost:ask` and its daily quota.
- **Scripted_Reply**: a Reply built on the client from the Night_Context without a model.
- **Build_Rail**: the left rail in stage 2 (`src/ui/BuildRail.tsx`).

## Requirements

### Requirement 1

**User Story:** As a host, I want one obvious place to ask for help, so that I do not have to learn every tray first.

#### Acceptance Criteria

1. WHILE the stage is `plan` and the viewport is wider than the phone width, THE Build_Rail SHALL show the Jack_Tile as its last tile, below a divider.
2. THE Build_Rail SHALL show one Decor tile whose tray holds the four room toys and the reaper, the speaker, the second bar and the second food table.
3. THE Build_Rail SHALL keep the test ids `toy-pumpkin`, `toy-candle`, `toy-ghost`, `toy-fog`, `toy-reaper`, `toy-speaker`, `toy-bar`, `toy-food` and `rail-decor` on the controls they name today.
4. WHEN the host taps the Jack_Tile, THE Jack_Panel SHALL open beside the rail within 360 ms and close any open rail tray.
5. WHEN the host taps the Jack_Tile while the Jack_Panel is open, or presses Escape, THE Jack_Panel SHALL close.
6. WHILE the trailer is playing (`cinematic`), THE Hauntplan SHALL hide the Jack_Tile, the Nudge and the Jack_Panel.
7. THE Jack_Tile SHALL be the only place Jack's art appears outside the Jack_Panel, and SHALL use no saturated orange fill of its own.

### Requirement 2

**User Story:** As a host, I want Jack to tell me the one thing worth fixing before I ask, so that I know he has looked at my night.

#### Acceptance Criteria

1. WHEN the rehearsal has a Flow insight with a one-tap fix and the Jack_Panel has not been opened in this session, THE Hauntplan SHALL show the Nudge beside the Jack_Tile, naming the insight's place.
2. WHEN the host taps the Nudge, THE Jack_Panel SHALL open and ask the Nudge's question on the host's behalf.
3. IF the night has no insight with a fix, THEN THE Hauntplan SHALL show no Nudge.
4. THE Nudge SHALL appear at most once per page load.

### Requirement 3

**User Story:** As a host, I want to ask a question in my own words and get a short answer about my party, so that I can decide what to do next.

#### Acceptance Criteria

1. WHEN the Jack_Panel opens with no messages, THE Jack_Panel SHALL show Jack's greeting and three Starters.
2. WHEN the host sends a question, THE Jack_Panel SHALL show the question, then a typing indicator, then the Reply.
3. THE Reply SHALL be at most 60 words.
4. WHEN a Reply arrives, THE Jack_Panel SHALL reveal its words in order over at most 2 s.
5. WHILE a Reply is pending, THE Jack_Panel SHALL ignore further sends.
6. THE Jack_Panel SHALL keep the last 30 messages of the session and scroll to the newest.
7. THE Reply SHALL be in Jack's voice: warm, brief, at most one pumpkin pun, dread never gore, and no claim that the rehearsal predicts the real party.

### Requirement 4

**User Story:** As a host, I want Jack to do the thing he suggests in one tap, so that advice becomes a change I can see.

#### Acceptance Criteria

1. WHERE a Reply carries an Action, THE Jack_Panel SHALL show an Action_Card under it with the Action's rows and one button.
2. WHEN the host taps the Action_Card's button, THE Hauntplan SHALL apply the Action through the store function named for it in `design.md`.
3. WHEN an Action has been applied, THE Action_Card SHALL read "Done" with an Undo control, and Jack SHALL post one follow-up line.
4. WHEN the host taps Undo, THE Hauntplan SHALL reverse the Action and the Action_Card SHALL offer its button again.
5. IF an Action cannot apply (the thing is already there, or the store function refuses), THEN THE Jack_Panel SHALL show the Reply without an Action_Card.
6. THE Action_Card SHALL take every price, total and count it shows from the catalog, the store or the rehearsal, never from the model's text.
7. WHERE an Action starts a same-seed before and after replay, THE follow-up line SHALL quote the replay's own before and after counts once the replay is done.

### Requirement 5

**User Story:** As the owner, I want Jack to run on the free Cloudflare model behind a cap, so that a public link cannot run up a bill or leak a key.

#### Acceptance Criteria

1. WHEN the host sends a question, THE Hauntplan SHALL call the Cohost_Backend with the question, the Night_Context and at most the last 6 messages.
2. THE Cohost_Backend SHALL call the model only through `AI_PROXY_URL` with `AI_PROXY_TOKEN` read from the deployment's environment.
3. THE Cohost_Backend SHALL refuse a question longer than 300 characters or a Night_Context longer than 6000 characters without calling the model.
4. THE Cohost_Backend SHALL allow at most 300 model calls per UTC day across the deployment.
5. IF the proxy is not configured, the daily limit is reached, the call takes longer than 12 s, or the answer does not parse, THEN THE Cohost_Backend SHALL answer with a status other than `ok` and no model text.
6. THE Cohost_Backend SHALL log failures by status and model name only, never the token, the question or the Night_Context.
7. THE Night_Context SHALL hold no address, no photo, and no guest's real name from the party record.

### Requirement 6

**User Story:** As a stranger on the live link, I want Jack to answer even when the model is off, so that the feature never looks broken.

#### Acceptance Criteria

1. IF the Cohost_Backend answers with a status other than `ok`, or no backend is configured, THEN THE Hauntplan SHALL answer with a Scripted_Reply within 1.5 s.
2. THE Scripted_Reply SHALL answer each of the three Starters from the Night_Context, with the same Actions the model may use.
3. IF a question matches no Starter, THEN THE Scripted_Reply SHALL say in one line that Jack is offline for open questions and offer the Starters again.
4. THE Jack_Panel SHALL show a Scripted_Reply and a model Reply the same way.

### Requirement 7

**User Story:** As a viewer of the demo, I want Jack to look like he belongs to the toy, so that the ten seconds he is on screen land.

#### Acceptance Criteria

1. THE Jack art SHALL be a generated raster in the icon set's clay style, with its prompt recorded in `src/assets/icons/prompts.json`.
2. WHEN the Jack_Panel opens, THE Jack art SHALL arrive on the panel's top edge with one overshoot.
3. WHILE `prefers-reduced-motion` is set, THE Jack_Panel SHALL open, reveal Replies and apply Actions without movement.
4. THE Jack_Panel SHALL animate transforms and opacity only.
5. THE Jack_Panel SHALL fit a 1440 x 900 viewport without covering the timeline, the stage pills or the Vibe pill.
