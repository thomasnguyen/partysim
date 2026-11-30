# Haunted toy UI assets

Created with OpenAI's built-in image generator on 2026-11-07, using `../haunted-toy/mockup.png` as the style reference. Exact prompts: `prompts.json`.

Assets: pumpkin, candles, ghost, fog, sun and moon. Originals are PNGs intended to preserve transparent backgrounds. They replace illustrative hand-authored UI icons in the separate POC workspace. They are raster UI artwork; the interactive house remains real 3D.

Integration target: `src/assets/icons/`. Fable owns copying and integrating them. Keep labels as HTML text. Use contained image rendering, align the prop bases, and inspect at 64px desktop / 50px phone. Sun and moon are centered tokens for the day/night track. Preserve alpha when preparing smaller runtime assets; retain the originals and prompts here.
# Party simulation icons

OpenAI built-in image generation, 2026-11-07. Exact prompts: `prompts.json`. Style reference: `../haunted-toy/mockup.png`.

- `animatronic.png`: original generic mechanical reaper attraction, not a replica of a retail product.
- `drinks.png`: fictional Halloween punch station.

Both are transparent PNG UI assets. The interactive in-scene attractions should be real simple 3D geometry, using these images as visual references. No brand, price or product-accuracy claim. Inspect at actual runtime icon sizes and preserve alpha when optimizing. Parent visually inspected both; Fable owns integration into the separate POC worktree.

# Rail and shop icons (2026-11-08)

OpenAI built-in image generation via Codex, 2026-11-08. Exact prompts, tool and reroll counts: the entries with a `date` in `prompts.json`; originals (1254 px) and their full notes in `output/imagegen/redesign-icons/`. Every prompt reuses the pumpkin's base prompt verbatim.

- Rail tiles: `ticket.png` (Events), `trails.png` (Flow), `plan.png` (Plan), `bag.png` (Shop).
- Shop pictures, one per `MapsTo` in `src/ui/shopArt.tsx`: `tombstones.png`, `pathlights.png`, `stringlights.png`, `lanterns.png`, `hay.png`, `firepit.png`, `cobwebs.png`, `fogfluid.png`.

Runtime copies are 256 x 256 with alpha kept (`sips -Z 256`, checked with `sips -g hasAlpha`). The ticket and the tombstones were rerolled once (stray ornament, a translucent halo). Requested clusters (three wisps, two stones, three stakes) are one icon each. They replace the hand-drawn SVG rail and shop art; the house stays real 3D.

# Game supply icons (2026-11-08)

OpenAI built-in image generation via Codex, 2026-11-08. Exact prompts, tool and reroll counts: the game-supply entries in `prompts.json`; originals (1254 px) and their notes in `output/imagegen/supply-icons/`. Every prompt reuses the pumpkin's base prompt verbatim; style references were the pumpkin, candles, bag, hay and firepit icons.

- Shop pictures for the Games group, one per `supply:<id>` in `src/ui/shopArt.tsx`: `cups.png`, `pingpong.png`, `glowballs.png`, `toiletpaper.png`, `carvingkit.png`, `apples.png`, `tub.png`, `mic.png`, `backdrop.png`, `glowsticks.png`, `markers.png`.

Runtime copies are 256 x 256 with alpha kept (`sips -Z 256`, checked with `sips -g hasAlpha`). The cups were rerolled once (added decoration), the glow balls once (too much haze) and the carving kit once (haze between the handles, a bent poker); the rest are first generations. The apples are dark plum and gold to keep red out of the palette. They replace the hand-drawn SVG game-supply art.

# Upload-flow icons (2026-11-09)

OpenAI built-in image generation via Codex (Astra), 2026-11-09. Exact prompts, tool and reroll counts: the `2026-11-09` entries in `prompts.json`; originals (1254 px) and Astra's own alpha and fringe reports in `output/imagegen/upload-flow/`. Every prompt reuses the pumpkin's base prompt verbatim; references were the ghost, plan, pumpkin and candles.

- Stage 1 drop marks: `blueprint.png` (a half-unrolled plan with a pencil, the floor-plan drop zone), `camera.png` (an instant camera, the photos drop zone).
- The reader: `ghostpencil.png` and `ghostpencil-up.png`, two frames of one ghost drawing, swapped every 350 ms while a picture is read (`src/ui/PlanReader.tsx`).
- The editor: `tracingpaper.png` on the tracing-paper row.

Runtime copies are 256 x 256 with alpha kept. Each was rerolled twice; what Astra could not clear was cleaned at integration (`docs/local/evidence/upload-flow/clean-icons.mjs`): alpha below 40 to 0, specks with no solid pixel within 9 px to 0, 24 red fringe pixels on the camera despilled from their solid neighbours, and every silhouette fitted to 85 % of the square on a 90 % baseline (the two ghost frames share one fit so they swap in place).

# Speaker (2026-11-10)

`speaker.png`: OpenAI built-in image generation via Codex, the pumpkin's base prompt verbatim with a speaker subject (entry `speaker` in `prompts.json`), `mic.png` as the style reference, no rerolls. Original (1254 px) in `output/imagegen/speaker-icon/`; resized to 256 px. No brand or product likeness.

# Party feed bat (2026-11-12)

OpenAI built-in image generation via Codex, 2026-11-12, one reroll. The prompt reuses the pumpkin's base prompt verbatim with a bat as the subject; style references were the pumpkin and ghost. Exact prompt: the `bat` entry in `prompts.json`.

- `bat.png`: the party feed's mascot (`src/ui/PartyFeed.tsx`). Runtime copy trimmed to the bat and scaled to 256 x 256 with alpha kept.

# Party feed guests (2026-11-12)

OpenAI built-in image generation via Codex (Astra), 2026-11-12. Every prompt reuses the pumpkin's base prompt verbatim with one costumed guest as the subject; style references were the pumpkin, ghost and bat. Exact prompts: the `guest-*` entries in `prompts.json`; originals (1254 px) in `docs/local/evidence/party-feed/redesign/faces/`.

- `guest-witch.png`, `guest-pumpkin.png`, `guest-ghost.png`, `guest-vampire.png`, `guest-skeleton.png`, `guest-cat.png`: one bust per row of `COSTUMES` (`src/sim/types.ts`), the guest a party feed post comes from (`src/ui/PartyFeed.tsx`). The witch was rerolled once (grooved head, a hat buckle); the rest are first generations.

Runtime copies are 192 x 192 with alpha kept, none trimmed, so the six share one head size and baseline.

# Scare box (2026-11-13)

OpenAI built-in image generation via Codex, 2026-11-13. Every prompt shares the playable-night set's base prompt with one subject; references were the fog, firepit, ghost, animatronic, lanterns and guest-ghost icons. Exact prompts: the `scare-*` entries in `prompts.json`; originals in the private evidence folder.

- `scare-flicker.webp` (a stuttering bulb), `scare-slam.webp` (a door swung ajar), `scare-fog.webp` (a low rolling fog bank): the three tiles in the decor tray's Scares group (`src/ui/BuildRail.tsx`), and the timeline's cue pins at 18 px (`src/ui/cueGlyphs.tsx`).

Runtime copies are 256 x 256 with alpha kept, WebP (`cwebp -q 85 -alpha_q 100`).

# Light brush (2026-11-13)

OpenAI built-in image generation via Codex, 2026-11-13, the playable-night set's base prompt with one subject. Exact prompt: the `light-brush` entry in `prompts.json`; the original in the private evidence folder.

- `light-brush.webp` (a chunky plum paintbrush): the art of the three swatches in the decor tray's Lights group (`src/ui/LightBrush.tsx`), each dipped in its light's colour.

# Pick up a guest (2026-11-13)

OpenAI built-in image generation via Codex, 2026-11-13, from the playable-night set's base prompt (as the scare box). Exact prompt: the `pick-up` entry in `prompts.json`; the original in the private evidence folder.

- `pick-up.webp` (a toy hand lifting a pawn by its head): the timeline pin for a guest the host picked up and set down (`src/ui/cueGlyphs.tsx`), at 18 px.

Runtime copy is 256 x 256 with alpha kept, WebP (`cwebp -q 85 -alpha_q 100`).
# Trouble pins (2026-11-13)

OpenAI built-in image generation via Codex, 2026-11-13, the same base prompt and references as the scare box. Exact prompts: the `trouble-*` entries in `prompts.json`; originals in the private evidence folder.

- `trouble-ice.webp` (an empty ice bucket), `trouble-power.webp` (a fuse switch flipped off), `trouble-neighbour.webp` (a knock at a window), `trouble-rain.webp` (a rain cloud), `trouble-crash.webp` (three pawns squeezing through a gate), `trouble-dice.webp` (Roll trouble): the Trouble group in the Events library (`src/ui/EventLibrary.tsx`) and the timeline's cue pins at 18 px (`src/ui/cueGlyphs.tsx`).

The power trip's fuse cord and spark were cleared off the top of the original (it read as a bomb at tile size). Runtime copies are 256 x 256 with alpha kept, WebP (`cwebp -q 85 -alpha_q 100`).

The `output/imagegen/` folders named above hold the originals and their notes. They are kept outside the repository.
