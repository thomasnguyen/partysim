// Applying a look to the store: drop the toys in back to front so the house fills visibly, tap the active look
// again to put back what was there before, or clear the house bare. The looks themselves are src/shop/looks.ts.
// Imported for its side effect: forgets the "before" snapshot when the house changes; exposes window.__looks in dev.
import { exposeDev } from '../dev'
import type { PlacedProp } from '../layout/types'
import { siteOf } from '../layout/derive'
import { LOOKS, lookById, lookTotal, type LookId, type LookResult } from '../shop/looks'
import { useToy } from './store'

/* ---------------- applying a look ---------------- */

/** the house as it was before the first look, so tapping the active look again can put it back */
let before: Pick<LookResult, 'props' | 'yardProps' | 'decorLevel'> | null = null
let timers: ReturnType<typeof setTimeout>[] = []
let generation = 0
/** the house fills over about this long, back to front */
const FILL_MS = 600
const MIN_GAP_MS = 25

const cancel = () => {
  for (const t of timers) clearTimeout(t)
  timers = []
}

/** drop props in one at a time; each new one plays the existing drop-and-squash as it mounts */
const fill = (props: PlacedProp[]) => {
  cancel()
  const gen = ++generation
  // fresh ids per application so re-applying a look replays the landing
  const fresh = props.map((p) => ({ ...p, id: `${p.id}-${gen}` }))
  if (useToy.getState().reducedMotion || fresh.length <= 1) {
    useToy.setState({ props: fresh })
    return
  }
  useToy.setState({ props: [] })
  const gap = Math.max(MIN_GAP_MS, FILL_MS / fresh.length)
  fresh.forEach((p, i) => {
    timers.push(
      setTimeout(() => {
        if (gen !== generation) return
        useToy.setState((s) => ({ props: [...s.props, p] }))
      }, i * gap),
    )
  })
}

export function applyLook(id: LookId) {
  const look = lookById(id)
  if (!look) return
  const s = useToy.getState()
  if (s.lookId === null) before = { props: s.props, yardProps: s.yardProps, decorLevel: s.decorLevel }
  const r = look.build(s.layout, siteOf(s.layout))
  useToy.setState({ yardProps: r.yardProps, decorLevel: r.decorLevel, lookId: id, activeProp: null, lastPlacedId: null })
  fill(r.props)
}

/** the bare house: no toys, no bought yard things, no yard decor */
export function clearLook() {
  cancel()
  generation++
  const s = useToy.getState()
  if (s.lookId === null && !before) before = { props: s.props, yardProps: s.yardProps, decorLevel: s.decorLevel }
  useToy.setState({ props: [], yardProps: [], decorLevel: 0, lookId: null, lastPlacedId: null })
}

/** put back what the house had before the first look (the hand-placed toys) */
export function undoLook() {
  cancel()
  generation++
  const b = before
  before = null
  useToy.setState({ props: b?.props ?? [], yardProps: b?.yardProps ?? [], decorLevel: b?.decorLevel ?? 2, lookId: null })
}

/** a card tap: apply the look, or undo it when it is already on */
export function toggleLook(id: LookId) {
  if (useToy.getState().lookId === id) undoLook()
  else applyLook(id)
}

// a new house forgets the snapshot (the store re-seeds props and resets the look)
useToy.subscribe((s, p) => {
  if (s.layout !== p.layout && s.layout.id !== p.layout.id) {
    cancel()
    generation++
    before = null
  }
})

exposeDev('__looks', { applyLook, clearLook, undoLook, LOOKS, lookTotal })
