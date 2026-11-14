// The sim's tuning numbers. Plan metres; times in simulated seconds (one second is one party minute); mood
// rates per simulated second. world.ts and gathering.ts read them; nothing here has behaviour.

export const SEP_DIST = 0.45
/** QUEUE_DRAWN drawn queue points; a thirsty crowd beyond that just keeps the line going further back */
export const QUEUE_START = 0.9
export const QUEUE_SPACING = 0.55
export const ARRIVE_EPS = 0.12
export const ATTRACTION_RADIUS = 0.7
export const TRIGGER_OFFSET = 1.3
export const TRIGGER_RADIUS = 1.8
export const ACTIVE_TIME = 2.4
export const COOLDOWN_TIME = 9
export const STARTLE_RADIUS = 3.2
export const MIN_ATTRACTION_CLEARANCE = 1.6

/** one guest every ~0.9 s: 50 guests spread over the first ~45 party minutes, so the timeline opens with arrivals */
export const SPAWN_MIN = 0.7
export const SPAWN_MAX = 1.1
/** once the party winds down, one guest heads for the street every LEAVE_MIN..LEAVE_MAX seconds */
export const LEAVE_MIN = 0.3
export const LEAVE_MAX = 0.7
/** a guest heading home is gone once this close to the street drop-off (a crowd never packs onto one point) */
export const HOME_RADIUS = 1.0
/** standing room between two gathered guests, and between rows of a gathering */
export const SLOT_SPACING = 0.6
export const ROW_SPACING = 0.62

/** share of guests who go in through the front door and cross the house when a side gate exists */
export const THROUGH_HOUSE_SHARE = 0.3
/** ...and with a path-light run lit outdoors: the lit way round wins most of them over */
export const THROUGH_HOUSE_SHARE_LIT = 0.1

/* ---------- bought yard props ---------- */
/** a fog machine's patch: guests inside wade at FOG_SLOW, timid guests steer round it, walking in is a small thrill */
export const FOG_RADIUS = 2.2
export const FOG_SLOW = 0.65
export const FOG_THRILL = 0.05
export const FOG_EMOTE_CHANCE = 0.2
/** the machine's box blocks walking */
export const FOG_BOX_R = 0.3
export const MAX_FOGS = 8
/** a fog machine's cue (party minutes): the looks roll it at 9:00 pm; the roll reaches the door in FOG_ROLL_MIN,
 * pools there FOG_HOLD_MIN, then thins over FOG_THIN_MIN. The picture only: the patch above is all the sim reads */
export const FOG_CUE_DEFAULT = 60
export const FOG_ROLL_MIN = 8
export const FOG_HOLD_MIN = 40
export const FOG_THIN_MIN = 15
/** a party speaker: guests standing inside its reach ring dance (a small lift, never bored); a guest picking their next
 *  thing within earshot heads for the ring SPEAKER_PULL of the time. Its box blocks walking. No loudness figure: the
 *  ring is a picture of where the music carries, not a measurement. */
export const SPEAKER_REACH = 2.6
export const SPEAKER_HEAR = 7
export const SPEAKER_PULL = 0.45
export const SPEAKER_BOX_R = 0.32
export const MAX_SPEAKERS = 4
export const DANCE_BOOST = 0.005
/** party minutes a dancer stays on the floor before deciding again */
export const DANCE_MIN = 10
export const DANCE_MAX = 24
/** the DJ set's booth (src/scene/DjBooth.tsx draws it this size): a table that stands on the event's spot, against the
 *  speaker's side when one is out; its circle blocks walking while a DJ set is on the timeline. The dance floor's first
 *  row stands DJ_FLOOR_R0 from its centre, clear of the booth and the speaker beside it. */
export const BOOTH_HALF_W = 0.55
export const BOOTH_HALF_D = 0.26
export const BOOTH_R = 0.6
export const MAX_BOOTHS = 2
export const DJ_FLOOR_R0 = 1.5
/** a second drinks table (a yard prop): guests heading for a drink take the shorter line. Its top blocks walking. */
export const MAX_BARS = 2
export const BAR_BOX_R = 0.75
/** lit hangouts and a lit drinks line beyond the drawn queue are a little nicer to stand in */
export const LIT_SOCIAL = 1.5
export const LIT_QUEUE = 0.5
export const QUEUE_DRAWN = 5
/** a navigating guest who has not moved for this long re-paths (a jam), and after this long picks another goal */
export const STUCK_REPLAN = 2
export const STUCK_GIVE_UP = 8

/* ---------- mood: rates are per simulated second, which is one party minute ---------- */
export const MOOD_ARRIVE = 0.7
export const MOOD_ARRIVE_SPREAD = 0.1
/** waiting in the drinks line, a little worse for each place further back (up to double from QUEUE_LONG back) */
export const QUEUE_DRAIN = 0.002
export const QUEUE_LONG = 6
/** empty-handed this long after the last drink: thirsty */
export const THIRST_AFTER = 12
export const THIRST_DRAIN = 0.003
/** shoved by this many neighbours in one step, for this long: squeezed */
export const CROWD_PUSHERS = 3
export const CROWD_AFTER = 2
export const CROWD_DRAIN = 0.004
/** idling this long with nothing on: bored */
export const BORED_AFTER = 25
export const BORED_DRAIN = 0.004
export const DRINK_BOOST = 0.12
export const SOCIAL_BOOST = 0.004
export const EVENT_BOOST = 0.004
export const JOIN_BOOST = 0.08
/** the reaper: a fright, then a thrill spread over THRILL_TIME, unless they were already miserable */
export const STARTLE_DROP = 0.15
export const THRILL = 0.25
export const THRILL_TIME = 10
export const MISERABLE = 0.25
export const WINNER_BOOST = 0.4
export const TOAST_BOOST = 0.12
/** this unhappy for this long and they go home before last call */
export const GIVE_UP_MOOD = 0.2
export const GIVE_UP_AFTER = 5
/** emote lifetimes, seconds; a grumpy guest repeats their gripe every GRIPE_EVERY_MIN..MAX */
export const EMOTE_SHORT = 1.6
export const EMOTE_GRIPE = 2.5
export const EMOTE_CHEER = 2
export const GRIPE_EVERY_MIN = 20
export const GRIPE_EVERY_MAX = 30
/** a gripe held this long is voiced even before the guest is grumpy (the drinks line reads at a glance) */
export const GRIPE_VOICED_AFTER = 8
/** a happy guest at a hangout or an event shows a heart now and then */
export const DELIGHT_EVERY_MIN = 25
export const DELIGHT_EVERY_MAX = 55
/** gripe emotes hold back while this many bubbles are already up; a celebration may run a little past it */
export const EMOTE_CAP = 8
export const CHEER_CAP = 10

/* ---------- the story log (a guest's night, told on the guest card) ---------- */
/** beats kept for the whole party; a full night of fifty guests writes well under this */
export const STORY_CAP = 4096
/** a happy guest drops out of the happy band only this far below it, so the story does not flicker at the line */
export const BAND_SLACK = 0.05

/* ---------- a style-'none' event (the scavenger hunt): hunters walk the rooms ---------- */
/** party minutes a hunter searches a room before the next; how far from the walls a clue sits (metres) */
export const HUNT_DWELL_MIN = 1.5
export const HUNT_DWELL_MAX = 4
export const HUNT_INSET = 0.5
/** share of clues hidden indoors */
export const HUNT_INDOORS = 0.7
/** walk-speed multiple on a hunter's first leg, the scramble into the house as the hunt begins (other hunt legs hurry at 1.35) */
export const HUNT_SCRAMBLE = 2.8
/** party minutes from a lights-out hunt's start in which a hunter setting off still dashes in */
export const HUNT_DASH_WINDOW = 3

/* ---------- friends and conversation circles ---------- */
/** a group's size, 1 to 4, by share: about a quarter come alone */
export const GROUP_SHARE = [0.25, 0.37, 0.24, 0.14]
/** seconds between two friends of one group stepping out of the car (they walk up the path together) */
export const GROUP_GAP_MIN = 0.12
export const GROUP_GAP_MAX = 0.3
/** a guest choosing where to stand next joins a friend's circle this often (a friend just arrived with them: always) */
export const FRIEND_PULL = 0.65
/** a guest who came alone drifts to an open circle anywhere within this (metres), this often */
export const LONER_REACH = 9
export const LONER_JOIN = 0.75
/** when one of a group heads home, each friend still at the party goes too this often */
export const LEAVE_TOGETHER = 0.8
/** a circle: members stand CIRCLE_R from its centre facing in; 2..CIRCLE_MAX guests; circles stand CIRCLE_GAP apart */
export const MAX_CIRCLES = 20
export const CIRCLE_MAX = 5
export const CIRCLE_R = 0.55
export const CIRCLE_GAP = 1.7
/** no circle stands within this (metres) of a doorway, or of a queue's lane; none on a path zone (the front path) */
export const CIRCLE_DOOR_CLEAR = 1.1
export const CIRCLE_LANE_CLEAR = 0.8
/** the fire pit (shop/decorPlan.ts firePitOf): its ring blocks walking; a circle's centre keeps FIRE_PIT_CLEAR from it */
export const FIRE_PIT_R = 0.55
export const FIRE_PIT_CLEAR = 1.35
/** a newcomer joins an open circle whose centre is within this of where they meant to stand */
export const CIRCLE_JOIN_R = 2.6
/** party minutes a circle keeps talking once two are in it, then it breaks up; a member's own stay */
export const CIRCLE_LIFE_MIN = 18
export const CIRCLE_LIFE_MAX = 40
export const CIRCLE_STAY_MIN = 14
export const CIRCLE_STAY_MAX = 32
/** a speech mark pops over one talker in each circle every TALK_EVERY_MIN..MAX party minutes, while fewer than TALK_CAP bubbles are up */
export const TALK_EVERY_MIN = 3
export const TALK_EVERY_MAX = 8
export const TALK_CAP = 6
/** meeting someone from outside the group they came with: a small lift, told once per pair */
export const MET_BOOST = 0.05
/** loudness, as a picture: inside SPEAKER_REACH guests dance; out to SPEAKER_LOUD nobody can talk (no circle forms there,
 *  a talker there is drowned out: the `loud` gripe for LOUD_HOLD, then a quieter spot after LOUD_PATIENCE). No figure. */
export const SPEAKER_LOUD = 5
export const LOUD_HOLD = 8
export const LOUD_DRAIN = 0.005
export const LOUD_PATIENCE_MIN = 1
export const LOUD_PATIENCE_MAX = 3

/* ---------- room lights: the host's bright / cozy / dark per room. A toy model, not a claim about real rooms ---------- */
/** a circle spot's score by its room's light (circleSpotScore): outdoors and bright rooms 1, a cozy room this, a dark room
 *  none forms */
export const COZY_TALK = 1.8
/** a guest choosing what to do next heads for a circle in a cozy room this often (only while a room is cozy) */
export const COZY_PULL = 0.12
/** a circle in a cozy room, and each member's stay in it, lasts this much longer */
export const COZY_LIFE = 1.4
/** party minutes a guest stands about in a dark room before moving on (hunters and guests by the reaper excepted) */
export const DARK_LINGER_MIN = 0.5
export const DARK_LINGER_MAX = 2
/** within this of the reaper a dark room is no reason to move on, and a fright there is a little more of a thrill */
export const DARK_REAPER_R = 3.5
export const DARK_THRILL = 0.06

/* ---------- the food table: guests get hungry, queue, fill a plate, eat it walking about ---------- */
/** one food table every house boots with, and a second the host may put out; its top blocks walking */
export const MAX_FOODS = 2
/** the drawn top (src/scene/FoodTable.tsx), a buffet; three circles along its long axis block it on the walk grid */
export const FOOD_HALF_W = 0.85
export const FOOD_HALF_D = 0.28
export const FOOD_LOBE_R = 0.32
export const FOOD_LOBE_OFF = 0.55
/** guests filling a plate at once, side by side along the front, FOOD_SERVE_OFF either side of its middle */
export const FOOD_SERVERS = 2
export const FOOD_SERVE_OFF = 0.42
/** party minutes after arriving before the first hunger, and after a plate before the next */
export const HUNGER_FIRST_MIN = 20
export const HUNGER_FIRST_MAX = 80
export const HUNGER_AGAIN_MIN = 120
export const HUNGER_AGAIN_MAX = 210
/** hungry this long and still no plate (a long line, or no table they can reach): the hungry gripe and its drain */
export const HUNGRY_AFTER = 20
export const HUNGER_DRAIN = 0.003
/** hungry this long (party minutes) with the food out, a guest standing about leaves the chat to go and eat */
export const HUNGER_CALL = 4
/** a food line is part of a party: it wears on a guest (the hungry gripe) only after this many party minutes in it */
export const FOOD_PATIENCE = 8
/** a guest off for food takes their place in the line once this close (metres) to its back */
export const QUEUE_JOIN_R = 0.8
/** party minutes at the table filling a plate (the line waits behind them), then minutes eating it with the plate in hand */
export const SERVE_MIN = 0.8
export const SERVE_MAX = 1.8
export const PLATE_MIN = 8
export const PLATE_MAX = 16
export const FOOD_BOOST = 0.1
/** while "Food's out" is on, a guest off for a drink who will be hungry within this many party minutes takes a plate
 *  (and the drink poured beside it) at the spread instead of queueing at the drinks table */
export const FOOD_PECKISH = 25
/** "Food's out": the share of the crowd it calls to the table come over its first FOOD_WAVE of its length */
export const FOOD_WAVE = 0.6
/** the default table stands this far (metres) from any doorway, so its line never fills a door */
export const FOOD_DOOR_CLEAR = 1.3
/** queue places laid out per food table: the line runs along its front, on past one end, and snakes back after
 *  FOOD_RUN places in a row, FOOD_ROW apart, round walls and furniture */
export const FOOD_QUEUE_CAP = 24
/** the first places of a food line no conversation circle stands in */
export const FOOD_LANE_PLACES = 12
export const FOOD_RUN = 10
export const FOOD_ROW = 0.8
/** the default table: the first FOOD_CLEAR_PLACES of its line keep this far (metres) off hangout rings, the drinks line,
 *  event spots and the reaper's trigger; indoors, a room keeps FOOD_ROOM_FREE square metres to stand in beside it */
export const FOOD_CLEAR_PLACES = 12
export const FOOD_LANE_CLEAR = 0.7
export const FOOD_ROOM_FREE = 8
/** ...and stands with this much open ground (metres) in front of its serving side */
export const FOOD_FRONT_OPEN = 1.6
/** the default camera looks from this azimuth (trailer/framing.ts AZ0..AZ_DEEP): the default table turns its serving side
 *  away from it, so the line stands behind the table and never hides it */
export const VIEW_AZ = 0.5
/** ...and its angle from straight down (trailer/framing.ts POL0): a table closer behind the house than the walls' shade is hidden */
export const VIEW_POL = 0.72
/** two guests walking into each other each step this far (metres per step) to their own right, so a doorway used both
 *  ways (in for a plate, out with one) flows instead of jamming */
export const PASS_STEP = 0.02

/* ---------- host scares (cues) ---------- */
/** a door slam startles guests this far (metres) from the door */
export const SCARE_SLAM_R = 2.5
/** a fog roll startles guests this far (metres) from where it was set off */
export const SCARE_FOG_R = 3
/** how long each scare plays on screen (seconds): the lamp's stutter, the leaf's bang, the fog bank's roll */
export const SCARE_FLICKER_S = 3
export const SCARE_SLAM_S = 1.2
export const SCARE_FOG_S = 4
/** a guest the host set down: seconds of the jump before they carry on (no rng draw, so the drop alone moves the night) */
export const DROP_REACT = 1.1

/* ---------- host troubles (cues) ---------- */
/** the ice runs out: this long (party minutes), and every drink takes this many times as long to pour */
export const TROUBLE_ICE_MIN = 30
export const TROUBLE_ICE_SLOW = 3
/** the power trips: every room dark for this long (party minutes) */
export const TROUBLE_POWER_MIN = 10
/** rain on the yard: this long (party minutes) */
export const TROUBLE_RAIN_MIN = 30
/** gatecrashers: how many come at most, one this many party minutes behind the last, as one group */
export const TROUBLE_CRASH_N = 10
export const TROUBLE_CRASH_GAP = 0.25
/** the pin's span for the gatecrashers' walk in (party minutes) */
export const TROUBLE_CRASH_MIN = 3
/** each trouble has this many guests post about it, one this many party minutes after the last */
export const TROUBLE_POSTS = 3
export const TROUBLE_POST_GAP = 4
/** the die lands a trouble between these party minutes */
export const TROUBLE_ROLL_FROM = 45
export const TROUBLE_ROLL_TO = 240
