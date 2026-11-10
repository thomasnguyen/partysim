// "Save poster" in stage 3: the addressee's one-sheet, composed from the live night still and downloaded as a PNG.
import { useState } from 'react'
import { useToy } from '../state/store'
import { addresseeOf, useInvite } from './inviteLink'
import { formatClock } from '../sim/clock'
import { tonightOf } from '../sim/runOfShow'
import { dateLine } from '../trailer/timeline'
import { composePoster, posterFileName, posterFonts, type PosterCredit } from '../trailer/poster'
import { Download } from '../editor/glyphs'

type Saved = 'idle' | 'saving' | 'saved' | 'no-scene' | 'failed'
const LABEL: Record<Saved, string> = {
  idle: 'Save poster',
  saving: 'Saving…',
  saved: 'Saved',
  'no-scene': 'No scene to save',
  failed: 'Could not save',
}

/** the night still at its full drawing-buffer size, composed and downloaded; resolves with what happened */
const savePoster = async (): Promise<Exclude<Saved, 'idle' | 'saving'>> => {
  const still = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!still || !still.width) return 'no-scene'
  const { party } = useToy.getState()
  const name = addresseeOf(useInvite.getState().to, party.guestNames)
  const credits: PosterCredit[] = tonightOf(party.events).map((e) => ({
    time: formatClock(party.startMin + e.at, { minutes: 'nonzero' }),
    label: e.label.trim(),
  }))
  await posterFonts()
  const sheet = composePoster({ still, name, dateText: dateLine(party.date, party.startMin), credits })
  const blob = await new Promise<Blob | null>((ok) => sheet.toBlob(ok, 'image/png'))
  if (!blob) return 'failed'
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = posterFileName(name)
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
  return 'saved'
}

export function PosterButton() {
  const [state, setState] = useState<Saved>('idle')
  const press = () => {
    setState('saving')
    void savePoster().then((r) => {
      setState(r)
      window.setTimeout(() => setState('idle'), 2600)
    })
  }
  return (
    <button className="trailer-export poster-save" onClick={press} disabled={state === 'saving'} data-testid="save-poster">
      <Download /> {LABEL[state]}
    </button>
  )
}
