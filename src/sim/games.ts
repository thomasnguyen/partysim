// How each party game is played: players, setup, three steps, Halloween twists and the supplies it needs.
// Pure data, layer 2. The event editor shows it, the guest page's "I'm in" reads it, the shop counts its supplies.
// Voice: short, warm, a little wicked, never graphic. Drinking is optional and never assumed past beer pong's setup.
import type { PresetId } from './types'

/** what a game needs; a catalog product may map to one as 'supply:<SupplyId>' */
export type SupplyId = 'cups' | 'pingpong' | 'glowballs' | 'toiletpaper' | 'carvingkit' | 'apples' | 'tub' | 'mic' | 'backdrop' | 'glowsticks' | 'markers'

/**
 * What a twist does to the house while its game is live. The scene (src/scene/TwistFx.tsx) reads the active event's
 * twist each frame; nothing here touches the sim. No real lights: darkness is a dial on the shared lamp materials,
 * glow sticks are points over guests, the spotlight is an additive cone.
 */
export type TwistFx =
  /** string lights and the game's own lamps dim to embers; green glow balls drift over the table */
  | 'blackout'
  /** the yard goes dark and every guest at the game carries a glow stick */
  | 'glow-only'
  /** the house's room lamps go out; every hunting guest carries one glow stick through the rooms */
  | 'lights-out'
  /** one soft cone of light on the spot, the rest of the yard a notch darker */
  | 'spotlight'
  /** a camera flash pops at the spot every few seconds */
  | 'flash'
  /** everyone at the game moves to one beat and the ring pulses with it */
  | 'sync'
  /** a sick green glow and slow bubbles at the spot */
  | 'brew'
  /** the room's lamps flicker hard, as if the power is going */
  | 'flicker'

export interface Twist {
  id: string
  name: string
  /** one sentence of rules */
  text: string
  /** what the house does while this twist is on; most twists are rules only */
  fx?: TwistFx
}
interface Supply {
  id: SupplyId
  item: string
  /** per game, in words: "40 cups", "6 balls" */
  qty: string
  /** a `Twist` id: the supply is needed only when the host picks that twist */
  twist?: string
}
export interface GameRules {
  players: string
  setup: string
  /** exactly three, each one a tipsy guest can follow */
  steps: readonly [string, string, string]
  twists: readonly Twist[]
  supplies: readonly Supply[]
}

/** a custom game's own how-to (`PartyEvent.notes`) stops here */
export const NOTES_MAX = 280

/** the nine games; moments and scares have no rules */
export const GAME_RULES: Partial<Record<PresetId, GameRules>> = {
  'beer-pong': {
    players: '2 teams of 2, winners stay on',
    setup: 'Ten cups in a triangle at each end of the long table, a splash in each. Any drink works.',
    steps: [
      'Take turns throwing a ball at the other team\'s cups.',
      'Sink one and they drink it and take it off the table.',
      'Clear their last cup and you win; the next pair steps up.',
    ],
    twists: [
      { id: 'witch-brew', name: "Witch's brew", text: 'One cup at each end is the dare cup: sink it and the drinker also takes a dare from the table.', fx: 'brew' },
      { id: 'blackout', name: 'Blackout', text: 'String lights off, glow balls only, and nobody may say "I can\'t see".', fx: 'blackout' },
      { id: 'death-cup', name: 'Death cup', text: 'Sink a cup someone is still holding and the whole game ends on the spot.' },
    ],
    supplies: [
      { id: 'cups', item: 'Party cups', qty: '40 cups' },
      { id: 'pingpong', item: 'Ping pong balls', qty: '6 balls' },
      { id: 'glowballs', item: 'Glow-in-the-dark balls', qty: '6 balls, for Blackout', twist: 'blackout' },
    ],
  },
  'flip-cup': {
    players: '2 teams of 4 to 6, facing each other',
    setup: 'A line of cups along each side of the table, a splash in every one.',
    steps: [
      'On "go", the first player on each side drinks, then sets the cup on the table edge.',
      'Flick the rim until the cup lands upside down; only then does the next player start.',
      'First team to flip every cup wins and the losers refill.',
    ],
    twists: [
      { id: 'graveyard-shift', name: 'Graveyard shift', text: 'A flipped cup goes upside down on the tombstone row; knock one over and your team starts again.' },
      { id: 'possessed', name: 'Possessed hand', text: 'Round two is played with your other hand, no exceptions, no mercy.' },
      { id: 'ghost-player', name: 'Ghost player', text: 'Each team has an invisible teammate: the player before them flips twice, in character.' },
    ],
    supplies: [{ id: 'cups', item: 'Party cups', qty: '24 cups' }],
  },
  'mummy-wrap': {
    players: 'Teams of 2, as many as the room holds',
    setup: 'One roll per team and a clear patch of floor to stand in.',
    steps: [
      'One of you is the mummy and stands very still, arms in.',
      'The other wraps, head to toe, until the roll runs out or the music stops.',
      'The host picks a winner for coverage; the mummy must still be able to see.',
    ],
    twists: [
      { id: 'haunted-runway', name: 'Haunted runway', text: 'Every mummy walks the length of the room and the crowd votes with its loudest groan.', fx: 'spotlight' },
      { id: 'mummy-swap', name: 'Mummy swap', text: 'Halfway through, the wrapper becomes the mummy and the mummy finishes the job.' },
    ],
    supplies: [{ id: 'toiletpaper', item: 'Toilet paper', qty: '2 rolls per team' }],
  },
  'pumpkin-carving': {
    players: 'Solo or pairs, up to 8 pumpkins at the table',
    setup: 'Newspaper over the long table, a pumpkin and a carving kit per seat, a bowl for the insides.',
    steps: [
      'Cut a lid, scoop it clean, and save the seeds if you like them roasted.',
      'Draw the face with a marker first; carve only what you drew.',
      'Light it up at the end and the room picks the Spookiest and Goofiest.',
    ],
    twists: [
      { id: 'mystery-face', name: 'Mystery face', text: 'The person to your left draws your stencil and you carve exactly what they drew.' },
      { id: 'two-faced', name: 'Two-faced', text: 'One face is happy, the other side is not, and you have to carve both.' },
      { id: 'speed-gourd', name: 'Speed gourd', text: 'One song, one face; when the music stops the knives go down.' },
    ],
    supplies: [
      { id: 'carvingkit', item: 'Pumpkin carving kit', qty: '1 kit per two seats' },
      { id: 'markers', item: 'Markers', qty: '1 pack' },
    ],
  },
  'apple-bobbing': {
    players: 'One at a time, a queue of the brave',
    setup: 'A tub of water on a towel, a dozen apples floating, hands behind backs.',
    steps: [
      'Kneel, hands behind your back, and go in face first.',
      'Bite an apple and lift it clear of the water to score.',
      'Thirty seconds each; most apples wins, wettest face gets a round of applause.',
    ],
    twists: [
      { id: 'poison-apple', name: 'Poison apple', text: 'One apple has a sticker on the bottom; bite it and you sing a verse of anything, right there.', fx: 'brew' },
      { id: 'team-bob', name: 'Team bob', text: 'Pairs go in together and the apple only counts if you both have teeth in it.' },
    ],
    supplies: [
      { id: 'apples', item: 'Apples', qty: '12 apples' },
      { id: 'tub', item: 'Bobbing tub', qty: '1 tub' },
    ],
  },
  'dance-off': {
    players: 'Two at a time in the circle, the crowd judges',
    setup: 'A circle opens up on the floor, a playlist ready, the lights down a notch.',
    steps: [
      'Two dancers step in; the host plays thirty seconds of a song.',
      'The crowd cheers for their favourite; the loudest cheer stays in.',
      'The winner faces a new challenger until nobody dares step in.',
    ],
    twists: [
      { id: 'thriller-round', name: 'Thriller round', text: 'When the host calls it, everyone in the room does the walk, and anyone who doesn\'t is out.', fx: 'sync' },
      { id: 'freeze-frame', name: 'Freeze frame', text: 'The music cuts without warning; the last one to freeze into a monster pose leaves the circle.' },
      { id: 'glow-only', name: 'Glow only', text: 'Lights off, every dancer wears glow sticks, and the crowd judges by the trails.', fx: 'glow-only' },
    ],
    supplies: [{ id: 'glowsticks', item: 'Glow sticks', qty: '1 tube of 50' }],
  },
  karaoke: {
    players: 'One singer at a time, duets welcome',
    setup: 'A mic and the lyrics on the TV, a sign-up list by the door to the stage.',
    steps: [
      'Put your name and a song on the list.',
      'When you are called, take the mic and sing it start to finish; the room is on your side.',
      'The room scores you with applause; the host keeps a very unofficial leaderboard.',
    ],
    twists: [
      { id: 'duet-or-die', name: 'Duet or die', text: 'The host pairs you with whoever signed up after you, and you pick the song together in ten seconds.', fx: 'spotlight' },
      { id: 'monster-voice', name: 'Monster voice', text: 'Sing the whole song as your costume would.' },
      { id: 'lyric-curse', name: 'Lyric curse', text: 'The screen goes dark for the chorus and the crowd fills in whatever it remembers.', fx: 'flicker' },
    ],
    supplies: [{ id: 'mic', item: 'Karaoke mic', qty: '1 mic' }],
  },
  'scavenger-hunt': {
    players: 'Teams of 3 or 4, the whole house in play',
    setup: 'Ten clues hidden around the house before anyone arrives, a list of them per team.',
    steps: [
      'Each team gets the list and the first clue at the same time.',
      'Find a clue, photograph it in place, and read it for the next one.',
      'First team back with all ten photographed wins; no clue leaves its spot.',
    ],
    twists: [
      { id: 'body-parts', name: 'Body parts', text: 'The clues are gummy eyeballs and plastic fingers; you must bring each one back in your pocket.' },
      { id: 'lights-out', name: 'Lights out', text: 'The house is dark and each team gets one glow stick to hunt by.', fx: 'lights-out' },
      { id: 'haunted-host', name: 'Haunted host', text: 'The host roams the house in a sheet and any team they tag loses a clue.' },
    ],
    supplies: [{ id: 'glowsticks', item: 'Glow sticks', qty: '1 tube of 50, for Lights out', twist: 'lights-out' }],
  },
  'photo-booth': {
    players: 'Anyone, solo or in a pile, one group at a time',
    setup: 'A backdrop on the wall, a lamp aimed at it, a box of props and a phone on a stand.',
    steps: [
      'Grab a prop and step in front of the backdrop.',
      'Three poses, three photos; whoever is next presses the button.',
      'Post the best one to the wall before you leave the booth.',
    ],
    twists: [
      { id: 'mugshot', name: 'Mugshot', text: 'A height chart on the backdrop and a card with your crime written on it by the person before you.', fx: 'flash' },
      { id: 'family-portrait', name: 'Family portrait', text: 'Every costume in the room is one haunted family; the booth takes the portrait, nobody smiles.', fx: 'flash' },
      { id: 'caught-on-camera', name: 'Caught on camera', text: 'Every photo is a reaction to something just off frame, the scarier the better.', fx: 'flash' },
    ],
    supplies: [
      { id: 'backdrop', item: 'Photo backdrop', qty: '1 backdrop' },
      { id: 'markers', item: 'Markers', qty: '1 pack, for Mugshot', twist: 'mugshot' },
    ],
  },
}

/** the rules behind an event, if its preset is a game */
export const rulesOf = (e: { preset?: PresetId }) => (e.preset ? GAME_RULES[e.preset] : undefined)
/** the twist an event has picked, if any */
export const twistOf = (e: { preset?: PresetId; twist?: string }) => rulesOf(e)?.twists.find((t) => t.id === e.twist)
