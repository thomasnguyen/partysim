// "Haunt someone else": once the guest has seen the trailer, a quiet glass pill that makes the same invite for another name.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useToy } from '../state/store'
import { Arrow, Link } from './icons'
import { nameFrom } from './guestKit'
import { copyText, linkForName } from './inviteLink'
import './haunt.css'

/** true from the moment a trailer has ended on this page; never before or during one */
function useTrailerPlayed() {
  const cinematic = useToy((s) => s.cinematic)
  const seen = useRef(false)
  const [played, setPlayed] = useState(false)
  useEffect(() => {
    if (cinematic) seen.current = true
    else if (seen.current) setPlayed(true)
  }, [cinematic])
  return played
}

export function HauntSomeone() {
  const played = useTrailerPlayed()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [made, setMade] = useState<{ name: string; link: string } | null>(null)
  const [copy, setCopy] = useState<'idle' | 'ok' | 'failed'>('idle')
  const field = useRef<HTMLInputElement>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  useEffect(() => {
    if (open) field.current?.focus({ preventScroll: true })
  }, [open])
  if (!played) return null

  const canShare = typeof navigator.share === 'function'
  const make = (e: FormEvent) => {
    e.preventDefault()
    const name = nameFrom(typed)
    if (!name) return
    setMade({ name, link: linkForName(location.href, name) })
    setCopy('idle')
  }
  const copyLink = async () => {
    if (!made) return
    const ok = await copyText(made.link)
    setCopy(ok ? 'ok' : 'failed')
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopy('idle'), 2600)
  }
  const share = async () => {
    if (!made) return
    try {
      await navigator.share({ text: `${made.name}, you're invited`, url: made.link })
    } catch {
      // the guest closed the sheet; the link stays on screen to copy
    }
  }

  return (
    <section className="haunt" data-open={open}>
      {!open ? (
        <button type="button" className="haunt__open" onClick={() => setOpen(true)} data-testid="haunt-open">
          Haunt someone else
        </button>
      ) : (
        <div className="haunt__panel">
          <form className="haunt__ask" onSubmit={make}>
            <input
              ref={field}
              value={typed}
              maxLength={24}
              placeholder="Their first name"
              aria-label="Their first name"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="go"
              spellCheck={false}
              onChange={(e) => setTyped(e.target.value)}
              data-testid="haunt-name"
            />
            <button type="submit" className="haunt__go" disabled={!nameFrom(typed)} aria-label="Make their link" data-testid="haunt-go">
              <Arrow />
            </button>
          </form>
          {made && (
            <div key={made.link} className="haunt__made">
              <p className="haunt__link" data-testid="haunt-link">
                {made.link.replace(/^https?:\/\//, '').replace(/&/g, '&\u200b')}
              </p>
              <div className="haunt__send">
                {canShare && (
                  <button type="button" className="haunt__btn" onClick={() => void share()} data-testid="haunt-share">
                    Share
                  </button>
                )}
                <button type="button" className="haunt__btn" onClick={() => void copyLink()} data-sfx="copy" aria-live="polite" data-testid="haunt-copy">
                  <Link /> {copy === 'ok' ? 'Copied' : copy === 'failed' ? 'Could not copy' : 'Copy'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
