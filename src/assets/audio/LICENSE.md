# halloween-music.m4a

- **Track:** "Halloween Music" (Pixabay title: "Halloween - Halloween Music")
- **Artist:** NastelBom
- **Source:** https://pixabay.com/music/scary-childrens-tunes-halloween-halloween-music-617003/
- **License:** Pixabay Content License, https://pixabay.com/service/license-summary/
- **Downloaded:** 2026-11-09, the 1:20 MP3 (256 kbps) from Pixabay's CDN
- **Content ID:** the Pixabay page marks the track "Content ID Registered"

## Where it plays

It plays in the host's app only, as background music under the party. It is never used in exported video. The app
routes it to the speakers on its own path, after the engine's record tap, so the Save trailer MP4 cannot contain it.
It never plays on the guest page (`?invite=1`). Any demo video made from the app's trailer export or from the
engine's record tap has no music in it. The point is that a Content ID claim cannot land on the video.

## What was changed

This is the first 62.61 s of the track: 20 bars at about 76.7 BPM, cut at the bar where the music comes back around.
The music after that bar is crossfaded into the first 0.35 s, so the file loops without a seam. It is
loudness-normalized to -23 LUFS integrated (-9.4 dBFS peak) and encoded as AAC-LC at 112 kbps, 44.1 kHz stereo.

# sfx/ (recorded sounds)

All from Pixabay under the Pixabay Content License (https://pixabay.com/service/license-summary/), downloaded
2026-11-11. None of the pages marks its file "Content ID registered". Each was trimmed and its level set offline with
ffmpeg; the loops have their tail crossfaded into their head so they repeat without a seam. They are part of the app
and are not offered for download on their own.

| File | Plays as | Pixabay title | Artist | Source | Changed |
|---|---|---|---|---|---|
| dj.m4a | the DJ at the speaker (app only, never in the trailer's record tap) | Restless Spirit (spooky Halloween EDM) | Melody Ayres-Griffiths | https://pixabay.com/music/video-games-restless-spirit-organ-halloween-spooky-phantom-dance-edm-171674/ | 48 s from 1:24 (32 bars at 160 BPM), 1.5 s crossfade, -23 LUFS, AAC 128 kbps |
| crickets.m4a | the night bed | Ambience Night Field Cricket 01 | Freesound community | https://pixabay.com/sound-effects/nature-ambience-night-field-cricket-01-7015/ | 56 s loop, 2 s crossfade, -23 LUFS |
| wind.m4a | the wind under it | Darkness Wind | SoundReality | https://pixabay.com/sound-effects/horror-darkness-wind-594962/ | 29 s loop, 2 s crossfade, -23 LUFS |
| party.m4a | the crowd | House Party, Inside Voices Talking | Freesound community | https://pixabay.com/sound-effects/people-house-party-inside-voices-talking-10-62063/ | 48 s loop, 2 s crossfade, -23 LUFS |
| drone.m4a | the trailer's drone | Drone Texture | SoundReality | https://pixabay.com/sound-effects/horror-drone-texture-619960/ | 34 s loop, 2 s crossfade, -23 LUFS |
| gasp.m4a | a guest's gasp | Gasp | Dvideoguy (Freesound) | https://pixabay.com/sound-effects/people-gasp-6253/ | trimmed, level set |
| cheer.m4a | games, the toast, the winner | Applause from a Small Crowd | miraclei | https://pixabay.com/sound-effects/people-11l-applause-from-a-smal-1749174327411-355761/ | first 5 s, faded out |
| clink.m4a | the toast's glasses | Glass Clink 7 | floraphonic | https://pixabay.com/sound-effects/film-special-effects-glass-clink-7-188132/ | trimmed |
| fanfare.m4a | the costume winner | Tada Fanfare | KoiRoylers | https://pixabay.com/sound-effects/film-special-effects-tada-fanfare-356032/ | trimmed |
| bell.m4a | last call | Bell Sound | Soumages | https://pixabay.com/sound-effects/film-special-effects-bell-sound-370341/ | trimmed, faded out |
| laugh.m4a | laughs in the crowd (short slices) | Small Group Laughing | richwise (Freesound) | https://pixabay.com/sound-effects/people-small-group-laughing-6192/ | trimmed |
| powercut.m4a | the blackout twists | Power Down | MSB099 (Freesound) | https://pixabay.com/sound-effects/film-special-effects-power-down-45784/ | trimmed |
| flicker.m4a | the flicker twist | Fluorescent Light | samwd (Freesound) | https://pixabay.com/sound-effects/film-special-effects-flourescent-light-29596/ | first 4 s, faded out |
| brew.m4a | the brew twist | Cauldron Boiling | Irhouen | https://pixabay.com/sound-effects/household-cauldron-boiling-173607/ | 5 s from 0:02, faded in and out |
| boom.m4a | the trailer's low hit on the date card | Cinematic Impact Boom 05 | Universfield | https://pixabay.com/sound-effects/film-special-effects-cinematic-impact-boom-05-352465/ | trimmed |

# sfx/buttons.m4a (the chrome's buttons)

- **Source:** Button Sounds by Josh W. Comeau, https://buttons.joshwcomeau.com, https://github.com/joshwcomeau/button-sounds
- **License:** MIT, reproduced below
- **Downloaded:** 2026-11-26, the lossless 48 kHz WAV files

Nine of the sounds, every recorded press and release of each: `hi75-soft` (buttons, the RSVP), `hi75-space` (Preview my
invite, the one-tap fix), `guitar-toggle-on` and `guitar-toggle-off` (switches and pills), `uhk-medium` (trays and
popovers), `camera-latch` (copy the invite link), `popper-dice` (roll a twist), `popper-empty` (remove) and `hi75-knob`
(an event dragged along the night). Each take was cut to 0.35 s with a 12 ms fade, each sound's loudest press set to the
same level, mixed to mono and packed into one sprite (AAC 80 kbps, 44.1 kHz) whose map is in `src/audio/buttons.ts`.

```
MIT License

Copyright (c) 2026-present Josh Comeau

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit
persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```
