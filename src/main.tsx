// The entry: loads the owner's house (dev draft, else Convex) and the saved night, then mounts App under the loader.
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/nunito'
import './index.css'
import App from './App.tsx'
import { bootLocalPlan } from './state/store'
import { restorePartyNight, startPartySync } from './state/partySync'
import { armBoot, bootLine } from './ui/boot'

/** how long the house waits for a saved night before it rises anyway; a late answer still lands when it comes */
const RESTORE_WAIT_MS = 2500

// the owner's local draft (dev server only), then the saved party (if any), load before the first frame so
// the arrival plays once; a saved party's house/night override the dev draft (restorePartyNight is a no-op otherwise).
// A slow backend delays the saved night, never the house: the mount goes ahead after RESTORE_WAIT_MS.
const restore = bootLocalPlan().then((booted) => restorePartyNight(booted))
const wait = new Promise<void>((r) => setTimeout(r, RESTORE_WAIT_MS))
void Promise.race([restore.catch(() => undefined), wait]).then(() => {
  startPartySync()
  bootLine('Warming the lamps')
  armBoot()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
