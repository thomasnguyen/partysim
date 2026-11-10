# Haunted toy UI assets

Created with OpenAI's built-in image generator on 2026-11-07, using `../haunted-toy/mockup.png` as the style reference. Exact prompts: `prompts.json`.

Assets: pumpkin, candles, ghost, fog, sun and moon. Originals are PNGs intended to preserve transparent backgrounds. They replace illustrative hand-authored UI icons in the separate POC workspace. They are raster UI artwork; the interactive house remains real 3D.

Integration target: `src/assets/icons/`. Fable owns copying and integrating them. Keep labels as HTML text. Use contained image rendering, align the prop bases, and inspect at 64px desktop / 50px phone. Sun and moon are centered tokens for the day/night track. Preserve alpha when preparing smaller runtime assets; retain the originals and prompts here.
