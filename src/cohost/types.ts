// Jack the co-host's contract: what a reply is, what he may do, and the store the panel reads. Spec: .kiro/specs/cohost-jack.
import type { LookId } from '../shop/looks'
import type { PartySummary, PresetId } from '../sim/types'

/** everything Jack may do for the host; each id maps to a store function that exists (design.md's table) */
export type CohostAction =
  | { id: 'fix' }
  | { id: 'add-bar' }
  | { id: 'add-food' }
  | { id: 'add-speaker' }
  | { id: 'apply-look'; look: LookId }
  /** `at` is minutes after the party start */
  | { id: 'add-events'; events: { preset: PresetId; at: number }[] }

export interface CohostReply {
  /** Jack's words, at most 60 words; `<b>` is not allowed, plain text only */
  say: string
  action: CohostAction | null
  source: 'model' | 'scripted'
}

/** one row of an action card; every number in it comes from the catalog, the store or the rehearsal */
export interface CardRow {
  /** file stem of an icon in src/assets/icons (e.g. 'drinks', 'speaker', 'ticket') */
  art: string
  name: string
  sub?: string
  /** a price or count, already formatted ("$27.85") */
  amount?: string
  /** clock text for an event row ("9:30 pm") */
  when?: string
}

export interface ActionCard {
  rows: CardRow[]
  /** the button's words ("Add the drinks table") */
  button: string
  undoable: boolean
}

export interface CohostMessage {
  id: number
  from: 'host' | 'jack'
  text: string
  /** Jack is still thinking: show the typing dots, `text` is empty */
  pending?: boolean
  /** present on a Jack message that offers an action */
  card?: ActionCard
  /** 'offered' until the host taps the button, then 'done' (undo returns it to 'offered') */
  state?: 'offered' | 'done'
}

/** the one line Jack says beside his tile before he is opened, and the question a tap on it asks */
export interface CohostNudge {
  /** e.g. "Psst. The side gate jams at 9:10 pm." */
  text: string
  /** e.g. "Want the fix?" */
  ask: string
  /** what the panel sends on the host's behalf */
  question: string
}

export interface CohostState {
  open: boolean
  setOpen: (on: boolean) => void
  /** oldest first, at most 30; the first is Jack's greeting once the panel has been opened */
  messages: CohostMessage[]
  /** a reply is pending: ignore sends */
  busy: boolean
  /** null when the night has nothing to nudge about, or after it was shown and dismissed */
  nudge: CohostNudge | null
  dismissNudge: () => void
  /** the three suggested questions */
  starters: readonly string[]
  /** adds the host's message and Jack's pending one, then fills it in; never rejects */
  ask: (question: string) => Promise<void>
  /** run the action offered on this message; Jack posts a follow-up line */
  act: (messageId: number) => void
  /** reverse it; the card offers its button again */
  undo: (messageId: number) => void
}

/**
 * Everything Jack reads, as plain values: gathered by state/cohost.ts from the stores, so the pure modules here
 * (context, cards, validate, scripted) never touch a store. Every number a card shows comes from this.
 */
export interface CohostInputs {
  /** ground-floor room names */
  rooms: string[]
  /** guests the host expects */
  target: number
  /** the party's start, minutes of day */
  startMin: number
  /** how long the night runs, minutes */
  lengthMin: number
  /** the rehearsal's playhead, party minutes */
  minute: number
  /** the timeline as it stands */
  events: { at: number; duration: number; label: string; preset?: PresetId }[]
  /** the latest world.summary(), or null before the night has started */
  summary: PartySummary | null
  /** the Flow insight */
  insight: {
    kind: 'jam' | 'loud' | 'dark'
    sentence: string
    place: string | null
    /** party minute of the worst stretch */
    minute: number | null
    /** the one-tap fix when there is one (insight/store.ts fixOf), and whether a fix's replay is running now */
    fix: { id: string; label: string; button?: string } | null
    replaying: boolean
  }
  /** the bought yard things in the yard now, by kind */
  yard: { speaker: number; bar: number; food: number; pathlights: number; fogmachine: number }
  lookId: LookId | null
  budget: number
  /** the shopping list's total now (shop/shopList.ts shoppingList, the shop sheet's own number) */
  shopTotal: number
  /** each look priced on this house: its own price (lookTotal) and the list's total once it is applied */
  looks: { id: LookId; name: string; line: string; price: number; totalAfter: number }[]
}
