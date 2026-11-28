// An in-memory PartyDb: the same contract as src/party/db.ts, over plain arrays, with no localStorage and no network.
// Type-only import on purpose: nothing here loads the real adapter.
import type { Collection, Doc, PartyDb } from '../../src/party/db'

/** a PartyDb for one device, plus a view of the same party as another device (shared collections, its own prefs) */
export type MemoryDb = PartyDb & { as(device: string): MemoryDb }

/** one party's records in memory; `device` is what `deviceId()` answers for the first view */
export function makeMemoryDb(device = 'device-0'): MemoryDb {
  const collections = new Map<Collection, Doc[]>()
  const listeners = new Map<Collection, Set<() => void>>()
  let counter = 0
  const rows = (c: Collection): Doc[] => {
    let r = collections.get(c)
    if (!r) collections.set(c, (r = []))
    return r
  }
  const fire = (c: Collection) => listeners.get(c)?.forEach((fn) => fn())

  const view = (deviceId: string): MemoryDb => {
    const prefs = new Map<string, string>()
    let me: string | null = null
    const db: MemoryDb = {
      partyId: 'memory',
      // copies out, like localStorage's JSON: a test cannot change a stored doc by editing what it read
      list: (c) => rows(c).map((d) => ({ ...d })) as never,
      add: (c, doc) => {
        counter++
        const full = { id: `doc-${counter}`, at: new Date(Date.UTC(2026, 9, 31, 20, 0, counter)).toISOString(), ...doc } as never as Doc
        rows(c).push(full)
        fire(c)
        return { ...full } as never
      },
      update: (c, id, patch) => {
        collections.set(c, rows(c).map((d) => (d.id === id ? { ...d, ...patch } : d)))
        fire(c)
      },
      remove: (c, id) => {
        collections.set(c, rows(c).filter((d) => d.id !== id))
        fire(c)
      },
      subscribe: (c, fn) => {
        if (!listeners.has(c)) listeners.set(c, new Set())
        listeners.get(c)!.add(fn)
        return () => listeners.get(c)?.delete(fn)
      },
      me: () => me,
      setMe: (name) => {
        me = name
      },
      pref: (k) => prefs.get(k) ?? null,
      setPref: (k, v) => {
        prefs.set(k, v)
      },
      deviceId: () => deviceId,
      as: view,
    }
    return db
  }
  return view(device)
}
