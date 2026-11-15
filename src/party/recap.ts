// The after-party message the host can send: the invite's figures and the rehearsal beside what the night said. Plain text, counts only.
import { formatSpan, oneAnswerLine, type InviteSummary } from './inviteStats'

export interface RecapCheckLine {
  label: string
  text: string
  /** what the host wrote for the night; empty when nothing */
  note: string
}

export function recapText(input: { dateText: string; summary: InviteSummary | null; check: readonly RecapCheckLine[] | null; /** door ticks: how many ticked; null or 0 when none */ came?: number | null }): string | null {
  const { summary: s, check } = input
  const lines = [`The night of ${input.dateText}`]
  if (s) {
    const answers = [s.going && `${s.going} going`, s.maybe && `${s.maybe} maybe`, s.cant && `${s.cant} can't`].filter(Boolean).join(', ')
    const opened = s.opened === 0 ? 'opens not recorded' : s.invited ? `${s.opened} of ${s.invited} opened it` : `${s.opened} opened it`
    const changed = s.changed > 0 ? `, ${s.changed} changed their mind` : ''
    lines.push(`The invite: ${opened}, ${s.answered} answered${answers ? ` (${answers})` : ''}${changed}.`)
    lines.push(s.medianMs === null ? 'Opening to answering: not recorded.' : s.medianOver === 1 ? oneAnswerLine(s.medianMs) : `Half answered within ${formatSpan(s.medianMs)} of opening it.`)
    const bits = [
      s.potluckSlots > 0 ? `${s.potluckClaimed} of ${s.potluckSlots} potluck slots claimed` : '',
      `${s.pollVotes} poll ${s.pollVotes === 1 ? 'vote' : 'votes'}`,
      `${s.wallPosts} wall ${s.wallPosts === 1 ? 'post' : 'posts'}`,
    ].filter(Boolean)
    lines.push(`${bits.join(', ')}.`)
  }
  if (s && input.came) lines.push(`${s.going} said going, ${input.came} came.`)
  if (check && check.length) {
    lines.push('The rehearsal said, and the night said:')
    for (const c of check) lines.push(`${c.label}: ${c.text}. Night: ${c.note.trim() || 'no note'}`)
    lines.push('The rehearsal is an illustrative simulation, not a forecast.')
  }
  return s || check?.length ? lines.join('\n') : null
}
