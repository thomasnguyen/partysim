// "Save trailer" beside the CTA (its glyph alone on the night, index.css): plays the invite trailer in record mode and downloads it at the end.
import { useLayoutEffect, useRef, useState, useEffect } from 'react'
import { useToy } from '../state/store'
import { recordSupported, useTrailer } from './store'
import { pickMime } from './recorder'
import { Save } from '../ui/icons'

export function TrailerExport() {
  const cinematic = useToy((s) => s.cinematic)
  const play = useTrailer((s) => s.play)
  const saved = useTrailer((s) => s.saved)
  const ref = useRef<HTMLButtonElement>(null)
  const [right, setRight] = useState<number | null>(null)
  const [done, setDone] = useState(false)
  const ok = recordSupported && !!pickMime()

  // sit just left of the CTA, whatever its width
  useLayoutEffect(() => {
    if (!ok) return
    const place = () => {
      const cta = document.querySelector<HTMLElement>('[data-testid="preview-invite"]')
      if (!cta) return
      const b = cta.getBoundingClientRect()
      setRight(window.innerWidth - b.left + 10)
      if (ref.current) ref.current.style.top = `${b.top + (b.height - ref.current.offsetHeight) / 2}px`
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [ok])

  useEffect(() => {
    if (!saved) return
    setDone(true)
    const id = setTimeout(() => setDone(false), 3200)
    return () => clearTimeout(id)
  }, [saved])

  if (!ok || cinematic) return null
  return (
    <button
      ref={ref}
      className={`trailer-export${done ? ' done' : ''}`}
      data-testid="trailer-export"
      style={{ right: right ?? undefined, visibility: right === null ? 'hidden' : undefined }}
      onClick={() => play(true)}
      title={done ? 'Trailer saved' : 'Save trailer: plays it and saves it as a video'}
    >
      <Save /> {done ? 'Trailer saved' : 'Save trailer'}
    </button>
  )
}
