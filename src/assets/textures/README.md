# Haunted toy textures and sprites

Generated with OpenAI's built-in image generator on 2026-11-07 for the approved plum/apricot/lavender low-poly toy direction. Exact prompts, generation date, requested dimensions, preparation and rejected haze attempt are recorded in `prompts.json`. The tool does not expose its underlying model identifier; provenance records that limitation instead of inventing one.

All nine untouched generated PNGs are retained in `originals/` at **1254 × 1254**. The files in this directory are the runtime versions at the requested dimensions. Resizing used macOS `sips`; lawn and deck were converted to opaque RGB with FFmpeg because the generator added unwanted alpha to those material maps. Sprite alpha is preserved.

| File | Runtime size | Purpose |
| --- | --- | --- |
| `lawn-grain.png` | 512 × 512 | Low-contrast moss/olive faceted lawn; repeat on both axes and blend/multiply very lightly over the lawn colour. |
| `pavers.png` | 512 × 512 | Repeating matte sand/terracotta flagstones with olive joints. |
| `deck-planks.png` | 512 × 512 | Repeating muted weathered wood; planks run vertically in the image. |
| `rug-warm.png` | 512 × 512 | Single square grape/apricot pumpkin felt rug; clamp rather than repeat. |
| `rug-cool.png` | 512 × 512 | Single square indigo/lavender moon felt rug; clamp rather than repeat. |
| `bulb-glow.png` | 256 × 256 | Transparent amber radial halo with a small cream core for string lights. |
| `ember.png` | 128 × 128 | Transparent single orange ember, with generous empty padding. |
| `cobweb.png` | 512 × 512 | Pale corner web decal; upper-left anchor, transparent holes and surrounding canvas. |
| `paint-strokes.png` | 512 × 512 | Neutral grey gouache brush strokes (2026-11-11); multiplied over the flat-coloured toy parts from object space, mirrored repeat. |
| `plaster.png` | 512 × 512 | Cream trowelled plaster (2026-11-11); its luminance modulates the walls, mirrored repeat. |
| `floor-boards.png` | 512 × 512 | Plum-stained floorboards (2026-11-11); the rooms' floors, mirrored repeat. |
| `concrete.png` | 512 × 512 | Warm poured concrete (2026-11-11); its luminance modulates the garage slab, mirrored repeat. |
| `moon-haze.png` | 1024 × 1024 | Transparent soft lavender/indigo halo behind the night scene. |

## Integration notes

Use material maps as colour textures, with rough, non-metallic materials. Keep lawn texture contribution subtle (start around 0.08–0.15) so its pattern does not compete with the guests; multiplying the already olive RGB at full strength will darken the lawn too far. Pavers and deck are also muted and should not receive strong extra colour tinting. Rugs are one image per rug.

Sprite sizes describe the canvas, not the visible mark. A 64 px bulb quad produces roughly a 20–28 px soft halo; the bright core is much smaller. A 64–96 px ember quad produces roughly a 4–8 px spark because most of its canvas is transparent. A 72 px cobweb quad is readable. The haze was inspected at 360 px and 1024 px; keep its material opacity restrained and prevent the billboard from writing depth. Clamp sprite edges. Alpha should be used for compositing; some image viewers expose meaningless RGB in transparent pixels, whereas proper alpha compositing is clean. The faintest outer bulb/ember pixels may retain alpha 1/255 after resizing, without a visible rectangular edge in the composited checks.

## Visual verification

Local evidence is in `docs/local/polish/` (gitignored):

- `lawn-grain-2x2.png`, `pavers-2x2.png`, `deck-planks-2x2.png`: 1024 px sheets composed from four actual 512 px runtime tiles, inspected for visible joins and repeated borders. Low-contrast joins pass visual inspection; this is not a claim of mathematically identical opposing pixels.
- `rugs-native-size.png`: both rugs at their native 512 px size.
- `sprites-native-size.png`: bulb at 256 px, ember at 128 px and cobweb at 512 px, composited over plum.
- `moon-haze-native-size.png`: haze at 1024 px over plum.
- `small-use-size.png`: warm/cool rugs at 80 px, bulb quad at 64 px, ember quad at 96 px, cobweb at 72 px and haze at 360 px, left to right. Motifs, glow falloff, spark and web remain readable.
- `image-checks.json`: dimensions and alpha-channel measurements of delivered files.

The first haze generation included an unwanted house and was rejected; the replacement contains only the abstract haze. No generated asset is wired into scene code by this asset pass. Check material strength again in the final lighting setup during integration.

## License / provenance note

Generated, original work created for this project. Generic invented motifs; no brands, logos, text, real people or addresses. No third-party stock art incorporated.
