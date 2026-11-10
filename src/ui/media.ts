// Media queries as constants and live state. PHONE is the 720 px line every stylesheet breaks on: keep them equal.
import { useEffect, useState } from 'react'

/** the phone layout: the same 720 px line every stylesheet breaks on */
export const PHONE = '(max-width: 720px)'
export const REDUCED = '(prefers-reduced-motion: reduce)'

/** a media query, read once now (false where there is no window) */
export const matches = (query: string) => typeof matchMedia !== 'undefined' && matchMedia(query).matches

/** a media query as live state */
export function useMedia(query: string) {
  const [on, setOn] = useState(() => matches(query))
  useEffect(() => {
    const mq = matchMedia(query)
    const change = () => setOn(mq.matches)
    mq.addEventListener('change', change)
    return () => mq.removeEventListener('change', change)
  }, [query])
  return on
}
