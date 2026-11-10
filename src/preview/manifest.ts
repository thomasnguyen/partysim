/**
 * Haunted photo previews of the owner's own house, generated locally by scripts/haunt-photo.mjs.
 * They live in gitignored docs/local/previews and are served only by the dev server
 * (`/__local/previews/*`, see vite.config.ts). In a build or on another machine the manifest
 * 404s and every Photo affordance simply stays hidden.
 */
import { useEffect, useState } from 'react'
import { LOOKS, type LookId } from '../shop/looks'
import type { RoomKind } from '../layout/types'

const PREVIEW_BASE = '/__local/previews/'

const LOOK_ORDER: LookId[] = LOOKS.map((l) => l.id)

/** what a haunted photo is of: one of the two yards, or a room by its kind (src/layout/types.ts RoomKind) */
export type PhotoRoom = 'front' | 'back' | RoomKind
const PHOTO_ROOMS: Record<PhotoRoom, true> = {
  front: true, back: true, living: true, kitchen: true, dining: true, entry: true, hall: true, bedroom: true,
  study: true, bath: true, family: true, garage: true, laundry: true, stairs: true, other: true,
}
export const isPhotoRoom = (k: string): k is PhotoRoom => Object.hasOwn(PHOTO_ROOMS, k)
export const isLookId = (id: string | null): id is LookId => LOOKS.some((l) => l.id === id)

export const ROOM_NAMES: Partial<Record<PhotoRoom, string>> = {
  front: 'Your front yard',
  back: 'Your backyard',
  living: 'Your living room',
  dining: 'Your dining room',
  kitchen: 'Your kitchen',
  entry: 'Your entry',
}

/** one real product the preview's prompt asked for (see scripts/haunt-photo.mjs and src/shop/catalog.ts) */
export interface PreviewItem {
  id: string
  name: string
  retailer: string
  url: string
  /** dollars per purchase, as checked */
  price: number
  /** purchases */
  qty: number
}
interface PreviewAfter {
  url: string
  model?: string
  generatedAt?: string
  /** what was placed in this image; empty for previews made before the catalog-driven prompts */
  items: PreviewItem[]
}
interface RoomPreview {
  before: string
  /** ordered by LOOK_ORDER; a look the app does not know is dropped */
  after: { look: LookId; name: string; shot: PreviewAfter }[]
}
export interface Previews {
  rooms: Partial<Record<PhotoRoom, RoomPreview>>
}

interface RawMeta {
  model?: string
  generatedAt?: string
  items?: unknown
}
type RawAfter = string | ({ url?: string; file?: string } & RawMeta)
interface RawRoom {
  before?: string
  after?: Record<string, RawAfter>
  meta?: Record<string, RawMeta>
}

/** keep only well-formed items: a manifest is hand-editable */
const itemsOf = (raw: unknown): PreviewItem[] =>
  Array.isArray(raw)
    ? raw.flatMap((i) => {
        const o = i as Partial<PreviewItem>
        if (!o || typeof o.name !== 'string' || typeof o.url !== 'string' || !/^https:\/\//.test(o.url)) return []
        const price = Number(o.price)
        const qty = Math.max(1, Math.round(Number(o.qty) || 1))
        return [{ id: String(o.id ?? o.name), name: o.name, retailer: String(o.retailer ?? ''), url: o.url, price: Number.isFinite(price) ? price : 0, qty }]
      })
    : []

const abs = (u: string) => (/^(https?:|data:|\/)/.test(u) ? u : PREVIEW_BASE + u)

function normalise(raw: unknown): Previews | null {
  const rooms = (raw as { rooms?: Record<string, RawRoom> })?.rooms
  if (!rooms || typeof rooms !== 'object') return null
  const out: Previews = { rooms: {} }
  for (const [kind, r] of Object.entries(rooms)) {
    if (!isPhotoRoom(kind) || typeof r?.before !== 'string' || !r.before || !r.after || typeof r.after !== 'object') continue
    const after = Object.entries(r.after)
      .map(([id, v]) => {
        const look = LOOKS.find((l) => l.id === id)
        const url = typeof v === 'string' ? v : (v?.url ?? v?.file)
        if (!look || !url) return null
        const own = typeof v === 'object' ? v : undefined
        const meta = r.meta?.[id]
        const shot: PreviewAfter = {
          url: abs(url),
          model: own?.model ?? meta?.model,
          generatedAt: own?.generatedAt ?? meta?.generatedAt,
          items: itemsOf(own?.items ?? meta?.items),
        }
        return { look: look.id, name: look.name, shot }
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => rank(a.look) - rank(b.look))
    if (after.length) out.rooms[kind] = { before: abs(r.before), after }
  }
  return Object.keys(out.rooms).length ? out : null
}
const rank = (look: LookId) => LOOK_ORDER.indexOf(look)

let pending: Promise<Previews | null> | null = null
let loaded: Previews | null = null

/** One fetch per page load; null when there is no manifest (build, phone, another machine). */
function loadPreviews(): Promise<Previews | null> {
  pending ??= fetch(PREVIEW_BASE + 'manifest.json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (loaded = j ? normalise(j) : null))
    .catch(() => null)
  return pending
}

export function usePreviews(): Previews | null {
  const [p, setP] = useState<Previews | null>(loaded)
  useEffect(() => {
    let live = true
    void loadPreviews().then((v) => live && setP(v))
    return () => {
      live = false
    }
  }, [])
  return p
}
