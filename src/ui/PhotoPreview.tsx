// The before/after lightbox for the owner's haunted photos (preview/manifest.ts), with what to buy for the look.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useToy } from '../state/store'
import { ROOM_NAMES, isOwnPreview, previewBaseOf, usePreviews, type PreviewItem } from '../preview/manifest'
import { CATALOG, PRICES_CHECKED, about, dollars } from '../shop/catalog'
import { ShopPicture } from './shopArt'
import { usePreview } from '../preview/store'
import { OutArrow, X as XIcon } from './icons'
import { REDUCED, matches } from './media'
import { cssVars } from './cssVars'
import './photo.css'

/** the shopping rail's pictures: a real product photo saved next to the previews, the toy's own art if that is missing */
const PRODUCT_PIC = (id: string) => `/__local/previews/products/${id}.jpg`

function ProductPic({ item }: { item: PreviewItem }) {
  const [broken, setBroken] = useState(false)
  const product = CATALOG.find((p) => p.id === item.id)
  if (broken || !product) {
    return (
      <span className="photo__pic photo__pic--art" aria-hidden="true">
        {product ? <ShopPicture to={product.mapsTo} /> : null}
      </span>
    )
  }
  return (
    <span className="photo__pic">
      <img src={PRODUCT_PIC(item.id)} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} />
    </span>
  )
}

/**
 * What is in this picture and where to buy it: a rail beside the photo, one row per product with its
 * picture, the total and the honesty line at the foot. Keyed by the look so switching looks lands a new
 * set of rows in a stagger.
 */
function BuyRail({ items, made, own }: { items: PreviewItem[]; made: string; own: boolean }) {
  const total = items.reduce((t, i) => t + i.price * i.qty, 0)
  return (
    <aside className="photo__rail" data-testid="photo-items" aria-label="In this picture">
      <h3 className="photo__rail-title">In this picture</h3>
      {items.length ? (
        <ul className="photo__rows">
          {items.map((i, n) => (
            <li key={i.id} style={cssVars({ '--i': n })}>
              <a
                className="photo__row"
                href={i.url}
                target="_blank"
                rel="noopener"
                title={`${i.name} at ${i.retailer}, ${about(i.price)}${i.qty > 1 ? ` each, ${i.qty} of them` : ''}; checked ${PRICES_CHECKED}`}
                data-testid={`photo-item-${i.id}`}
              >
                <ProductPic item={i} />
                <span className="photo__row-name">{i.name}</span>
                <span className="photo__row-cost">{about(i.price * i.qty)}</span>
                <span className="photo__row-detail">
                  {i.qty > 1 ? `${i.qty} × ${dollars(i.price)} · ` : ''}
                  {i.retailer} <OutArrow size={9} strokeWidth={1.5} />
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="photo__rail-empty">{own ? 'This preview was made before the shopping list existed. Try another look.' : 'No shopping list for this look yet. Try another.'}</p>
      )}
      {items.length > 0 && (
        <p className="photo__total" title={`Prices checked ${PRICES_CHECKED}; they change`}>
          <b>{about(total)}</b> for this look
        </p>
      )}
      <div className="photo__rail-foot">
        <p className="photo__caption" title={made ? `Generated with ${made}` : undefined}>
          AI preview · not a product render{own ? ' · from your photo' : ''}
        </p>
        {!own && (
          <p className="photo__sample" data-testid="photo-sample-note">
            Generated sample photo · not a real home
          </p>
        )}
      </div>
    </aside>
  )
}

const clamp = (v: number) => Math.min(100, Math.max(0, v))

/**
 * The owner's real photo, haunted: a before/after lightbox over the stage. The after image is
 * clipped with clip-path (never width) so both photos stay pinned to the same pixels while the
 * handle travels. On open the haunt sweeps in from the right edge to the middle, once.
 */
export function PhotoPreview() {
  const room = usePreview((s) => s.room)
  const wantLook = usePreview((s) => s.look)
  const setLook = usePreview((s) => s.setLook)
  const close = usePreview((s) => s.close)
  const toyLook = useToy((s) => s.lookId)
  const layout = useToy((s) => s.layout)
  const base = previewBaseOf(layout)
  const own = isOwnPreview(base)
  const previews = usePreviews(base)
  const entry = room ? previews?.rooms[room] : undefined

  const [split, setSplit] = useState(50)
  const [drag, setDrag] = useState(false)
  const [sweep, setSweep] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const armed = useRef(false)
  const frame = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)

  const open = !!entry
  const shot = entry ? (entry.after.find((a) => a.look === wantLook) ?? entry.after.find((a) => a.look === toyLook) ?? entry.after[entry.after.length - 1]) : undefined

  // the sweep: the real photo shows nearly whole while the card lands, then, once the haunted
  // image has loaded, the haunt glides across to the middle. Once per open.
  useLayoutEffect(() => {
    if (!open) return
    setLoaded(false)
    setSweep(false)
    armed.current = !matches(REDUCED)
    setSplit(armed.current ? 94 : 50)
  }, [open, room])
  useEffect(() => {
    if (!open || !loaded || matches(REDUCED)) return
    setSweep(true)
    const go = window.setTimeout(() => setSplit(50), 240)
    const done = window.setTimeout(() => setSweep(false), 240 + 600)
    return () => {
      window.clearTimeout(go)
      window.clearTimeout(done)
    }
  }, [open, room, loaded])

  // HUD dims while the photo is up; Escape closes the photo before anything else hears it
  useEffect(() => {
    if (!open) return
    const root = document.documentElement
    root.dataset.photo = 'open'
    closeBtn.current?.focus({ preventScroll: true })
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopImmediatePropagation()
      close()
    }
    window.addEventListener('keydown', key, true)
    return () => {
      delete root.dataset.photo
      window.removeEventListener('keydown', key, true)
    }
  }, [open, close])

  // warm every look for this room so switching is instant
  useEffect(() => {
    if (!entry) return
    for (const a of entry.after) {
      const img = new Image()
      img.src = a.shot.url
    }
  }, [entry])

  const toX = useCallback((clientX: number) => {
    const r = frame.current?.getBoundingClientRect()
    if (!r || r.width === 0) return
    setSplit(clamp(((clientX - r.left) / r.width) * 100))
  }, [])

  if (!entry || !shot || !room) return null
  // the owner's house says "Your living room"; a sample names the room or yard by the layout's own name
  const roomName = own
    ? (ROOM_NAMES[room] ?? `Your ${room}`)
    : room === 'front' ? 'Front yard'
    : room === 'back' ? 'Backyard'
    : (layout.rooms.filter((r) => r.kind === room).sort((a, b) => b.w * b.d - a.w * a.d)[0]?.name ?? room)
  const title = `${roomName} · ${shot.name}`
  const made = [shot.shot.model, shot.shot.generatedAt?.slice(0, 10)].filter(Boolean).join(', ')

  return createPortal(
    <div className="photo" data-testid="photo-preview" role="dialog" aria-label={title}>
      <div className="photo__scrim" onClick={close} />
      <figure className="photo__card">
        <div
          ref={frame}
          className={`photo__frame${drag ? ' dragging' : ''}${sweep ? ' sweep' : ''}`}
          style={cssVars({ '--split': split })}
          data-testid="photo-frame"
          onPointerDown={(e) => {
            if (e.button !== 0) return
            e.currentTarget.setPointerCapture(e.pointerId)
            armed.current = false
            setSweep(false)
            setDrag(true)
            toX(e.clientX)
          }}
          onPointerMove={(e) => drag && toX(e.clientX)}
          onPointerUp={() => setDrag(false)}
          onPointerCancel={() => setDrag(false)}
        >
          <img className="photo__img" src={entry.before} alt={`${roomName}, as photographed`} draggable={false} />
          <img key={shot.shot.url} className="photo__img photo__after" src={shot.shot.url} onLoad={() => {
              if (!armed.current) return
              armed.current = false
              setLoaded(true)
            }} alt={`${roomName}, AI preview of the ${shot.name} look`} draggable={false} />
          <span className="photo__label photo__label--before" aria-hidden="true">Before</span>
          <span className="photo__label photo__label--after" aria-hidden="true">{shot.name}</span>
          <div className="photo__track">
            <span className="photo__line" aria-hidden="true" />
            <button
              className="photo__knob"
              role="slider"
              aria-label="Before and after"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(split)}
              data-testid="photo-handle"
              onKeyDown={(e) => {
                const step = e.shiftKey ? 20 : 5
                if (e.key === 'ArrowLeft') setSplit((v) => clamp(v - step))
                else if (e.key === 'ArrowRight') setSplit((v) => clamp(v + step))
                else return
                e.preventDefault()
                armed.current = false
                setSweep(false)
              }}
            >
              <svg width="18" height="12" viewBox="0 0 22 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M7 2.5 2.5 7 7 11.5M15 2.5 19.5 7 15 11.5" />
              </svg>
            </button>
          </div>

          <h2 className="photo__title">{title}</h2>
          <button ref={closeBtn} className="photo__x" onClick={close} onPointerDown={(e) => e.stopPropagation()} aria-label="Close photo" data-testid="photo-close">
            <XIcon />
          </button>
          {entry.after.length > 1 && (
            <div className="photo__looks" role="group" aria-label="Look" onPointerDown={(e) => e.stopPropagation()}>
              {entry.after.map((a) => (
                <button
                  key={a.look}
                  className={`photo__look${a.look === shot.look ? ' on' : ''}`}
                  aria-pressed={a.look === shot.look}
                  onClick={() => setLook(a.look)}
                  data-testid={`photo-look-${a.look}`}
                >
                  {a.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <BuyRail key={`${room}:${shot.look}`} items={shot.shot.items} made={made} own={own} />
      </figure>
    </div>,
    document.body,
  )
}
