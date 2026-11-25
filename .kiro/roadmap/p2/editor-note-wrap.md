# editor-note-wrap: the plan editor shows a room's whole note on a phone
- **Why:** in the plan editor, a room's inspector has a note line: a badge (OBSERVED, ESTIMATED, CONFIRMED) and what the plan knows about the room. On a phone the note is cut off mid-word at the panel's edge: the Dining room reads "OBSERVED Sliding door to the covered patio on its ba". The line is set `white-space: nowrap; overflow: hidden; text-overflow: ellipsis`, but the ellipsis never shows because the text is a flex item, so it is simply clipped and the rest is unreadable.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Seen on 2026-11-25 (main 39d1782):** `/?stage=setup` at 390x844, `setup-fix-plan`, then `editor-room-dining`: `.ed__note` is 330 px wide with 535 px of content; the text ends "on its ba". At 1440x900 the same note fits on one line ("… on its back wall (photo 13, video 47–51 s).").
- **Read first:**
  - `src/editor/editor.css` line 157:
    ```css
    .ed__note { margin: 0; display: flex; align-items: center; gap: 8px; color: var(--peach-dim); font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    ```
    and line 159 (read only) `.ed-conf`, the badge (`flex: none`).
  - `src/editor/Editor.tsx` lines 404-407 (read only), the room's note:
    ```tsx
          <p className="ed__note">
            <span className={`ed-conf ed-conf--${r.confidence}`}>{r.confidence}</span>
            {r.note ?? `${r.w.toFixed(1)} × ${r.d.toFixed(1)} m, wall to wall`}
          </p>
    ```
    and line 450 (read only): the door inspector's lead line ("Living room → outside") uses the same class with `ed__note--lead`; it is short and stays one line.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=setup" --phone --click setup-fix-plan --click editor-room-dining --focus ".ed__note" --note "the room's note wraps onto a second line and reads to its end" --only before`
- **Steps:**
1. `src/editor/editor.css`. Find:
```css
.ed__note { margin: 0; display: flex; align-items: center; gap: 8px; color: var(--peach-dim); font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
```
Replace with:
```css
/* the note wraps: a room's note can be a long line of evidence, and a phone's panel cut it off mid-word */
.ed__note { margin: 0; display: flex; align-items: baseline; gap: 8px; color: var(--peach-dim); font-size: 13px; font-weight: 600; line-height: 1.4; }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (the saved before and after), then the desktop: `node scripts/shots.mjs --tag desk --url "/?stage=setup" --click setup-fix-plan --click editor-room-dining --focus ".ed__note" --same --note "on the desktop the note still fits on one line"`. Open the two compare pngs in `docs/local/evidence/editor-note-wrap/`:
  - after: "OBSERVED" then "Sliding door to the covered patio on its" on the first line and "back wall (photo 13, video 47–51 s)." on the second, the badge level with the first line. Before: one line cut at "on its ba".
  - desk (`--same`): the note is one line, as before.
- **Watch out:**
  - Replace the whole line; the new rule drops `white-space`, `overflow` and `text-overflow` on purpose and changes `align-items` to `baseline`.
  - The note's text comes from the house's plan (`r.note`); the Dining room's long note is on the owner's house that the app boots from Convex. If the editor opens on a sample instead (no `editor-room-dining`), stop and report it.
- **Do not touch:** `src/editor/Editor.tsx`, `.ed-conf`, `.ed__note--lead`.
- **Stop and set the row to `blocked` if:** `grep -cF ".ed__note { margin: 0; display: flex; align-items: center;" src/editor/editor.css` does not print 1, or the before shot logs "click editor-room-dining failed".
- **Done when:** at 390x844 the Dining room's note in the editor reads to its end, "(photo 13, video 47–51 s).", on two lines.
- **Report:** row id `editor-note-wrap`; lane `lane/editor-note-wrap`; commit hash; evidence `docs/local/evidence/editor-note-wrap/` (compare.png, compare-desk.png); not verified: a note long enough for three lines, and the door inspector's lead line (same class, short text; a dry run measured it unchanged at one line).
