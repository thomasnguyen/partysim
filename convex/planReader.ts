// The floor plan reader: one picture in, the vision model's reading out (rooms and openings in image pixels).
// The client (src/state/readPlan.ts) sends the picture it already rasterized and turns the answer into a draft
// HousePlan. Which model reads it is this deployment's environment, never the client's:
//   AI_PROXY_URL + AI_PROXY_TOKEN  Cloudflare Workers AI through the owner's ai-proxy (planReaderProxy.ts),
//                                  model PLAN_READER_MODEL, default Llama 4 Scout;
//   else ANTHROPIC_API_KEY         Claude Opus 5.5 with structured output;
//   else                           every call answers 'unavailable' and the host traces over the picture by hand.
import Anthropic from '@anthropic-ai/sdk'
import { v } from 'convex/values'
import { action } from './_generated/server'
import { internal } from './_generated/api'
import { PLAN_READ_SCHEMA, PLAN_READ_SYSTEM, planReadAsk, type RawPlanRead } from './planReaderPrompt'
import { PROXY_DEFAULT_MODEL, readViaProxy } from './planReaderProxy'

/** Opus 5.5 at medium effort: on the fixtures low effort lost a wall on a small picture, medium did not */
const MODEL = 'claude-opus-5-5'
/** a picture the client already scaled to the model's input size is well under this as base64 */
const MAX_BASE64 = 6_000_000
const TIMEOUT_MS = 120_000

export type PlanReadAnswer =
  | { status: 'ok'; read: RawPlanRead; usage: { input: number; output: number } }
  | { status: 'unavailable' | 'unreadable' | 'too-large' | 'failed'; message: string }

export const read = action({
  args: {
    image: v.string(),
    mediaType: v.union(v.literal('image/png'), v.literal('image/jpeg'), v.literal('image/webp')),
    width: v.number(),
    height: v.number(),
  },
  handler: async (ctx, { image, mediaType, width, height }): Promise<PlanReadAnswer> => {
    const proxyUrl = process.env.AI_PROXY_URL
    const proxyToken = process.env.AI_PROXY_TOKEN
    const apiKey = process.env.ANTHROPIC_API_KEY
    const off: PlanReadAnswer = { status: 'unavailable', message: 'The floor plan reader is not switched on for this site yet.' }
    if (!(proxyUrl && proxyToken) && !apiKey) return off
    if (image.length > MAX_BASE64) return { status: 'too-large', message: 'That picture is too big to read; try a smaller one.' }
    if (!(width > 0 && height > 0 && width <= 8000 && height <= 8000)) return { status: 'failed', message: 'The picture size did not come through.' }

    // Reserve one daily slot atomically before any model call. Invalid requests above do not use a slot.
    const granted: boolean = await ctx.runMutation(internal.planReaderQuota.reserve, { now: Date.now() })
    if (!granted) return { status: 'failed', message: 'The floor plan reader has reached its daily limit; try again tomorrow.' }

    if (proxyUrl && proxyToken) {
      const model = process.env.PLAN_READER_MODEL || PROXY_DEFAULT_MODEL
      const r = await readViaProxy({ url: proxyUrl, token: proxyToken, model }, { data: image, mediaType, width, height })
      if (r.ok) return { status: 'ok', read: r.read, usage: r.usage }
      // the detail names the failure, never the token or the picture
      if (r.status !== 'unreadable') console.error(`plan reader: ${model} via the proxy: ${r.detail} (${r.tries} tries)`)
      return { status: r.status, message: r.message }
    }
    return apiKey ? readWithClaude(apiKey, image, mediaType, width, height) : off
  },
})

async function readWithClaude(apiKey: string, image: string, mediaType: 'image/png' | 'image/jpeg' | 'image/webp', width: number, height: number): Promise<PlanReadAnswer> {
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1 })
  try {
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      // a refused read is re-run on the fallback model the API picks for that refusal
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: PLAN_READ_SCHEMA } },
      system: PLAN_READ_SYSTEM,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
            { type: 'text', text: planReadAsk(width, height) },
          ],
        },
      ],
    })
    if (res.stop_reason === 'refusal') return { status: 'failed', message: 'The reader would not read this picture.' }
    if (res.stop_reason === 'max_tokens') return { status: 'failed', message: 'The plan was too big to read in one go.' }
    const text = res.content.find((b) => b.type === 'text')
    if (!text || text.type !== 'text') return { status: 'failed', message: 'The reader gave no answer.' }
    const read = JSON.parse(text.text) as RawPlanRead
    if (!Array.isArray(read.rooms) || !Array.isArray(read.openings)) return { status: 'failed', message: 'The reader answered in the wrong shape.' }
    if (!read.is_floor_plan || !read.rooms.length) return { status: 'unreadable', message: read.not_a_plan_reason || 'That does not look like a floor plan.' }
    return { status: 'ok', read, usage: { input: res.usage.input_tokens, output: res.usage.output_tokens } }
  } catch (e) {
    // status codes only: an SDK error can echo request headers, and the key must never reach a log
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) {
      console.error('plan reader: the API key was refused', e.status)
      return { status: 'unavailable', message: 'The floor plan reader is switched off right now.' }
    }
    if (e instanceof Anthropic.RateLimitError) return { status: 'failed', message: 'The reader is busy; try again in a minute.' }
    if (e instanceof Anthropic.APIConnectionTimeoutError) return { status: 'failed', message: 'Reading took too long; try again, or a clearer picture.' }
    if (e instanceof Anthropic.APIError) {
      console.error('plan reader: API error', e.status)
      return { status: 'failed', message: 'The reader could not read this picture.' }
    }
    if (e instanceof SyntaxError) return { status: 'failed', message: 'The reader answered in the wrong shape.' }
    console.error('plan reader: unexpected error')
    return { status: 'failed', message: 'Something went wrong reading the picture.' }
  }
}
