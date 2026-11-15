// Tells the party, once per guest per device, when the guest's invite first loaded. Stores a name and a time, nothing else.
import { partyDb } from './db'
import type { OpenDoc } from './seed'

const keyOf = (name: string) => `opened-${name.trim().split(/\s+/)[0]?.toLowerCase() ?? ''}`

/** never throws into the page: a backend that rejects `opens` (not yet pushed) leaves the invite as it was */
export function recordOpen(name: string, firstLoadAt: string) {
  try {
    const k = keyOf(name)
    if (partyDb.pref(k)) return
    partyDb.setPref(k, firstLoadAt)
    try {
      partyDb.add<OpenDoc>('opens', { by: name, at: firstLoadAt })
    } catch {
      partyDb.setPref(k, '')
    }
  } catch {
    /* the page matters more than the count */
  }
}
