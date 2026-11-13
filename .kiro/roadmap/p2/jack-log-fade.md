# jack-log-fade: Jack's conversation fades at its foot while there is more below

- **Why:** Jack's log hides its scrollbar and fades only at the top. Scroll up in a long answer and the bottom of the log is cut hard against the starter pills: half a card, or the top sliver of its "Add all 3 to the night" button, sits on a straight edge, and nothing says the conversation goes on below. The top already fades; the foot should fade the same way, but only while there is more below, so a log at its bottom looks exactly as it does today.
- **Size:** S · **After:** none · **Overlaps lane:** none in the same lines. `jack-reply-top` (P1), `jack-starters-row` and `jack-focus-back` edit other lines of `src/ui/Cohost.tsx` and `src/ui/cohost.css`; all four were test-merged on 0c9f6e2 with no conflict and `npm run check` passed. Once `jack-reply-top` is in, a long reply opens at its first line, which is the case where this fade shows without any scrolling.
- **Seen on 2026-11-12 (main 0c9f6e2):** at 1440x900, after `rail-jack` then `jack-starter-2` and the log scrolled to 120 px, the card's Karaoke row is cut by a straight edge right above "What's wrong with my night?", with a thin sliver of the button showing.
- **Read first:**
  - `src/ui/Cohost.tsx` lines 27-28: `/** messages already revealed once: reopening the panel shows them whole */` then `const revealed = new Set<number>()` (module level, outside any component).
  - `src/ui/Cohost.tsx` lines 116-125, inside `Panel`: the layout effect that scrolls the log to the newest message, then the effect that focuses the field:
    ```tsx
      useEffect(() => {
        if (open) inputRef.current?.focus({ preventScroll: true })
      }, [open])
    ```
  - `src/ui/Cohost.tsx` line 150: `<div className="jack-log" ref={logRef} aria-live="polite">`. Its `className` is a constant string, so React never rewrites the class list and a class added from code stays.
  - `src/ui/cohost.css` lines 73-78: `.jack-log { ... overflow-y: auto; scrollbar-width: none; ... mask-image: linear-gradient(180deg, transparent 0, #000 14px); }` and `.jack-log > :first-child { margin-top: auto; }`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/" --click rail-jack --click jack-starter-2 --eval "new Promise((r) => setTimeout(r, 3000))" --eval "document.querySelector('.jack-log').scrollTop = 120" --focus jack-panel --note "scrolled up, the log's foot fades into the starters instead of a hard cut" --only before`
- **Steps:**
1. `src/ui/Cohost.tsx`. Find:
```ts
/** messages already revealed once: reopening the panel shows them whole */
const revealed = new Set<number>()
```
Replace with:
```ts
/** messages already revealed once: reopening the panel shows them whole */
const revealed = new Set<number>()

/** the log's foot fades only while there is more below it (cohost.css .jack-log.more). A class, not state, so
    scrolling never re-renders the panel; 2 px of slack for fractional scroll positions */
const markMore = (log: HTMLElement) => log.classList.toggle('more', log.scrollHeight - log.scrollTop - log.clientHeight > 2)
```
2. `src/ui/Cohost.tsx`. Find:
```tsx
  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true })
  }, [open])
```
Replace with:
```tsx
  useEffect(() => {
    if (open) inputRef.current?.focus({ preventScroll: true })
  }, [open])

  // after every render (a new line, the starters hiding while Jack types, the panel opening), once the scroll is set
  useLayoutEffect(() => {
    if (logRef.current) markMore(logRef.current)
  })
```
3. `src/ui/Cohost.tsx`. Find:
```tsx
      <div className="jack-log" ref={logRef} aria-live="polite">
```
Replace with:
```tsx
      <div className="jack-log" ref={logRef} aria-live="polite" onScroll={(e) => markMore(e.currentTarget)}>
```
4. `src/ui/cohost.css`. Find:
```css
.jack-log > :first-child { margin-top: auto; }
```
Replace with:
```css
.jack-log > :first-child { margin-top: auto; }
/* more below (markMore in Cohost.tsx): the foot fades as well, so a card cut by the starters reads as "more below" */
.jack-log.more { mask-image: linear-gradient(180deg, transparent 0, #000 14px, #000 calc(100% - 28px), transparent); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the bottom shot: `node scripts/shots.mjs --tag bottom --url "/" --click rail-jack --click jack-starter-2 --eval "new Promise((r) => setTimeout(r, 3000))" --focus jack-panel --same --note "at the bottom of the log nothing fades at its foot"`. Open `docs/local/evidence/jack-log-fade/compare.png` and check:
  - after: the card's foot (the Karaoke row and what is under it) fades into the panel over about 28 px above the starter pills; no straight cut edge and no sliver of the button's top.
  - before: the same rows end on a straight edge with a thin sliver of the button showing.
  - unchanged: the top fade under the header, the bubble's text, the starters, the field and Jack's head.
  - In `compare-bottom.png` (`--same`): scrolled to the bottom, the "Add all 3 to the night" button is whole and sharp on both sides; nothing fades at the log's foot.
- **Watch out:**
  - Never `setState` for this: the class is set straight on the element by `markMore`, on scroll and in a layout effect after each render. Keep `markMore` at module level (outside `Panel`) so the layout effect needs no dependency list and the lint's hook rules stay quiet.
  - Step 2's layout effect has no dependency list on purpose: it runs after every render of the panel, after the scroll effect above it has set the scroll (layout effects run in the order they are written), so a new message or the starters coming back updates the fade without a scroll event. Do not move it above the scroll effect.
  - Keep the top stop of the gradient exactly as it is (`transparent 0, #000 14px`); the new rule only adds the foot stops, and it replaces the whole `mask-image` while the class is on.
  - The fade is a mask, not a motion: it switches on and off with the class and is not animated (no transition on `mask-image`), so reduced motion needs nothing.
  - Not covered: resizing the window without a scroll or a new message leaves the class as it was until the next scroll. That is fine.
- **Do not touch:** the scroll layout effect (lines 116-121; `jack-reply-top` edits it), `starterArt` and the starters' `<span>{q}</span>` (`jack-starters-row`), the Escape listener and the close button (`jack-focus-back`), the `.jack-log` rule itself (its padding, gap and top mask), `src/state/cohost.ts`, `src/cohost/*`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once (`grep -cF`); the log's class is no longer the constant `className="jack-log"`; or in the after shot the foot still ends on a straight edge.
- **Done when:** with the log scrolled up, its foot fades into the starter pills, and at the bottom of the log nothing fades.
- **Report:** row id `jack-log-fade`; lane `lane/jack-log-fade`; commit hash; evidence `docs/local/evidence/jack-log-fade/` (compare.png, compare-bottom.png); not verified: Safari (`mask-image` unprefixed needs Safari 15.4 or later), a touch scroll.
