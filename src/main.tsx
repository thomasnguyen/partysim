// The entry: loads the owner's house (dev draft, else Convex) and the saved night, then mounts App under the loader.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito'
import './index.css'
import App from './App.tsx'
import { bootLocalPlan } from './state/store'
import { loadSavedPlan } from './local/houseStorage'
import { restorePartyNight, startPartySync } from './state/partySync'
import { armBoot, bootLine } from './ui/boot'

/** how long the house waits for a saved night before it rises anyway; a late answer still lands when it comes */
const RESTORE_WAIT_MS = 2500
/** a first visit has no house of its own yet: the loader holds this long for the owner's, so the bundled sample never
 *  rises first and gets swapped out; past it (a dead backend) the sample rises and a late answer still replaces it */
const HOUSE_WAIT_MS = 6000

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
// the owner's local draft (dev server only), then the saved party (if any), load before the first frame so
// the arrival plays once; a saved party's house/night override the dev draft (restorePartyNight is a no-op otherwise).
// A slow backend delays the saved night, never the house: the mount goes ahead after RESTORE_WAIT_MS, once the house
// is known (a saved plan, or on a first visit the owner's answer, or HOUSE_WAIT_MS)
const house = bootLocalPlan()
const restore = house.then((booted) => restorePartyNight(booted))
const houseKnown = loadSavedPlan() ? undefined : Promise.race([house.then(() => undefined, () => undefined), sleep(HOUSE_WAIT_MS)])
void Promise.race([restore.catch(() => undefined), Promise.all([sleep(RESTORE_WAIT_MS), houseKnown])]).then(() => {
  startPartySync()
  bootLine('Warming the lamps')
  armBoot()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
