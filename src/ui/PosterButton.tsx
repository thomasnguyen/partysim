// "Save poster" in stage 3: the addressee's one-sheet, composed from the live night still and downloaded as a PNG.
import { useState } from 'react'
import { useToy } from '../state/store'
import { addresseeOf, useInvite } from './inviteLink'
import { formatClock } from '../sim/clock'
import { tonightOf } from '../sim/runOfShow'
import { dateLine } from '../trailer/timeline'
import { composePoster, posterFileName, posterFonts, type PosterCredit } from '../trailer/poster'
import { Download } from '../editor/glyphs'
import { PHONE, matches } from './media'

type Saved = 'idle' | 'saving' | 'saved' | 'no-scene' | 'failed'
const LABEL: Record<Saved, string> = {
  idle: 'Save poster',
  saving: 'Saving…',
  saved: 'Saved',
  'no-scene': 'No scene to save',
  failed: 'Could not save',
}

/**
 * The night still at its full drawing-buffer size, composed for `name` and handed over; resolves with what happened.
 * `share`: a phone's share sheet when it takes files (save to Photos, send to a chat), else the download.
 */
const savePoster = async (name: string, share = false): Promise<Exclude<Saved, 'saving'>> => {
  const still = document.querySelector<HTMLCanvasElement>('[data-canvas-root] canvas')
  if (!still || !still.width) return 'no-scene'
  const { party } = useToy.getState()
  const credits: PosterCredit[] = tonightOf(party.events).map((e) => ({
    time: formatClock(party.startMin + e.at, { minutes: 'nonzero' }),
    label: e.label.trim(),
  }))
  await posterFonts()
  const sheet = composePoster({ still, name, dateText: dateLine(party.date, party.startMin), credits })
  const blob = await new Promise<Blob | null>((ok) => sheet.toBlob(ok, 'image/png'))
  if (!blob) return 'failed'
  if (share) {
    const file = new File([blob], posterFileName(name), { type: 'image/png' })
    if ('canShare' in navigator && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return 'saved'
      } catch (e) {
        // the guest closed the sheet: nothing to say. Any other refusal (the tap's permission ran out while the
        // poster was drawn) falls through to the download below
        if (e instanceof DOMException && e.name === 'AbortError') return 'idle'
      }
    }
  }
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
    const { party } = useToy.getState()
    void savePoster(addresseeOf(useInvite.getState().to, party.guestNames)).then((r) => {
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

/** the guest page's keepsake: the same poster for this guest, a quiet chip at the foot of the page */
export function GuestPoster({ name }: { name: string }) {
  const [state, setState] = useState<Saved>('idle')
  const press = () => {
    setState('saving')
    void savePoster(name, matches(PHONE)).then((r) => {
      setState(r)
      if (r !== 'idle') window.setTimeout(() => setState('idle'), 2600)
    })
  }
  return (
    <button type="button" className="gcard__poster" onClick={press} disabled={state === 'saving'} data-testid="guest-poster">
      <Download /> {state === 'idle' ? 'Save the poster' : LABEL[state]}
    </button>
  )
}
