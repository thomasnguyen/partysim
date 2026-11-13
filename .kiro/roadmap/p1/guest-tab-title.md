# guest-tab-title: the browser tab on the guest page names the guest
- **Why:** a guest opens the link and the tab says only "PartySim" (`index.html` line 8, `<title>PartySim</title>`; nothing in `src/` sets `document.title`). On a phone the tab list, the history and a bookmark all read "PartySim", which says nothing about the party. With the guest's name it reads "Mabel, you're invited · PartySim".
- **Size:** S · **After:** none · **Overlaps lane:** `src/ui/Invite.tsx` is also edited by guest-poster (imports and the `GuestSections` line in `GuestCard`) and trailer-end-ask (imports, `GuestCard`'s observer effect and its RSVP row). This row adds one effect inside `GuestPage` only, below the door-shot effect; no other brief edits those lines. `index.html` (link-preview's file) is not touched.
- **Seen on 2026-11-12 (main 2087c35):** `/?invite=1&to=Mabel` at 390x844: `document.title` is "PartySim" before and after the door opens.
- **Read first:**
  - `src/ui/Invite.tsx`: `export function GuestPage() {` (about line 280); `const link = useMemo(() => readLink(), [])` (line 284; `link.to` is the `to` parameter, a string, `''` when there is none, at most 24 characters, `src/ui/inviteLink.ts`); the door-shot effect at lines 290-294:
    ```tsx
      // the camera holds the front door while this page is up (the host's own views never set it)
      useEffect(() => {
        useToy.getState().setDoorShot(true)
        return () => useToy.getState().setDoorShot(false)
      }, [])
    ```
    `useEffect` is already imported (line 7).
  - `index.html` (read only): line 8 `<title>PartySim</title>`.
- **Before you change code, shoot the before:** (the last `--eval` pins the tab title in a black strip at the top of the page, because a screenshot does not show the tab)
  `node scripts/shots.mjs --phone --url "/?invite=1&to=Mabel" --click guest-door --eval "new Promise((r) => setTimeout(r, 2500))" --press Escape --eval "new Promise((r) => setTimeout(r, 2500))" --eval "const p = document.createElement('p'); p.textContent = 'Tab title: ' + document.title; p.style.cssText = 'position:fixed;top:8px;left:8px;right:8px;z-index:99;margin:0;padding:8px 12px;border-radius:12px;background:#000;color:#fff;font:600 15px sans-serif'; document.body.append(p)" --note "The black strip shows the tab title" --only before`
- **Steps:**
1. `src/ui/Invite.tsx`. Find:
```tsx
  // the camera holds the front door while this page is up (the host's own views never set it)
  useEffect(() => {
    useToy.getState().setDoorShot(true)
    return () => useToy.getState().setDoorShot(false)
  }, [])
```
Replace with:
```tsx
  // the camera holds the front door while this page is up (the host's own views never set it)
  useEffect(() => {
    useToy.getState().setDoorShot(true)
    return () => useToy.getState().setDoorShot(false)
  }, [])

  // the tab names the guest, so the phone's tab list and a bookmark say whose invite it is; the host's title comes back on leave
  useEffect(() => {
    const was = document.title
    document.title = link.to ? `${link.to}, you're invited · PartySim` : "You're invited · PartySim"
    return () => {
      document.title = was
    }
  }, [link])
```
- **Check:** `npm run check` passes. Then shoot:
  1. `node scripts/shots.mjs` (re-shoots the saved before and after). Open `docs/local/evidence/guest-tab-title/compare.png`:
     - before: the black strip reads "Tab title: PartySim".
     - after: the black strip reads "Tab title: Mabel, you're invited · PartySim".
     - unchanged: everything under the strip (name, date, card, RSVP row).
  2. Nameless and behind the door: `node scripts/shots.mjs --tag door --phone --url "/?invite=1" --eval "const p = document.createElement('p'); p.textContent = 'Tab title: ' + document.title; p.style.cssText = 'position:fixed;top:8px;left:8px;right:8px;z-index:99;margin:0;padding:8px 12px;border-radius:12px;background:#000;color:#fff;font:600 15px sans-serif'; document.body.append(p)"`. In `compare-door.png`, after side: the strip reads "Tab title: You're invited · PartySim" while the closed door still shows.
  3. The host is untouched: `node scripts/shots.mjs --tag host --url "/?stage=invite" --same --eval "const p = document.createElement('p'); p.textContent = 'Tab title: ' + document.title; p.style.cssText = 'position:fixed;top:8px;left:8px;right:8px;z-index:99;margin:0;padding:8px 12px;border-radius:12px;background:#000;color:#fff;font:600 15px sans-serif'; document.body.append(p)"`. In `compare-host.png` both sides read "Tab title: PartySim".
- **Watch out:**
  - `link` is memoised once (`useMemo(..., [])`), so the effect runs once per page. Keep `[link]` as the dependency list; `react-hooks/exhaustive-deps` wants it.
  - Use `link.to` exactly as the link gives it (the page already shows it as given, upper-cased by CSS). Do not capitalise it, and do not use `firstOf`.
  - `document.title` takes plain text; no escaping is needed and none should be added.
  - The apostrophe is the straight `'` like the kicker's "You're invited"; the separator is ` · ` (space, middle dot, space) like the kicker.
- **Do not touch:** `index.html` (its `<title>` is the host's and link-preview's), `GuestCard`, `src/ui/inviteLink.ts`, the door-shot effect itself.
- **Stop and set the row to `blocked` if:** the Find block in step 1 does not match exactly once (`grep -cF "the camera holds the front door while this page is up" src/ui/Invite.tsx` is not 1), or `const link = useMemo(() => readLink(), [])` is no longer in `GuestPage`.
- **Done when:** at 390x844 `/?invite=1&to=Mabel` has the tab title "Mabel, you're invited · PartySim", `/?invite=1` has "You're invited · PartySim", and `/?stage=invite` still has "PartySim".
- **Report:** row id `guest-tab-title`; lane `lane/guest-tab-title`; commit hash; evidence `docs/local/evidence/guest-tab-title/` (compare.png, compare-door.png, compare-host.png); not verified: how iOS Safari and Android Chrome show the title in their tab switchers, and what a link unfurl shows (that reads `index.html`, not this title).
