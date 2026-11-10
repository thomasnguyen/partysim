// The sound button beside the CTA on every host stage: mutes and unmutes the party audio (audio/party.ts).
import { useEffect, useState } from 'react'
import { audio } from '../audio/party'
import { Speaker } from './icons'
import './sound.css'

/**
 * One round button beside the CTA. The audio itself starts on the first press anywhere (audio/sfx.ts); before that
 * this button starts it, and after that it mutes and unmutes.
 */
export function SoundToggle() {
  const [state, setState] = useState({ enabled: audio.enabled, muted: audio.muted })
  useEffect(() => audio.subscribe(() => setState({ enabled: audio.enabled, muted: audio.muted })), [])
  const on = state.enabled && !state.muted
  return (
    <button className={`sound${on ? ' on' : ''}`} onClick={() => void audio.toggle()} aria-pressed={on} title={on ? 'Mute the party' : 'Hear the party'} data-testid="sound-toggle">
      <Speaker on={on} />
    </button>
  )
}
