// The guest card's words: a guest's thought from what they are doing, and each beat of their night as a line.
// Pure text over the sim's DOING and STORY bytes; the card (GuestCard.tsx) reads the world and calls these.
import { roomAt, roomPhrase } from '../layout/derive'
import type { Layout } from '../layout/types'
import { COSTUMES, DOING, GRIPE, MET_IDS, MOOD_HAPPY, STORY, TROUBLE, type GuestReadout } from '../sim/types'

/** where a plan point is, as the end of a sentence: "in the kitchen", "in the backyard" */
export function placeWord(layout: Layout, x: number, y: number): string {
  const room = roomAt(layout, x, y)
  if (room) return `in the ${roomPhrase(room.name)}`
  if (y < 0) return 'in the backyard'
  if (y > layout.depth) return 'in the front yard'
  return 'by the side of the house'
}

/** why they went home early */
export const REASON: Record<number, string> = {
  [GRIPE.thirsty]: 'could not get a drink',
  [GRIPE.crowded]: 'too squashed',
  [GRIPE.bored]: 'nothing going on',
  [GRIPE.loud]: 'could not hear a word',
  [GRIPE.hungry]: 'never got to the food',
}
/** what has worn them down, while they are still here */
export const SORE: Record<number, string> = {
  [GRIPE.thirsty]: 'still no drink',
  [GRIPE.crowded]: 'too squashed',
  [GRIPE.bored]: 'nothing going on',
  [GRIPE.loud]: 'too loud to talk',
  [GRIPE.hungry]: 'still nothing to eat',
}

/** the thought over their head, in their own voice. `label` resolves an event index. */
export function thoughtOf(r: GuestReadout, place: string, label: (k: number) => string): string {
  switch (r.doing) {
    case DOING.arriving:
      return 'Just got here!'
    case DOING.toBar:
      return r.gripe === GRIPE.thirsty ? 'So thirsty. Where is the bar?' : 'Off to get a drink.'
    case DOING.inLine: {
      const nth = ordinal(r.arg)
      return r.gripe === GRIPE.thirsty ? `${nth} in line. So thirsty.` : `${nth} in line for a drink.`
    }
    case DOING.drinking:
      return 'Ooh, a drink.'
    case DOING.toEvent:
      return `Off to ${label(r.arg)}!`
    case DOING.atEvent:
      return r.mood >= MOOD_HAPPY ? `Loving ${label(r.arg)}.` : `At ${label(r.arg)}.`
    case DOING.hunting:
      return `${label(r.arg)}: searching ${place}.`
    case DOING.chatting:
      return r.gripe === GRIPE.loud
        ? "Can't hear a thing over the music."
        : r.gripe === GRIPE.crowded ? `A bit squashed ${place}.` : r.gripe === GRIPE.bored ? 'Is anything happening?' : `Chatting ${place}.`
    case DOING.wandering:
      return r.gripe === GRIPE.loud ? 'Too loud here. Somewhere quieter.' : r.gripe === GRIPE.bored ? 'Bored. Is anything happening?' : `Having a look round ${place}.`
    case DOING.startled:
      return 'AAH!'
    case DOING.leaving:
      return r.mood >= MOOD_HAPPY ? 'What a night. Heading home.' : 'Heading home.'
    case DOING.givingUp:
      return `I'm off. ${cap(REASON[r.arg] ?? 'not my night')}.`
    case DOING.dancing:
      return r.arg ? 'I hear music. Off to dance!' : r.mood >= MOOD_HAPPY ? 'This song!' : 'Dancing by the speaker.'
    case DOING.toFood:
      return r.gripe === GRIPE.hungry ? 'So hungry. Where is the food?' : 'Off to get some food.'
    case DOING.foodLine: {
      const nth = ordinal(r.arg)
      return r.gripe === GRIPE.hungry ? `${nth} in the food line. So hungry.` : `${nth} in line for food.`
    }
    case DOING.eating:
      return 'Filling a plate.'
    default:
      return ''
  }
}

/** the guest a 'met' beat names (a stable id) and where they met (a storyLabel index) */
export const metWho = (arg: number) => arg % MET_IDS
export const metWhere = (arg: number) => Math.floor(arg / MET_IDS)

/** a trouble beat on the guest card, by its byte */
const TROUBLE_LINE: Record<number, string> = {
  [TROUBLE.ice]: 'Noticed the ice ran out',
  [TROUBLE.power]: 'In the dark when the power tripped',
  [TROUBLE.neighbour]: 'Heard the music turned down',
  [TROUBLE.rain]: 'Ducked in out of the rain',
  [TROUBLE.gatecrash]: 'Saw the gatecrashers arrive',
}

/** one beat of their night as a line. `name` resolves a guest's stable id. */
export function beatLine(kind: number, arg: number, label: (k: number) => string, name: (id: number) => string = () => 'someone'): string {
  switch (kind) {
    case STORY.arrived:
      return `Arrived as a ${COSTUMES[arg]?.name ?? 'mystery'}`
    case STORY.drink:
      return arg <= 1 ? 'Got a drink, no wait' : `Got a drink after ${arg} min in line`
    case STORY.joined:
      return `Joined ${label(arg)}`
    case STORY.startled:
      return arg ? 'Jumped at the reaper, then loved it' : 'The reaper got them. Not a fan'
    case STORY.gripe:
      return arg === GRIPE.thirsty ? 'Getting thirsty' : arg === GRIPE.crowded ? 'Feeling squashed' : arg === GRIPE.loud ? "Couldn't hear over the music" : arg === GRIPE.hungry ? 'Getting hungry' : 'Getting bored'
    case STORY.happy:
      return 'Having a great night'
    case STORY.grumpy:
      return SORE[arg] ? `Fed up: ${SORE[arg]}` : 'Fed up'
    case STORY.won:
      return 'Won the costume contest!'
    case STORY.early:
      return `Went home early: ${REASON[arg] ?? 'not their night'}`
    case STORY.home:
      return 'Said goodnight'
    case STORY.fog:
      return 'Walked into the fog. Spooky'
    case STORY.danced:
      return 'Found the dance floor'
    case STORY.met: {
      const where = label(metWhere(arg))
      return `Met ${name(metWho(arg))}${where ? ` ${where}` : ''}`
    }
    case STORY.ate:
      return arg <= 1 ? 'Filled a plate, no wait' : `Filled a plate after ${arg} min in the food line`
    case STORY.carried: {
      const where = label(arg)
      return `Got scooped up and set down${where ? ` ${where}` : ''}`
    }
    case STORY.trouble:
      return TROUBLE_LINE[arg] ?? 'Rode out some trouble'
    default:
      return ''
  }
}

/** the beats that make the line warm (gold) or sour (lavender) on the card */
export const toneOf = (kind: number, arg: number): 'up' | 'down' | '' =>
  kind === STORY.happy || kind === STORY.won || kind === STORY.fog || kind === STORY.danced || kind === STORY.met || (kind === STORY.startled && arg) || (kind === STORY.drink && arg <= 3) || (kind === STORY.ate && arg <= 3)
    ? 'up'
    : kind === STORY.gripe || kind === STORY.grumpy || kind === STORY.trouble || kind === STORY.early || (kind === STORY.drink && arg >= 8) || (kind === STORY.ate && arg >= 8)
      ? 'down'
      : ''

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const ordinal = (n: number) => {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
