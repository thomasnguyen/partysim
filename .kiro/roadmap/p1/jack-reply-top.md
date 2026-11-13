# jack-reply-top: Jack's newest answer opens at its first line
- **Why:** tap "Plan the night for me" in Ask Jack and the panel scrolls to the very bottom, so the start of his answer ("Here's a fuller night: DJ set at 9:00 pm, …") is hidden under the panel's header and the host sees the middle of a sentence above the card. At 1280x720 the whole answer is out of view and only the card's foot shows. The log's scrollbar is hidden, so nothing says there is text above. A reply too tall for the log should open at its first line.
- **Size:** S · **After:** none · **Overlaps lane:** none (`jack-starters-row` and `jack-focus-back` edit other lines of the same files; any order works)
- **Seen on 2026-11-12 (main 2087c35):** at 1440x900, after `rail-jack` then `jack-starter-2`, the log is 288 px tall and holds 1008 px; the reply's first line sits under the header. At 1280x720 the log is 141 px tall and shows only the card's last two rows and its button.
- **Read first:**
  - `src/ui/Cohost.tsx` lines 116-121, the only scroll code:
    ```tsx
      // the newest message is always in view
      const last = messages.at(-1)
      useLayoutEffect(() => {
        const log = logRef.current
        if (log) log.scrollTop = log.scrollHeight
      }, [messages.length, last?.text, last?.state, open])
    ```
    It runs when a message is added, when the pending dots turn into the reply (`last?.text`), and when the panel opens.
  - `src/ui/Cohost.tsx` lines 150-152 (read only): the log is `<div className="jack-log" ref={logRef} aria-live="polite">`; every Jack line, including the typing dots, is a `<p className="jack-msg jack-msg--jack">`, and his card is a sibling `<div className="jack-card">` right after the line.
  - `src/ui/cohost.css` lines 73-77: `.jack-log { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; … }`. It is not positioned, so a child's `offsetTop` is measured from the panel today, not from the log.
  - `.jack-msg` arrives with the `popin` animation (a transform), which is why this brief reads `offsetTop` (layout, ignores transforms) and never `getBoundingClientRect`.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/" --click rail-jack --click jack-starter-2 --eval "new Promise((r) => setTimeout(r, 3000))" --focus jack-panel --note "Jack's answer starts at its first line under the header" --only before`
- **Steps:**
1. `src/ui/Cohost.tsx`. Find:
```tsx
  // the newest message is always in view
  const last = messages.at(-1)
  useLayoutEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages.length, last?.text, last?.state, open])
```
Replace with:
```tsx
  // the newest message is always in view; a Jack line too tall for the log (a long reply, or one with a card) opens at
  // its first line instead of its card's foot. offsetTop, not the bounding box: popin's transform is still running
  const last = messages.at(-1)
  useLayoutEffect(() => {
    const log = logRef.current
    if (!log) return
    log.scrollTop = log.scrollHeight
    const line = Array.from(log.querySelectorAll<HTMLElement>('.jack-msg--jack')).at(-1)
    if (line && line.offsetTop - 8 < log.scrollTop) log.scrollTop = line.offsetTop - 8
  }, [messages.length, last?.text, last?.state, open])
```
2. `src/ui/cohost.css`. Find:
```css
.jack-log {
  flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none;
```
Replace with:
```css
.jack-log {
  /* positioned so a line's offsetTop is measured from the log (Cohost.tsx scrolls a tall reply to its first line) */
  position: relative;
  flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none;
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the small-laptop shot: `node scripts/shots.mjs --tag laptop --size 1280x720 --url "/" --click rail-jack --click jack-starter-2 --eval "new Promise((r) => setTimeout(r, 3000))" --focus jack-panel --note "at 1280x720 the answer's first line shows, not only the card's foot"`, then the short-reply shot: `node scripts/shots.mjs --tag short --url "/" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 3000))" --focus jack-panel --same --note "a reply that fits still scrolls to the bottom"`. Open `docs/local/evidence/jack-reply-top/compare.png` and check:
  - after: right under the "Jack / Your co-host" header, the first paper bubble starts with "Here's a fuller night:" (its top edge and first line whole, not cut by the header).
  - after: the card with the three event rows (DJ set, Mummy wrap, Karaoke with their times) follows below it; its "Add all 3 to the night" button may sit at or under the bottom edge of the log, which is expected.
  - before: the bubble's first line is hidden under the header and the text starts mid-sentence.
  - unchanged: the header, Jack's head on the panel's edge, the starter pills and the input field sit where they were.
  - In `compare-laptop.png`, after side: the bubble's first line ("Here's a fuller night: …") is visible under the header; before showed only card rows.
  - In `compare-short.png` (`--same`): the "What's wrong with my night?" reply and its card look the same on both sides, scrolled to the bottom.
- **Watch out:**
  - The 8 px is the log's own top padding (`padding: 8px 16px`), so the bubble's top lands where the first message would sit. The log's 14 px top fade (`mask-image`) still softens what scrolled above.
  - Keep the first `log.scrollTop = log.scrollHeight`: it is what puts a short reply at the bottom; the new line only pulls the view back up when the newest Jack line would start above the view.
  - The typing dots are a `.jack-msg--jack` too; they are one line high, so they always fit and the log stays at the bottom while Jack types.
  - `lib` in `tsconfig.app.json` has no `DOM.Iterable`, so use `Array.from(...)` exactly as written, not a spread of the NodeList.
  - Typed questions call the backend; this worktree may have no `VITE_CONVEX_URL`, in which case Jack answers from his script. The starters are always answered by the script, so the shots do not depend on the backend.
- **Do not touch:** `src/state/cohost.ts`, `src/cohost/*`, `src/ui/BuildRail.tsx`, anything under `convex/`, the `.jack-log` mask, padding or gap, the word-by-word reveal.
- **Stop and set the row to `blocked` if:** the six-line Find in step 1 is not in `src/ui/Cohost.tsx`; Jack's lines no longer carry the class `jack-msg--jack`; or after the change a short reply ("What's wrong with my night?") no longer ends at the bottom of the log.
- **Done when:** after `jack-starter-2`, the newest Jack bubble's first line is in view under the header at 1440x900 and at 1280x720, and short replies still sit at the bottom.
- **Report:** row id `jack-reply-top`; lane `lane/jack-reply-top`; commit hash; evidence `docs/local/evidence/jack-reply-top/` (compare.png, compare-laptop.png, compare-short.png); not verified: a long typed answer from the backend (the model's replies are at most about 60 words, shorter than the plan reply).
