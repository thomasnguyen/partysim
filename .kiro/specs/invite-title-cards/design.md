# Design: the guest's name on the trailer

## Overview

One new card in `buildCards`, one new field on `CardSource` (`to?: string`), and a fit step that can shrink
a card's font before it breaks a word. Both renderers already read from `timeline.ts`, so the change lands
in one file for layout and in `Cinematic.tsx`/`recorder.ts` only where the font size is applied.

```
useInvite.to / partyDb.me()  ─▶  buildCards({ date, startMin, events, to })
                                        │
                                        ▼
                               fitCard(card, vw) ─▶ { lines, px }     (pure; canvas measureText)
                                   │                     │
                         Cinematic.tsx (HTML)      recorder.ts (2D canvas)
```

## Timeline change

Current beats: arrive 0 to 4, inside 4 to 9, backyard 9 to 15, scare 15 to 18, night 18 to 22. Cards: title 0.7,
date 4.7, events 9.9, tag 18.5 (hold), rsvp 19.9 (hold).

With a name: the events card shortens to 9.9 to 12.6 and the name card takes 12.9 to 15.6, so it is still on
screen when the reaper fires at 15.45 and leaves as the scare beat lands. `TRAILER_TOTAL` stays 22. Without
a name the schedule is unchanged.

```ts
if (to) cards.push({ id: 'name', kind: 'hot', text: `${first(to)}. · ${dayLine(p.date)}.`, at: 12.9, dur: 2.7, y: 0.5 })
```

`first(to)` takes the first word of the trimmed name; `dayLine` is the weekday-and-date part of `dateLine`
without the time, uppercased with `toLocaleUpperCase()`. The ` · ` separator is the break point `cardLines`
already prefers, so the card is two lines by default.

## Fitting

Replace the tail of `cardLines` with a `fitCard(card, vw): { lines: string[]; px: number }`:

1. Normalise: trim, collapse inner whitespace.
2. At the kind's normal `px`: whole text fits, or split at ` · `, or balanced word wrap (existing logic).
3. If some line still does not fit: step `px` down by 4% until every line fits or `px` reaches 60% of normal.
4. If a single word still does not fit at the floor: hyphenate it at the longest prefix such that
   `prefix + '-'` fits, continue on the next line, repeat. Never return a line wider than `0.86 * vw`.
5. Return `{ lines, px }`. `cardLines` becomes `fitCard(...).lines` for callers that only need lines.

Both renderers call `fitCard` once per take per card and use its `px` instead of `cardFontPx` directly.
`cinematic.css` keeps its sizes as defaults; the inline `font-size` from `fitCard` overrides them per card.
The recorder's `hotPx` (one notch larger for the hot card) applies the same ratio to `fitCard`'s `px`, so
screen and export stay identical.

## Where the name comes from

- Stage 3 preview: `useInvite((s) => s.to)`; `undefined` means the first guest on the list (current behaviour),
  `''` means anyone and yields no name card.
- Guest page: `partyDb.me()`; null yields no name card.
- `Cinematic.tsx` reads the name once per take in the same `useMemo` that builds the cards.

## Correctness

**Runnable coverage:** `node scripts/sim-props.mjs` does not cover card layout. This name-and-viewport property is
checked by rendering the card at the stated sizes; the trailer's visual timing remains a filmed, by-eye check.

This is the one place in the project where a property check earns its place, because the input space is
every name a host might type and the failure is visible to the person it is addressed to. The property:

> For every string `name` of 1 to 40 characters from a generator covering ASCII letters, spaces, hyphens,
> apostrophes, diacritics and a sample of non-Latin scripts, and for `vw` in {390, 1440}: every line in
> `fitCard(nameCard(name), vw).lines` measures at most `0.86 * vw` at the returned `px`, `px` is at least
> 60% of normal, and joining the lines (dropping inserted hyphens) and collapsing whitespace equals the
> normalised, uppercased input.

The check needs canvas text measurement, so it runs in a real browser page (Playwright) or with a Node
canvas shim; it is a script, not a test suite, kept under `scripts/` and run by hand. The project's rule
against unit tests stands everywhere else.

## Verification by looking

Three names: "Jo", "Priya", "Maximiliano-Alejandro Fernández de la Cruz". Screenshots of the name card at
390 and 1440, and one recorded MP4 frame-grabbed at 14 s beside the screen at 14 s.
