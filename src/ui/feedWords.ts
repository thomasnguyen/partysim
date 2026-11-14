// The party feed's words: a guest's story beat as a post in their own voice, and how worth posting it is.
// Pure text over the sim's STORY bytes, the same beats the guest card tells (guestStory.ts), said the way a guest
// would type them on their phone. Every number in a post is the sim's own (minutes in a line, a costume, a name).
import { COSTUMES, GRIPE, STORY, TROUBLE } from '../sim/types'
import { metWhere, metWho, REASON, SORE } from './guestStory'

/** how worth posting a beat is: 0 never, higher wins the slot when several beats arrive at once */
export function interest(kind: number, arg: number): number {
  switch (kind) {
    case STORY.won:
      return 10
    case STORY.trouble:
      return 8
    case STORY.early:
      return 9
    case STORY.startled:
      return 7
    case STORY.grumpy:
      return 6
    case STORY.drink:
    case STORY.ate:
      return arg >= 8 ? 6 : arg <= 1 ? 2 : 0
    case STORY.gripe:
      return 5
    case STORY.fog:
      return 5
    case STORY.met:
    case STORY.danced:
      return 4
    case STORY.happy:
      return 3
    case STORY.joined:
      return 2
    case STORY.arrived:
    case STORY.home:
      return 1
    default:
      return 0
  }
}

/** the gripe a beat complains about (for the "N more feel it" count), or 0 */
export function gripeOf(kind: number, arg: number): number {
  if (kind === STORY.gripe || kind === STORY.grumpy || kind === STORY.early) return arg
  if (kind === STORY.drink && arg >= 8) return GRIPE.thirsty
  if (kind === STORY.ate && arg >= 8) return GRIPE.hungry
  return 0
}

/** a trouble the host dropped on the night, said the way a guest would: friendly, about this party, never a real one */
const TROUBLE_POSTS: Record<number, readonly string[]> = {
  [TROUBLE.ice]: ['the ice ran out?? warm punch it is', 'bar line is not moving. no ice', 'someone go get ice, we will love you forever'],
  [TROUBLE.power]: ['power just went out lol', 'who turned the lights off', 'pitch black in here and honestly kind of spooky'],
  [TROUBLE.neighbour]: ['music got turned down, a neighbour asked', 'rip the playlist', 'quiet mode. we are whispering now'],
  [TROUBLE.rain]: ['raining!! everyone inside', 'so many of us in one room', 'the lawn is a lake. hiding indoors'],
  [TROUBLE.gatecrash]: ['heard there was a party. came anyway', 'did not get an invite. came in costume anyway', 'who are all these people at the gate'],
}

const GRIPE_POSTS: Record<number, readonly string[]> = {
  [GRIPE.thirsty]: ['is there a drink anywhere in this house', 'so thirsty. where is the bar', 'would trade my costume for a drink'],
  [GRIPE.crowded]: ["can't move in here", 'it is SO packed in here', 'need some elbow room, please'],
  [GRIPE.bored]: ['is anything happening?', 'kind of quiet right now', 'someone start a game'],
  [GRIPE.loud]: ["can't hear a word anyone is saying", 'the speaker is right on top of us', 'WHAT? sorry, what?'],
  [GRIPE.hungry]: ['when is food', 'starving. is there food somewhere', 'smelled snacks. cannot find snacks'],
}

/**
 * One beat as a post. `pick` chooses among the phrasings (a hash of the beat, so the same seed posts the same words);
 * `label` resolves a story label (an event, or where two guests met); `name` a guest's stable id to a first name.
 */
export function postOf(kind: number, arg: number, pick: number, label: (k: number) => string, name: (id: number) => string): string {
  const one = (lines: readonly string[]) => lines[pick % lines.length] ?? ''
  switch (kind) {
    case STORY.arrived: {
      const c = (COSTUMES[arg]?.name ?? 'mystery').toLowerCase()
      return one([`made it. the ${c} costume is ON`, `just walked in as a ${c}`, `here! dressed as a ${c}, obviously`])
    }
    case STORY.drink:
      return arg >= 8
        ? one([`${arg} minutes in the drinks line. ${arg}.`, `the bar line is its own party. ${arg} min`, `${arg} min for a drink. we need a second bar`])
        : one(['walked straight up to the bar. no line', 'drink in hand in under a minute'])
    case STORY.ate:
      return arg >= 8
        ? one([`${arg} minutes for a plate`, `the food line took ${arg} min. worth it? maybe`])
        : one(['no line at the food. plate secured', 'grabbed a plate, no wait'])
    case STORY.joined: {
      const e = label(arg).toLowerCase()
      return one([`${e} time`, `getting in on ${e}`, `${e} is starting, come on`])
    }
    case STORY.startled:
      return arg
        ? one(['the reaper got me and i screamed and i LOVED it', 'ok that reaper jump scare is the best thing here'])
        : one(['who put a reaper there. not ok', 'a reaper just took a year off my life'])
    case STORY.gripe:
      return one(GRIPE_POSTS[arg] ?? GRIPE_POSTS[GRIPE.bored])
    case STORY.happy:
      return one(['best party of the year', 'this house is so good tonight', 'ok this is a great night'])
    case STORY.grumpy:
      return one([`over it. ${SORE[arg] ?? 'just over it'}`, `not my night. ${SORE[arg] ?? 'nope'}`])
    case STORY.won:
      return one(['WON THE COSTUME CONTEST', 'costume contest champion. thank you, thank you'])
    case STORY.early:
      return one([`heading out early. ${REASON[arg] ?? 'not my night'}`, `calling it. ${REASON[arg] ?? 'not my night'}`])
    case STORY.home:
      return one(['what a night. goodnight all', 'home. that was so fun'])
    case STORY.fog:
      return one(['walked into the fog and lost everyone', 'the fog out here is so creepy'])
    case STORY.danced:
      return one(['found the dance floor', 'this song!! come to the speaker'])
    case STORY.trouble:
      return one(TROUBLE_POSTS[arg] ?? TROUBLE_POSTS[TROUBLE.rain])
    case STORY.met: {
      const who = name(metWho(arg))
      const where = label(metWhere(arg))
      return one([`just met ${who}${where ? ` ${where}` : ''}`, `${who} and i are best friends now`, `new friend: ${who}`])
    }
    default:
      return ''
  }
}
