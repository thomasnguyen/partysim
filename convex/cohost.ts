// Jack the co-host's backend: one question and the night as text in, Jack's words and one action id out. One model
// call at most, through the owner's ai-proxy (Cloudflare Workers AI, OpenAI-style chat completions with JSON schema),
// capped at cohostQuota.DAY_CAP a UTC day. Any status other than 'ok' carries no model text, and the client answers
// from its script (src/cohost/scripted.ts). Logs name the status and model only: never the token, question or night.
import { v } from 'convex/values'
import { action } from './_generated/server'
import { internal } from './_generated/api'
import { COHOST_SCHEMA, COHOST_SYSTEM, cohostAsk } from './cohostPrompt'
import { jsonIn } from './planReaderProxy'

/**
 * Llama 3.3 70B fp8-fast: on the dev deployment (2026-11-12, four questions, the boot house's night) it answered in
 * 1.8 to 2.9 s with one 6.9 s outlier, against 6.8 to 8.5 s for Llama 4 Scout, and kept to Jack's voice better.
 * It costs more neurons a call, which is why cohostQuota.DAY_CAP is low.
 */
const COHOST_DEFAULT_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast'

const QUESTION_MAX = 300
const CONTEXT_MAX = 6000
const HISTORY_MAX = 6
const HISTORY_TEXT_MAX = 600
const TIMEOUT_MS = 12_000

export type CohostAnswer = { status: 'ok'; say: string; action: unknown } | { status: 'unavailable' | 'busy' | 'too-long' | 'failed' }

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

export const ask = action({
  args: {
    question: v.string(),
    context: v.string(),
    history: v.array(v.object({ from: v.union(v.literal('host'), v.literal('jack')), text: v.string() })),
  },
  handler: async (ctx, { question, context, history }): Promise<CohostAnswer> => {
    const url = process.env.AI_PROXY_URL
    const token = process.env.AI_PROXY_TOKEN
    if (question.trim().length > QUESTION_MAX || context.length > CONTEXT_MAX) return { status: 'too-long' }
    if (!question.trim() || !context) return { status: 'failed' }
    if (!url || !token) return { status: 'unavailable' }
    const model = process.env.COHOST_MODEL || COHOST_DEFAULT_MODEL

    const granted: boolean = await ctx.runMutation(internal.cohostQuota.reserve, { now: Date.now() })
    if (!granted) return { status: 'busy' }

    const messages = [
      { role: 'system', content: COHOST_SYSTEM },
      ...history.slice(-HISTORY_MAX).map((m) => ({ role: m.from === 'host' ? 'user' : 'assistant', content: m.text.slice(0, HISTORY_TEXT_MAX) })),
      { role: 'user', content: cohostAsk(question.trim(), context) },
    ]
    const body = {
      model,
      messages,
      max_tokens: 200,
      temperature: 0.6,
      response_format: { type: 'json_schema', json_schema: { name: 'jack_reply', schema: COHOST_SCHEMA } },
    }
    const fail = (status: 'unavailable' | 'busy' | 'failed', why: string): CohostAnswer => {
      console.error(`cohost: ${model}: ${status} (${why})`)
      return { status }
    }

    const ctl = new AbortController()
    const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS)
    try {
      const res = await fetch(`${url.replace(/\/+$/, '')}/chat/completions`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
        body: JSON.stringify(body),
        signal: ctl.signal,
      })
      const raw = await res.text()
      if (res.status === 401 || res.status === 403) return fail('unavailable', `HTTP ${res.status}`)
      if (res.status === 429) return fail('busy', 'HTTP 429')
      if (res.status === 400 && /unknown model/i.test(raw)) return fail('unavailable', 'model not allowed by the proxy')
      if (!res.ok) return fail('failed', `HTTP ${res.status}`)
      let json: unknown
      try {
        json = JSON.parse(raw)
      } catch {
        return fail('failed', 'proxy body not JSON')
      }
      const choice = isRecord(json) && Array.isArray(json.choices) ? (json.choices[0] as unknown) : null
      const content = isRecord(choice) && isRecord(choice.message) ? choice.message.content : null
      let out: unknown
      try {
        out = typeof content === 'string' ? jsonIn(content) : content
      } catch {
        return fail('failed', 'reply not JSON')
      }
      if (!isRecord(out) || typeof out.say !== 'string' || !out.say.trim()) return fail('failed', 'reply missing say')
      return { status: 'ok', say: out.say, action: { id: out.action, look: out.look, events: out.events } }
    } catch (e) {
      return fail('failed', e instanceof Error && e.name === 'AbortError' ? 'timeout' : 'network')
    } finally {
      clearTimeout(timer)
    }
  },
})
