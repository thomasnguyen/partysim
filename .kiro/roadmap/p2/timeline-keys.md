# timeline-keys: Space plays and pauses, arrow keys scrub
- **Why:** a viewer can run the night from the keyboard. Space plays or pauses, Left and Right move 10 minutes, and Home goes back to the start.
- **Size:** S · **After:** none · **Overlaps lane:** none
- **Read first:**
  - `src/ui/Timeline.tsx`. Find the effect whose key handler starts `const key = (e: KeyboardEvent) => {` and whose first line is `if (e.key !== 'Escape') return`. The handler sits beside `const down = (e: PointerEvent) => {` and is registered with `window.addEventListener('keydown', key)`. The effect's dependency array is `[]`.
  - `src/ui/Timeline.tsx`. Find `const atEnd = party.minute >= PARTY_LENGTH_MIN` and `const toggle = () => {`. These show which actions play, pause and restart. Also find the button with `data-testid="party-toggle"`.
  - `src/ui/Timeline.tsx` already imports `PARTY_LENGTH_MIN` from `'../sim/types'`. Add no import.
  - `src/state/store.ts`. Read `playParty: () => set(`, `pauseParty: () => set(`, `restartParty: () =>` and `seekParty: (minute) => {`. The fields `editing`, `cinematic` and `stage` are at the top level of the store, not under `party`. `party.minute` and `party.playing` are under `party`.
  - `docs/FEATURES.md`, section `## Timeline`.
- **Before you change code, shoot the before:** `scripts/shots.mjs` has a `--press <key>` step (Playwright `page.keyboard.press`). Run these three commands:
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(60)" --eval "document.activeElement?.blur()" --press ArrowRight --press ArrowRight --press ArrowRight --only before`
  - `node scripts/shots.mjs --tag space --url "/?stage=plan" --eval "__toyStore.getState().playParty()" --eval "document.activeElement?.blur()" --press Space --only before`
  - `node scripts/shots.mjs --tag typing --url "/?stage=plan" --eval "__toyStore.getState().playParty()" --click timeline-guests --click timeline-guests-text --press Space --only before`
- **Steps:**
  1. `src/ui/Timeline.tsx`: replace the key handler. Find:
```tsx
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setMenu(false)
      setPanel(null)
      setTallyOpen(false)
      useToy.getState().selectEvent(null)
      const f = document.activeElement as HTMLElement | null
      if (f && rootRef.current?.contains(f)) f.blur()
    }
```
Replace with:
```tsx
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenu(false)
        setPanel(null)
        setTallyOpen(false)
        useToy.getState().selectEvent(null)
        const f = document.activeElement as HTMLElement | null
        if (f && rootRef.current?.contains(f)) f.blur()
        return
      }
      // the night from the keyboard: Space plays or pauses, Left and Right move 10 minutes, Home goes to the start.
      // Never while typing, never over a focused button (Space would press it as well), never with a modifier held.
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target
      if (t instanceof HTMLElement && (t.isContentEditable || t.closest('input, textarea, select, button') !== null)) return
      const s = useToy.getState()
      if (s.editing || s.cinematic || s.stage !== 'plan') return
      if (e.key === ' ') {
        e.preventDefault()
        if (s.party.playing) s.pauseParty()
        else if (s.party.minute >= PARTY_LENGTH_MIN) s.restartParty()
        else s.playParty()
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        const step = e.key === 'ArrowRight' ? 10 : -10
        s.seekParty(Math.max(0, Math.min(PARTY_LENGTH_MIN, s.party.minute + step)))
      } else if (e.key === 'Home') {
        e.preventDefault()
        s.seekParty(0)
      }
    }
```
  2. `src/ui/Timeline.tsx`: add a title to the play button. Find:
```tsx
        <button className={`tl__play${party.playing ? ' on' : ''}`} onClick={toggle} data-testid="party-toggle" aria-label={party.playing ? 'Pause party' : atEnd ? 'Replay the night' : 'Play party'}>
```
Replace with:
```tsx
        <button className={`tl__play${party.playing ? ' on' : ''}`} onClick={toggle} data-testid="party-toggle" aria-label={party.playing ? 'Pause party' : atEnd ? 'Replay the night' : 'Play party'} title="Play or pause (Space)">
```
  3. `docs/FEATURES.md`, section `## Timeline`. Find the line that starts with this text (it appears once):
```
- **States:** playing at 10:45 pm (start 8 pm, `seekParty(165)`);
```
Put this new line directly above it. Leave the States line as it is:
```
- **Keys:** Space plays or pauses, Left and Right move 10 minutes, Home goes to the start. Not while typing in a field, with a button focused, while editing the house or during the trailer.
```
- **Check:** `npm run check` passes. Then run:
  - `node scripts/shots.mjs`
  - `node scripts/shots.mjs --tag space`
  - `node scripts/shots.mjs --tag typing`

  Open `docs/local/evidence/timeline-keys/compare.png`:
  - After half: the bubble over the playhead (`timeline-clock`) reads "9:30 pm". The before half reads "9:00 pm".
  - After half: the playhead knob sits further right on the rail than in the before half.

  Open `compare-space.png`:
  - After half: the round play button at the bar's left shows the Play triangle, so the night is paused. The before half shows the Pause bars.

  Open `compare-typing.png`:
  - Unchanged: both halves show the guests panel open and the Pause bars, so the night is still playing.
  - Unchanged: the timeline bar, the pins and the caption row look the same in both halves.
- **Watch out:**
  - Corrections to the old brief:
    - The `--press` fallback is removed, because `scripts/shots.mjs` supports `--press`.
    - The first two shots now blur the focused element before pressing. The handler ignores keys while any button has focus, so a shot must never rely on focus left by an earlier `--click`.
    - There is no "event search field". The typing check uses the guests textarea `timeline-guests-text`.
  - The Escape branch must behave exactly as before: the same five lines, then `return`. Keep the effect's dependency array `[]` and the `pointerdown` listener as they are.
  - Read the store with `useToy.getState()` inside the handler. Do not use the hook values `party`, `play`, `pause` or `restart`. The effect runs once, so those values would be stale.
  - Other window keydown listeners only handle Escape, so Space and the arrows are not handled twice. These are `Hud.tsx`, `Cinematic.tsx`, `ShopList.tsx` and `RoomTags.tsx`; all were checked today. The editor's arrow handler (`src/editor/Editor.tsx`) runs only while editing, which this handler skips.
  - `party.minute` can go past `PARTY_LENGTH_MIN` after the end. The clamp to `PARTY_LENGTH_MIN` is deliberate.
- **Do not touch:** `src/state/store.ts`, the key handlers in `src/editor/**`, the `toggle` function, and the other key handlers (`Hud.tsx`, `Cinematic.tsx`, `ShopList.tsx`, `RoomTags.tsx`, `PhotoPreview.tsx`).
- **Stop and set the row to `blocked` if:**
  - the `const key = (e: KeyboardEvent) => {` block in `Timeline.tsx` does not match the find text, even after `grep -n "e.key !== 'Escape'" src/ui/Timeline.tsx`;
  - or `npm run check` fails on a file you did not edit.
- **Done when:** at `/?stage=plan` with nothing focused:
  - Space switches the `party-toggle` aria-label between "Play party" and "Pause party";
  - three ArrowRight presses move `timeline-clock` 30 minutes later;
  - a space typed in `timeline-guests-text` does not toggle the night.
- **Report:**
  - row id: timeline-keys
  - lane: lane/timeline-keys
  - commit: <sha>
  - evidence: `docs/local/evidence/timeline-keys/` (`compare.png`, `compare-space.png`, `compare-typing.png`)
  - not verified: Home and ArrowLeft (not shot); a real keyboard on a laptop.
