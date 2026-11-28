# Third-party notices

PartySim's own code is under the [MIT License](LICENSE). The files below are not covered by that license. Each keeps
its own terms, listed here.

## Audio

All in [`src/assets/audio/`](src/assets/audio). [`src/assets/audio/LICENSE.md`](src/assets/audio/LICENSE.md) has every
file's title, artist, source page, download date and what was changed.

| Files | Source | License |
|---|---|---|
| `halloween-music.m4a` (the host app's background music) | "Halloween Music" by NastelBom, [Pixabay](https://pixabay.com/music/scary-childrens-tunes-halloween-halloween-music-617003/) | [Pixabay Content License](https://pixabay.com/service/license-summary/) |
| `sfx/*.m4a` except `buttons.m4a` (the DJ loop, crickets, wind, crowd, drone, gasp, cheer, clink, fanfare, bell, laugh, power cut, flicker, brew, boom) | Pixabay, one artist per file, listed in the audio license file | [Pixabay Content License](https://pixabay.com/service/license-summary/) |
| `sfx/buttons.m4a` (the buttons' press and release sounds) | [Button Sounds](https://github.com/joshwcomeau/button-sounds) by Josh W. Comeau | MIT, reproduced in [`src/assets/audio/LICENSE.md`](src/assets/audio/LICENSE.md) |

The Pixabay Content License lets the sounds be used in this app. It does not allow them to be sold or offered for
download on their own, so please do not reuse them outside PartySim without checking the license. The music plays in
the host's app only. It is never in an exported trailer and never on the guest page.

## Fonts

Installed from npm and bundled into the built app. They are not stored in this repository.

| Font | Package | License |
|---|---|---|
| Nunito | [`@fontsource-variable/nunito`](https://fontsource.org/fonts/nunito) | [SIL Open Font License 1.1](https://openfontlicense.org) |
| Fredoka (the wordmark) | [`@fontsource/fredoka`](https://fontsource.org/fonts/fredoka) | [SIL Open Font License 1.1](https://openfontlicense.org) |

## The impeccable design skill

[`.kiro/skills/impeccable/`](.kiro/skills/impeccable) is a copy of the [Impeccable](https://impeccable.style) design
skill, under the [Apache License 2.0](.kiro/skills/impeccable/LICENSE). Its [`NOTICE`](.kiro/skills/impeccable/NOTICE)
says what was changed: the skill paths in its docs point to `.kiro/skills`. `.agents/skills/impeccable` is a link to the
same folder.

## npm dependencies

React, three.js, React Three Fiber, drei, postprocessing, Convex, zustand, pdf.js and the other packages in
[`package.json`](package.json) are installed by `npm install` and keep their own licenses. None of their code is
copied into this repository.
