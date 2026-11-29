// The entry: loads the default house (a dev plan, else the bundled Juniper House) and the saved night, then mounts App under the loader.
// The entry is kept small on purpose: the house query leaves the moment this runs, while the app (three, the scene,
// react-dom) downloads beside it as its own chunk; a slow phone no longer waits for the whole script to ask for its house.
import { StrictMode } from 'react'
import '@fontsource-variable/nunito'
import '@fontsource/fredoka/600.css'
import './index.css'
import { bootLocalPlan } from './state/store'
import { loadSavedPlan } from './local/houseStorage'
import { restorePartyNight, startPartySync } from './state/partySync'
import { armBoot, bootLine } from './ui/boot'
import { isGuestBoot } from './ui/inviteLink'
import { isSheetBoot } from './ui/sheetOpen'

/** how long the house waits for a saved night before it rises anyway; a late answer still lands when it comes */
const RESTORE_WAIT_MS = 2500
/** a first visit has no house of its own yet: the loader holds this long for the default plan, so a fallback sample never
 *  rises first and gets swapped out; past it (a dead backend) the sample rises and a late answer still replaces it */
const HOUSE_WAIT_MS = 6000

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
// asked for now, beside the house: on a slow network the download of the app is most of the wait
// and the page on top: a guest's phone gets the invite page, a host the HUD, never both
const page = isGuestBoot()
  ? import('./ui/Invite').then((m) => m.GuestPage)
  : isSheetBoot()
    ? import('./ui/SetupSheet').then((m) => m.SheetPage)
    : import('./ui/Hud').then((m) => m.Hud)
const app = Promise.all([import('react-dom/client'), import('./App.tsx'), page])
// the default plan (a dev server's local plan, else the bundled one), then the saved party (if any), load before the first frame so
// the arrival plays once; a saved party's house/night override the dev draft (restorePartyNight is a no-op otherwise).
// A slow backend delays the saved night, never the house: the mount goes ahead after RESTORE_WAIT_MS, once the house
// is known (a saved plan, or on a first visit the default plan, or HOUSE_WAIT_MS)
const house = bootLocalPlan()
const restore = house.then((booted) => restorePartyNight(booted))
const houseKnown = loadSavedPlan() ? undefined : Promise.race([house.then(() => undefined, () => undefined), sleep(HOUSE_WAIT_MS)])
const ready = Promise.race([restore.catch(() => undefined), Promise.all([sleep(RESTORE_WAIT_MS), houseKnown])])
void Promise.all([app, ready]).then(([[{ createRoot }, { default: App }, Page]]) => {
  startPartySync()
  bootLine('Lighting the candles')
  armBoot()
  // what the first frame left out comes down once the house is up, so nothing is late when it is opened
  if (!isGuestBoot()) addEventListener('hauntplan:scene-ready', () => void import('./editor/Editor').catch(() => undefined), { once: true })
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App Page={Page} />
    </StrictMode>,
  )
})
