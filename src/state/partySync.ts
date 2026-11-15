// The host's house and night, saved so a guest's phone shows the real party and a reload keeps the host's plan.
// Imported for its side effect from main.tsx. See .kiro/specs/shared-party-record/design.md, "The house and the night".
// Lives in state/, not party/: party/ is domain code and may not import the store or ui (ARCHITECTURE.md, Layers).
import { ConvexClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import { useToy, snapshotOf, type PartySnapshot } from './store'
import { partyDb, HOSTED } from '../party/db'
import { isGuestBoot } from '../ui/inviteLink'

const LS_KEY = 'hauntplan.night'
/** the hosted host's newer fields (cues, arrangement), kept on this device too: a backend not yet pushed with them drops them */
const EXTRA_KEY = 'hauntplan.night.extra'
const DEBOUNCE_MS = 1000

const client = HOSTED ? new ConvexClient(import.meta.env.VITE_CONVEX_URL as string) : null

const readLocalSnapshot = (): PartySnapshot | null => {
  try {
    const raw = localStorage.getItem(LS_KEY)
    return raw ? (JSON.parse(raw) as PartySnapshot) : null
  } catch {
    return null
  }
}
const writeLocalSnapshot = (snapshot: PartySnapshot) => {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(snapshot))
  } catch {
    /* private mode: the night lasts the session */
  }
}

const guestsKey = () => `hauntplan.guests.${partyDb.partyId}`
/** the host's guest list: this device only, never in the party record guests can read */
const readGuests = (): string[] => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(guestsKey()) ?? '[]')
    return Array.isArray(v) ? v.filter((n): n is string => typeof n === 'string') : []
  } catch {
    return []
  }
}
const writeGuests = (names: string[]) => {
  try {
    if (names.length) localStorage.setItem(guestsKey(), JSON.stringify(names))
    else localStorage.removeItem(guestsKey())
  } catch {
    /* private mode: the list lasts the session */
  }
}

interface Extras {
  partyId: string
  cues?: PartySnapshot['night']['cues']
  arrangement?: PartySnapshot['decor']['arrangement']
}
const keepExtras = (snapshot: PartySnapshot) => {
  const extras: Extras = { partyId: partyDb.partyId, cues: snapshot.night.cues, arrangement: snapshot.decor.arrangement }
  try {
    localStorage.setItem(EXTRA_KEY, JSON.stringify(extras))
  } catch {
    /* private mode: the hosted save is all there is */
  }
}
/** a hosted snapshot without the newer fields takes this device's own copy of them, for the same party */
const withExtras = (snapshot: PartySnapshot): PartySnapshot => {
  let extras: Extras | null = null
  try {
    extras = JSON.parse(localStorage.getItem(EXTRA_KEY) ?? 'null') as Extras | null
  } catch {
    return snapshot
  }
  if (!extras || extras.partyId !== partyDb.partyId) return snapshot
  const night = snapshot.night
  return {
    ...snapshot,
    night: night.cues === undefined && extras.cues ? { ...night, cues: extras.cues } : night,
    decor: snapshot.decor.arrangement === undefined && extras.arrangement ? { ...snapshot.decor, arrangement: extras.arrangement } : snapshot.decor,
  }
}

let restored = false
/** true once a saved snapshot has replaced the boot defaults; callers that offer their own fallback (the guest page's link params) check this first */
export const hasRestoredNight = () => restored

/**
 * boot, before the first render settles: the hosted party's snapshot for `?p=`, else this device's own saved night.
 * `ownerHouseBooted`: the owner's house just replaced the sample, so a host snapshot naming a sample keeps it.
 */
export async function restorePartyNight(ownerHouseBooted = false) {
  const snapshot = client ? await client.query(api.parties.get, { partyId: partyDb.partyId }) : readLocalSnapshot()
  if (snapshot) {
    useToy.getState().restoreNight(client ? withExtras(snapshot as PartySnapshot) : (snapshot as PartySnapshot), ownerHouseBooted && !isGuestBoot())
    restored = true
  }
  // set directly, not through setGuestNames: the restored target stays what the night saved
  const names = isGuestBoot() ? [] : readGuests()
  if (names.length) useToy.setState((s) => ({ party: { ...s.party, guestNames: names } }))
}

let saveTimer = 0
const save = () => {
  const snapshot = snapshotOf(useToy.getState())
  if (client) {
    keepExtras(snapshot)
    // a backend not yet pushed with a newer optional field rejects it: save the rest rather than nothing, first without
    // the cues and the arrangement, then without the rooms' lights too
    const { cues: _cues, ...night } = snapshot.night
    const { arrangement: _arrangement, ...decor } = snapshot.decor
    const { roomSettings: _lights, ...older } = decor
    const args = { partyId: partyDb.partyId, ...snapshot }
    void client
      .mutation(api.parties.save, args)
      .catch(() => client.mutation(api.parties.save, { ...args, night, decor }))
      .catch(() => client.mutation(api.parties.save, { ...args, night, decor: older }))
  }
  if (!client) writeLocalSnapshot(snapshot)
}

/** the fields the snapshot is made of, by reference: the sim's summary push (four a second) is not one of them */
const snapshotKey = (s: ReturnType<typeof useToy.getState>) =>
  [s.plan, s.house, s.party.date, s.party.startMin, s.party.target, s.party.events, s.party.attraction, s.lookId, s.decorLevel, s.props, s.yardProps, s.budget, s.roomSettings, s.arrangement, s.party.cues] as const

/**
 * The host's side: a guest's read-only page never writes the party back. Only a change to something the snapshot
 * holds arms the save, since the store changes every quarter second while the party plays and a plain debounce on
 * "any change" would never fire.
 */
export function startPartySync() {
  if (isGuestBoot()) return
  useToy.subscribe((state, prev) => {
    const a = snapshotKey(state)
    const b = snapshotKey(prev)
    if (a.every((v, i) => Object.is(v, b[i]))) return
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(save, DEBOUNCE_MS)
  })
  useToy.subscribe((state, prev) => {
    if (state.party.guestNames !== prev.party.guestNames) writeGuests(state.party.guestNames)
  })
}
