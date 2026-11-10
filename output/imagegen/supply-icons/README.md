# Hauntplan party-game supply icons

Eleven transparent PNG icons extending the existing clay-toy icon set for the shop’s **Games** group. Generated on 2026-11-08 with OpenAI built-in image generation via Codex. These are **raster UI art only**.

The original base prompt from `src/assets/icons/prompts.json` is reused verbatim. Style references were `pumpkin.png`, `candles.png`, `bag.png`, `hay.png` and `firepit.png`, plus the notes in `output/imagegen/redesign-icons/README.md`: broad clay facets, bevelled edges, warm apricot upper-left light, lavender right fill and an orthographic three-quarter view. The apples use dark plum to respect the no-red palette.

Files: `cups.png`, `pingpong.png`, `glowballs.png`, `toiletpaper.png`, `carvingkit.png`, `apples.png`, `tub.png`, `mic.png`, `backdrop.png`, `glowsticks.png`, `markers.png`.

Every PNG is 1254 × 1254 with an alpha channel, checked with `sips -g pixelWidth -g pixelHeight -g hasAlpha`. Each final image was visually inspected. Cups were rerolled once to remove added decoration, glow balls once to reduce haze, and the carving kit once to remove haze between the handles and straighten the poker. All other icons use their first generation. `prompts.json` records the exact final prompts, date, tool and reroll counts.

Preserve the generated alpha and fit each complete silhouette proportionally in its square UI slot. The target is approximately 85% occupancy with a base near 90% canvas height; generated padding varies. No app integration, dev server, build or tests were run. All deliverables are in this directory; the built-in tool also retains its managed originals.
