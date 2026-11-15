// The party record every guest-side feature writes to.
// Imported for its side effect: at load it listens for the browser's storage event, so another tab's writes reach subscribers.
//
// One party = one record with named collections (replies, comments, potluck, polls, contest, votes, signups, opens).
// Today it is localStorage on whichever device opened the page, seeded with invented guests so a demo
// never looks empty; later a Convex adapter implements the same calls and nothing above changes.
// Keys: `hauntplan.party.<partyId>.<collection>` (and `.<pref>` for this device's settings). The party id comes
// from the invite link (`?p=`), else 'local'. Nothing outside this file touches localStorage for the party.
import { resolvePartyId } from './partyId'
import { createConvexDb } from './convexDb'

export type Collection = 'replies' | 'comments' | 'potluck' | 'polls' | 'contest' | 'votes' | 'signups' | 'opens'

export interface Doc {
  id: string
  /** ISO time */
  at: string
  /** the guest's first name as typed or from the link (`?to=`); 'host' for the host */
  by: string
  [k: string]: unknown
}

export interface PartyDb {
  partyId: string
  list<T extends Doc = Doc>(c: Collection): T[]
  add<T extends Doc = Doc>(c: Collection, doc: Omit<T, 'id' | 'at'> & Partial<Pick<T, 'id' | 'at'>>): T
  update<T extends Doc = Doc>(c: Collection, id: string, patch: Partial<T>): void
  remove(c: Collection, id: string): void
  /** fires after any change to that collection (and on storage events from other tabs) */
  subscribe(c: Collection, fn: () => void): () => void
  /**
   * Whether `list(c)` now holds what the backend has, rather than an empty cache still waiting for its first answer.
   * Omitted by the local adapter, whose reads are synchronous; a reader that must tell "nothing yet" from "nothing" asks.
   */
  loaded?(c: Collection): boolean
  /** who this device is: the `?to=` name, else what the guest typed, else null */
  me(): string | null
  setMe(name: string): void
  /**
   * This device's own settings for this party (a seeded flag, the crown switch): a string or null. Device-local in
   * every adapter: a server-backed one keeps these on the device and never sends them.
   */
  pref(key: string): string | null
  setPref(key: string, value: string): void
  /** a stable id for this browser, so a device votes once and can change its mind; device-local like pref */
  deviceId(): string
  /**
   * Write every doc exactly once across every device for this party, guarded on the backend (a local adapter
   * has no cross-device race, so it has no need of this). Optional: ensureSeed falls back to its own
   * pref-guarded direct `add` calls when an adapter omits it.
   */
  seedOnce?(docs: { collection: Collection; doc: Omit<Doc, 'id'> }[]): void
  /** a contest photo through the hosted backend's file storage; omitted by the local adapter, which keeps the data URL */
  uploadPhoto?(dataUrl: string): Promise<string>
}

const PREFIX = 'hauntplan.party.'
const listeners = new Map<string, Set<() => void>>()
const key = (p: string, c: Collection) => `${PREFIX}${p}.${c}`
const read = <T,>(k: string): T[] => {
  try {
    return (JSON.parse(localStorage.getItem(k) ?? '[]') as T[]) ?? []
  } catch {
    return []
  }
}
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* quota or private mode: the session still works */
  }
}
const emit = (k: string) => listeners.get(k)?.forEach((fn) => fn())
let counter = 0
export const newDocId = () => `${Date.now().toString(36)}${(counter++).toString(36)}`

export const partyIdFromLocation = () =>
  (typeof location !== 'undefined' && new URLSearchParams(location.search).get('p')) || 'local'

/**
 * `me`/`setMe`, `pref`/`setPref` and `deviceId`: always on this device's `localStorage`, in every adapter
 * (Requirement 5). The hosted adapter (convexDb.ts) spreads this in exactly as the local one does.
 */
export function createDeviceLocal(partyId: string): Pick<PartyDb, 'me' | 'setMe' | 'pref' | 'setPref' | 'deviceId'> {
  const meKey = `${PREFIX}${partyId}.me`
  const prefKey = (k: string) => `${PREFIX}${partyId}.${k}`
  /** when storage throws (private mode) the id still lasts the session, so the device keeps one vote */
  let sessionDevice: string | null = null
  const self = {
    me: () => {
      const to = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('to') : null
      if (to) return to
      try {
        const saved = localStorage.getItem(meKey)
        // names saved before 2026-11-08 were JSON-encoded ("\"Priya\""); read both shapes
        return saved?.startsWith('"') ? (JSON.parse(saved) as string) : saved || null
      } catch {
        return null
      }
    },
    setMe: (name: string) => {
      try {
        localStorage.setItem(meKey, name)
      } catch {
        /* private mode: the name lasts until reload */
      }
    },
    pref: (k: string) => {
      try {
        return localStorage.getItem(prefKey(k))
      } catch {
        return null
      }
    },
    setPref: (k: string, v: string) => {
      try {
        localStorage.setItem(prefKey(k), v)
      } catch {
        /* private mode: it lasts the session */
      }
    },
    deviceId: () => {
      const stored = self.pref('device')
      if (stored) return stored
      sessionDevice ??= `d${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
      self.setPref('device', sessionDevice)
      return sessionDevice
    },
  }
  return self
}

export function createLocalDb(partyId = partyIdFromLocation()): PartyDb {
  const db: PartyDb = {
    partyId,
    list: (c) => read(key(partyId, c)) as never,
    add: (c, doc) => {
      const full = { id: newDocId(), at: new Date().toISOString(), ...doc } as never as Doc
      const k = key(partyId, c)
      write(k, [...read<Doc>(k), full])
      emit(k)
      return full as never
    },
    update: (c, id, patch) => {
      const k = key(partyId, c)
      write(k, read<Doc>(k).map((d) => (d.id === id ? { ...d, ...patch } : d)))
      emit(k)
    },
    remove: (c, id) => {
      const k = key(partyId, c)
      write(k, read<Doc>(k).filter((d) => d.id !== id))
      emit(k)
    },
    subscribe: (c, fn) => {
      const k = key(partyId, c)
      if (!listeners.has(k)) listeners.set(k, new Set())
      listeners.get(k)!.add(fn)
      return () => listeners.get(k)?.delete(fn)
    },
    ...createDeviceLocal(partyId),
  }
  return db
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(PREFIX)) emit(e.key)
  })
}

const CONVEX_URL = typeof import.meta !== 'undefined' ? (import.meta.env.VITE_CONVEX_URL as string | undefined) : undefined
const bootPartyId = resolvePartyId(!!CONVEX_URL)
/** true once this session is talking to the hosted backend under a real (non-'local') party id */
export const HOSTED = !!CONVEX_URL && bootPartyId !== 'local'

/** the one db the app uses: hosted when a Convex backend is configured, local (localStorage) otherwise */
export const partyDb: PartyDb = HOSTED ? createConvexDb(CONVEX_URL!, bootPartyId) : createLocalDb(bootPartyId)

/** React hook: the live list of a collection */
import { useEffect, useState } from 'react'
export function useCollection<T extends Doc = Doc>(c: Collection): T[] {
  const [v, setV] = useState<T[]>(() => partyDb.list<T>(c))
  useEffect(() => partyDb.subscribe(c, () => setV(partyDb.list<T>(c))), [c])
  return v
}
