# Kiro Crew pull requests

Every pull request the Kiro Crew opened on this repository, exported from GitHub with its body: who opened, built and
reviewed it, the Grim Reaper's review per acceptance line, and its before and after pictures (hosted in the repository
at the branch's commit). The Ferryman job opened each one. "closed" means it landed on `main` as a named commit rather
than through GitHub's merge button.

The last column traces each pull request to its commits on `main` (for a merged one, the branch commits the merge brought in; for a closed one, the commit its closing comment names). 54 commits on `main` trace back to a Crew pull request this way; 31 of them come from pull requests that name Frankenstein (Kiro) as the builder, and the rest from pull requests that name no builder. Most were committed without a `Co-authored-by` trailer, so the commit messages alone undercount the Crew; this table is the record.

| PR | Opened | What changed | Built by | Review | On GitHub | Its commits on `main` |
|---|---|---|---|---|---|---|
| [#1](pr-01.md) | 2026-11-11 | Music: a movable speaker, a dance floor and a second drinks table | not named in the PR | PASS | closed | already on main |
| [#2](pr-02.md) | 2026-11-11 | Plan ink becomes the house: walls rise out of the plan's lines | not named in the PR | PASS | closed | already on main |
| [#3](pr-03.md) | 2026-11-11 | Your RSVP walks into the house: a figure walks up the path on the host's screen | not named in the PR | PASS | closed | already on main |
| [#4](pr-04.md) | 2026-11-11 | Guest card and Pulse footers follow the hosted backend | Frankenstein | PASS | merged | `f4ce12d`, `abf8f6a` |
| [#5](pr-05.md) | 2026-11-11 | Timeline: Space plays/pauses, arrow keys scrub 10 min, Home restarts | not named in the PR | PASS | merged | `3b99036` |
| [#6](pr-06.md) | 2026-11-11 | A second drinks table really shortens the wait | Frankenstein | PASS | merged | not traced |
| [#7](pr-07.md) | 2026-11-11 | Events tray: foot fades over 28px instead of hard edge | Frankenstein | PASS | merged | not traced |
| [#8](pr-08.md) | 2026-11-11 | guest-list-paste: parse commas, semicolons, and leading bullets in guest lists | Frankenstein | PASS | merged | not traced |
| [#9](pr-09.md) | 2026-11-11 | Invite countdown: the guest kicker counts the nights | Frankenstein | PASS | merged | not traced |
| [#11](pr-11.md) | 2026-11-11 | Shop sheet: add "Copy list" button | Frankenstein | PASS | merged | not traced |
| [#12](pr-12.md) | 2026-11-11 | Decor tray: Undo link after dropping a toy | Frankenstein | PASS | merged | not traced |
| [#13](pr-13.md) | 2026-11-11 | night-speed: a 1x / 4x / 8x chip beside Play | Frankenstein | PASS | merged | `ef63810` |
| [#14](pr-14.md) | 2026-11-11 | Guests can change their poll vote by tapping another bar | Frankenstein | PASS | merged | `92bde4d` |
| [#15](pr-15.md) | 2026-11-11 | Pulse: show who hasn't answered and copy a nudge with their link | Frankenstein | PASS | merged | `5156395` |
| [#16](pr-16.md) | 2026-11-11 | Spell the name PartySim wherever it is read: title, boot and HUD wordmarks, invite and setup captions, docs | not named in the PR | PASS | merged | `6e51ec9` |
| [#17](pr-17.md) | 2026-11-11 | Mark invite-title-cards task 5 as verified | Frankenstein | PASS | merged | `261457a` |
| [#18](pr-18.md) | 2026-11-11 | Copy buttons admit when the clipboard fails | Frankenstein | PASS | merged | `a0f6e18` |
| [#19](pr-19.md) | 2026-11-11 | Add "Add to calendar" pill to guest card | Frankenstein | PASS | merged | `c4d34c0` |
| [#20](pr-20.md) | 2026-11-11 | Stage 3: Where field with Map link on guest page | Frankenstein | PASS | merged | `56538b6` |
| [#21](pr-21.md) | 2026-11-11 | Each look card shows budget fit caption | Frankenstein | PASS | merged | `b5760f4` |
| [#22](pr-22.md) | 2026-11-11 | Night recap: glass strip over the timeline when the night is over | Frankenstein | PASS | merged | `2245b6d` |
| [#23](pr-23.md) | 2026-11-13 | Link previews show the house at night with the PartySim line | Frankenstein | PASS | merged | `4ee0add` |
| [#24](pr-24.md) | 2026-11-13 | Ship the scene textures and toy icons as WebP | Frankenstein | PASS | merged | `9130cb9` |
| [#25](pr-25.md) | 2026-11-13 | The party feed goes quiet: two small posts at a calmer pace, one dusty paper, a soft arrival | not named in the PR | PASS | closed | already on main |
| [#26](pr-26.md) | 2026-11-13 | Event title: a cleared name falls back to the preset's name | Frankenstein | PASS | closed | `7e9e9d9` |
| [#27](pr-27.md) | 2026-11-13 | Replay of a second food table counts plates served | Frankenstein | PASS | closed | `db9d86c` |
| [#28](pr-28.md) | 2026-11-13 | Guest page: a "Save the poster" pill keeps the poster for the guest | Frankenstein | PASS | closed | `26e4a06` |
| [#29](pr-29.md) | 2026-11-13 | Roadmap: guest-tab-title to in review | Frankenstein | PASS | closed | `7af29e1` |
| [#30](pr-30.md) | 2026-11-13 | The host can ask for their own potluck dishes | Frankenstein | PASS | closed | `8d30c84` |
| [#31](pr-31.md) | 2026-11-13 | Stage 3 can copy a ready-to-send invite message and one link per guest | Frankenstein | PASS | closed | `f366754` |
| [#32](pr-32.md) | 2026-11-13 | Mark invite-stepper-clear in review in the P1 roadmap | Frankenstein | PASS | closed | `d73276e` |
| [#33](pr-33.md) | 2026-11-13 | Hide place tags under the open Looks tray instead of clipping them | Frankenstein | PASS | closed | `96a5520` |
| [#34](pr-34.md) | 2026-11-13 | The night recap's heading now shows the Vibe pill's two words | Frankenstein | PASS | closed | `4f43c8a` |
| [#35](pr-35.md) | 2026-11-13 | Mark no-local-404 in review | Frankenstein | PASS | closed | `da70993` |
| [#36](pr-36.md) | 2026-11-13 | The run of show gets a Before the doors checklist: this week, the day before, the last hour, built from the plan, with ticks kept on this device | Frankenstein | PASS | closed | `1aec3bd` |
| [#37](pr-37.md) | 2026-11-13 | Run of show: a Print button prints just the sheet | Frankenstein | PASS | closed | `4e98394` |
| [#38](pr-38.md) | 2026-11-13 | The printed setup sheet fits on one US Letter page | Frankenstein | PASS | closed | `bbe2c69` |
| [#39](pr-39.md) | 2026-11-13 | feat(shop): add "Have it" ticks to mark owned items | Frankenstein | PASS | closed | `00a3f9d` |
| [#40](pr-40.md) | 2026-11-13 | feed-after-seek: clear old posts after forward timeline jumps | not named in the PR | PASS | closed | `55751e4` |
| [#41](pr-41.md) | 2026-11-13 | Fix p2 row 34 leading pipe delimiter | not named in the PR | PASS | closed | `1d4f71e` |
| [#42](pr-42.md) | 2026-11-13 | guest-card-feed: in review | not named in the PR | PASS | closed | `d84350e` |
| [#43](pr-43.md) | 2026-11-13 | Mark jack-focus-back as in review | not named in the PR | PASS | closed | `09e11a6` |
| [#44](pr-44.md) | 2026-11-13 | Jack's log fades at bottom while more content below | not named in the PR | PASS | closed | `9deb6ba` |
| [#45](pr-45.md) | 2026-11-13 | p1: move jack-reply-top to in review | not named in the PR | PASS | closed | `8b3372e` |
| [#46](pr-46.md) | 2026-11-13 | Mark jack-starters-row in review in roadmap | not named in the PR | PASS | closed | `7a7da21` |
| [#47](pr-47.md) | 2026-11-13 | Hide party feed when a place panel is open | not named in the PR | PASS | closed | `0e6ba96` |
| [#48](pr-48.md) | 2026-11-13 | Add Vibe readout guard to rail tray Escape handler | not named in the PR | PASS | closed | `9b475ea` |
| [#49](pr-49.md) | 2026-11-13 | room-phrase: update P1 index row to in review, revert heading addition | not named in the PR | PASS | closed | `e58d19a` |
| [#50](pr-50.md) | 2026-11-13 | Living room tag held above timeline and house card during event close-up | not named in the PR | PASS | closed | `66d5f76` |
| [#51](pr-51.md) | 2026-11-13 | Mark vibe-escape as in review | not named in the PR | PASS | closed | `967997e` |
| [#52](pr-52.md) | 2026-11-13 | Flow names a long drinks line and offers a second drinks table | Frankenstein | PASS | merged | not traced |
| [#53](pr-53.md) | 2026-11-13 | Jack says the plain sum when no look fits the money left | Frankenstein | PASS | merged | not traced |
| [#54](pr-54.md) | 2026-11-14 | The host can ask the guests a poll | Frankenstein | PASS | merged | not traced |
| [#55](pr-55.md) | 2026-11-14 | arrange-core checkpoint: build, lint and knip pass | not named in the PR | PASS | merged | `41507a6`, `0710b27`, `9c94d6c`, `a685357`, `5a9c6f7`, `a7036d8`, `0f60124` |
| [#56](pr-56.md) | 2026-11-14 | Cue pins on the timeline and the house's scare dials | not named in the PR | PASS | merged | `41507a6`, `9c37d98`, `ec37a09` |
| [#57](pr-57.md) | 2026-11-14 | Vibe pill: a score of 80 or more says Buzzing, not a gripe | Frankenstein | PASS | closed | `d232368` |
| [#58](pr-58.md) | 2026-11-14 | Moving the food out now reads plates served, not guests stuck where the table stood | Frankenstein | PASS | closed | `c5299cc` |
| [#59](pr-59.md) | 2026-11-14 | Mabel wears one costume on her own invite | Frankenstein | PASS | closed | `26a8e5b` |
| [#60](pr-60.md) | 2026-11-14 | Stage 1 and 3: Tab reaches the stepper and the top-right button first | Frankenstein | PASS | closed | `8a43622` |
