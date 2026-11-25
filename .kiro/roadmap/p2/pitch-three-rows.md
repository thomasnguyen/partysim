# pitch-three-rows: the event editor's "Guests read" box shows its whole line, not half of a third row
- **Why:** in the event editor's "On the night" fold, the "Guests read" box is a two-row textarea, but most presets' own pitch takes three lines at its width (Costume contest, Toast, DJ set, Food's out, Scavenger hunt). The box then shows the top half of the third line, cut through the letters: "Everyone on the stage. The / crowd cheers, the votes on this / ~~page break ties.~~" (only the tops of "page break ties." show). Measured: the box is 47 px tall and its text 65 px.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/ui/EventPopover.tsx` is edited by pin-key-open and event-title-fallback in other places)
- **Seen on 2026-11-25 (main e0b073b):** `/?stage=plan`, `timeline-event-ev-costume`, `event-details`: the "Guests read" box shows two whole lines and a sliver of the third. `document.querySelector('[data-testid=event-pitch]')` reports `clientHeight` 47 and `scrollHeight` 65. Toast (`timeline-event-ev-toast`) and Food's out (`timeline-event-ev-food`) do the same.
- **Read first:**
  - `src/ui/EventPopover.tsx` line 419, the textarea:
    ```tsx
                <textarea className="evpop__pitch" value={det.pitch} rows={2} maxLength={PITCH_MAX} placeholder="One line under the name" onChange={(e) => onDetail({ pitch: e.target.value.replace(/\n/g, ' ') })} aria-label="What guests read" data-testid="event-pitch" />
    ```
  - `src/ui/eventpop.css` lines 254-258 (read only): `.evpop__field .evpop__pitch` has `padding: 6px 9px`, `font-size: 12.5px`, `line-height: 1.4` (17.5 px a line). Three rows are 66.5 px, enough for the longest preset pitch (Costume contest, 75 characters, 65 px).
  - `src/ui/eventpop.css` line 35 (read only): the editor already scrolls inside itself (`max-height: calc(100dvh - 200px); overflow-y: auto`), so one more row never pushes it off the screen.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=plan" --click timeline-event-ev-costume --click event-details --focus event-pitch --note "the Guests read box shows all three lines of the pitch, none cut" --only before`
- **Steps:**
1. `src/ui/EventPopover.tsx`. Find:
```tsx
            <textarea className="evpop__pitch" value={det.pitch} rows={2} maxLength={PITCH_MAX} placeholder="One line under the name" onChange={(e) => onDetail({ pitch: e.target.value.replace(/\n/g, ' ') })} aria-label="What guests read" data-testid="event-pitch" />
```
Replace with:
```tsx
            {/* three rows: with two, a preset's third line showed as a sliver cut through its letters */}
            <textarea className="evpop__pitch" value={det.pitch} rows={3} maxLength={PITCH_MAX} placeholder="One line under the name" onChange={(e) => onDetail({ pitch: e.target.value.replace(/\n/g, ' ') })} aria-label="What guests read" data-testid="event-pitch" />
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after) and a game with a shorter pitch: `node scripts/shots.mjs --tag game --url "/?stage=plan" --click timeline-event-ev-game --click event-details --focus .evpop__rules --note "a two-line pitch sits in a three-row box; the rows under it are unchanged"`. Open `docs/local/evidence/pitch-three-rows/compare.png` and `compare-game.png`:
  - compare.png after: "Everyone on the stage. The / crowd cheers, the votes on this / page break ties." all three lines whole; before: the third line cut through.
  - compare-game.png after: Beer pong's two-line pitch with a little room under it; Run by, Bring, Prize, Music, Lights and Invite below are the same fields as before, one row lower.
- **Watch out:**
  - Change only `rows={2}` to `rows={3}` and add the comment line above; keep every other attribute character for character.
  - Do not touch `.evpop__pitch` in `src/ui/eventpop.css`, and do not add `field-sizing` or a resize effect: the row count is the whole fix.
  - The JSX comment goes on its own line inside the `<label>`, after the `</span>` that holds "Guests read" and before the `<textarea`.
  - A pitch the host types up to the 110-character limit can still need a fourth line; the box then scrolls while editing, as any textarea does. That is not this row.
- **Do not touch:** `src/ui/eventpop.css`, `src/sim/runOfShow.ts` (the pitches themselves).
- **Stop and set the row to `blocked` if:** `grep -cF 'rows={2} maxLength={PITCH_MAX}' src/ui/EventPopover.tsx` does not print 1.
- **Done when:** with Costume contest's editor and "On the night" open, the "Guests read" box shows "Everyone on the stage. The crowd cheers, the votes on this page break ties." whole, with no line cut.
- **Report:** row id `pitch-three-rows`; lane `lane/pitch-three-rows`; commit hash; evidence `docs/local/evidence/pitch-three-rows/` (compare.png, compare-game.png); not verified: Safari's textarea row height (the dry run was Chrome).
