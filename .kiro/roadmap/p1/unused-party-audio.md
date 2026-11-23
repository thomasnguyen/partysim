# unused-party-audio: the party record, the sound and the insight export only what other files use
- **Why:** `npm run unused` (knip) lists 47 unused exports and 9 unused exported types on main, and the steering says to run it before every commit, so real findings drown in old ones. Ten exports and one exported type are read by nothing outside their own file. `audition.ts` exports `cueLog`, an alias of `party.ts`'s `_cueLog` that nothing imports and the `__audition` dev handle does not carry, so both go; `party.ts` keeps its private `cueLog` list, which its `trace` still writes. This row clears src/party, src/audio and src/insight/analyze.ts so knip's list shrinks to what is left elsewhere. Nothing a viewer sees changes.
- **Size:** S · **After:** none · **Overlaps lane:** none. The other `unused-*` rows and `guests-80-copy` edit other files (`guests-80-copy` edits `src/sim/tuning.ts`, which this row does not touch). A test apply of every row on main 4150bbd passed `npm run check` together and alone.
- **Files:** `src/party/contest.ts`, `src/party/db.ts`, `src/party/seed.ts`, `src/audio/audition.ts`, `src/audio/party.ts`, `src/insight/analyze.ts`. Nothing else.
- **Read first:**
  - `knip.json` and `package.json`'s `unused` script (read only).
  - Each Find below. Every symbol it un-exports is used only inside its own file (`grep -rnw <name> src scripts convex` shows only that file, apart from words in comments and `w.cueLog`, which is the world's own field, not this symbol).
  - Deleted outright, because nothing reads them at all: the `cueLog` alias in `src/audio/audition.ts` (and `_cueLog` from its import), and `_cueLog` in `src/audio/party.ts`.
- **Before you change code:**
  - `mkdir -p docs/local/evidence/unused-party-audio && npx knip > docs/local/evidence/unused-party-audio/knip-before.txt; true`
  - `node scripts/shots.mjs --url "/?stage=plan" --eval "__toyStore.getState().pauseParty()" --eval "__toyStore.getState().seekParty(120)" --eval "new Promise((r) => setTimeout(r, 3000))" --same --note "nothing a viewer sees changes" --only before`
- **Steps:** every Find matches exactly once. Apply them in order.
1. `src/audio/audition.ts`. Find:
```ts

import { _cueLog, _liveMusic, audio, liveEngine } from './party'
import { doorbell, drinkingGame, drone, fanfare, gasp, lastCall, lowHit, scare, toast } from './cues'
```
Replace with:
```ts

import { _liveMusic, audio, liveEngine } from './party'
import { doorbell, drinkingGame, drone, fanfare, gasp, lastCall, lowHit, scare, toast } from './cues'
```
2. `src/audio/audition.ts`. Find:
```ts
exposeDev('__audition', { previewCue, recordMaster, startSpeakers, stopSpeakers, cues: CUES, renderCue, scripts: SCRIPT_NAMES })

/** cues the store diff fired, with AudioContext time (dev builds only) */
export const cueLog = _cueLog
```
Replace with:
```ts
exposeDev('__audition', { previewCue, recordMaster, startSpeakers, stopSpeakers, cues: CUES, renderCue, scripts: SCRIPT_NAMES })
```
3. `src/audio/party.ts`. Find:
```ts

/** internal: dev cue log, for audition.ts only */
export const _cueLog = () => cueLog.slice()

```
Delete it (replace with nothing).
4. `src/insight/analyze.ts`. Find:
```ts
/** a straight run of path lights: from (x, y) along facing yaw ((sin yaw, cos yaw)) for `length` metres */
export interface PathRun {
  x: number
```
Replace with:
```ts
/** a straight run of path lights: from (x, y) along facing yaw ((sin yaw, cos yaw)) for `length` metres */
interface PathRun {
  x: number
```
5. `src/insight/analyze.ts`. Find:
```ts
 */
export function sidePathRun(layout: Layout, site: Site = siteOf(layout)): PathRun | null {
  const W = layout.width
```
Replace with:
```ts
 */
function sidePathRun(layout: Layout, site: Site = siteOf(layout)): PathRun | null {
  const W = layout.width
```
6. `src/party/contest.ts`. Find:
```ts

export const entries = (db: PartyDb) => db.list<Entry>('contest').filter((e) => typeof e.costume === 'string' && e.by)
export const contestVotes = (db: PartyDb) => db.list<ContestVote>('votes').filter((v) => v.kind === 'contest' && v.entryId)

```
Replace with:
```ts

const entries = (db: PartyDb) => db.list<Entry>('contest').filter((e) => typeof e.costume === 'string' && e.by)
const contestVotes = (db: PartyDb) => db.list<ContestVote>('votes').filter((v) => v.kind === 'contest' && v.entryId)

```
7. `src/party/contest.ts`. Find:
```ts
/** the entry with the most votes, if anyone has voted */
export const leaderOf = (s: Standing[]): Leader | null => {
  if (!s[0] || s[0].votes === 0) return null
```
Replace with:
```ts
/** the entry with the most votes, if anyone has voted */
const leaderOf = (s: Standing[]): Leader | null => {
  if (!s[0] || s[0].votes === 0) return null
```
8. `src/party/contest.ts`. Find:
```ts

export const myEntry = (db: PartyDb, me: string | null) => {
  const dev = db.deviceId()
  const low = me?.trim().toLowerCase()
  return entries(db).find((e) => e.device === dev || (!!low && e.by.toLowerCase() === low)) ?? null
}
export const myVote = (db: PartyDb) => {
  const dev = db.deviceId()
```
Replace with:
```ts

const myEntry = (db: PartyDb, me: string | null) => {
  const dev = db.deviceId()
  const low = me?.trim().toLowerCase()
  return entries(db).find((e) => e.device === dev || (!!low && e.by.toLowerCase() === low)) ?? null
}
const myVote = (db: PartyDb) => {
  const dev = db.deviceId()
```
9. `src/party/db.ts`. Find:
```ts

export const partyIdFromLocation = () =>
  (typeof location !== 'undefined' && new URLSearchParams(location.search).get('p')) || 'local'
```
Replace with:
```ts

const partyIdFromLocation = () =>
  (typeof location !== 'undefined' && new URLSearchParams(location.search).get('p')) || 'local'
```
10. `src/party/db.ts`. Find:
```ts

export function createLocalDb(partyId = partyIdFromLocation()): PartyDb {
  const db: PartyDb = {
```
Replace with:
```ts

function createLocalDb(partyId = partyIdFromLocation()): PartyDb {
  const db: PartyDb = {
```
11. `src/party/seed.ts`. Find:
```ts
/** every doc the first load of a party seeds, built declaratively so a hosted party can write them all in one `seedOnce` */
export const buildSeedDocs = (): { collection: Collection; doc: Doc }[] => {
  const docs: { collection: Collection; doc: Doc }[] = []
```
Replace with:
```ts
/** every doc the first load of a party seeds, built declaratively so a hosted party can write them all in one `seedOnce` */
const buildSeedDocs = (): { collection: Collection; doc: Doc }[] => {
  const docs: { collection: Collection; doc: Doc }[] = []
```
- **Check:** `npm run check` passes. Then:
  - `npx knip > docs/local/evidence/unused-party-audio/knip-after.txt; true` and compare it with `knip-before.txt`: "Unused exports" goes from 47 to 37 and "Unused exported types" from 9 to 8. Every line that disappeared is in src/party, src/audio and src/insight/analyze.ts; no new line appears.
  - `node scripts/shots.mjs --only after`
  - `node scripts/shots.mjs --tag guest --url "/?invite=1&to=Mabel" --phone --click guest-door --press Escape --same --note "the guest page is unchanged"`

  Open `docs/local/evidence/unused-party-audio/compare.png` and check: both sides show the same night at 10 pm (the house, the guests, the timeline, the Vibe pill). The guests are at the same spots because the same seed replays the same night.
  - In `compare-guest.png` (`--same`): the guest page after the door is the same on both sides.
- **Watch out:**
  - Drop only the word `export ` (with its space). Leave doc comments, types and bodies as they are, except the deletions listed in Read first.
  - If `npm run check` says a symbol is "declared but its value is never read" and it is not in the delete list above, stop: the code moved since this brief was written.
  - `src/party/db.ts` is a side-effect module (it listens for the browser `storage` event when imported). This row only drops two `export` keywords there; do not move or remove anything else in it.
- **Do not touch:** any file not listed in Files, `knip.json`, `package.json`, `.design/`, anything under `convex/`.
- **Stop and set the row to `blocked` if:** any Find above does not match exactly once; knip's counts before are not 47 and 9; or the after shot differs from the before.
- **Done when:** knip no longer lists anything in src/party, src/audio and src/insight/analyze.ts, and the app looks the same.
- **Report:** row id `unused-party-audio`; lane `lane/unused-party-audio`; commit hash; evidence `docs/local/evidence/unused-party-audio/` (compare.png, compare-guest.png, knip-before.txt, knip-after.txt); the two knip counts before and after.
