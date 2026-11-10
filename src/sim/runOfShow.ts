// The run of show: the detail behind every event preset (what guests read, who runs it, what to bring, the prize, the
// music and lights cues), the merge that fills a host's changes from the preset, and the night as one readable sheet.
// Pure data, layer 2. The event editor edits it, the guest page's Tonight reads it, the tag shows the cue over the spot.
// Voice: short, warm, a little wicked, never graphic. Nothing here claims a result; a pitch says what happens, not how well.
import { PLACES, type EventDetail, type EventStyle, type LightsCue, type PartyEvent, type PresetId } from './types'
import { formatClock } from './clock'
import { rulesOf, twistOf } from './games'

const NONE: EventDetail = { pitch: '', runBy: '', bring: '', prize: '', music: '', lights: 'as-is', categories: [], secret: false }
const d = (p: Partial<EventDetail>): EventDetail => ({ ...NONE, ...p })

/** a full sheet for every preset, so a stranger never opens an empty form */
const DETAILS: Record<PresetId, EventDetail> = {
  'beer-pong': d({ pitch: 'Cups on the long table. Winners stay on, losers pour.', bring: 'A steady hand', prize: 'Bragging rights and the last cold one', music: 'Loud, no slow songs', lights: 'as-is' }),
  'flip-cup': d({ pitch: 'Two teams, one table, flip it or lose it.', prize: 'The losers refill for the rest of the night', music: 'Anything with a drop', lights: 'as-is' }),
  'mummy-wrap': d({ pitch: 'Wrap your partner head to toe before the song ends.', bring: 'A partner you trust with your face', prize: 'Best mummy picks the next song', music: 'One song, about three minutes', lights: 'as-is' }),
  'pumpkin-carving': d({ pitch: 'A pumpkin and a knife each. Light them all at the end.', bring: 'Your own pumpkin if you have one', prize: 'Spookiest and goofiest get a candle inside', music: 'Something slow and spooky', lights: 'up' }),
  'apple-bobbing': d({ pitch: 'Hands behind your back, face in the tub.', bring: 'Nothing you mind getting wet', prize: 'Most apples picks the movie', music: 'Carnival organ, loud', lights: 'as-is' }),
  'dance-off': d({ pitch: 'A circle opens. Two step in. The crowd decides.', bring: 'Shoes you can move in', prize: 'Last one standing owns the playlist', music: 'The dance playlist, thirty seconds a round', lights: 'down' }),
  karaoke: d({ pitch: 'One mic, lyrics on the TV, the room is on your side.', bring: 'A song you know by heart', prize: 'Loudest applause gets the encore', music: 'The karaoke queue', lights: 'down' }),
  'scavenger-hunt': d({ pitch: 'Ten clues hidden around the house. Teams of three or four.', bring: 'A phone with a camera', prize: 'First team back gets first pick of dessert', music: 'Whatever is on', lights: 'as-is' }),
  'photo-booth': d({ pitch: 'A backdrop, a box of props, three poses each.', bring: 'Your best face', prize: 'The best shot goes on the wall', music: 'Whatever is on', lights: 'up' }),
  custom: d({ pitch: 'A game of the host’s own. Rules in the box.', lights: 'as-is' }),
  food: d({ pitch: 'The potluck lands on the long table. Come hungry, in costume.', music: 'Dinner playlist, quiet enough to talk', lights: 'up' }),
  costume: d({
    pitch: 'Everyone on the stage. The crowd cheers, the votes on this page break ties.',
    bring: 'The costume, obviously',
    prize: 'A crown, and the confetti',
    music: 'A runway beat',
    lights: 'down',
    categories: ['Scariest', 'Funniest', 'Best homemade', 'Best pair'],
  }),
  toast: d({ pitch: 'Glasses up at the bar. One short speech, one word from the whole yard.', bring: 'Something to raise', music: 'Music off for a minute', lights: 'up' }),
  movie: d({ pitch: 'Lights down in the living room. The poll picks the film.', bring: 'A blanket, if you scare easy', music: 'The film', lights: 'off' }),
  dj: d({ pitch: 'Decks by the speaker, a dance floor round them. Requests at the booth.', bring: 'One song request, nothing slow', music: 'The DJ’s set, no slow ones', lights: 'down' }),
  'last-call': d({ pitch: 'One more round, then the gate. Thanks for coming.', music: 'The slow one', lights: 'up' }),
  scare: d({ pitch: 'The reaper wakes. Nobody is told when.', secret: true }),
}

/** the whole sheet for an event: its preset's default under the host's changes (a game with no preset gets the custom sheet) */
export const detailOf = (ev: Pick<PartyEvent, 'preset' | 'kind' | 'detail'>): EventDetail => {
  const base = DETAILS[ev.preset ?? (ev.kind === 'scare' ? 'scare' : 'custom')]
  return ev.detail ? { ...base, ...ev.detail } : base
}
/**
 * The host's sheet after a change: fields back at the preset's value (or set to undefined) drop out, so `detail` only
 * ever holds what differs; undefined when nothing does.
 */
export const withDetail = (ev: Pick<PartyEvent, 'preset' | 'kind' | 'detail'>, patch: Partial<EventDetail>): Partial<EventDetail> | undefined => {
  const base = DETAILS[ev.preset ?? (ev.kind === 'scare' ? 'scare' : 'custom')]
  const next: Record<string, unknown> = { ...ev.detail }
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || JSON.stringify(v) === JSON.stringify(base[k as keyof EventDetail])) delete next[k]
    else next[k] = v
  }
  return Object.keys(next).length ? next : undefined
}
/** which fields the host changed away from the preset (an empty array means the sheet is all default) */
export const changedFields = (ev: Pick<PartyEvent, 'preset' | 'kind' | 'detail'>): (keyof EventDetail)[] => {
  if (!ev.detail) return []
  const base = DETAILS[ev.preset ?? (ev.kind === 'scare' ? 'scare' : 'custom')]
  return (Object.keys(ev.detail) as (keyof EventDetail)[]).filter((k) => JSON.stringify(ev.detail![k]) !== JSON.stringify(base[k]))
}

export const LIGHTS: { id: LightsCue; label: string; says: string }[] = [
  { id: 'as-is', label: 'As is', says: '' },
  { id: 'down', label: 'Down', says: 'lights down' },
  { id: 'off', label: 'Off', says: 'lights off' },
  { id: 'up', label: 'Up', says: 'lights up' },
]
export const lightsSays = (l: LightsCue) => LIGHTS.find((x) => x.id === l)?.says ?? ''

/** where a style's crowd stands when the host left the place on 'auto' */
const STYLE_WHERE: Record<EventStyle, string> = {
  stage: 'at the stage',
  table: 'at the long table',
  bar: 'at the bar',
  reaper: 'by the reaper',
  circle: 'on the patio',
  dj: 'at the DJ booth',
  none: 'all over the house',
}
/** where an event happens, in words a guest can walk to: its named place, else where its shape gathers */
export const whereWord = (ev: Pick<PartyEvent, 'place' | 'style'>): string => {
  if (ev.place === 'pin') return 'where the ring is'
  if (ev.place !== 'auto') {
    const p = PLACES.find((p) => p.id === ev.place)
    if (p) return /^(the|back|front)/i.test(p.label) ? `at ${p.label.toLowerCase()}` : `in the ${p.label.toLowerCase()}`
  }
  return STYLE_WHERE[ev.style]
}

/** the events a guest may see, in time order: everything the host did not keep secret, with a label */
export const tonightOf = (events: readonly PartyEvent[]): PartyEvent[] =>
  [...events].filter((e) => e.label.trim() && !detailOf(e).secret).sort((a, b) => a.at - b.at)

/** the night as a plain-text sheet the host can paste anywhere: one block per event, time first, cues last */
export const runOfShowText = (events: readonly PartyEvent[], startMin: number, dateLine: string): string => {
  const clock = (m: number) => formatClock(startMin + m, { minutes: 'nonzero' })
  const lines: string[] = [`Run of show · ${dateLine}`, `${clock(0)} Doors open`, '']
  for (const ev of [...events].sort((a, b) => a.at - b.at)) {
    const det = detailOf(ev)
    const twist = twistOf(ev)
    lines.push(`${clock(ev.at)} to ${clock(ev.at + ev.duration)} · ${ev.label}${twist ? ` (${twist.name})` : ''}${det.secret ? ' · not on the invite' : ''}`)
    lines.push(`  ${whereWord(ev)} · run by ${det.runBy || 'you'}`)
    if (det.pitch) lines.push(`  ${det.pitch}`)
    const rules = rulesOf(ev)
    if (rules?.supplies.length) lines.push(`  needs: ${rules.supplies.filter((s) => !s.twist || s.twist === ev.twist).map((s) => `${s.item} (${s.qty})`).join(', ')}`)
    if (det.bring) lines.push(`  guests bring: ${det.bring}`)
    if (det.prize) lines.push(`  prize: ${det.prize}`)
    const cues = [det.music && `music: ${det.music}`, lightsSays(det.lights)].filter(Boolean)
    if (cues.length) lines.push(`  cue: ${cues.join(' · ')}`)
    if (det.categories.length) lines.push(`  categories: ${det.categories.join(', ')}`)
    lines.push('')
  }
  return lines.join('\n').trimEnd()
}
