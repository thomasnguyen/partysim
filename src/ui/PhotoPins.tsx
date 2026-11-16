// A camera pin over every room and yard that has a haunted photo (preview/manifest.ts); a tap opens the lightbox.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useToy } from '../state/store'
import type { Layout } from '../layout/types'
import { openingPoint, siteOf } from '../layout/derive'
import { isLookId, isPhotoRoom, previewBaseOf, usePreviews, type PhotoRoom, type Previews } from '../preview/manifest'
import { openPreview } from '../preview/store'
import { registerAnchor, type Anchor } from './anchorBridge'
import { Camera } from './icons'
import { PHONE, useMedia } from './media'
import { cssVars } from './cssVars'
import { useNear } from './near'
import { usePlaces } from '../state/placeDecor'
import './tags.css'
import './photopins.css'

/** a preview made in the last hour earns the gold ring */
const FRESH_MS = 60 * 60 * 1000

/** a pin shows while the pointer is this near it (px), or anywhere over its room */
const NEAR = 84

interface PinSpec {
  kind: PhotoRoom
  /** the room it stands in; a yard's pin has none */
  roomId?: string
  label: string
  point: [number, number]
  height: number
  fresh: boolean
}

const isFresh = (previews: Previews, kind: PhotoRoom, now: number) =>
  !!previews.rooms[kind]?.after.some((a) => {
    const t = a.shot.generatedAt ? Date.parse(a.shot.generatedAt) : NaN
    return Number.isFinite(t) && now - t >= -60_000 && now - t < FRESH_MS
  })

/**
 * Where each preview's pin stands. Rooms: the north-east corner, half a metre in, so it never sits
 * on the centred room tag (on a phone the tagged room's pin takes the south-west corner). Front yard: beside the front steps. Backyard: on the patio's far side.
 */
function pinsFor(layout: Layout, previews: Previews, now: number, phone: boolean): PinSpec[] {
  const out: PinSpec[] = []
  const W = layout.width
  const D = layout.depth
  // the room that wears the centred tag ("Living room +"), same pick as RoomTags
  const tagged = layout.rooms.find((r) => r.kind === 'living') ?? [...layout.rooms].sort((a, b) => b.w * b.d - a.w * a.d)[0]
  for (const kind of Object.keys(previews.rooms).filter(isPhotoRoom)) {
    const fresh = isFresh(previews, kind, now)
    if (kind === 'front') {
      const steps = layout.features.find((f) => f.kind === 'steps' && f.y >= D / 2)
      const door = openingPoint(layout, 'front')
      const [sx, sy] = steps ? [steps.x, steps.y] : door ? [door[0], D + 0.35] : [W * 0.75, D + 0.35]
      out.push({ kind, label: 'Front yard', point: [sx + 1.2, sy + 0.9], height: 1.3, fresh })
    } else if (kind === 'back') {
      const zones = siteOf(layout).zones
      const z = zones.find((z) => z.kind === 'patio' && z.y < 0) ?? zones.find((z) => z.kind === 'lawn' && z.y < 0)
      // the patio's far edge, so it stands clear of the pins inside the house's back rooms
      const point: [number, number] = z ? [z.x + z.w / 2, z.y + Math.min(1, z.d / 4)] : [W / 2, -3]
      out.push({ kind, label: 'Backyard', point, height: 1.4, fresh })
    } else {
      // the biggest room of that kind on the storey the scene shows
      const room = layout.rooms.filter((r) => r.kind === kind).sort((a, b) => b.w * b.d - a.w * a.d)[0]
      if (!room) continue
      const m = Math.min(0.5, room.w / 4, room.d / 4)
      // on a phone the tag fills most of its room, so the tagged room's pin steps to the south-west corner
      const sw = phone && room.id === tagged?.id
      out.push({ kind, roomId: room.id, label: room.name, point: sw ? [room.x + 0.1, room.y + room.d - 0.1] : [room.x + room.w - m, room.y + m], height: sw ? 0.5 : 1.4, fresh })
    }
  }
  // yards first, then rooms: the stagger reads outside-in
  const order = (k: PhotoRoom) => (k === 'front' ? 0 : k === 'back' ? 1 : 2)
  return out.sort((a, b) => order(a.kind) - order(b.kind))
}

/**
 * Photo pins on the map: a small glass camera over every room and yard that has a haunted photo, of the
 * owner's real house (dev only) or of a sample house that ships generated ones. Click one and the
 * before/after lightbox opens. A house with no manifest renders nothing. A pin waits out of sight until the pointer comes
 * near it or over its room; all of them show while the Decor or Looks tray is open, a fresh one always, and on a touch
 * screen they always show.
 */
export function PhotoPins() {
  const layout = useToy((s) => s.layout)
  const phase = useToy((s) => s.phase)
  const cinematic = useToy((s) => s.cinematic)
  const active = useToy((s) => s.activeProp)
  const editing = useToy((s) => s.editing)
  const previews = usePreviews(previewBaseOf(layout))
  // re-check freshness once a minute so the gold ring retires on its own
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(t)
  }, [])

  // previews are per house (the owner's imported plan, or a sample that ships its own); no manifest, no pins
  const phone = useMedia(PHONE)
  const pins = useMemo(() => (previews ? pinsFor(layout, previews, now, phone) : []), [layout, previews, now, phone])
  const show = phase === 'live' && !cinematic && !active && !editing
  // decorating is when a photo of the room dressed up is wanted: every pin is out
  const decorating = usePlaces((s) => s.tags)
  if (!show || !pins.length) return null
  return (
    <>
      {pins.map((p, i) => (
        <Pin key={`${layout.id}:${p.kind}`} spec={p} i={i} out={decorating || p.fresh} />
      ))}
    </>
  )
}

function Pin({ spec, i, out }: { spec: PinSpec; i: number; out: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const anchor = useRef<Anchor>({ el: null, point: null, height: spec.height })
  const [x, y] = spec.point
  const near = useNear(ref, NEAR, spec.roomId)

  useLayoutEffect(() => {
    const a = anchor.current
    a.el = ref.current
    a.point = [x, y]
    a.height = spec.height
    const off = registerAnchor(a)
    return () => {
      off()
      a.el = null
      a.point = null
    }
  }, [x, y, spec.height])

  return (
    <div ref={ref} className={`tag-anchor${out ? '' : ' shy'}${near ? ' is-near' : ''}`} style={{ opacity: 0 }}>
      <button
        className={`ppin${spec.fresh ? ' fresh' : ''}`}
        style={cssVars({ '--i': i })}
        onClick={() => { const look = useToy.getState().lookId; openPreview(spec.kind, isLookId(look) ? look : null) }}
        aria-label={`Photo of the ${spec.label.toLowerCase()}`}
        data-testid={`photo-pin-${spec.kind}`}
      >
        <span className="ppin__glyph">
          <Camera size={15} />
        </span>
        <span className="ppin__label">Photo · {spec.label}</span>
      </button>
    </div>
  )
}
