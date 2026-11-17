// Reading a floor plan picture into a draft HousePlan: the contract between the upload flow (ui) and the reader
// (convex/planReader.ts, a Convex action that asks a vision model). The picture always becomes tracing paper;
// when the backend has no model key the answer is 'unavailable' and the host traces over it by hand.
//
// preparing: the file becomes a picture (a PDF's first page rasterized by a lazily loaded pdf.js), the underlay
// and a copy sized for the model; reading: the action (upload + model); drawing: readDraft turns the reading
// into a tiled, compiled plan in metres whose pxPerMeter/originPx put it exactly over the picture.
import { ConvexHttpClient } from 'convex/browser'
import { api } from '../../convex/_generated/api'
import type { PlanReadAnswer } from '../../convex/planReader'
import type { RawPlanRead } from '../../convex/planReaderPrompt'
import type { HousePlan } from '../layout/plan'

/** what the flow can truthfully say is happening; the reader calls onPhase as each one starts */
export type ReadPhase = 'preparing' | 'reading' | 'drawing'

/** the uploaded picture laid under the editor, aligned so plan metres land on the drawing */
export interface Underlay {
  /** an object or data URL of the picture (a PDF's first page, rasterized) */
  src: string
  widthPx: number
  heightPx: number
  /** image pixels per plan metre, from the plan's dimension labels or the model's estimate */
  pxPerMeter: number
  /** the image pixel that sits at plan (0, 0) */
  originPx: { x: number; y: number }
}

export type ReadResult =
  | { ok: true; plan: HousePlan; underlay: Underlay; /** what the reader was unsure of, in plain words */ doubts: string[] }
  | {
      ok: false
      /** unavailable: no reader on this backend; unreadable: not a floor plan; failed: anything else */
      reason: 'unavailable' | 'unreadable' | 'too-large' | 'failed'
      message: string
      /** present whenever the picture itself loaded, so the host can still trace over it */
      underlay?: Underlay
    }

/** accepts PNG, JPEG, WebP and PDF */
export const PLAN_FILE_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'

const MAX_FILE_BYTES = 30 * 1024 * 1024
/** the tracing paper keeps detail but not a phone camera's 48 MP */
const UNDERLAY_MAX_EDGE = 4096
/** the model reads up to 2576 px on the long edge; 2048 keeps small labels legible at about 4k image tokens */
const MODEL_MAX_EDGE = 2048
const MODEL_MAX_PIXELS = 3_700_000
/** the action's own limit is 6 MB of base64; above this a PNG is re-encoded as JPEG */
const PNG_BASE64_LIMIT = 3_500_000
const READ_TIMEOUT_MS = 180_000
/** the saved reading's 'reading' phase is held this long so the sheet can be read; drawing takes its own time */
const SAVED_PHASE_MS = 900

const CONVEX_URL = import.meta.env.VITE_CONVEX_URL as string | undefined
let client: ConvexHttpClient | null = null

const canvasOf = (w: number, h: number) => {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}
const ctx2d = (c: HTMLCanvasElement) => {
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('no 2d canvas')
  return g
}

/** a copy no longer than `edge` on its long side and no more than `pixels` in area, on white */
function fit(src: CanvasImageSource, w: number, h: number, edge: number, pixels = Infinity): HTMLCanvasElement {
  const k = Math.min(1, edge / Math.max(w, h), Math.sqrt(pixels / (w * h)))
  const c = canvasOf(w * k, h * k)
  const g = ctx2d(c)
  g.fillStyle = '#fff'
  g.fillRect(0, 0, c.width, c.height)
  g.imageSmoothingQuality = 'high'
  g.drawImage(src, 0, 0, c.width, c.height)
  return c
}

/** page 1 of a PDF at about UNDERLAY_MAX_EDGE on its long side; pdf.js loads only when a PDF arrives */
async function pdfPage(file: File): Promise<HTMLCanvasElement> {
  const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const doc = await task.promise
    const page = await doc.getPage(1)
    const base = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(6, UNDERLAY_MAX_EDGE / Math.max(base.width, base.height)) })
    const c = canvasOf(viewport.width, viewport.height)
    const g = ctx2d(c)
    g.fillStyle = '#fff'
    g.fillRect(0, 0, c.width, c.height)
    await page.render({ canvas: c, viewport }).promise
    return c
  } finally {
    void task.destroy()
  }
}

/** the picture at underlay size; images keep their EXIF orientation */
async function loadPicture(file: File): Promise<HTMLCanvasElement> {
  if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) return pdfPage(file)
  const bmp = await createImageBitmap(file)
  try {
    return fit(bmp, bmp.width, bmp.height, UNDERLAY_MAX_EDGE)
  } finally {
    bmp.close()
  }
}

/** clockwise quarter turns of a canvas */
function turned(c: HTMLCanvasElement, turns: number): HTMLCanvasElement {
  const q = ((turns % 4) + 4) % 4
  if (!q) return c
  const out = q % 2 ? canvasOf(c.height, c.width) : canvasOf(c.width, c.height)
  const g = ctx2d(out)
  g.translate(out.width / 2, out.height / 2)
  g.rotate((q * Math.PI) / 2)
  g.drawImage(c, -c.width / 2, -c.height / 2)
  return out
}

const blobUrl = (c: HTMLCanvasElement) =>
  new Promise<string>((done, fail) => c.toBlob((b) => (b ? done(URL.createObjectURL(b)) : fail(new Error('could not encode the picture'))), 'image/png'))

/** base64 for the action: PNG for line drawings, JPEG when a photo of a plan would be too heavy as PNG */
function encode(c: HTMLCanvasElement): { image: string; mediaType: 'image/png' | 'image/jpeg' } {
  const png = c.toDataURL('image/png').split(',')[1]
  if (png.length <= PNG_BASE64_LIMIT) return { image: png, mediaType: 'image/png' }
  return { image: c.toDataURL('image/jpeg', 0.9).split(',')[1], mediaType: 'image/jpeg' }
}

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, fail) => setTimeout(() => fail(new Error('timeout')), ms))])

export const readPlan = (file: File, onPhase?: (p: ReadPhase) => void): Promise<ReadResult> => readPicture(file, onPhase)

/**
 * The same flow answered by a reading saved with the app: no action, no quota, no backend. Only the bundled
 * sample picture uses it, and the phases are held briefly so the sheet still reads.
 */
export const readPlanWith = (file: File, saved: RawPlanRead, onPhase?: (p: ReadPhase) => void): Promise<ReadResult> => readPicture(file, onPhase, saved)

const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

async function readPicture(file: File, onPhase?: (p: ReadPhase) => void, saved?: RawPlanRead): Promise<ReadResult> {
  onPhase?.('preparing')
  if (file.size > MAX_FILE_BYTES) return { ok: false, reason: 'too-large', message: `${file.name} is over 30 MB; export a smaller picture of the plan.` }

  let picture: HTMLCanvasElement
  try {
    picture = await loadPicture(file)
  } catch {
    return { ok: false, reason: 'unreadable', message: `${file.name} would not open as a picture or a PDF.` }
  }
  const sent = fit(picture, picture.width, picture.height, MODEL_MAX_EDGE, MODEL_MAX_PIXELS)
  const pixels = ctx2d(sent).getImageData(0, 0, sent.width, sent.height)
  /** model pixels -> underlay pixels */
  const k = picture.width / sent.width

  // the reader's geometry loads with the first picture, not with the first frame
  const { draftFromRead, guessUnderlay } = await import('../editor/readDraft')
  // the tracing paper on its own, placed by where the ink is, for every answer that is not a plan
  const guess = guessUnderlay(pixels)
  const plain = async (): Promise<Underlay> => ({
    src: await blobUrl(picture),
    widthPx: picture.width,
    heightPx: picture.height,
    pxPerMeter: guess.pxPerMeter * k,
    originPx: { x: guess.originPx.x * k, y: guess.originPx.y * k },
  })
  const notRead = async (reason: 'unavailable' | 'unreadable' | 'too-large' | 'failed', message: string): Promise<ReadResult> => ({
    ok: false,
    reason,
    message,
    underlay: await plain(),
  })

  let reading: RawPlanRead
  if (saved) {
    // the bundled sample: a saved reading stands in for the action, which is never called
    onPhase?.('reading')
    await pause(SAVED_PHASE_MS)
    reading = saved
  } else {
    if (!CONVEX_URL) return notRead('unavailable', 'Reading plans needs the hosted backend; trace over the picture instead.')
    client ??= new ConvexHttpClient(CONVEX_URL)
    const { image, mediaType } = encode(sent)

    onPhase?.('reading')
    let answer: PlanReadAnswer
    try {
      answer = await withTimeout(client.action(api.planReader.read, { image, mediaType, width: sent.width, height: sent.height }), READ_TIMEOUT_MS)
    } catch (e) {
      // a backend that has never had the reader deployed is the same as one with the reader off
      if (e instanceof Error && /Could not find public function/i.test(e.message)) return notRead('unavailable', 'Reading plans is not switched on yet; trace over the picture instead.')
      if (e instanceof Error && e.message === 'timeout') return notRead('failed', 'Reading took too long; trace over the picture, or try again.')
      return notRead('failed', 'The plan could not be read just now; trace over the picture, or try again.')
    }
    if (answer.status !== 'ok') return notRead(answer.status, answer.message)
    reading = answer.read
  }

  onPhase?.('drawing')
  try {
    const draft = draftFromRead(reading, pixels)
    const shown = turned(picture, draft.turns)
    // the turned picture's pixels relate to the turned model copy by the same factor k
    const underlay: Underlay = {
      src: await blobUrl(shown),
      widthPx: shown.width,
      heightPx: shown.height,
      pxPerMeter: draft.pxPerMeter * k,
      originPx: { x: draft.originPx.x * k, y: draft.originPx.y * k },
    }
    // a saved reading must not say a model read this picture just now
    const plan: HousePlan = saved
      ? {
          ...draft.plan,
          provenance: 'sample floor plan picture, from a saved reader answer',
          assumptions: draft.plan.assumptions.map((a) => (/by an AI reader/.test(a) ? 'Traced from the bundled sample floor plan picture with the reader\'s earlier answer for it, saved with the app (nothing was read just now); the picture stays under the editor so you can check every wall.' : a)),
        }
      : draft.plan
    return { ok: true, plan, underlay, doubts: draft.doubts }
  } catch {
    return notRead('failed', 'The reading could not be turned into rooms; trace over the picture instead.')
  }
}
