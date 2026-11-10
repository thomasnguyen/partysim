# Upload-flow clay icons

Generated with OpenAI built-in image generation via Codex on 2026-11-09. All five final files are 1254×1254 RGBA PNGs. The original four style references were attached to every generation; frame B also used frame A. Each icon reached the requested limit of two rerolls. Generated alpha was preserved; the deliverables have not been manually cleaned or repositioned.

| File | Subject | Measured baseline anchor | Rerolls and why |
|---|---|---|---|
| [blueprint.png](blueprint.png) | Half-unrolled cream plan and walnut pencil | Bottom at y=1143 (91.15%) | 2 — 1: lower the base from about 80% to 90%. 2: remove residual alpha=1 background speckles. |
| [ghostpencil.png](ghostpencil.png) | Ivory reader ghost, pencil down (frame A) | Bottom at y=1162 (92.66%) | 2 — 1: remove nonzero corner alpha. 2: remove 323 remaining nonzero-alpha outer-margin pixels. |
| [ghostpencil-up.png](ghostpencil-up.png) | Same reader ghost, pencil raised (frame B) | Bottom at y=1163 (92.74%) | 2 — 1: match refined frame A and lock the hem; clear background noise. 2: correct up to 4 px hem drift and 2,065 outer-margin speckles. |
| [camera.png](camera.png) | Cream/plum instant camera and blank print | Bottom at y=1142 (91.07%) | 2 — 1: shrink shutter button, remove extra flash, raise baseline, clear fringe. 2: restore about 85% fill and remove 2,164 outer-margin speckles. |
| [tracingpaper.png](tracingpaper.png) | Curled translucent cream sheet over folded plan | Bottom at y=1098 (87.56%) | 2 — 1: reduce oversized composition and clear background. 2: refine 85% width/90% baseline and remove 1,546 outer-margin speckles. |

Baseline is the exclusive bottom of the alpha ≥128 bounding box, measured from the top; requested target is about 90%. Longest object dimensions occupy 81.98–84.45% of the canvas. The paper subjects naturally occupy less vertical space.

## Quality-gate results

**Not a complete quality-gate pass.** The subjects, materials and 64 px readability match the brief, but these defects remain after the reroll limit:

- Every file retains isolated alpha=1 pixels in the empty outer 6% canvas margin. The strict alpha-zero background gate therefore fails for all five.
- All four exact corner pixels are alpha=0 for every file. In 64×64 corner regions, frame A has max alpha=1 in the top-right and tracing paper has max alpha=1 in the bottom-left; all other corner regions are alpha=0.
- Baselines range from 87.56% to 92.74%, so they do not share an exact 90% anchor.
- The lower-right ghost silhouettes overlap by 98.75% (intersection over union). Hem drift averages 2.05 px and reaches 4 px at source size, about 0.20 px at 64 px display size. Body facets and shading also vary slightly; the pair is not pixel-identical outside the intended arm/head change.
- Colored edge flecks persist. Saturated red pixels in the paper and ghost files have alpha at most 5/255. The camera has 24 saturated-red fringe pixels at alpha ≥128 (maximum 253), so its strict no-red gate fails too. These are edge artifacts, not intended subject colors.

| File | Nonzero-alpha pixels in empty outer 6% margin | Maximum margin alpha |
|---|---:|---:|
| blueprint.png | 88 | 1 |
| ghostpencil.png | 523 | 1 |
| ghostpencil-up.png | 1511 | 1 |
| camera.png | 334 | 1 |
| tracingpaper.png | 757 | 1 |

Inspected the [64 px review strip](review-64px.png), [256 px review strip](review-256px.png), and [50% ghost overlay](ghost-overlay.png). No subject text, letters, numbers, badges, surrounding frames, ground planes or shadow disks were observed. Pixel evidence is in [alpha-report.json](alpha-report.json) and [red-fringe-report.json](red-fringe-report.json); [inspect_alpha.py](inspect_alpha.py) reproduces the alpha measurements without changing the icons.

## sips dimension and alpha check

Command: `sips -g pixelWidth -g pixelHeight -g hasAlpha blueprint.png ghostpencil.png ghostpencil-up.png camera.png tracingpaper.png`

```text
output/imagegen/upload-flow/blueprint.png
  pixelWidth: 1254
  pixelHeight: 1254
  hasAlpha: yes
output/imagegen/upload-flow/ghostpencil.png
  pixelWidth: 1254
  pixelHeight: 1254
  hasAlpha: yes
output/imagegen/upload-flow/ghostpencil-up.png
  pixelWidth: 1254
  pixelHeight: 1254
  hasAlpha: yes
output/imagegen/upload-flow/camera.png
  pixelWidth: 1254
  pixelHeight: 1254
  hasAlpha: yes
output/imagegen/upload-flow/tracingpaper.png
  pixelWidth: 1254
  pixelHeight: 1254
  hasAlpha: yes
```

The exact final prompts, including both reroll corrections, are appended to `src/assets/icons/prompts.json`; a copy is in [prompt-records.json](prompt-records.json). All 31 pre-existing entries were preserved. No npm, git or dev-server commands were run.

These are raster UI art and the house stays real 3D.
