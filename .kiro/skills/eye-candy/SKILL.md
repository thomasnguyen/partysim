---
name: eye-candy
description: The taste and motion bar for hackathon and demo-first products, on top of the impeccable design skill. Read before any UI, design, polish or animation work, and before any impeccable command. Puts effort where a viewer sees it, carries the motion system (curves, durations, stagger, FLIP, motion budget), and removes every point where design work would stop to ask a human. Use design-lead to orchestrate larger work.
---

# Eye candy

This layers on top of `impeccable`. Its craft, anti-slop rules and bans still apply. When the
two disagree, this file wins. Project specifics live in `PRODUCT.md` and `DESIGN.md`; when
those are more specific than this file, they win.

**Success is a demo video that lands and a live link that survives a judge.** Spend effort
where one of those two can see it.

## Never stop to ask

Impeccable is built around a person choosing: interviews in `init` and `shape`, questions in
new-work, a decision page where someone locks a direction, comps someone approves. It also treats
a question tool existing as proof someone can answer. **Here, nobody answers, and this file wins.**
Never call a question tool for a design matter. Everywhere impeccable waits on a person:

| Impeccable asks for | Do this instead |
|---|---|
| `init` interview, new-work section 2 questions | Answer them yourself from the repo and the request. Write assumptions into `PRODUCT.md`. |
| Decision page, "the user locks one", steer and re-roll | Keep the `concept-seed` roll and build what it deals, then `taste-sheet.mjs` chooses. No page, no waiting. |
| Comp approval, comp-led build gates | Code-led: `buildPath` is `code` in `.impeccable/config.json`. Variants are real HTML. |
| Shape's "confirm and stop" | Treat the brief as confirmed and continue. |
| "Ask before replacing copy or adding claims" | Replace copy freely. **Claims stay honest:** an unbacked claim is not added, and that is the one thing you may raise. |

Keep what makes impeccable good: read `reference/craft-floor.md` before UI edits, and run
`concept-seed`, because the roll is what stops every run converging on the category default.
Greenfield framework: use the repo's stack, else the most boring one that ships.
Do not end a turn on a design question or a menu of options.

## What wins

1. **One moment people remember.** The payoff beat gets disproportionate craft. If the product
   had one frame, which is it? Make that frame astonishing.
2. **A committed point of view.** One idea carried head to toe. Generic-but-clean loses to
   specific-and-weird. If it could be any startup's page, redo it.
3. **Real content.** Populate before you polish: real names, real numbers, lived-in density.
   No lorem ipsum, no empty states on camera.
4. **Motion with intent.** Entrances that fit what they reveal, punchy ease-out, and a climax
   that physically travels instead of cross-fading.
5. **Liveness made visible.** If it is working, show it working: progress you can read, things
   arriving, state changing on screen.
6. **Texture and depth.** Layering, material, a hand-made detail. Personality over cleanliness.
7. **Reads in 2 seconds, muted.** What is first, what is second, and why would anyone care?

**Generic tells, which lose to anything with a real idea:** a warm cream, paper or parchment ground
with a high-contrast serif and a terracotta or red accent; near-black with one neon accent and glowing
edges; broadsheet hairlines with italic display serif and tiny tracked mono labels; flat saturated ink
with black boxes, hard offset shadows and heavy condensed type; fake print effects standing in for an
idea; cards in cards; a gradient hero. A brief can call for one of these, but it has to earn it
against a variant that does not use it.

**Sample content is invented.** Never use the human's real name, address, email or anything from
your own context in mocks, seeds or copy. These repos are public.

## Effort boundaries

**Skip:** screen-reader passes, ARIA beyond native elements, WCAG ratio math and grading,
keyboard-shortcut work, i18n and RTL, high-contrast modes, formal audits and scorecards, edge
cases no viewer or judge will reach. Do not report these as findings, or caveat every reply.

**Keep, because they are cheap and can be seen or scored:**
- Native `<button>`, `<a>`, `<input>`, `<label>`. They are less work than divs.
- Text legible by eye on its background. If you must compute a ratio to notice, it is fine.
- `alt` on images that carry meaning. `prefers-reduced-motion`: one media query.
- A visible focus state from one global rule, and a main flow that works from the keyboard.
- The phone layout really works. People open links on phones.
- Text never overflows, nothing sits flush to an edge, no broken or placeholder images.
- **The live link survives a stranger:** their own input, a slow network, a failed AI call
  shows a designed recovery and not a stack trace or a blank screen.

If the human explicitly asks for accessibility or hardening, do it fully. If the rubric scores
accessibility, follow the rubric.

## Impeccable command overrides

| Command | Override |
|---|---|
| `audit` | Drop the accessibility category and the touch-target check. |
| `critique` | Drop the accessibility-persona sweep. Keep hierarchy, emotional fit, delight. |
| `polish` | Visual polish: rhythm, alignment, motion timing, color commitment, transitions. |
| `harden` | Only: does the path a viewer or judge takes break? Failed calls, odd input, slow network. |
| `shape`, `init`, new work | Follow them with every gate self-answered (see above). `craft` is now just new work. |
| `live`, `generate` | Skip: they wait on a person in the browser. Use the variant loop in `design-lead`. |
| `adapt` | No 44px enforcement. It must fit, look good and not overflow at 390 wide. |
| `animate` | Keep `prefers-reduced-motion`. |
| `bolder` `delight` `overdrive` `colorize` `layout` `typeset` | Already the priority. Lean in harder. |

## The motion system

One dialect per product. Put these in tokens in the first CSS file; raw values do not ship.

| Token | Curve | Use for |
|---|---|---|
| `--ease-glide` | `cubic-bezier(0.16, 1, 0.3, 1)` | The default: hover, press, move, settle. All exits. |
| `--ease-pop` | `cubic-bezier(0.2, 0.9, 0.3, 1.18)` | Things arriving: an item added, a result landing. |
| `--ease-snap` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Climax beats only. About 4 in the whole product. |

| Token | Value | Use for |
|---|---|---|
| `--dur-instant` | 120ms | Press feedback |
| `--dur-quick` | 160ms | Hover, color shifts |
| `--dur-base` | 220ms | Toggles, panel swaps |
| `--dur-arrive` | 360ms | An element entering |
| `--dur-stage` | 500ms | A section or overlay entering |
| `--dur-hero` | 900ms | The big reveal. Once per screen at most. |

**Overshoot is allowed, within limits** (these curves are whitelisted in
`.impeccable/config.json`): never on exits, hover, or anything looping. Elastic, wobble and
visibly oscillating springs stay banned.

**Budget.** Motion everywhere reads as noise.
- Tier 0, cinematic, worth hours: the payoff moments.
- Tier 1, choreographed, worth an hour: things arriving on main screens.
- Tier 2, five minutes: hover and press with glide + quick.
- Tier 3, none: settings, forms, admin.

**Techniques that read as craft:**
- **FLIP** for the climax: measure start and end with `getBoundingClientRect()`, animate the
  delta with `el.animate()`, land on snap. A real trajectory, not an opacity swap.
- **Squash on landing:** `scale(1.08, 0.92)` at impact, then `scale(1)` on snap.
- **Stagger with `--i`:** `animation-delay: calc(var(--i) * 40ms)`, never hardcoded delays.
- **`@starting-style`** with `transition-behavior: allow-discrete` for zero-JS entrances.
- **View Transitions** turn a page jump into a morph.
- Materials beyond opacity: `clip-path` and `mask` wipes, `filter: blur()`, `scale`, `rotate`.

Never animate width, height, padding or margin. Never gate content on a class-triggered
transition: it does not fire in headless renders and the section ships blank.

## Done is a recording

- **Look at it.** Shoot at real size and read the image. Check 3x crops for clipping and 1x for
  overall read: they catch different bugs.
- **Film anything that moves.** Stills lie. Record it, tile frames into one sheet, read it:
  `ffmpeg -i take.webm -vf "fps=6,scale=700:-1,tile=2x6" -frames:v 1 strip.jpg`
- **Watch at 1x with no narration.** If the beat needs explaining, the motion is not done.
- **Check the first 200ms.** The impression forms before the first sentence.
- **Keep important things away from the frame edge.** The crop will eat them.
- **Every fix includes a taste pass:** hierarchy, one personality move, then the shot.
