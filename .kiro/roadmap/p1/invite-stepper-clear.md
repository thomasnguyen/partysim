# invite-stepper-clear: the sound button stops covering "6 going" in stage 3's stepper
- **Why:** at 1440x900 on stage 3 the top-right cluster (sound, Setup sheet, Save poster, Copy invite link) is wider than on stage 2, and the round sound button sits on the end of the active stepper pill: it reads "The invite · 6 goi" with the rest under the button. It is the first thing in the top row of the screen the demo ends on.
- **Size:** S · **After:** none · **Overlaps lane:** none (`src/ui/stages.css` is in no queued brief)
- **Seen on 2026-11-12 (main 2087c35):** at 1440x900 `/?stage=invite` measures `.stepper` 532-908 px and `.sound` 879-923 px: 29 px of overlap. At 1439 px and below the existing rule (line 80) already folds the steps you are not on to their number, so the overlap starts exactly at 1440. At 1600 px the stepper ends at 988 and the sound button starts at 1037, so 1599 is a safe upper bound. Stages 1 and 2 do not overlap (stage 2: stepper ends 853, sound starts 1003).
- **Read first:**
  - `src/ui/stages.css` lines 80-84, the fold this brief reuses for stage 3 only:
    ```css
    @media (min-width: 721px) and (max-width: 1439px) {
      .stepper__pill:not(.on) { width: 36px; padding: 0; justify-content: center; }
      .stepper__pill:not(.on) .stepper__name { display: none; }
      .stepper__pill:not(.on) b { background: none; box-shadow: inset 0 0 0 1.5px rgba(255, 227, 207, .26); }
    }
    ```
  - `src/ui/stages.css` lines 85-87, the rule the new block goes in front of:
    ```css
    @media (min-width: 721px) and (max-width: 1100px) {
      .stepper__phase { display: none; }
    }
    ```
  - `src/ui/Hud.tsx` line 93 (read only): the HUD root is `<div className={\`hud...\`} data-stage={stage} ...>`, and line 99 `{!editing && <Stages />}` renders the stepper inside it, so `.hud[data-stage='invite'] .stepper__pill` reaches the pills only on stage 3.
  - `src/ui/Stages.tsx` (read only): the `useStepperGlide` hook (about line 135) already glides a pill from its old width when it changes, so going from stage 2 to stage 3 animates the fold with no new code.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --focus stage-stepper --note "the sound button no longer covers 6 going" --only before`
- **Steps:**
1. `src/ui/stages.css`. Find:
```css
@media (min-width: 721px) and (max-width: 1100px) {
  .stepper__phase { display: none; }
}
```
Replace with:
```css
/* stage 3's top-right cluster is wider (sound, Setup sheet, Save poster, Copy invite link): from 1440 to 1599 px its
   stepper folds the steps you are not on to their number too, so "The invite · 6 going" stays clear of the sound button */
@media (min-width: 1440px) and (max-width: 1599px) {
  .hud[data-stage='invite'] .stepper__pill:not(.on) { width: 36px; padding: 0; justify-content: center; }
  .hud[data-stage='invite'] .stepper__pill:not(.on) .stepper__name { display: none; }
  .hud[data-stage='invite'] .stepper__pill:not(.on) b { background: none; box-shadow: inset 0 0 0 1.5px rgba(255, 227, 207, .26); }
}
@media (min-width: 721px) and (max-width: 1100px) {
  .stepper__phase { display: none; }
}
```
- **Check:** `npm run check` passes. Then `node scripts/shots.mjs` (re-shoots the saved before and after), then the stage 2 shot: `node scripts/shots.mjs --tag plan --url "/?stage=plan" --focus stage-stepper --same --note "stage 2's stepper keeps its names"`. Open `docs/local/evidence/invite-stepper-clear/compare.png` and check:
  - after, close-up: the active pill reads "3 The invite · 6 going" in full, with its orange edge whole, and a gap of dark background between it and the round sound button.
  - after: the two other steps are round "1" and "2" discs with a thin ring, no "House" or "Night" words.
  - unchanged: the sound button, "Setup sheet", "Save poster" and the orange "Copy invite link" sit where they were; the Pulse card, the phone and the For / Where column do not move.
  - In `compare-plan.png`: stage 2's stepper still reads "1 House", "2 The night · 8:0x pm · sunset" with the sun, "3 Invite", on both sides.
- **Watch out:**
  - The number of guests going comes from the seeded party record (6 on a fresh local party). Any number is fine; the point is that the whole status shows.
  - The new block starts at `min-width: 1440px` on purpose: below 1440 the existing rule at line 80 already folds every stage, so do not widen or edit that rule.
  - Run one `shots.mjs` at a time. In zsh, type each `--press`/`--click` and its value as separate words; never put `--press Tab` in one variable.
  - No new colour, no new motion: the ring value is copied from line 83.
- **Do not touch:** `src/ui/Stages.tsx`, `src/ui/Hud.tsx`, `src/index.css` (`.topright`), `src/ui/sound.css`, `src/ui/invite.css`, the existing media blocks in `src/ui/stages.css`.
- **Stop and set the row to `blocked` if:** the Find in step 1 is not in `src/ui/stages.css` exactly once (`grep -cF "@media (min-width: 721px) and (max-width: 1100px) {" src/ui/stages.css` must print 1); `data-stage={stage}` is no longer on the `.hud` div in `src/ui/Hud.tsx`; or the after shot still shows the sound button over the stepper (then the cluster grew, and the bound needs measuring again).
- **Done when:** at 1440x900 on `/?stage=invite` the `stage-stepper` reads "The invite · 6 going" whole, clear of `sound-toggle`, and stage 2's stepper is unchanged.
- **Report:** row id `invite-stepper-clear`; lane `lane/invite-stepper-clear`; commit hash; evidence `docs/local/evidence/invite-stepper-clear/` (compare.png, compare-plan.png); not verified: widths between 1440 and 1599 other than 1440 and 1500, and "Link copied" or the failed copy label (both are no wider than "Copy invite link").
