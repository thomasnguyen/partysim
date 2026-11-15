// Stage 3's "Copy recap": the invite's figures and the rehearsal beside the host's own notes, as plain text.
// The rehearsal comes from the same sliced second world as the night card, so no frame waits for it.
import { useEffect, useMemo, useState } from 'react'
import { useToy } from '../state/store'
import { dateLabel } from '../sim/clock'
import { useCollection } from '../party/db'
import type { CommentDoc, OpenDoc, ReplyDoc, SlotDoc, VoteDoc } from '../party/seed'
import { inviteSummary } from '../party/inviteStats'
import { recapText } from '../party/recap'
import { readDoorTicks } from '../party/doorList'
import { startPrediction, type NightCheck as Night } from '../insight/predict'
import { inputsNow, nightLines, readNotes, SLICE_MS } from './NightCheck'
import { copyText } from './inviteLink'

export function RecapCopy() {
  const opens = useCollection<OpenDoc>('opens')
  const replies = useCollection<ReplyDoc>('replies')
  const potluck = useCollection<SlotDoc>('potluck')
  const votes = useCollection<VoteDoc>('votes')
  const comments = useCollection<CommentDoc>('comments')
  const names = useToy((s) => s.party.guestNames)
  const date = useToy((s) => s.party.date)
  const startMin = useToy((s) => s.party.startMin)
  const layout = useToy((s) => s.layout)
  const events = useToy((s) => s.party.events)
  const target = useToy((s) => s.party.target)
  const yardProps = useToy((s) => s.yardProps)
  const roomSettings = useToy((s) => s.roomSettings)
  const generation = useToy((s) => s.party.generation)
  const summary = useMemo(() => inviteSummary({ opens, replies, potluck, votes, comments, invitedNames: names }), [opens, replies, potluck, votes, comments, names])
  // null until the rehearsal is read; the recap leaves that part out rather than guess
  const [night, setNight] = useState<Night | null>(null)
  useEffect(() => {
    setNight(null)
    let timer = 0
    let run: ReturnType<typeof startPrediction> | null = null
    const tick = () => {
      // the live world may not exist yet when stage 3 is opened first: look again shortly
      run ??= (() => {
        const inputs = inputsNow()
        return inputs ? startPrediction(inputs) : null
      })()
      if (!run) timer = window.setTimeout(tick, 400)
      else if (run.advance(SLICE_MS)) setNight(run.result())
      else timer = window.setTimeout(tick, 0)
    }
    timer = window.setTimeout(tick, 0)
    return () => window.clearTimeout(timer)
  }, [startMin, layout, events, target, yardProps, roomSettings, generation])
  const [said, setSaid] = useState<boolean | null>(null)
  const text = () => {
    const notes = readNotes()
    const l = night ? nightLines(night, startMin) : null
    return recapText({
      dateText: dateLabel(date),
      summary,
      came: readDoorTicks().length,
      check: l
        ? [
            { ...l.busiest, note: notes.busiest },
            { ...l.drinks, note: notes.drinks },
            { ...l.home, note: notes.home },
          ]
        : null,
    })
  }
  if (!summary && !night) return null
  const copy = async () => {
    const t = text()
    const ok = t !== null && (await copyText(t))
    setSaid(ok)
    window.setTimeout(() => setSaid(null), 2600)
  }
  return (
    <button type="button" className="inv__ghost" onClick={() => void copy()} data-testid="recap-copy" data-sfx="copy" aria-live="polite">
      {said === null ? 'Copy recap' : said ? 'Copied' : 'Could not copy'}
    </button>
  )
}
