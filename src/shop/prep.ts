// The host's checklist before the doors open, built from what is planned: the shopping list, each game's supplies, the
// fog and the pumpkins, the potluck's open slots, and who runs what. Pure; the run of show (ui/RunOfShow.tsx) draws it.
import type { PlacedProp, PlacedYardProp } from '../layout/types'
import { formatClock } from '../sim/clock'
import { rulesOf } from '../sim/games'
import { detailOf } from '../sim/runOfShow'
import type { PartyEvent } from '../sim/types'
import type { Line } from './catalog'

/** what a game needs for the twist in play, by name; empty for anything that is not a game */
export const suppliesOf = (ev: PartyEvent): string[] => {
  const rules = rulesOf(ev)
  if (!rules) return []
  return rules.supplies.filter((s) => !s.twist || s.twist === ev.twist).map((s) => s.item)
}

interface PrepItem {
  when: 'week' | 'day' | 'hour'
  text: string
}

/** the checklist in order: this week, the day before, the last hour; a line whose input is empty is left out */
export const prepOf = ({
  events,
  startMin,
  props,
  yardProps,
  lines,
  unclaimed,
}: {
  events: PartyEvent[]
  startMin: number
  props: PlacedProp[]
  yardProps: PlacedYardProp[]
  lines: Line[]
  unclaimed: string[]
}): PrepItem[] => {
  const out: PrepItem[] = []
  if (lines.length) {
    const shops = [...new Set(lines.map((l) => l.item.retailer))]
    out.push({ when: 'week', text: `Buy the list: ${lines.length} things from ${shops.join(', ')}` })
  }
  for (const ev of events) {
    const needs = suppliesOf(ev)
    if (needs.length) out.push({ when: 'day', text: `Gather for ${ev.label}: ${needs.join(', ')}` })
  }
  if (props.some((p) => p.kind === 'fog') || yardProps.some((p) => p.kind === 'fogmachine')) out.push({ when: 'day', text: 'Fill the fog machine' })
  const pumpkins = props.filter((p) => p.kind === 'pumpkin').length
  if (pumpkins > 0) out.push({ when: 'day', text: `Set out ${pumpkins} ${pumpkins === 1 ? 'pumpkin' : 'pumpkins'}` })
  if (unclaimed.length) out.push({ when: 'day', text: `Still unclaimed on the potluck: ${unclaimed.join(', ')}` })
  if (yardProps.some((p) => p.kind === 'pathlights')) out.push({ when: 'hour', text: 'Path lights on' })
  out.push({ when: 'hour', text: 'Walk past the reaper once to test it' })
  for (const ev of events) {
    const runBy = detailOf(ev).runBy
    if (runBy) out.push({ when: 'hour', text: `Tell ${runBy} they run ${ev.label} at ${formatClock(startMin + ev.at, { minutes: 'nonzero' })}` })
  }
  return out
}
