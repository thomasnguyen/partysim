// The first visit's one hint: a tag over the plan thumb saying the house on stage is a sample, and where to make it yours.
import { useEffect, useState } from 'react'
import { useToy } from '../state/store'
import { partyDb } from '../party/db'
import { Arrow } from './icons'
import { DUR_HERO } from './motion'
import './firstvisit.css'

const PREF = 'sample-hint-seen'
/** the hint waits for the chrome to settle and the house to be up before it speaks */
const SHOW_AFTER_MS = DUR_HERO * 2

/**
 * Shown once per device, on the night stage, while a bundled sample is the house. Tapping it opens stage 1 (where the
 * house is chosen); leaving the stage, importing a plan or tapping it marks the hint seen for good.
 */
export function FirstVisit() {
  const [seen, setSeen] = useState(() => partyDb.pref(PREF) === '1')
  const [up, setUp] = useState(false)
  const sample = useToy((s) => s.layout.source !== 'imported')
  const stage = useToy((s) => s.stage)
  const phase = useToy((s) => s.phase)
  const setStage = useToy((s) => s.setStage)

  useEffect(() => {
    if (phase !== 'live' || seen) return
    const t = window.setTimeout(() => setUp(true), SHOW_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [phase, seen])

  // the hint has done its job once the host has been to another stage or has a house of their own
  useEffect(() => {
    if (seen || !up) return
    if (stage !== 'plan' || !sample) {
      partyDb.setPref(PREF, '1')
      setSeen(true)
    }
  }, [stage, sample, up, seen])

  if (seen || !up || !sample || stage !== 'plan') return null
  const go = () => {
    partyDb.setPref(PREF, '1')
    setSeen(true)
    setStage('setup')
  }
  return (
    <button className="firstvisit" onClick={go} data-testid="first-visit-hint">
      <span className="firstvisit__eyebrow">A sample house</span>
      <span className="firstvisit__line">
        Make it yours <Arrow />
      </span>
    </button>
  )
}
