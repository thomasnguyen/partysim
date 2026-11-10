// The timeline's budget chip: the shopping list's total (shopLines.ts) against the host's budget.
import { useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { dollars } from '../shop/catalog'
import { useShopLines } from './shopLines'
import { PHONE, useMedia } from './media'
import './shop.css'

/** room the chip needs right of the caption, sized for its widest honest reading ("$9,999 of $9,999") so it never flips as the total grows */
const RESERVE = 150

/**
 * "$318 of $400" over a hairline, hosted by the timeline. On a desktop it sits in the bottom-left cluster: right of the plan
 * caption when that fits before the bar, else under it. On a phone it sits in the bar's foot row. The hairline is gold while
 * the plan fits and lavender over budget. Click opens the shopping sheet.
 */
export function BudgetChip() {
  const hidden = useToy((s) => s.cinematic || s.editing)
  const budget = useToy((s) => s.budget)
  const open = useToy((s) => s.shopOpen)
  const setOpen = useToy((s) => s.setShopOpen)
  const { total } = useShopLines()
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const phone = useMedia(PHONE)

  useLayoutEffect(() => {
    if (hidden) return
    // the plan thumb (PlanThumb.tsx) and the timeline bar (Timeline.tsx) mark what this measures with data-measure
    const place = () => {
      const el = ref.current
      const host = el?.offsetParent as HTMLElement | null
      const plan = document.querySelector('[data-measure="plan"]')
      if (phone || !el || !host || !plan) return setPos(null)
      const text = plan.querySelector('[data-measure="plan-text"]')?.getBoundingClientRect()
      const sub = plan.querySelector('[data-measure="plan-sub"]')?.getBoundingClientRect()
      const thumb = plan.querySelector('[data-measure="plan-thumb"]')?.getBoundingClientRect()
      const h = host.getBoundingClientRect()
      const bar = document.querySelector('[data-measure="timeline-bar"]')?.getBoundingClientRect() ?? h
      const w = el.offsetWidth
      const ht = el.offsetHeight
      if (!text || text.width === 0 || !sub) {
        // no caption on screen: right of the thumb
        if (thumb) setPos({ left: thumb.right + 14 - h.left, top: thumb.top + thumb.height / 2 - ht / 2 - h.top })
        return
      }
      if (sub.right + 14 + Math.max(RESERVE, w) <= bar.left - 12) setPos({ left: sub.right + 14 - h.left, top: sub.top + sub.height / 2 - ht / 2 - h.top })
      else setPos({ left: text.left - 2 - h.left, top: sub.bottom + 5 - h.top })
    }
    place()
    const ro = new ResizeObserver(place)
    const plan = document.querySelector('[data-measure="plan"]')
    if (plan) ro.observe(plan)
    const tl = document.querySelector('[data-measure="timeline"]')
    if (tl) ro.observe(tl)
    window.addEventListener('resize', place)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [hidden, phone])

  if (hidden) return null
  const over = total > budget
  const frac = budget > 0 ? Math.min(1, total / budget) : 1
  return (
    <button
      ref={ref}
      className={`budget tl__budget${over ? ' over' : ''}${open ? ' open' : ''}`}
      style={phone ? undefined : pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}
      onClick={() => setOpen(!open)}
      aria-expanded={open}
      aria-label={`Shopping list: about ${dollars(total)} of a ${dollars(budget)} budget`}
      title="What to buy"
      data-testid="budget-pill"
    >
      <span>
        <b key={Math.round(total)}>{dollars(total)}</b> of {dollars(budget)}
      </span>
      <span className="budget__bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${frac})` }} />
      </span>
    </button>
  )
}
