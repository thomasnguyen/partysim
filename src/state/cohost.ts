// Jack the co-host's store: the panel's messages, the nudge, and the only place his actions run. It gathers the night
// into plain values (src/cohost/types.ts CohostInputs), asks the backend (convex/cohost.ts) and falls back to the
// script whenever that is off, busy, slow or malformed, so the host never sees an error.
// Side effect on import (browser only): polls the Flow insight every few seconds until the nudge has been shown once,
// and keeps a standing nudge in step with the Flow sentence.
import { ConvexHttpClient } from 'convex/browser'
import { create } from 'zustand'
import { api } from '../../convex/_generated/api'
import type { CohostAnswer } from '../../convex/cohost'
import { cardOf, canApply, clockAt } from '../cohost/cards'
import { CONTEXT_MAX, nightContext } from '../cohost/context'
import { byHeart, nudgeOf, scriptedReply, STARTERS } from '../cohost/scripted'
import type { CohostAction, CohostInputs, CohostMessage, CohostReply, CohostState } from '../cohost/types'
import { parseReply } from '../cohost/validate'
import { exposeDev } from '../dev'
import { fixOf, useInsight, type Beat } from '../insight/store'
import { dollars } from '../shop/catalog'
import { LOOKS, lookTotal, type LookId, type LookResult } from '../shop/looks'
import { shoppingList } from '../shop/shopList'
import { siteOf } from '../layout/derive'
import type { Layout, PlacedProp, PlacedYardProp } from '../layout/types'
import { PARTY_LENGTH_MIN, EVENT_PRESETS } from '../sim/types'
import { applyLook, undoLook } from './lookActions'
import { addBar, addFood, addSpeaker, useMusic, type PropBeat } from './musicBeat'
import { useToy } from './store'

const GREETING = 'Evening! I ran your night twice while you were picking candles. What shall we carve up?'
const KEEP = 30
const HISTORY = 6
const QUESTION_MAX = 300
/** the backend gives up at 12 s; the client a little after */
const ASK_TIMEOUT_MS = 12_500
/** a scripted reply still shows the typing dots this long, so it reads as an answer */
const TYPING_MS = 600
/** a replay that has not finished by then gets its follow-up line without counts */
const BEAT_WAIT_MS = 6000
const NUDGE_POLL_MS = 3000
/** no nudge before the rehearsal has some night behind it (party minutes) */
const NUDGE_AFTER_MIN = 30

/* ---------------- the night as plain values ---------------- */

let lookMemo: { layout: Layout; built: { id: LookId; name: string; line: string; r: LookResult; price: number }[] } | null = null
const looksOf = (layout: Layout) => {
  if (lookMemo?.layout !== layout) {
    const site = siteOf(layout)
    lookMemo = {
      layout,
      built: LOOKS.map((l) => {
        const r = l.build(layout, site)
        return { id: l.id, name: l.name, line: l.line, r, price: lookTotal(r, layout, l.id) }
      }),
    }
  }
  return lookMemo.built
}

function gather(): CohostInputs {
  const toy = useToy.getState()
  const ins = useInsight.getState()
  const { layout, props, yardProps, lookId, party } = toy
  const fix = fixOf(ins.action)
  const count = (k: PlacedYardProp['kind']) => yardProps.filter((p) => p.kind === k).length
  return {
    rooms: layout.rooms.filter((r) => (r.level ?? 0) === 0).map((r) => r.name),
    target: party.target,
    startMin: party.startMin,
    lengthMin: PARTY_LENGTH_MIN,
    minute: party.minute,
    events: party.events.map((e) => ({ at: e.at, duration: e.duration, label: e.label, preset: e.preset })),
    summary: party.summary,
    insight: {
      kind: ins.kind,
      sentence: ins.sentence,
      place: ins.place,
      minute: ins.minute,
      fix: fix && ins.action.id ? { id: ins.action.id, label: fix.label, button: fix.button } : null,
      replaying: !!ins.beat && !ins.beat.done,
    },
    yard: { speaker: count('speaker'), bar: count('bar'), food: count('food'), pathlights: count('pathlights'), fogmachine: count('fogmachine') },
    lookId,
    budget: toy.budget,
    shopTotal: shoppingList({ props, yardProps, layout, lookId, events: party.events, cues: party.cues }).total,
    looks: looksOf(layout).map((l) => ({
      id: l.id,
      name: l.name,
      line: l.line,
      price: l.price,
      totalAfter: shoppingList({ props: l.r.props, yardProps: l.r.yardProps, layout, lookId: l.id, events: party.events, cues: party.cues }).total,
    })),
  }
}

/** the insight read fresh from the live field when the heatmap is not already doing it */
const freshInsight = () => {
  if (!useInsight.getState().show) useInsight.getState().analyze()
}

/* ---------------- the backend ---------------- */

const CONVEX_URL = import.meta.env.VITE_CONVEX_URL as string | undefined
let client: ConvexHttpClient | null = null

async function askBackend(question: string, context: string, history: { from: 'host' | 'jack'; text: string }[]): Promise<CohostAnswer | null> {
  if (!CONVEX_URL || question.length > QUESTION_MAX || context.length > CONTEXT_MAX) return null
  client ??= new ConvexHttpClient(CONVEX_URL)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const late = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), ASK_TIMEOUT_MS)
    })
    return await Promise.race([client.action(api.cohost.ask, { question, context, history }), late])
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/* ---------------- what an offered action did, so undo can reverse exactly that ---------------- */

interface Offer {
  action: CohostAction
  /** filled in when the host taps the button */
  done?: {
    yardIds: Set<string>
    lookId: LookId | null
    props: PlacedProp[]
    yardProps: PlacedYardProp[]
    decorLevel: 0 | 1 | 2 | 3
    eventIds: string[]
  }
}
const offers = new Map<number, Offer>()
let nextId = 1
let watch: (() => void) | null = null

const patch = (list: CohostMessage[], id: number, p: Partial<CohostMessage>) => list.map((m) => (m.id === id ? { ...m, ...p } : m))
const trim = (list: CohostMessage[]) => {
  const kept = list.slice(-KEEP)
  for (const id of offers.keys()) if (!kept.some((m) => m.id === id)) offers.delete(id)
  return kept
}
const say = (text: string) => useCohost.setState((s) => ({ messages: trim([...s.messages, { id: nextId++, from: 'jack', text }]) }))

/** how a replay went: Jack is proud only of a count that really moved, and says so plainly when it did not */
function verdict(before: number, after: number, lowerIsBetter: boolean): 'better' | 'flat' | 'worse' {
  const gain = lowerIsBetter ? before - after : after - before
  const share = gain / Math.max(before, after, 1)
  if (gain >= 2 && share >= 0.25) return 'better'
  return gain < 0 && share <= -0.1 ? 'worse' : 'flat'
}
const FLAT = 'Barely a dent, and I will not pretend otherwise.'
const WORSE = 'That made it worse, and I will not pretend otherwise.'
const PROUD = 'A rehearsal, not a promise.'
const tail = (v: 'better' | 'flat' | 'worse', undo: string) => (v === 'better' ? PROUD : `${v === 'flat' ? FLAT : WORSE} ${undo}`)

/** the follow-up line from a finished same-seed replay, quoting its own before and after */
function insightLine(b: Beat): string {
  const at = clockAt(useToy.getState().party, b.minute)
  const next = 'Ask me what else to try.'
  switch (b.measure) {
    case 'stuck':
      return `Same night, replayed to ${at}: ${b.before} guests got stuck at ${b.place} before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, true), next)}`
    case 'loud':
      return `Same night, replayed to ${at}: ${b.before} guests were drowned out before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, true), next)}`
    case 'talk':
      return `Same night, replayed to ${at}: ${b.before} guests had talked in ${b.place} before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
    case 'fed':
      return `Same night, replayed to ${at}: ${b.before} plates served before, ${b.after} with ${b.fix}. ${tail(verdict(b.before, b.after, false), next)}`
    case 'wait':
      return `Same night, replayed to ${at}: the average wait for a drink went from ${b.before} to ${b.after} min with ${b.fix}. ${tail(verdict(b.before, b.after, true), next)}`
    default: {
      const unhandled: never = b.measure
      return unhandled
    }
  }
}

function musicLine(b: PropBeat): string {
  const at = clockAt(useToy.getState().party, b.minute)
  const undo = 'Undo is right there.'
  switch (b.kind) {
    case 'bar':
      return `Same night, replayed to ${at}: the average wait for a drink went from ${b.before} to ${b.after} min. ${tail(verdict(b.before, b.after, true), undo)}`
    case 'food':
      return `Same night, replayed to ${at}: ${b.before} plates served before, ${b.after} with the second table. ${tail(verdict(b.before, b.after, false), undo)}`
    case 'dance':
      return `Same night, replayed to ${at}: ${b.before} guests had danced before, ${b.after} now. ${tail(verdict(b.before, b.after, false), undo)}`
    default: {
      const unhandled: never = b.kind
      return unhandled
    }
  }
}

/** wait for a replay to finish, then post its line; without counts after BEAT_WAIT_MS */
function follow<T extends { done: boolean; generation: number }>(store: { getState: () => { beat: T | null }; subscribe: (f: (s: { beat: T | null }) => void) => () => void }, started: T, line: (b: T) => string, plain: string) {
  watch?.()
  let off = () => {}
  const timer = setTimeout(() => {
    off()
    watch = null
    say(plain)
  }, BEAT_WAIT_MS)
  off = store.subscribe((s) => {
    const b = s.beat
    if (!b || b.generation !== started.generation || !b.done) return
    clearTimeout(timer)
    off()
    watch = null
    say(line(b))
  })
  watch = () => {
    clearTimeout(timer)
    off()
  }
}

/** run the action; false when the store refused it */
function run(o: Offer): boolean {
  const a = o.action
  const toy = useToy.getState()
  const snap: NonNullable<Offer['done']> = {
    yardIds: new Set(toy.yardProps.map((p) => p.id)),
    lookId: toy.lookId,
    props: toy.props,
    yardProps: toy.yardProps,
    decorLevel: toy.decorLevel,
    eventIds: [],
  }
  switch (a.id) {
    case 'fix': {
      const was = useInsight.getState().beat
      const fixName = fixOf(useInsight.getState().action)?.label ?? 'the fix'
      useInsight.getState().fix()
      const b = useInsight.getState().beat
      if (!b || b === was) return false
      o.done = snap
      follow(useInsight, b, insightLine, `Done: ${fixName}. The replay was cut short, so run the night on to see the difference.`)
      return true
    }
    case 'add-bar':
    case 'add-food': {
      const was = useMusic.getState().beat
      const id = a.id === 'add-bar' ? addBar() : addFood()
      if (!id) return false
      o.done = snap
      const b = useMusic.getState().beat
      const what = a.id === 'add-bar' ? 'The second drinks table is out' : 'The second food table is out'
      if (b && b !== was && !b.done) follow(useMusic, b, musicLine, `${what}. The replay was cut short, so let the night run on and watch the line.`)
      else say(`${what}. It's early in the night, so there's nothing to compare yet; let it run and watch the line.`)
      return true
    }
    case 'add-speaker': {
      if (!addSpeaker()) return false
      o.done = snap
      say('The speaker is out on the back lawn. Watch who drifts over, and who drifts away to talk.')
      return true
    }
    case 'apply-look': {
      const l = gather().looks.find((x) => x.id === a.look)
      applyLook(a.look)
      if (useToy.getState().lookId !== a.look) return false
      o.done = snap
      say(l ? `${l.name} is going up. Your list is now ${dollars(l.totalAfter)} of ${dollars(useToy.getState().budget)}.` : 'The look is going up.')
      return true
    }
    case 'add-events': {
      const selected = toy.party.selectedEventId
      for (const e of a.events) snap.eventIds.push(useToy.getState().addEvent(e.preset, e.at))
      // adding selects the event and opens its editor; Jack's card already shows them
      useToy.setState((s) => ({ party: { ...s.party, selectedEventId: selected } }))
      o.done = snap
      const names = a.events.map((e) => EVENT_PRESETS[e.preset].label)
      say(`On the timeline: ${names.join(', ')}. Play the night through to watch them land.`)
      return true
    }
    default: {
      const unhandled: never = a
      return unhandled
    }
  }
}

function reverse(o: Offer) {
  const d = o.done
  if (!d) return
  const a = o.action
  switch (a.id) {
    case 'fix':
      return
    case 'add-bar':
    case 'add-food':
    case 'add-speaker': {
      watch?.()
      watch = null
      const toy = useToy.getState()
      for (const p of toy.yardProps) if (!d.yardIds.has(p.id)) toy.removeYardProp(p.id)
      // putting out a yard thing drops the applied look's name; put it back
      useToy.setState({ lookId: d.lookId })
      return
    }
    case 'apply-look':
      undoLook()
      // a look that was on before Jack's goes back exactly as it was
      if (d.lookId !== null) useToy.setState({ props: d.props, yardProps: d.yardProps, decorLevel: d.decorLevel, lookId: d.lookId })
      return
    case 'add-events': {
      const toy = useToy.getState()
      for (const id of d.eventIds) toy.removeEvent(id)
      return
    }
    default: {
      const unhandled: never = a
      return unhandled
    }
  }
}

/* ---------------- the store ---------------- */

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))
let nudgeSeen = false

export const useCohost = create<CohostState>((set, get) => ({
  open: false,
  setOpen: (open) => {
    if (open) nudgeSeen = true
    set((s) => ({
      open,
      nudge: open ? null : s.nudge,
      messages: open && !s.messages.length ? [{ id: nextId++, from: 'jack', text: GREETING }] : s.messages,
    }))
  },
  messages: [],
  busy: false,
  nudge: null,
  dismissNudge: () => {
    nudgeSeen = true
    set({ nudge: null })
  },
  starters: STARTERS,
  ask: async (question) => {
    const q = question.trim()
    if (get().busy || !q) return
    const pending = nextId++
    const history = get()
      .messages.filter((m) => !m.pending && m.text)
      .slice(-HISTORY)
      .map((m) => ({ from: m.from, text: m.text }))
    set((s) => ({ busy: true, messages: trim([...s.messages, { id: nextId++, from: 'host', text: q }, { id: pending, from: 'jack', text: '', pending: true }]) }))
    let reply: CohostReply | null = null
    let inputs: CohostInputs | null = null
    try {
      freshInsight()
      inputs = gather()
      const t0 = performance.now()
      // his own questions never go to the model: the script reads the same night and answers them with an action
      const answer = byHeart(q, nudgeOf(inputs)) ? null : await askBackend(q, nightContext(inputs), history)
      // the night may have moved while the model thought: check the action against it as it is now
      inputs = gather()
      if (answer?.status === 'ok') reply = parseReply({ say: answer.say, action: answer.action }, inputs)
      if (!reply) {
        await wait(Math.max(0, TYPING_MS - (performance.now() - t0)))
        inputs = gather()
        reply = scriptedReply(q, inputs)
      }
    } catch {
      // never reject: whatever went wrong, the script answers
      try {
        inputs = gather()
        reply = scriptedReply(q, inputs)
      } catch {
        reply = { say: 'My candle flickered. Ask me that again?', action: null, source: 'scripted' }
      }
    }
    const card = reply.action && inputs ? cardOf(reply.action, inputs) : null
    if (card && reply.action) offers.set(pending, { action: reply.action })
    set((s) => ({
      busy: false,
      messages: patch(s.messages, pending, { pending: false, text: reply.say, ...(card ? { card, state: 'offered' as const } : {}) }),
    }))
  },
  act: (id) => {
    const o = offers.get(id)
    const m = get().messages.find((x) => x.id === id)
    if (!o || !m || m.state !== 'offered' || o.done) return
    if (!canApply(o.action, gather())) {
      say("That's already done, or the night has moved on. Ask me again and I'll look afresh.")
      return
    }
    // the card reads Done before the follow-up line lands under it
    set((s) => ({ messages: patch(s.messages, id, { state: 'done' }) }))
    let ok = false
    try {
      ok = run(o)
    } catch {
      ok = false
    }
    if (!ok) {
      o.done = undefined
      set((s) => ({ messages: patch(s.messages, id, { state: 'offered' }) }))
      say("I couldn't do that one just now. The night may have changed under me; try again in a moment.")
    }
  },
  undo: (id) => {
    const o = offers.get(id)
    const m = get().messages.find((x) => x.id === id)
    if (!o?.done || !m || m.state !== 'done' || !m.card?.undoable) return
    reverse(o)
    o.done = undefined
    set((s) => ({ messages: patch(s.messages, id, { state: 'offered' }) }))
  },
}))

/* ---------------- the nudge: once per page load, from the live insight ---------------- */

if (typeof window !== 'undefined') {
  const poll = setInterval(() => {
    if (nudgeSeen || useCohost.getState().open) {
      clearInterval(poll)
      return
    }
    const toy = useToy.getState()
    if (toy.stage !== 'plan' || toy.cinematic || toy.party.minute < NUDGE_AFTER_MIN) return
    freshInsight()
    const n = nudgeOf(gather())
    if (!n) return
    nudgeSeen = true
    clearInterval(poll)
    useCohost.setState({ nudge: n })
  }, NUDGE_POLL_MS)
  // while the nudge stands, it follows the Flow sentence as the night plays on, so the two always name the same time
  useInsight.subscribe((s, p) => {
    const shown = useCohost.getState().nudge
    if (!shown || (s.sentence === p.sentence && s.place === p.place && s.action === p.action)) return
    const n = nudgeOf(gather())
    if (n && n.text !== shown.text) useCohost.setState({ nudge: n })
  })
}

/** the console's handle on Jack (tasks 2.4 and 2.6 check him through it) */
const devHandle = {
  useCohost,
  gather,
  nightContext: () => nightContext(gather()),
  parseReply: (raw: unknown) => parseReply(raw, gather()),
  cardOf: (a: CohostAction) => cardOf(a, gather()),
  scriptedReply: (q: string) => scriptedReply(q, gather()),
  ask: (q: string) => useCohost.getState().ask(q),
  act: (id: number) => useCohost.getState().act(id),
  undo: (id: number) => useCohost.getState().undo(id),
  /** post a Jack line offering any action, as if a reply had carried it (checks act and undo on each action); its id, or null when it cannot apply */
  offer: (a: CohostAction, text = 'Offered from the console.') => {
    const card = cardOf(a, gather())
    if (!card) return null
    const id = nextId++
    offers.set(id, { action: a })
    useCohost.setState((s) => ({ messages: trim([...s.messages, { id, from: 'jack', text, card, state: 'offered' }]) }))
    return id
  },
}
export type CohostDev = typeof devHandle
exposeDev('__cohost', devHandle)
