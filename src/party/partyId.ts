// The id that scopes one party's docs on the hosted backend (Requirement 3, shared-party-record).
// Resolved once, at db.ts's module load, so the one `partyDb` singleton binds to the right adapter and id
// for the whole session: the link's `?p=` when a guest opened one, else this browser's own minted id.
import { loadPartyId, savePartyId } from '../local/houseStorage'

const mintId = () => {
  const bytes = new Uint8Array(12)
  crypto.getRandomValues(bytes)
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/**
 * `hosted` false: always 'local' (Requirement 3.4). `hosted` true: the link's `?p=`, else a party id this
 * browser already minted, else a fresh one, minted now and persisted so the host's own writes and every
 * invite link they copy from here on land in the same hosted party.
 */
export const resolvePartyId = (hosted: boolean): string => {
  const fromLink = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('p') : null
  if (fromLink) return fromLink
  if (!hosted) return 'local'
  const existing = loadPartyId()
  if (existing) return existing
  const id = mintId()
  savePartyId(id)
  return id
}
