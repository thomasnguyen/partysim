# event-title-fallback: a cleared title falls back to the preset name
- **Why:** clearing an event's title gives back its real name, not the word "Event".
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/EventPopover.tsx`: line 4 imports `EVENT_PRESETS` (`import { EVENT_PRESETS, ICONS, PARTY_LENGTH_MIN, PLACES, type EventDetail, type PartyEvent, type PlaceId, type PresetId } from '../sim/types'`). Line 40 is `const legacyPreset = (ev: PartyEvent) => (ev.preset || ev.kind !== 'game' ? ev.preset : PRESET_IDS.find((id) => EVENT_PRESETS[id].label === ev.label))` (returns a `PresetId` or `undefined`). `export function EventPopover({ ev, x, minute, startMin, target }` starts at line 74 and runs to about line 266. Inside it, line 108 is `const preset = legacyPreset(ev)` and line 127 is `onBlur={(e) => !e.target.value.trim() && update(ev.id, { label: 'Event' })}` (10 spaces of indent), so both lines are in the same component. Line 438 is `placeholder="a name"` (16 spaces of indent, the only one in the file), inside `function DetailRows(` under the "On the night" fold (`data-testid="event-details"`).
  - `src/sim/types.ts` line 126: `costume: { kind: 'costume', label: 'Costume contest', ... }`. Line 145: `{ ...fromPreset('costume', 'ev-costume', 150) },` in `defaultEvents()`. So the default night's costume event id is `ev-costume`, and its pin is `timeline-event-ev-costume` (`data-testid={`timeline-event-${ev.id}`}` in `src/ui/EventChip.tsx` line 192).
- **Before you change code, shoot the before:**
  `node scripts/shots.mjs --url "/?stage=plan&p=local" --click timeline-event-ev-costume --eval "(() => { const el = document.querySelector('[data-testid=timeline-event-label]'); el.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, ''); el.dispatchEvent(new Event('input', { bubbles: true })); el.blur() })()" --click event-details --only before`
- **Steps:**
  1. `src/ui/EventPopover.tsx`. Find this text only, with no leading spaces; the file's own indent stays in place:
     ```tsx
onBlur={(e) => !e.target.value.trim() && update(ev.id, { label: 'Event' })}
     ```
     Replace with:
     ```tsx
onBlur={(e) => !e.target.value.trim() && update(ev.id, { label: preset ? EVENT_PRESETS[preset].label : 'Event' })}
     ```
  2. `src/ui/EventPopover.tsx`. Find this text only, with no leading spaces:
     ```tsx
placeholder="a name"
     ```
     Replace with:
     ```tsx
placeholder="A guest's name"
     ```
- **Check:** `npm run check` passes. Then run `node scripts/shots.mjs`. Open `docs/local/evidence/event-title-fallback/compare.png` and check:
  - In the after half, the event editor's name field reads "Costume contest" (the before half reads "Event").
  - With "On the night" open, the empty runs-it input at the end of the Run by chips reads "A guest's name" (before: "a name").
  - Unchanged: the rest of the editor (glyph row, time, place, the other sheet fields), and the other timeline pins.
- **Watch out:**
  - Corrected: the original brief's `preset && preset in EVENT_PRESETS ? ... : 'Event'` is not needed. `legacyPreset` already returns a `PresetId` or `undefined`, and `EVENT_PRESETS` is `as const satisfies Record<string, EventPreset>`, so `EVENT_PRESETS[preset].label` type-checks as written. Use step 1 as given.
  - Checked (dry run question): `ev-costume` is defined in `src/sim/types.ts` line 145 (`fromPreset('costume', 'ev-costume', 150)`), not in `src/ui`. The pin id `timeline-event-ev-costume` is real. `const preset = legacyPreset(ev)` (line 108) and the `onBlur` (line 127) are both inside `EventPopover`, so the closure can read `preset`. Do not call `legacyPreset` a second time.
  - A host-made custom game with no preset still falls back to "Event". That is intended.
  - `maxLength={28}` on the name field stays. "Costume contest" is 15 characters.
- **Do not touch:** `src/sim/types.ts`, `maxLength`, anything else in the popover.
- **Stop and set the row to `blocked` if:** either "find" line is not in `src/ui/EventPopover.tsx` even after `grep -n "label: 'Event'" src/ui/EventPopover.tsx` and `grep -n 'placeholder="a name"' src/ui/EventPopover.tsx`; the type checker rejects step 1 (say the error).
- **Done when:** at 1440x900, clearing the Costume contest title and tabbing out shows "Costume contest" in the field and on the timeline pin, and the runs-it field shows "A guest's name".
- **Report:** event-title-fallback · lane/event-title-fallback · <commit sha> · docs/local/evidence/event-title-fallback/compare.png · not verified: the pin's hover label (the shot shows the field only).
