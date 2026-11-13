# stage-tab-order: Tab reaches the stepper and the stage's button before the stage's page
- **Why:** on stages 1 and 3 the stage's own screen comes first in the page, so Tab walks through it before the stepper and the top-right buttons. On stage 3 the first Tab after the wordmark lands inside the phone preview ("Watch the trailer", Going, Maybe...), and "Copy invite link", the one thing the stage is for, is about 45 presses away, after the stepper. Stage 1 has the same order ("Next: plan the night" comes after every sheet control). Stage 2 already goes wordmark, stepper, rail, top right.
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Hud.tsx` (rail-escape adds imports after line 3 and an effect under the Escape handler; place-panel-gap edits one comment near `<PartyFeed />`; all are separate hunks); `src/ui/Stages.tsx` (copy-says-truth, in review, edits the inside of `StageCta`; this brief only drops its `export`)
- **Seen on 2026-11-12 (main 2087c35):** the Tab order on `/?stage=invite` is `wordmark`, `guest-trailer`, `guest-calendar`, `rsvp-going`, `rsvp-maybe`, `rsvp-cant`, `who-toggle`, the five `jump-*` tabs, the potluck, polls, contest and wall controls, `invite-for-anyone`, `invite-where`, `contest-crown`, `pulse-see-all`, then `stage-setup`, `stage-plan`, `stage-invite`, and only then the top-right buttons. With this change applied it is `wordmark`, `stage-setup`, `stage-plan`, `stage-invite`, `sound-toggle`, `setup-sheet-open`, `save-poster`, `invite-copy`, `guest-trailer`, ... and on `/?stage=setup` `wordmark`, the three steps, `sound-toggle`, `setup-next`, `setup-fix-plan`, ...
- **Read first:**
  - `src/ui/Hud.tsx` line 28: `import { Stages, StageCta } from './Stages'`; lines 99-110, where stages 1 and 3 render their top-right buttons after `<Stages />`:
    ```tsx
            {!editing && <Stages />}
            {editing ? (
              <Suspense fallback={null}>
                <Editor />
              </Suspense>
            ) : stage !== 'plan' ? (
              // stages 1 and 3 keep only the wordmark and the stepper; the stage brings its own screen and CTA
              <div className="topright" style={cssVars({ '--i': 5 })}>
                <SoundToggle />
                <StageCta />
              </div>
            ) : (
    ```
    `SoundToggle` and `cssVars` stay imported in `Hud.tsx`: stage 2's own `topright` (about line 119) still uses both.
  - `src/ui/Stages.tsx` line 12: `import { PosterButton } from './PosterButton'`; lines 69-101, the `return` of `Stages()`: the stage screens (`{stage === 'setup' && <Setup />}`, `{stage === 'invite' && <InviteStage />}`, lines 71-72) come before `<nav className="stepper" ...>` (line 73), which ends at `</nav>` (line 99); line 171: `export function StageCta() {`, used only by `Hud.tsx`.
  - Why nothing moves on screen: `.stepper` (`src/ui/stages.css` line 8), `.topright` (`src/index.css` line 199) and `.stage-screen` (`src/ui/stages.css`, `position: absolute; inset: 0; z-index: 1`) are all absolutely placed with explicit z-indexes, and no CSS rule uses a sibling selector (`~` or `+`) on any of them, so only the DOM order (the Tab order) changes. `.hud:not([data-stage='plan']) .topright { z-index: 3; }` still applies, because `Stages` renders inside the `.hud` div.
- **Before you change code, shoot the before:** `node scripts/shots.mjs --url "/?stage=invite" --press Tab --press Tab --press Tab --press Tab --press Tab --press Tab --press Tab --press Tab --focus invite-copy --note "eight Tabs land on Copy invite link" --only before`
- **Steps:**
1. `src/ui/Stages.tsx`. Find:
```tsx
import { PosterButton } from './PosterButton'
```
Replace with:
```tsx
import { PosterButton } from './PosterButton'
import { SoundToggle } from './SoundToggle'
```
2. `src/ui/Stages.tsx`. Find:
```tsx
    <>
      {stage === 'setup' && <Setup />}
      {stage === 'invite' && <InviteStage />}
      <nav className="stepper" aria-label="Stages" data-testid="stage-stepper" ref={nav} style={cssVars({ '--i': 1 })}>
```
Replace with:
```tsx
    <>
      <nav className="stepper" aria-label="Stages" data-testid="stage-stepper" ref={nav} style={cssVars({ '--i': 1 })}>
```
3. `src/ui/Stages.tsx`. Find:
```tsx
        })}
      </nav>
    </>
  )
}
```
Replace with:
```tsx
        })}
      </nav>
      {/* stages 1 and 3: the stepper, the top-right buttons, then the stage's own screen, so Tab reaches the CTA before the
          sheet's or the phone's controls. Every piece is absolutely placed, so the order moves nothing on screen */}
      {stage !== 'plan' && (
        <div className="topright" style={cssVars({ '--i': 5 })}>
          <SoundToggle />
          <StageCta />
        </div>
      )}
      {stage === 'setup' && <Setup />}
      {stage === 'invite' && <InviteStage />}
    </>
  )
}
```
4. `src/ui/Stages.tsx`. Find:
```tsx
export function StageCta() {
```
Replace with:
```tsx
function StageCta() {
```
5. `src/ui/Hud.tsx`. Find:
```tsx
import { Stages, StageCta } from './Stages'
```
Replace with:
```tsx
import { Stages } from './Stages'
```
6. `src/ui/Hud.tsx`. Find:
```tsx
        ) : stage !== 'plan' ? (
          // stages 1 and 3 keep only the wordmark and the stepper; the stage brings its own screen and CTA
          <div className="topright" style={cssVars({ '--i': 5 })}>
            <SoundToggle />
            <StageCta />
          </div>
        ) : (
```
Replace with:
```tsx
        ) : stage !== 'plan' ? (
          // stages 1 and 3 keep only the wordmark and Stages, which brings the stepper, the top-right buttons and the screen
          null
        ) : (
```
7. `docs/FEATURES.md`. Find:
```md
- **Code:** `ui/Stages.tsx` (`STAGES`, `StageCta`, sets `haunt` 0.12 on stage 1),
```
Replace with:
```md
- **Code:** `ui/Stages.tsx` (`STAGES`, `StageCta` and the top-right buttons of stages 1 and 3, before the stage's screen in Tab order, sets `haunt` 0.12 on stage 1),
```
- **Check:** `npm run check` passes and `npm run unused` reports nothing new (step 4 is what keeps knip quiet: `StageCta` is no longer imported anywhere else). Then `node scripts/shots.mjs` (re-shoots the saved before and after), then two more, one at a time:
  - `node scripts/shots.mjs --tag setup --url "/?stage=setup" --press Tab --press Tab --press Tab --press Tab --press Tab --press Tab --focus setup-next --note "six Tabs land on Next: plan the night"`
  - `node scripts/shots.mjs --tag still --url "/?stage=invite" --same --note "stage 3 looks the same with no key pressed"`

  Open `docs/local/evidence/stage-tab-order/compare.png` and check:
  - after, close-up: a gold focus ring round the orange "Copy invite link" button. Before: no ring there (focus is inside the phone, on one of its buttons).
  - unchanged: the stepper, the sound button, "Setup sheet", "Save poster", the Pulse card, the phone and the For / Where column sit where they were.
  - In `compare-setup.png`, after side: a gold focus ring round "Next: plan the night"; the plan, photos and night cards sit where they were.
  - In `compare-still.png`: before and after look the same (the 3D house behind will differ a little; the chrome must not).
- **Watch out:**
  - Step 2's first line (`    <>`) appears four times in `Stages.tsx`; the whole four-line Find appears once. Check it with `grep -n "{stage === 'setup' && <Setup />}" src/ui/Stages.tsx` (one line, line 71) before replacing.
  - Step 7's Find is the start of one long line (about line 57); replace only that part. Check it with `grep -c "StageCta., sets .haunt. 0.12 on stage 1" docs/FEATURES.md` (prints 1; the dots stand for the backticks).
  - Keep the order in step 3 exactly: `</nav>`, then the `topright` div, then the two screens.
  - Do not add `tabIndex` anywhere and do not make the phone preview `inert`: the preview stays usable by keyboard, it just comes after the stage's buttons.
  - The settle-in animation keys off `.topright > *` and `--i: 5` (`src/index.css` lines 164-176); both are kept, so the buttons still settle in once.
  - Eight Tabs reach `invite-copy` because Save poster is enabled once the poster has rendered (the shot waits 8 s). If the after shows the ring on "Save poster" instead, re-shoot once.
  - Run one `shots.mjs` at a time. In zsh, type each `--press` and its value as separate words; never put `--press Tab` in one variable (zsh does not split it, and the steps are silently dropped).
- **Do not touch:** the stepper markup and `useStepperGlide` in `src/ui/Stages.tsx`, the inside of `StageCta` (copy-says-truth owns its labels), stage 2's `topright` in `src/ui/Hud.tsx`, `src/ui/Invite.tsx`, `src/ui/Setup.tsx`, any CSS file.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; `StageCta` is imported by a file other than `src/ui/Hud.tsx` (`grep -rn "StageCta" src` before step 4); or the still shot shows any button or card in a new place.
- **Done when:** on `/?stage=invite` eight Tabs from a fresh load put the focus ring on `invite-copy`, on `/?stage=setup` six Tabs put it on `setup-next`, and neither stage looks different with no key pressed.
- **Report:** row id `stage-tab-order`; lane `lane/stage-tab-order`; commit hash; evidence `docs/local/evidence/stage-tab-order/` (compare.png, compare-setup.png, compare-still.png); not verified: a screen reader's reading order, and the phone (390x844) Tab order, where the same order now applies.
