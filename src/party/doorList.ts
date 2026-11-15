// The door ticks: who the host ticked off on the night. Host-only, so they live in this device's prefs and never in the party record.
import { partyDb } from './db'

const KEY = 'door-ticks'

/** guest keys (lowercase first names), as saved on this device */
export function readDoorTicks(): string[] {
  try {
    const v: unknown = JSON.parse(partyDb.pref(KEY) ?? '[]')
    return Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}

export const saveDoorTicks = (keys: readonly string[]) => partyDb.setPref(KEY, JSON.stringify(keys))
