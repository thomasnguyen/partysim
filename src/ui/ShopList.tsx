// "What to buy": the shopping sheet over the toy's current list (shopLines.ts, priced in shop/catalog.ts).
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { PRICES_CHECKED, about, dollars, lineDetail, type Group, type Line } from '../shop/catalog'
import { useShopLines } from './shopLines'
import { useShopByPlace } from './placeLines'
import { rowCount } from '../shop/places'
import { shopListText } from '../shop/listText'
import { Check, OutArrow, X } from './icons'
import { partyDb } from '../party/db'
import { ShopPicture } from './shopArt'
import { EventGlyph } from './EventChip'
import { cssVars } from './cssVars'
import { REDUCED, matches } from './media'
import { SetupSheetButton } from './SetupSheet'
import { useStockView } from './stockView'
import './shop.css'

const GROUPS: Group[] = ['Inside', 'Yard', 'Scares', 'Games']

/** the lines the host already owns, by product key, kept on this device (a bad saved value reads as none) */
const HAVE_PREF = 'shop-have'
const readHave = (): Set<string> => {
  try {
    const v: unknown = JSON.parse(partyDb.pref(HAVE_PREF) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
  } catch {
    return new Set()
  }
}

/** how long a fresh line stays marked (shop.css: the ring's length) */
const FRESH_MS = 1100
/** the price's flight into the total: when it lifts off after the line lands, and how long it flies */
const FLY_AFTER_MS = 360
const FLY_MS = 480
/** more fresh lines than this at once (a look applied) and the prices stay put: ten flying numbers is noise */
const FLY_MAX = 3
const GLIDE = 'cubic-bezier(0.16, 1, 0.3, 1)'
const POP = 'cubic-bezier(0.2, 0.9, 0.3, 1.18)'

/** the budget, clicked to edit in place */
function Budget({ budget }: { budget: number }) {
  const setBudget = useToy((s) => s.setBudget)
  const [edit, setEdit] = useState<string | null>(null)
  const commit = () => {
    const n = Number((edit ?? '').replace(/[^0-9.]/g, ''))
    if (edit !== null && Number.isFinite(n) && n > 0) setBudget(n)
    setEdit(null)
  }
  if (edit !== null)
    return (
      <span className="shop__budget-edit">
        $
        <input
          autoFocus
          inputMode="numeric"
          aria-label="Budget in dollars"
          data-testid="shop-budget-input"
          value={edit}
          size={Math.max(2, edit.length)}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setEdit(e.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 6))}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') {
              e.stopPropagation()
              setEdit(null)
            }
          }}
        />
      </span>
    )
  return (
    <button className="shop__budget" onClick={() => setEdit(String(budget))} data-testid="shop-budget" title="Change your budget">
      {dollars(budget)}
    </button>
  )
}

/** the game events happening at this party minute, as one string so the sheet re-renders only when the set changes */
const liveGames = (s: ReturnType<typeof useToy.getState>) =>
  s.party.events
    .filter((e) => e.preset && e.at <= s.party.minute && s.party.minute < e.at + e.duration)
    .map((e) => e.id)
    .join(' ')

function LineRow({ l, i, fresh, late, live, had, onHave }: { l: Line; i: number; fresh: boolean; late: boolean; live: boolean; had: boolean; onHave: () => void }) {
  const setHighlightProduct = useToy((s) => s.setHighlightProduct)
  return (
    <li
      className={`shop__line${fresh ? ' shop__line--fresh' : ''}${late ? ' shop__line--late' : ''}${live ? ' shop__line--live' : ''}${had ? ' is-had' : ''}`}
      style={cssVars({ '--i': i })}
      data-testid={`shop-line-${l.key}`}
      data-flip={l.key}
      onPointerEnter={() => setHighlightProduct(l.item.id)}
      onPointerLeave={() => setHighlightProduct(null)}
    >
      <button className="shop__have" onClick={onHave} aria-pressed={had} aria-label="Have it" title="Have it" data-testid={`shop-have-${l.key}`} data-sfx="toggle">
        <Check size={12} strokeWidth={2.4} />
      </button>
      <a href={l.item.url} target="_blank" rel="noopener" data-testid={`shop-link-${l.key}`}>
        <span className="shop__art">
          <ShopPicture to={l.item.mapsTo} />
        </span>
        <span className="shop__name">{l.item.name}</span>
        <span className="shop__cost">{about(l.cost)}</span>
        <span className="shop__detail">
          {l.serves ? (
            <>
              <span className="shop__for" title={live ? 'Being played right now' : undefined}>
                <EventGlyph icon={l.serves.icon} size={11} />
                {l.serves.text}
              </span>{' '}
              {/* the dot stays with the count, so a long caption breaks before it and never ends a line on it */}
              <span className="shop__count">{`·\u00a0${lineDetail(l)}`}</span>
            </>
          ) : (
            lineDetail(l)
          )}
        </span>
        <span className="shop__retailer">
          {l.item.retailer} <OutArrow size={9} strokeWidth={1.6} />
        </span>
      </a>
    </li>
  )
}

/**
 * The same list split by place: each room, then the front and back yards, each with its subtotal; what serves the
 * whole night (the games' supplies) last. A pack shared by several places is split by how many stand in each, and
 * the subtotals are rounded so they add up to the sheet's total to the dollar. Bare places close the list on one line.
 */
function ByPlace() {
  const { groups } = useShopByPlace()
  const dressed = groups.filter((g) => g.rows.length)
  const bare = groups.filter((g) => !g.rows.length && g.place)
  let i = 0
  return (
    <div data-testid="shop-places">
      {dressed.map((g) => {
        const tid = g.id.replace(':', '-')
        return (
          <section key={g.id} className="shop__group" data-testid={`shop-place-${tid}`}>
            {/* oxlint-disable-next-line react/immutability -- a render-time stagger index, reset each render */}
            <h3 style={cssVars({ '--i': i++ })}>
              <span>{g.name}</span>
              <i aria-hidden="true" />
              <small data-testid={`shop-place-subtotal-${tid}`}>{about(g.dollars)}</small>
            </h3>
            <ul>
              {g.rows.map((r) => (
                // oxlint-disable-next-line react/immutability -- a render-time stagger index, reset each render
                <li key={r.key} className="shop__line" style={cssVars({ '--i': i++ })} data-testid={`shop-place-line-${tid}-${r.key}`}>
                  <a href={r.item.url} target="_blank" rel="noopener">
                    <span className="shop__art">
                      <ShopPicture to={r.item.mapsTo} />
                    </span>
                    <span className="shop__name">{r.item.name}</span>
                    <span className="shop__cost">{about(r.dollars)}</span>
                    <span className="shop__detail">{rowCount(r)}</span>
                    <span className="shop__retailer">
                      {r.item.retailer} <OutArrow size={9} strokeWidth={1.6} />
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {bare.length > 0 && (
        <p className="shop__bare" style={cssVars({ '--i': i })} data-testid="shop-place-bare">
          <i aria-hidden="true" /> Nothing yet in {bare.map((g) => g.name.toLowerCase()).join(', ')}
        </p>
      )}
    </div>
  )
}

/** the line's price, cloned onto the page and flown into the total; resolves when it lands */
function flyPrice(from: Element, to: Element): Promise<void> {
  const a = from.getBoundingClientRect()
  const b = to.getBoundingClientRect()
  const ghost = document.createElement('span')
  ghost.className = 'shop__fly'
  ghost.textContent = from.textContent
  ghost.style.left = `${a.left}px`
  ghost.style.top = `${a.top}px`
  document.body.appendChild(ghost)
  const dx = b.right - a.right
  const dy = b.top + b.height / 2 - (a.top + a.height / 2)
  const anim = ghost.animate(
    [
      { transform: 'none', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${dy * 0.3}px) scale(1.12)`, opacity: 1, offset: 0.35 },
      { transform: `translate(${dx * 0.92}px, ${dy * 0.92}px) scale(.7)`, opacity: 1, offset: 0.82 },
      { transform: `translate(${dx}px, ${dy}px) scale(.55)`, opacity: 0 },
    ],
    { duration: FLY_MS, easing: POP, fill: 'forwards' },
  )
  return anim.finished.then(
    () => ghost.remove(),
    () => ghost.remove(),
  )
}

/**
 * "What to buy": the toy's shopping list. Every line is a real product, priced on the day we checked it, and
 * links to the retailer in a new tab. A right-side glass sheet (bottom sheet on a phone).
 */
export function ShopList() {
  const open = useToy((s) => s.shopOpen)
  const setOpen = useToy((s) => s.setShopOpen)
  const openStock = useStockView((s) => s.setOpen)
  const budget = useToy((s) => s.budget)
  const { lines, total } = useShopLines()
  // the games on right now: their supply lines wobble (the picture is the shopping list, and the night is live)
  const playing = useToy(liveGames)
  const sheet = useRef<HTMLElement>(null)
  const [byPlace, setByPlace] = useState(false)

  // keep the sheet mounted for its exit
  const [shown, setShown] = useState(open)
  useEffect(() => {
    if (open) {
      setShown(true)
      return
    }
    const t = setTimeout(() => setShown(false), 220)
    return () => clearTimeout(t)
  }, [open])

  // a line that just appeared, or grew, pulses once; lines that arrive after the sheet opened skip the open stagger for good
  const prev = useRef<Map<string, number> | null>(null)
  const prevTotal = useRef(total)
  const [late, setLate] = useState<Set<string>>(() => new Set())
  const [fresh, setFresh] = useState<Set<string>>(() => new Set())
  // the total shown lags the real one while a price is in flight, so the number changes on impact
  const [held, setHeld] = useState<number | null>(null)
  const [hit, setHit] = useState<number | null>(null)
  // where every row sat before this render, for the FLIP of the rows a new line pushes down
  const rects = useRef<Map<string, number>>(new Map())
  useLayoutEffect(() => {
    const body = sheet.current?.querySelector('.shop__body')
    const scroll = body?.scrollTop ?? 0
    const now = new Map(lines.map((l) => [l.key, l.qty]))
    const before = prev.current
    const wasTotal = prevTotal.current
    prev.current = shown ? now : null
    prevTotal.current = total
    if (!shown) {
      setLate((l) => (l.size ? new Set() : l))
      rects.current.clear()
      return
    }
    // FLIP: rows that were here and moved slide from where they were
    const moved: [Element, number][] = []
    const next = new Map<string, number>()
    body?.querySelectorAll<HTMLElement>('[data-flip]').forEach((el) => {
      const key = el.dataset.flip ?? ''
      const top = el.getBoundingClientRect().top + scroll
      next.set(key, top)
      const was = rects.current.get(key)
      if (was !== undefined && Math.abs(was - top) > 0.5) moved.push([el, was - top])
    })
    rects.current = next
    if (!before) return
    const f = new Set<string>()
    for (const [k, q] of now) if ((before.get(k) ?? 0) < q) f.add(k)
    if (!f.size) return
    const still = matches(REDUCED)
    if (!still) for (const [el, dy] of moved) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 360, easing: GLIDE })
    const newKeys = [...f].filter((k) => !before.has(k))
    if (newKeys.length) setLate((l) => new Set([...l, ...newKeys]))
    setFresh(f)
    const clear = setTimeout(() => setFresh(new Set()), FRESH_MS)
    // the steal: each new price lifts off its line and lands on the total, which ticks on impact.
    // Not cancelled by a later change: the hold has to end.
    const host = sheet.current
    if (host && !still && f.size <= FLY_MAX && total > wasTotal) {
      setHeld(wasTotal)
      setTimeout(() => {
        const to = host.querySelector('.shop__total b')
        const flights = to
          ? [...f].flatMap((k) => {
              const from = host.querySelector(`[data-flip="${k}"] .shop__cost`)
              return from ? [flyPrice(from, to)] : []
            })
          : []
        void Promise.all(flights).then(() => {
          setHeld(null)
          setHit(Math.round(total))
        })
      }, FLY_AFTER_MS)
    }
    return () => clearTimeout(clear)
  }, [lines, total, shown])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) setOpen(false)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, setOpen])

  // scroll to the focused product line when a prop is clicked
  const focusProductId = useToy((s) => s.focusProductId)
  const setFocusProduct = useToy((s) => s.setFocusProduct)
  useEffect(() => {
    if (!focusProductId || !open || !sheet.current) return
    const el = sheet.current.querySelector(`[data-flip="${focusProductId}"]`)
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setFocusProduct(null)
    }
  }, [focusProductId, open, setFocusProduct])

  // "Have it": ticked lines stay on this device and drop out of what is left to buy
  const [have, setHave] = useState<Set<string>>(readHave)
  const toggleHave = (key: string) => {
    const next = new Set(have)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    setHave(next)
    partyDb.setPref(HAVE_PREF, JSON.stringify([...next]))
  }

  // "Copy list": the label says what happened for a moment, then goes back
  const [copied, setCopied] = useState<'done' | 'fail' | null>(null)
  useEffect(() => {
    if (!copied) return
    const t = setTimeout(() => setCopied(null), 2600)
    return () => clearTimeout(t)
  }, [copied])
  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(shopListText(lines, budget, have))
      setCopied('done')
    } catch {
      setCopied('fail')
    }
  }

  if (!shown) return null
  const shownTotal = held ?? total
  const over = shownTotal > budget
  const peak = Math.max(shownTotal, budget, 1)
  const fill = Math.min(1, shownTotal / peak)
  const mark = Math.min(1, budget / peak)
  const inside = lines.some((l) => l.group === 'Inside')
  const hasHad = lines.some((l) => have.has(l.key))
  const owned = lines.filter((l) => have.has(l.key)).reduce((a, l) => a + l.cost, 0)
  let i = 0
  return (
    <aside ref={sheet} className={`shop${open ? '' : ' is-leaving'}`} aria-label="What to buy" data-testid="shop-sheet">
      <div className="shop__head">
        <h2>What to buy</h2>
        <div className="shop__view" role="radiogroup" aria-label="Group the list">
          <button role="radio" aria-checked={!byPlace} onClick={() => setByPlace(false)} data-testid="shop-by-type">
            By kind
          </button>
          <button role="radio" aria-checked={byPlace} onClick={() => setByPlace(true)} data-testid="shop-by-place">
            By place
          </button>
        </div>
        <button className="shop__close" onClick={() => setOpen(false)} aria-label="Close the shopping list" data-testid="shop-close">
          <X />
        </button>
      </div>
      <div className="shop__body">
        {byPlace && lines.length > 0 ? (
          <ByPlace />
        ) : lines.length === 0 ? (
          <p className="shop__empty" data-testid="shop-empty">Drop a toy in a room to start a list.</p>
        ) : (
          GROUPS.map((g) => {
            const ls = lines.filter((l) => l.group === g)
            if (!ls.length && !(g === 'Inside' && !inside)) return null
            return (
              <section key={g} className="shop__group" data-testid={`shop-group-${g.toLowerCase()}`}>
                {/* oxlint-disable-next-line react/immutability -- a render-time stagger index, reset each render */}
                <h3 style={cssVars({ '--i': i++ })} data-flip={`group:${g}`}>
                  <span>{g}</span>
                  <i aria-hidden="true" />
                  {ls.length > 0 && <small data-testid={`shop-subtotal-${g.toLowerCase()}`}>{about(ls.reduce((a, x) => a + x.cost, 0))}</small>}
                </h3>
                <ul>
                  {ls.length ? (
                    ls.map((l) => (
                      <LineRow
                        key={l.key}
                        l={l}
                        i={i++}
                        fresh={fresh.has(l.key)}
                        late={late.has(l.key)}
                        live={!!l.serves && l.serves.events.some((id) => playing.split(' ').includes(id))}
                        had={have.has(l.key)}
                        onHave={() => toggleHave(l.key)}
                      />
                    ))
                  ) : (
                    <li className="shop__empty shop__empty--group" style={cssVars({ '--i': i++ })} data-testid="shop-empty">
                      Drop a toy in a room to start a list.
                    </li>
                  )}
                </ul>
              </section>
            )
          })
        )}
      </div>
      <div className={`shop__foot${over ? ' over' : ''}`}>
        <div className="shop__total" data-testid="shop-total">
          <b key={Math.round(shownTotal)} className={hit === Math.round(shownTotal) ? 'hit' : undefined}>
            {about(shownTotal)}
          </b>
          <span className="shop__of">
            of <Budget budget={budget} /> budget
          </span>
        </div>
        {/* the meter: the list against the budget. The tick is the budget; over it, the fill runs past in pumpkin. */}
        <div
          className="shop__meter"
          role="img"
          aria-label={`${about(shownTotal)} of a ${dollars(budget)} budget`}
          style={cssVars({ '--fill': fill, '--mark': mark })}
          data-testid="shop-meter"
        >
          <i />
          <b />
        </div>
        {over ? (
          <div className="shop__room shop__over" data-testid="shop-over">
            <b>{dollars(shownTotal - budget)} over</b> · trim the list or raise the budget
          </div>
        ) : (
          <div className="shop__room" key={Math.round(budget - shownTotal)}>
            {dollars(budget - shownTotal)} left
          </div>
        )}
        {hasHad && (
          <p className="shop__left" data-testid="shop-to-buy">
            {about(total - owned)} still to buy · {dollars(owned)} already have
          </p>
        )}
        <p className="shop__fine">Prices checked {PRICES_CHECKED} · they change</p>
        <div className="shop__actions">
          <SetupSheetButton className="shop__copy" />
          <button className="shop__copy" onClick={() => void copyList()} data-testid="shop-copy" data-sfx="copy">
            {copied === 'done' ? 'Copied' : copied === 'fail' ? 'Could not copy' : hasHad ? "Copy what's left" : 'Copy list'}
          </button>
          <button
            className="shop__copy"
            onClick={() => {
              setOpen(false)
              openStock(true)
            }}
            data-testid="stock-open"
          >
            Check stock
          </button>
        </div>
      </div>
    </aside>
  )
}
