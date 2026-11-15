// Entries, votes and standings over the party record (src/party/db.ts).
// No React and no store here: the store reads the boot leader from this file, so it must not import the store back.
//
// Entries live in `contest`: { by, costume, photo?: dataURL, device }.
// Votes live in `votes` as { by, kind: 'contest', entryId, device } (polls use `pollId`, never `kind`).
import { newDocId, type Collection, type Doc, type PartyDb } from './db'
import { INVENTED_NAMES, variantForName } from '../sim/names'
import { COSTUMES } from '../sim/types'

export interface Entry extends Doc {
  costume: string
  /** a 640 px square JPEG data URL, kept on the device that took it */
  photo?: string
  /** which device entered it (one entry per device) */
  device?: string
}
export interface ContestVote extends Doc {
  kind: 'contest'
  entryId: string
  device: string
}
export interface Standing {
  entry: Entry
  votes: number
}
export interface Leader {
  name: string
  costume: string
  /** the leader's contest photo (data URL locally, storage URL when hosted); absent when they entered without one */
  photo?: string
}

/* ---------- the crown switch ---------- */

/** the host's "Crown the leader in the party" switch; on unless turned off */
export const crownOn = (db: PartyDb) => db.pref('crown') !== '0'
export const setCrown = (db: PartyDb, on: boolean) => db.setPref('crown', on ? '1' : '0')

/* ---------- reads ---------- */

export const entries = (db: PartyDb) => db.list<Entry>('contest').filter((e) => typeof e.costume === 'string' && e.by)
export const contestVotes = (db: PartyDb) => db.list<ContestVote>('votes').filter((v) => v.kind === 'contest' && v.entryId)

/** most votes first; a tie goes to whoever entered first */
export const standings = (all: Entry[], votes: ContestVote[]): Standing[] => {
  const n = new Map<string, number>()
  for (const v of votes) n.set(v.entryId, (n.get(v.entryId) ?? 0) + 1)
  return all
    .map((entry, i) => ({ entry, votes: n.get(entry.id) ?? 0, i }))
    .sort((a, b) => b.votes - a.votes || a.i - b.i)
    .map(({ entry, votes }) => ({ entry, votes }))
}

/** the entry with the most votes, if anyone has voted */
export const leaderOf = (s: Standing[]): Leader | null => {
  if (!s[0] || s[0].votes === 0) return null
  const e = s[0].entry
  return { name: e.by, costume: e.costume, ...(e.photo ? { photo: e.photo } : {}) }
}

/** what the party should crown right now: the leader while the host's switch is on */
export const currentLeader = (db: PartyDb): Leader | null => (crownOn(db) ? leaderOf(standings(entries(db), contestVotes(db))) : null)

export const myEntry = (db: PartyDb, me: string | null) => {
  const dev = db.deviceId()
  const low = me?.trim().toLowerCase()
  return entries(db).find((e) => e.device === dev || (!!low && e.by.toLowerCase() === low)) ?? null
}
export const myVote = (db: PartyDb) => {
  const dev = db.deviceId()
  return contestVotes(db).find((v) => v.device === dev) ?? null
}

/* ---------- writes ---------- */

export const enter = (db: PartyDb, by: string, costume: string, photo?: string) => {
  const mine = myEntry(db, by)
  const doc = { by: by.trim().slice(0, 24), costume: costume.trim().slice(0, 40), device: db.deviceId(), ...(photo ? { photo } : {}) }
  if (mine) db.update<Entry>('contest', mine.id, doc)
  else db.add<Entry>('contest', doc)
}

/** one vote per device: a second tap moves it */
export const vote = (db: PartyDb, entryId: string, by: string) => {
  const mine = myVote(db)
  if (mine) {
    if (mine.entryId !== entryId) db.update<ContestVote>('votes', mine.id, { entryId })
  } else db.add<ContestVote>('votes', { by: by || 'guest', kind: 'contest', entryId, device: db.deviceId() })
}

/* ---------- the seed: a party nobody has entered yet still has a contest ---------- */

const SEED_COSTUMES = ['Haunted lighthouse', 'A very tired vampire', 'The Moth Queen', 'Swamp thing, formal', 'The last pumpkin']
/** invented guests from names.ts; early arrivals, so they are at the party when the contest runs */
const SEED_NAMES = [INVENTED_NAMES[10], INVENTED_NAMES[11], INVENTED_NAMES[0], INVENTED_NAMES[12], INVENTED_NAMES[4]].map((n) => n.split(' ')[0])
/** votes per seed entry: Hazel leads, Ignatius close behind */
const SEED_VOTES = [5, 4, 2, 1, 0]
const SEED_MINUTES_AGO = [190, 150, 95, 60, 25]
/**
 * The seeded winner's photo (Hazel, the haunted lighthouse): a drawn costume, never a face. A cardboard lighthouse on a
 * night porch, its lamp lit. An SVG data URL, so the image decodes anywhere an entry photo does.
 */
const SEED_WINNER_PHOTO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="640" viewBox="0 0 640 640">' +
      '<defs><radialGradient id="g" cx="50%" cy="22%" r="60%"><stop offset="0" stop-color="#ffd39a" stop-opacity=".75"/>' +
      '<stop offset=".35" stop-color="#ff8a3d" stop-opacity=".22"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a4a"/><stop offset="1" stop-color="#4b2a5e"/></linearGradient></defs>' +
      '<rect width="640" height="640" fill="url(#s)"/><rect width="640" height="640" fill="url(#g)"/>' +
      '<circle cx="520" cy="96" r="38" fill="#e9dcff"/><circle cx="536" cy="86" r="34" fill="#33204f"/>' +
      '<path d="M320 150 L40 70 L40 230 Z M320 150 L600 70 L600 230 Z" fill="#ffd39a" opacity=".28"/>' +
      '<rect x="0" y="540" width="640" height="100" fill="#2b1c2a"/>' +
      '<path d="M250 560 L278 220 L362 220 L390 560 Z" fill="#f3e4d6"/>' +
      '<path d="M266 380 L272 300 L368 300 L374 380 Z M256 520 L262 450 L378 450 L384 520 Z" fill="#c8402e"/>' +
      '<rect x="270" y="176" width="100" height="50" rx="8" fill="#ffcf7a"/><rect x="270" y="176" width="100" height="50" rx="8" fill="none" stroke="#4a2640" stroke-width="8"/>' +
      '<path d="M258 180 L320 120 L382 180 Z" fill="#4a2640"/><rect x="258" y="222" width="124" height="14" rx="4" fill="#4a2640"/>' +
      '<rect x="300" y="470" width="40" height="70" rx="20" fill="#4a2640"/>' +
      '<path d="M250 560 L210 620 M390 560 L430 620" stroke="#4a2640" stroke-width="10" stroke-linecap="round"/>' +
      '<g fill="#ff8a3d"><circle cx="110" cy="590" r="26"/><circle cx="540" cy="596" r="22"/></g>' +
      '</svg>',
  )

/** the contest seed, built declaratively (like seed.ts's buildSeedDocs) so a hosted party can write it in one `seedOnce` */
export function buildContestSeedDocs(): { collection: Collection; doc: Doc }[] {
  const docs: { collection: Collection; doc: Doc }[] = []
  const now = Date.now()
  const voters = INVENTED_NAMES.slice(20)
  let v = 0
  SEED_NAMES.forEach((by, i) => {
    const at = new Date(now - SEED_MINUTES_AGO[i] * 60_000).toISOString()
    const entryId = newDocId()
    // the seeded winner (Hazel, index 0) gets a sample photo so the stage shows it
    const photo = i === 0 ? SEED_WINNER_PHOTO : undefined
    docs.push({ collection: 'contest', doc: { id: entryId, seed: true, by, costume: SEED_COSTUMES[i], device: `seed-${i}`, at, ...(photo ? { photo } : {}) } })
    for (let k = 0; k < SEED_VOTES[i]; k++, v++) {
      docs.push({
        collection: 'votes',
        doc: { id: newDocId(), seed: true, by: voters[v % voters.length].split(' ')[0], kind: 'contest', entryId, device: `seed-v${v}`, at },
      })
    }
  })
  return docs
}

/** local adapter only: a hosted party's contest seed travels with ensureSeed's combined `seedOnce` call instead */
export function ensureContestSeed(db: PartyDb) {
  if (db.seedOnce) return
  if (db.pref('contest-seeded') || db.list('contest').length) return
  db.setPref('contest-seeded', '1')
  for (const { collection, doc } of buildContestSeedDocs()) db.add(collection, doc)
}

/* ---------- looks ---------- */

/** the guest's costume colour in the party */
export const discColors = (name: string) => {
  const c = COSTUMES[variantForName(name)]
  return { bg: c.body, fg: c.ink }
}

/** a picked photo, centre-cropped to a 640 px square JPEG data URL */
export const squarePhoto = (file: File, size = 640): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(img.naturalWidth, img.naturalHeight)
      const c = document.createElement('canvas')
      c.width = c.height = Math.min(size, s)
      c.getContext('2d')?.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      resolve(c.toDataURL('image/jpeg', 0.82))
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('not an image'))
    }
    img.src = url
  })
