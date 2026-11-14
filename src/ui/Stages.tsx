// The three stage pills (house, night, invite) and the screen of whichever stage is not the night.
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react'
import { useToy, type Stage } from '../state/store'
import { Setup, sheetMatch } from './Setup'
import { beginPlanInk } from '../state/planInk'
import { InviteStage } from './Invite'
import { copyInvite, useInvite } from './inviteLink'
import { SkyFlip, SkyStatus } from './SkyClock'
import { useCollection } from '../party/db'
import type { ReplyDoc } from '../party/seed'
import { Arrow, Check, Link } from './icons'
import { PosterButton } from './PosterButton'
import { SoundToggle } from './SoundToggle'
import { SetupSheetButton } from './SetupSheet'
import { REDUCED } from './media'
import { DUR_ARRIVE, EASE_GLIDE } from './motion'
import { cssVars } from './cssVars'
import './stages.css'

const STAGES: readonly { id: Stage; label: string; short: string }[] = [
  { id: 'setup', label: 'Your house', short: 'House' },
  { id: 'plan', label: 'The night', short: 'Night' },
  { id: 'invite', label: 'The invite', short: 'Invite' },
]

/** the house reads as itself in daylight while you set it up, and haunted when it goes out as the invite */
const SETUP_HAUNT = 0.12
/** the poster wants a full yard: an early party is fast-forwarded on the way in and put back on the way out */
const INVITE_MIN = 150

/**
 * The event page's spine: three glass pills (1 Your house · 2 The night · 3 The invite) and the screen of the
 * stage that is not the night. The 3D house stays mounted behind all three; stages 1 and 3 dim it.
 */
export function Stages() {
  const stage = useToy((s) => s.stage)
  const setStage = useToy((s) => s.setStage)
  const restore = useRef<number | null>(null)
  const nav = useRef<HTMLElement>(null)
  useStepperGlide(nav)

  // the house to the night: the scene opens on the sheet's own lines, where they were drawn (scene/PlanInk.tsx). Read in the
  // store's own call, before React takes the sheet away
  useEffect(
    () =>
      useToy.subscribe((s, prev) => {
        if (prev.stage !== 'setup' || s.stage !== 'plan' || s.reducedMotion || s.editing) return
        const m = sheetMatch()
        if (m) beginPlanInk(m)
      }),
    [],
  )

  // the lighting each stage asks of the house; the night's sky status (in stage 2's pill) takes over again when it mounts
  useEffect(() => {
    const s = useToy.getState()
    if (stage === 'setup') s.setHaunt(SETUP_HAUNT)
    if (stage === 'invite') {
      s.setHaunt(1)
      if (s.party.minute < 60 && restore.current === null) {
        restore.current = s.party.minute
        s.seekParty(INVITE_MIN)
      }
    } else if (restore.current !== null) {
      s.seekParty(restore.current)
      restore.current = null
    }
  }, [stage])

  return (
    <>
      <nav className="stepper" aria-label="Stages" data-testid="stage-stepper" ref={nav} style={cssVars({ '--i': 1 })}>
        {STAGES.map((s, i) => {
          const on = s.id === stage
          // the night's sky is its own button (a button cannot hold one), laid inside the pill's right end
          const sky = on && s.id === 'plan'
          return (
            <Fragment key={s.id}>
              <button
                className={`stepper__pill${on ? ' on' : ''}${sky ? ' has-sky' : ''}`}
                aria-current={on ? 'step' : undefined}
                onClick={() => setStage(s.id)}
                data-testid={`stage-${s.id}`}
              >
                <b>{i + 1}</b>
                <span className="stepper__name">
                  <span className="stepper__long">{s.label}</span>
                  <span className="stepper__short">{s.short}</span>
                </span>
                {on && s.id === 'setup' && <HouseStatus />}
                {sky && <SkyStatus />}
                {on && s.id === 'invite' && <InviteStatus />}
              </button>
              {sky && <SkyFlip />}
            </Fragment>
          )
        })}
      </nav>
      {/* stages 1 and 3: the stepper, the top-right buttons, then the stage's own screen, so Tab reaches the CTA before the
          sheet's or the phone's controls. Every piece is absolutely placed, so the order moves nothing on screen */}
      {stage !== 'plan' && (
        <div className="topright" style={cssVars({ '--i': 5 })}>
          <SoundToggle />
          <StageCta />
        </div>
      )}
      {stage === 'setup' && <Setup />}
      {stage === 'invite' && <InviteStage />}
    </>
  )
}

/** stage 1's live status: how many rooms the house has */
function HouseStatus() {
  const rooms = useToy((s) => s.layout.rooms.length)
  return (
    <span className="stepper__status" data-testid="stepper-status">
      <span className="stepper__count">{rooms}</span> {rooms === 1 ? 'room' : 'rooms'}
    </span>
  )
}

/** stage 3's live status: who has said yes on the party record */
function InviteStatus() {
  const going = useCollection<ReplyDoc>('replies').filter((r) => r.answer === 'going').length
  return (
    <span className="stepper__status" data-testid="stepper-status">
      <span className="stepper__count">{going}</span> going
    </span>
  )
}

/**
 * The stepper never moves on its own: it is placed once, top-centre, and paints still. When the active pill's
 * status changes width (a stage change, "dusk" becoming "nightfall", 9:59 to 10:00) the pills FLIP from where
 * they were: each slides from its old x, its glass grows from its old width (the glass is the pill's ::before,
 * so no layout box animates and nothing beside it reflows), and the new words are wiped in at the glass's edge. Nothing runs until the
 * web font has settled, so the first paint and the font swap never glide.
 */
function useStepperGlide(ref: React.RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const nav = ref.current
    if (!nav || typeof ResizeObserver === 'undefined') return
    const reduced = matchMedia(REDUCED)
    const last = new WeakMap<Element, { x: number; w: number }>()
    let live = false
    let alive = true
    void document.fonts.ready.then(() => requestAnimationFrame(() => alive && (live = true)))
    const measure = () => {
      const left = nav.getBoundingClientRect().left
      for (const p of Array.from(nav.children) as HTMLElement[]) {
        const x = left + p.offsetLeft
        const w = p.offsetWidth
        const was = last.get(p)
        last.set(p, { x, w })
        if (!live || !was || reduced.matches) continue
        const dx = was.x - x
        const dw = w - was.w
        if (Math.abs(dx) < 0.5 && Math.abs(dw) < 0.5) continue
        const timing = { duration: DUR_ARRIVE, easing: EASE_GLIDE }
        // the slide is a relative `left`, not a transform: a transform would run on the compositor and drift
        // out of step with the glass's `right`, which has to run on the main thread
        p.animate([{ left: `${dx}px` }, { left: '0px' }], timing)
        p.animate([{ right: `${dw}px` }, { right: '0px' }], { ...timing, pseudoElement: '::before' })
        // a growing pill's new words (its long name, its status) are wiped in at the glass's edge, never past it
        if (dw > 0) p.animate([{ clipPath: `inset(-24px ${dw}px -24px -24px)` }, { clipPath: 'inset(-24px -24px -24px -24px)' }], timing)
      }
    }
    const ro = new ResizeObserver(measure)
    ro.observe(nav)
    for (const p of Array.from(nav.children)) ro.observe(p)
    return () => {
      alive = false
      ro.disconnect()
    }
  }, [ref])
}

/** the one bright thing, same corner in every stage: forward in stage 1, the link in stage 3 */
function StageCta() {
  const stage = useToy((s) => s.stage)
  const setStage = useToy((s) => s.setStage)
  const copied = useInvite((s) => s.copied)
  const failed = useInvite((s) => s.failed)
  if (stage === 'setup')
    return (
      <button className="cta" onClick={() => setStage('plan')} data-testid="setup-next">
        Next: plan the night <Arrow />
      </button>
    )
  if (stage === 'invite')
    return (
      <>
        <SetupSheetButton />
        <PosterButton />
        <button className={`cta stage-copy${copied ? ' done' : ''}`} onClick={() => void copyInvite()} data-testid="invite-copy" aria-live="polite">
          {copied ? (
            <>
              Link copied <Check size={16} strokeWidth={1.75} />
            </>
          ) : failed ? (
            'Hold the link below to copy'
          ) : (
            <>
              Copy invite link <Link />
            </>
          )}
        </button>
      </>
    )
  return null
}
