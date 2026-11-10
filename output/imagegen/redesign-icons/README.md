# Hauntplan clay-toy UI icons

Twelve transparent raster PNG icons generated on 2026-11-08 with OpenAI built-in image generation via Codex. These extend the existing `src/assets/icons/pumpkin.png`, `ghost.png`, `candles.png`, and `animatronic.png` set; the prop art in `output/imagegen/haunted-toy/mockup.png` supplied the broader visual reference. The original pumpkin base prompt from `src/assets/icons/prompts.json` is reused verbatim in every prompt.

The set carries the original matte, subtly faceted clay shapes, warm apricot upper-left light, faint lavender right fill, and orthographic three-quarter viewpoint. The palette is pumpkin orange, cream, plum, lavender, moss and walnut, with charcoal garden hardware and golden straw where requested. No text, branding, red, gore, ground planes or shadow disks.

These are **raster UI art** for the navigation rail and decoration picker. The house stays **real interactive 3D**; these images do not replace any scene geometry.

## Baseline and integration

Use equal square icon slots at the existing 64–96 CSS pixel size, preserve PNG alpha, and keep the full artwork visible. The intended composition is approximately 85% of the square with the lowest meaningful silhouette point at 90% of its height. Generated transparent padding varies, so equal file dimensions alone do not guarantee equal visual baselines.

During the separate integration step, fit each visible silhouette proportionally inside an 85% × 85% area, center it horizontally, and align its anchor below to the shared 90% baseline. Use alpha >= 128 to estimate solid silhouette bounds, while preserving all original alpha pixels and soft tails in the displayed image. Preserve at least 5% top and side safety space. Never stretch the image, flatten transparency, or add a shadow disk. For trails and fog, avoid tight clipping of faint translucent tips.

| File | Role / subject | Shared-baseline anchor |
| --- | --- | --- |
| `ticket.png` | Events rail; torn cream ticket | Lowest card corner |
| `trails.png` | Flow rail; three lavender ghost wisps | Lowest readable wisp tail; retain the soft fade |
| `plan.png` | Plan rail; folded floor plan | Lowest folded-paper corner |
| `bag.png` | Shop rail; plum paper shopping bag | Bottom of the bag body |
| `tombstones.png` | Two tombstones with moss | Lowest stone footing or moss edge |
| `pathlights.png` | Three garden stake lights | Bottom tips of the stakes |
| `stringlights.png` | Coiled strand with six bulbs | Lowest hanging bulb |
| `lanterns.png` | Orange paper lantern | Bottom of the tassel; leave the top ring visible |
| `hay.png` | Golden hay bale with two bands | Lowest solid straw edge |
| `firepit.png` | Fire bowl with three legs and embers | Lowest feet; preserve the space above all three embers |
| `cobwebs.png` | Corner web with hanging spider | Lowest web or spider-leg point |
| `fogfluid.png` | Plum quart jug with fog puff | Jug base; keep the fog above the cap visible |

## Generation and verification

`prompts.json` records the exact final prompt, date, tool and reroll count for every file. The ticket was rerolled once to remove unsolicited ornament and reduce the punched hole; the tombstones were rerolled once to remove a translucent halo. The other ten used their first generation. Requested clusters (three wisps, two stones, three stakes, six bulbs) are intentionally grouped into one icon each.

Each final generation was visually inspected for subject, material, unwanted text, background and shadow disks. All twelve PNGs are 1254 × 1254 pixels with RGBA transparency, confirmed with `sips -g pixelWidth -g pixelHeight -g hasAlpha`. Alpha inspection also confirmed fully transparent pixels and intermediate alpha values; transparency was preserved from the generated output, not synthesized by chroma-keying. No dev server, builds or tests were run, and no app integration was performed.

All deliverable writes are contained in this directory. The built-in tool retains its own original generations in its managed image-output directory.
