// The bottom-left plan thumbnail and its picker: the samples, the user's own house, a plan file import.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { layouts } from '../layout/samples'
import { isHomePlan } from '../layout/homePlan'
import { levelOf } from '../layout/derive'
import { compilePlan } from '../editor/compile'
import { Plan } from '../plan/Plan'
import { parsePlanFile } from '../local/houseStorage'
import { Swap, Upload } from './icons'
import { cssVars } from './cssVars'
import './planthumb.css'

/**
 * Bottom-left: the current floor plan. A bundled sample reads "Fictional sample"; the user's own
 * house reads "My house" (the editor opens from the rail's Plan tile). The picker switches samples, returns
 * to the local house, or imports a plan JSON file (local only: it goes to localStorage, never the bundle).
 */
export function PlanThumb() {
  const layout = useToy((s) => s.layout)
  const plan = useToy((s) => s.plan)
  const selected = useToy((s) => s.selectedRoomId)
  const props = useToy((s) => s.props)
  const setLayout = useToy((s) => s.setLayout)
  const loadPlan = useToy((s) => s.loadPlan)
  const applyPlan = useToy((s) => s.applyPlan)
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('pointerdown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  useEffect(() => {
    if (!error) return
    const t = setTimeout(() => setError(null), 4000)
    return () => clearTimeout(t)
  }, [error])

  const dots = props.map((p) => ({ x: p.x, y: p.y }))
  const mine = layout.source === 'imported'
  const onMine = mine && !!plan
  // the picker's "My house" thumb while a sample is showing
  const mineThumb = useMemo(() => (plan ? levelOf(compilePlan(plan).layout, 0) : null), [plan])

  const pick = async (f: File | undefined) => {
    if (!f) return
    const r = await parsePlanFile(f)
    // close the picker either way: left open, it stands over the error line above the thumb
    setOpen(false)
    if ('error' in r) return setError(r.error)
    const res = loadPlan(r.plan)
    if (!res.ok) setError(`Plan has problems: ${res.problems[0]}`)
  }

  return (
    <div ref={ref}>
      <div className="plan" data-measure="plan" style={cssVars({ '--i': 6 })}>
        <button className="plan__thumb" data-measure="plan-thumb" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Change floor plan" data-testid="plan-button">
          <Plan layout={layout} size={56} selectedRoomId={selected} propDots={dots} />
        </button>
        <div className="plan__text" data-measure="plan-text">
          <div className="plan__title">
            {onMine ? 'My house' : 'Your floor plan'}
            <button onClick={() => setOpen((o) => !o)} aria-label="Switch floor plan" title="Switch floor plan">
              <Swap />
            </button>
          </div>
          <div className="plan__sub" data-measure="plan-sub">{onMine ? `${isHomePlan(layout.id) ? 'Starter plan' : 'Estimated from your photos'} · ${layout.rooms.length} rooms downstairs` : `Fictional sample · ${layout.name}`}</div>
        </div>
      </div>
      {error && <div className="plan__error" role="alert">{error}</div>}
      {open && (
        <div className="plan-pick" role="listbox" aria-label="Floor plans" data-testid="plan-picker">
          {plan && (
            <button
              role="option"
              aria-selected={onMine}
              className={`plan-pick__opt${onMine ? ' current' : ''}`}
              data-testid="plan-my-house"
              style={cssVars({ '--i': 0 })}
              onClick={() => {
                if (!onMine) applyPlan(plan)
                setOpen(false)
              }}
            >
              <Plan layout={onMine ? layout : mineThumb ?? layout} size={96} />
              My house
              <small>Your own plan · local only</small>
            </button>
          )}
          {layouts.map((l, i) => (
            <button
              key={l.id}
              role="option"
              aria-selected={!mine && l.id === layout.id}
              className={`plan-pick__opt${!mine && l.id === layout.id ? ' current' : ''}`}
              data-testid={`plan-${l.id}`}
              style={cssVars({ '--i': i + (plan ? 1 : 0) })}
              onClick={() => {
                setLayout(l.id)
                setOpen(false)
              }}
            >
              <Plan layout={l} size={96} />
              {l.name}
              <small>{l.rooms.length} rooms · {Math.round(l.width)}×{Math.round(l.depth)} m</small>
            </button>
          ))}
          <button className="plan-pick__opt plan-pick__import" onClick={() => file.current?.click()} data-testid="plan-import" style={cssVars({ '--i': layouts.length + (plan ? 1 : 0) })}>
            <span className="plan-pick__drop"><Upload /></span>
            Import my house
            <small>JSON plan · stays on this device</small>
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => void pick(e.target.files?.[0])} data-testid="plan-import-file" />
        </div>
      )}
    </div>
  )
}
