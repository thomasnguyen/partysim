// The hosted adapter: a Convex-backed PartyDb implementing the same contract as createLocalDb (db.ts).
// See .kiro/specs/shared-party-record/design.md, "Client adapter".
import { ConvexClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import { createDeviceLocal, newDocId, type Collection, type Doc, type PartyDb } from './db'

type Row = Doc & Record<string, unknown>

export function createConvexDb(url: string, partyId: string): PartyDb {
  const client = new ConvexClient(url)
  const cache = new Map<Collection, Row[]>()
  const listeners = new Map<Collection, Set<() => void>>()
  const subscribed = new Set<Collection>()
  const fire = (c: Collection) => listeners.get(c)?.forEach((fn) => fn())

  /** the live query starts on first read/subscribe of a collection, not at construction: most parties never touch all seven */
  const ensureLive = (c: Collection) => {
    if (subscribed.has(c)) return
    subscribed.add(c)
    client.onUpdate(api.docs.list, { partyId, collection: c }, (rows: Row[]) => {
      cache.set(c, rows)
      fire(c)
    })
  }

  const device = createDeviceLocal(partyId)

  const db: PartyDb = {
    partyId,
    list: (c) => {
      ensureLive(c)
      return (cache.get(c) ?? []) as never
    },
    add: (c, doc) => {
      ensureLive(c)
      const full = { id: newDocId(), at: new Date().toISOString(), ...doc } as never as Row
      const prev = cache.get(c) ?? []
      cache.set(c, [...prev, full])
      fire(c)
      const { id, at, by, ...body } = full
      void client.mutation(api.docs.add, { partyId, collection: c, docId: id, at, by, body }).catch(() => {
        cache.set(c, (cache.get(c) ?? []).filter((d) => d.id !== id))
        fire(c)
        console.warn(`hauntplan: ${c} add rejected`)
      })
      return full as never
    },
    update: (c, id, patch) => {
      ensureLive(c)
      const before = cache.get(c) ?? []
      cache.set(c, before.map((d) => (d.id === id ? { ...d, ...patch } : d)))
      fire(c)
      void client.mutation(api.docs.update, { partyId, collection: c, docId: id, patch }).catch(() => {
        cache.set(c, before)
        fire(c)
        console.warn(`hauntplan: ${c} update rejected`)
      })
    },
    remove: (c, id) => {
      ensureLive(c)
      const before = cache.get(c) ?? []
      cache.set(c, before.filter((d) => d.id !== id))
      fire(c)
      void client.mutation(api.docs.remove, { partyId, collection: c, docId: id }).catch(() => {
        cache.set(c, before)
        fire(c)
        console.warn(`hauntplan: ${c} remove rejected`)
      })
    },
    subscribe: (c, fn) => {
      ensureLive(c)
      if (!listeners.has(c)) listeners.set(c, new Set())
      listeners.get(c)!.add(fn)
      return () => listeners.get(c)?.delete(fn)
    },
    loaded: (c) => {
      ensureLive(c)
      return cache.has(c)
    },
    seedOnce: (docs) => {
      void client.mutation(api.docs.seedOnce, {
        partyId,
        docs: docs.map(({ collection, doc }) => {
          const { id, at, by, ...body } = doc as Doc
          return { collection, docId: id, at, by, body }
        }),
      })
    },
    uploadPhoto: async (dataUrl) => {
      const blob = await (await fetch(dataUrl)).blob()
      const uploadUrl = await client.mutation(api.docs.generateUploadUrl, {})
      const res = await fetch(uploadUrl, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob })
      const { storageId } = (await res.json()) as { storageId: string }
      return storageId
    },
    ...device,
  }
  return db
}
