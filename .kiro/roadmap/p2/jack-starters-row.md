# jack-starters-row: after the first question, Jack's starters fit on one row
- **Why:** once the host has asked Jack anything, the three starters shrink to pills, but their full questions are too long to share a row, so they stack three high (about 110 px) between the conversation and the input. That leaves the log 288 px tall at 1440x900 and 141 px at 1280x720, and Jack's answer and card get squeezed. Short names on the pills ("What's wrong", "What to buy", "Plan my night") with a slightly tighter gap fit one row and give the conversation back about 70 px. The pill still asks the full question, so Jack's answers do not change.
- **Size:** S · **After:** none · **Overlaps lane:** none (`jack-reply-top` and `jack-focus-back` edit other lines of `src/ui/Cohost.tsx`; any order works)
- **Seen on 2026-11-12 (main 2087c35):** after `rail-jack` then `jack-starter-0`, the pills "What's wrong with my night?", "What can I buy with what is left?" and "Plan the night for me" each take their own line (`.jack-starters.small` is `flex-flow: row wrap`, the panel is 372 px wide).
- **Read first:**
  - `src/ui/Cohost.tsx` lines 18-20, the starter's glyph by what it asks:
    ```ts
    /** a starter's glyph, by what it asks (the store owns the words; the art is ours) */
    const starterArt = (q: string, i: number) =>
      /wrong|fix|problem/i.test(q) ? 'trails' : /buy|left|budget|spend|\$/i.test(q) ? 'bag' : /plan|night|timeline/i.test(q) ? 'ticket' : (['trails', 'bag', 'ticket'][i % 3] ?? 'trails')
    ```
  - `src/ui/Cohost.tsx` lines 153-162: the starters. `asked` (line 106) is true once any host message exists; then the row gets the class `small` and the glyph is dropped. Each button runs `useCohost.getState().ask(q)` with the full question and shows `<span>{q}</span>` (line 158).
  - `src/cohost/scripted.ts` line 9 (read only): `export const STARTERS = ["What's wrong with my night?", 'What can I buy with what is left?', 'Plan the night for me'] as const`. `byHeart` (line 95) answers these from the script only when the question sent matches one of them exactly, which is why the question sent must stay the full text.
  - `src/ui/cohost.css` lines 145-146: `.jack-starters.small { flex-flow: row wrap; }` and `.jack-starters.small button { padding: 6px 12px; … }`. The row has 340 px (the panel is 372 px, 16 px padding each side); `.jack-starters` sets `gap: 6px` (line 134).
  - Measured in the dry run: with 12 px pill padding and a 6 px gap the three short pills need about 336 px, too close to 340 to stay on one row across fonts; with 10 px padding and a 5 px gap they need about 322 px.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/" --click rail-jack --click jack-starter-0 --eval "new Promise((r) => setTimeout(r, 3000))" --focus jack-panel --note "after one question the three starter pills share one row" --only before`
- **Steps:**
1. `src/ui/Cohost.tsx`. Find:
```ts
const starterArt = (q: string, i: number) =>
  /wrong|fix|problem/i.test(q) ? 'trails' : /buy|left|budget|spend|\$/i.test(q) ? 'bag' : /plan|night|timeline/i.test(q) ? 'ticket' : (['trails', 'bag', 'ticket'][i % 3] ?? 'trails')
```
Replace with:
```ts
const starterArt = (q: string, i: number) =>
  /wrong|fix|problem/i.test(q) ? 'trails' : /buy|left|budget|spend|\$/i.test(q) ? 'bag' : /plan|night|timeline/i.test(q) ? 'ticket' : (['trails', 'bag', 'ticket'][i % 3] ?? 'trails')

/** a starter's pill once the host has asked something: short enough that all three share one row. The pill still
    asks the whole question (byHeart in cohost/scripted.ts matches it exactly); a starter not listed keeps its words */
const STARTER_PILL: Record<string, string> = {
  "What's wrong with my night?": "What's wrong",
  'What can I buy with what is left?': 'What to buy',
  'Plan the night for me': 'Plan my night',
}
```
2. `src/ui/Cohost.tsx`. Find:
```tsx
              <span>{q}</span>
```
Replace with:
```tsx
              <span>{asked ? (STARTER_PILL[q] ?? q) : q}</span>
```
3. `src/ui/cohost.css`. Find:
```css
.jack-starters.small { flex-flow: row wrap; }
.jack-starters.small button { padding: 6px 12px; border-radius: var(--r-pill); font-size: 13px; color: var(--peach-dim); }
```
Replace with:
```css
/* one row of three short pills (STARTER_PILL in Cohost.tsx): gap and side padding trimmed so all three fit the 340 px row */
.jack-starters.small { flex-flow: row wrap; gap: 5px; }
.jack-starters.small button { padding: 6px 10px; border-radius: var(--r-pill); font-size: 13px; color: var(--peach-dim); }
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the first-open shot: `node scripts/shots.mjs --tag first --url "/" --click rail-jack --focus jack-panel --same --note "before any question the three starter rows keep their full words and glyphs"`. Open `docs/local/evidence/jack-starters-row/compare.png` and check:
  - after: above the "Ask Jack about your night…" field, one row of three pills reads "What's wrong", "What to buy", "Plan my night", none cut off and none wrapped to a second line; the first pill's left edge lines up with the bubbles' left edge as before.
  - after: the conversation above is taller than before: more of the greeting shows above "What's wrong with my night?" and Jack's reply, and the card's "Put out the speaker" button (or whichever button his reply offers) is fully visible.
  - after: the host's own bubble still reads the full "What's wrong with my night?".
  - unchanged: the header, Jack's head on the panel edge, the input and the send button.
  - In `compare-first.png` (`--same`): before any question the three starter rows read the full questions with their glyphs and arrows, the same on both sides.
- **Watch out:**
  - Never change what the button sends: `onClick={() => void useCohost.getState().ask(q)}` stays as it is. Sending the short name would miss `byHeart` and go to the backend instead of the script.
  - The keys of `STARTER_PILL` must match `STARTERS` in `src/cohost/scripted.ts` character for character, including the straight apostrophe in "What's". If one does not match, that pill shows its full words; that is the fallback, not a crash.
  - Keep `row wrap` (not `nowrap`): if a starter ever has no short name, its pill wraps to a second row instead of squeezing the others.
  - The labels have no question mark on purpose: "What's wrong?" with the 10 px padding left only about 8 px spare, and a font fallback could push "Plan my night" to a second row.
  - Do not edit `src/cohost/scripted.ts`: the starters are Jack's words and other code (`byHeart`, `starterOf`) reads them.
- **Do not touch:** `src/cohost/*`, `src/state/cohost.ts`, any other rule in `src/ui/cohost.css` (the first-open `.jack-starters` rows keep their 6 px gap and padding), `src/ui/BuildRail.tsx`, anything under `convex/`, the first-open starter rows (glyph, full question, arrow).
- **Stop and set the row to `blocked` if:** `STARTERS` in `src/cohost/scripted.ts` no longer holds the three questions above; the span `<span>{q}</span>` is not found in `src/ui/Cohost.tsx`; or the three short pills still wrap to a second line at 1440x900.
- **Done when:** after one question, the three starter pills sit on one row with the short names, and tapping one still sends the full question.
- **Report:** row id `jack-starters-row`; lane `lane/jack-starters-row`; commit hash; evidence `docs/local/evidence/jack-starters-row/` (compare.png, compare-first.png); not verified: a starter list from the backend (the store always uses the script's `STARTERS` today).
