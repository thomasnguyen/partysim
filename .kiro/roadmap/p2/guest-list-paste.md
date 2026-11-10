# guest-list-paste: commas and numbered lists become separate guests
- **Why:** a host pastes a list from a group chat and gets one guest per name, both in stage 1 and in the timeline's Guests panel.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Setup.tsx` (2 lanes): one string only
- **Read first:**
  - `src/sim/names.ts`. Find `export const parseGuestList = (text: string, max = MAX_GUESTS): string[] =>`.
  - `src/ui/Setup.tsx`. Inside `NightBody`, find:
    - `const parsed = parseGuestList(text, 1000)`;
    - ``placeholder={`Guest list, one name per line\n${INVENTED_NAMES.slice(0, 2).join('\n')}`}``.
    - Its `onBlur={() => setNames(parsed)}` sends the parsed list to the store.
  - `src/ui/Timeline.tsx`. Inside `function GuestsPanel`, find:
    - `const parsed = parseGuestList(text, 1000)`;
    - ``placeholder={`One name per line\n${INVENTED_NAMES.slice(0, 3).join('\n')}`}``.
    - The `timeline-guests-count` small tag counts `parsed` as you type.
- **Before you change code, shoot the before:**
  - `node scripts/shots.mjs --url "/?stage=setup" --click setup-guest-names --eval "document.execCommand('selectAll', false); document.execCommand('insertText', false, '1. Mabel Hollow, Ozzie Cobble; Juniper')" --eval "document.activeElement?.blur()" --only before`
  - `node scripts/shots.mjs --tag invite --url "/?stage=setup" --click setup-guest-names --eval "document.execCommand('selectAll', false); document.execCommand('insertText', false, '1. Mabel Hollow, Ozzie Cobble; Juniper')" --eval "document.activeElement?.blur()" --click stage-invite --only before`
  - `node scripts/shots.mjs --tag timeline --url "/?stage=plan" --click timeline-guests --click timeline-guests-text --eval "document.execCommand('selectAll', false); document.execCommand('insertText', false, '1. Mabel Hollow, Ozzie Cobble; Juniper')" --only before`
- **Steps:**
  1. `src/sim/names.ts`. Find:
```ts
/** textarea text -> up to MAX_GUESTS clean names */
export const parseGuestList = (text: string, max = MAX_GUESTS): string[] =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim().replace(/\s+/g, ' ').slice(0, 32))
    .filter(Boolean)
    .slice(0, max)
```
Replace with:
```ts
/** typed or pasted text -> up to MAX_GUESTS clean names: one per line, or split on commas and semicolons; a leading bullet or "1." goes */
export const parseGuestList = (text: string, max = MAX_GUESTS): string[] =>
  text
    .split(/\r?\n|[,;]/)
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '').trim().replace(/\s+/g, ' ').slice(0, 32))
    .filter(Boolean)
    .slice(0, max)
```
  2. `src/ui/Setup.tsx`. Find:
```tsx
        placeholder={`Guest list, one name per line\n${INVENTED_NAMES.slice(0, 2).join('\n')}`}
```
Replace with:
```tsx
        placeholder={`Guest list: paste names, one per line or with commas\n${INVENTED_NAMES.slice(0, 2).join('\n')}`}
```
  3. `src/ui/Timeline.tsx`. Find:
```tsx
        placeholder={`One name per line\n${INVENTED_NAMES.slice(0, 3).join('\n')}`}
```
Replace with:
```tsx
        placeholder={`Paste names, one per line or with commas\n${INVENTED_NAMES.slice(0, 3).join('\n')}`}
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag invite`
  - `node scripts/shots.mjs --tag timeline`

  Open `docs/local/evidence/guest-list-paste/compare.png`:
  - After half: the guest list field in "The night" card shows three lines: "Mabel Hollow", "Ozzie Cobble", "Juniper". The before half shows one line.
  - After half: the guest count beside "Guests" reads 3.

  Open `compare-invite.png`:
  - After half: the "For" chips beside the phone read Mabel, Ozzie, Juniper, Anyone. The before half shows a single "1." chip and Anyone.
  - Unchanged: the phone frame and the link line keep their place and style.

  Open `compare-timeline.png`:
  - After half: the small count beside "Guests" in the open panel (`timeline-guests-count`) reads "3 names". The before half reads "1 name".
- **Watch out:**
  - Correction to the old brief: `parseGuestList` has two callers, `Setup.tsx` (`NightBody`) and `Timeline.tsx` (`GuestsPanel`). Both now split on commas and semicolons. This is intended, and the `timeline` shot checks it. Do not change either caller's code.
  - Accepted limits that need no code:
    - a name that contains a comma (for example "Hollow, Mabel") becomes two names;
    - a bullet with no space after it (for example "1.Mabel") is not stripped.
  - `src/sim/` is pure (layer 2). Add no import to `names.ts`; the regex needs none.
  - Setup applies the list only on blur (`onBlur={() => setNames(parsed)}`). The shot blurs with `--eval "document.activeElement?.blur()"`. Do not add an `onChange` that applies names.
  - Keep the whitespace collapse, the 32-character cut, `filter(Boolean)` and `slice(0, max)`, in that order. Only the split and the bullet strip are new.
- **Do not touch:**
  - any other code in `Setup.tsx` or `Timeline.tsx`, including the `rows` and the CSS of either textarea;
  - `setGuestNames` in `src/state/store.ts`;
  - `INVENTED_NAMES`.
- **Stop and set the row to `blocked` if:**
  - `parseGuestList` is not in `src/sim/names.ts` (check with `grep -rn "parseGuestList" src`);
  - or either placeholder string is not found.
- **Done when:** typing "1. Mabel Hollow, Ozzie Cobble; Juniper" in `setup-guest-names` and leaving the field shows three lines, and stage 3 offers `invite-for-mabel`, `invite-for-ozzie` and `invite-for-juniper`.
- **Report:**
  - row id: guest-list-paste
  - lane: lane/guest-list-paste
  - commit: <sha>
  - evidence: `docs/local/evidence/guest-list-paste/` (`compare.png`, `compare-invite.png`, `compare-timeline.png`)
  - not verified: a real clipboard paste (the shots use `insertText`); names that contain a comma.
