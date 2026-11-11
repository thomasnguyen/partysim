# Partysim: design system

Binding on every visible change. Derived from what shipped (see `.design/decisions.md`), not from intentions.
`.design/vetoes.md` overrides anything here.

## The idea

**A haunted toy you run like a town.** One open stage, a chunky roofless house with its yards, fifty tiny
guests who have a night of their own, and the host as mayor: chrome on the edges, the world in the middle,
a bottom strip for time, a left rail for what you can build. SimCity's legibility with a Halloween
dollhouse's warmth. The toy talks back: guests emote, the night has a mood, the camera leans in when
something happens.

**The one frame:** night, the backyard full, the costume winner hopping under a crown while confetti
falls and the camera has drifted in close enough to see it.

## Tokens (`src/index.css`)

| Role | Token | Value |
|---|---|---|
| Stage ground | `--plum-deep` / `--plum` / `--plum-pool` | `#1c0f1a` / `#2a1526` / `#3a1c30` |
| Text | `--peach` / `--peach-dim` / `--peach-faint` | `#ffe3cf` at 100 / 76 / 54 % |
| Action | `--orange` / `--orange-hot` / `--pumpkin` | `#e2612a` / `#ff7a33` / `#ff8a3d` |
| Sky | `--sun` / `--sun-core` / `--moon` | `#ffc93f` / `#ffe08a` / `#cfbaff` |
| Night sky and event tones | `--sky-dusk` / `--sky-evening` / `--sky-night` / `--sky-late`; `--tone-game` / `--tone-moment` / `--tone-scare` | `#8a3d5e` / `#4a2a66` / `#2c2458` / `#1f1b4a` (the timeline rail after sunset); tones are `--sun` / `--cream` / `--moon` |
| Paper (stage 1, editor) | `--paper` / `--paper-hi`, `--paper-dim` / `--paper-dim-hi`, `--paper-grid(-major)`, `--pen(-dim)`, `--polaroid` / `-ink` / `-lit`, `--film` | cream sheet `#efd9c3` (editor `#ead3bc`), plum ink `#4a2640`, Polaroid frame `#f3e4d6`, empty film `#2b1c2a` |
| Surfaces | `--glass` + `--glass-blur` + `--glass-edge` | one recipe for every floating thing |
| Radii | `--r-pill` / `--r-card` / `--r-tile` | 999 / 16 / 12 px |
| Type | `--font` | Nunito Variable, rounded, 15 px base; headline 900, labels 700-800, captions 600 at 12-13 px |
| Wordmark | `--font-brand` | Bagel Fat One, for the word "Partysim" only (the loader and the HUD corner); never for UI text |

Scene palette: clay walls `#c98a74` to cream `#f6d3b8`, moss lawn, slate street, indigo night. Bloom and
vignette rise with the haunt. Guests: six costume variants, flat colour, dot eyes.

**Mood colours (new, this pass):** happy `--sun` `#ffc93f`, okay `--peach-dim`, grumpy `--moon` `#cfbaff`
(cool lavender, never red). Gripes are lavender; delight is gold. The orange stays for actions only.

## Motion

Tokens in `src/index.css`: `--ease-glide` for everything that moves or leaves, `--ease-pop` for things
arriving, `--ease-snap` only on the four climax beats (the arrival push-in, a prop landing, the winner's
hop, the camera punch-in landing). Durations `--dur-quick` 160, `--dur-base` 220, `--dur-arrive` 360,
`--dur-stage` 500, `--dur-hero` 900. Stagger with `--i`. Never animate width, height, padding or margin.
`prefers-reduced-motion` holds every camera move and hop.

## Signature moves

1. **Glass pills on a dark stage.** Every control is a pill or a tile of `--glass`, no bordered cards,
   no panels with headers. Labels under tiles, 12 px, 700.
2. **One bright thing.** "Preview my invite" is the only saturated orange fill on screen. A second
   orange fill has to be a live state (the playhead, an active pin).
3. **The world is the UI.** Anything about a place is tagged over the place (room tags, the reaper's tag,
   event tags), via `anchorBridge`. The HUD never duplicates what a tag can say in the scene.
4. **Numbers are small and honest.** Tallies are captions, never hero numbers. "Illustrative simulation"
   stays within reach.

## Bans

- No red, no neon, no glowing borders, no gradient hero text.
- No modal dialogs. Editors are popovers anchored to the thing they edit, or a side sheet.
- No cards inside cards. No headers inside pills.
- No emoji in UI chrome. Glyphs are authored SVG (one 1.6 stroke family in `src/ui/icons.tsx` and
  `EventChip.tsx`) or the generated raster toy set in `src/assets/icons`.
- No real names, addresses or photos in samples.
