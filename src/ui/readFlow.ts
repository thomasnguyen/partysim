// The upload flow's helpers around readPlan: the picture as tracing paper, the honest words for each phase, the
// sample floor-plan picture for strangers, and (dev only) a mock of a successful read so the success path can be seen.
import { layouts } from '../layout/samples'
import type { HousePlan } from '../layout/plan'
import { planFromLayout } from '../editor/compile'
import { readPlan, readPlanWith, type ReadPhase, type ReadResult, type Underlay } from '../state/readPlan'
import samplePlanUrl from '../assets/plans/sample-floorplan.png'
import sampleRead from '../assets/plans/sample-floorplan.read.json'
import type { RawPlanRead } from '../../convex/planReaderPrompt'

/** what each phase says under the sheet; the second line is the truth about how long it takes */
export const PHASE_WORDS: Record<ReadPhase, { title: string; sub: string }> = {
  preparing: { title: 'Getting the picture ready', sub: 'a moment' },
  reading: { title: 'Reading the rooms', sub: 'under half a minute' },
  drawing: { title: 'Drawing the walls', sub: 'nearly there' },
}

/** the mark on a plan that came out of a picture (shown as "Read from your floor plan") */
export const FROM_PICTURE = 'floor-plan picture'

/** how wide the picture is taken to be before anyone has scaled it: a house and a little yard */
const GUESS_WIDTH_M = 14

/**
 * The picture as tracing paper with no reader to measure it: the whole width is taken as GUESS_WIDTH_M metres and
 * the plan's origin sits one metre in from the top-left corner, so the sample's walls land on the drawing and the
 * owner drags them to fit. Null when the file is not a picture the browser can show (a PDF, a broken file).
 */
export const underlayFromFile = (file: File): Promise<Underlay | null> =>
  new Promise((resolve) => {
    if (!file.type.startsWith('image/')) return resolve(null)
    const src = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const pxPerMeter = img.naturalWidth / GUESS_WIDTH_M
      resolve({ src, widthPx: img.naturalWidth, heightPx: img.naturalHeight, pxPerMeter, originPx: { x: pxPerMeter, y: pxPerMeter } })
    }
    img.onerror = () => {
      URL.revokeObjectURL(src)
      resolve(null)
    }
    img.src = src
  })

/** the bundled fictional floor-plan picture, as a File, so "Try a sample floor plan" walks the same path a drop does */
export async function sampleFloorPlanFile(): Promise<File> {
  const blob = await (await fetch(samplePlanUrl)).blob()
  sampleBytes = blob.size
  return new File([blob], SAMPLE_FILE, { type: blob.type || 'image/png' })
}

/** the file name of the bundled picture; its answer is saved with the app, so reading it never asks the model */
const SAMPLE_FILE = 'sample-floor-plan.png'
const isSamplePicture = (f: File) => f.name === SAMPLE_FILE && f.size === sampleBytes

let sampleBytes = -1

/** the draft's doubts become the editor's checklist (what the reader was unsure of, first) */
export const withDoubts = (plan: HousePlan, doubts: string[]): HousePlan => ({ ...plan, corrections: [...doubts, ...plan.corrections.filter((c) => !doubts.includes(c))], provenance: FROM_PICTURE })

/* ---------- dev only: a pretend reader, so the success path can be designed before the real one lands ---------- */

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** `?mockread=ok|unreadable|failed|slow` on the dev server; nothing in a production build */
const MOCK = import.meta.env.DEV && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('mockread') : null

async function mockRead(file: File, onPhase?: (p: ReadPhase) => void): Promise<ReadResult> {
  const underlay = (await underlayFromFile(file)) ?? undefined
  onPhase?.('preparing')
  await wait(1100)
  onPhase?.('reading')
  await wait(MOCK === 'slow' ? 14000 : 3800)
  if (MOCK === 'unreadable') return { ok: false, reason: 'unreadable', message: 'That picture does not look like a floor plan.', underlay }
  if (MOCK === 'failed') return { ok: false, reason: 'failed', message: 'The reader did not answer.', underlay }
  onPhase?.('drawing')
  await wait(900)
  const base = planFromLayout(layouts[1])
  const plan: HousePlan = { ...base, id: `read-${Date.now().toString(36)}`, name: 'My house', rooms: base.rooms.map((r) => ({ ...r, confidence: 'estimated' as const })) }
  // measured the way a reader would: the sample picture's 14 m frontage spans 1008 of its 1228 px, 110 px in and 150 down
  const u: Underlay = underlay
    ? { ...underlay, pxPerMeter: (underlay.widthPx * (1008 / 1228)) / 14, originPx: { x: underlay.widthPx * (110 / 1228), y: underlay.widthPx * (150 / 1228) } }
    : { src: '', widthPx: 1228, heightPx: 748, pxPerMeter: 72, originPx: { x: 110, y: 150 } }
  return { ok: true, plan, underlay: u, doubts: ['The hall may be two rooms, the line between them was faint.', 'The back door could be a window.', 'Scale is from the 14 m label along the front; check one room.'] }
}

/** the reader, or in dev with `?mockread=` the pretend one */
export const read: typeof readPlan = (file, onPhase) =>
  isSamplePicture(file) ? readPlanWith(file, sampleRead as RawPlanRead, onPhase) : MOCK ? mockRead(file, onPhase) : readPlan(file, onPhase)
