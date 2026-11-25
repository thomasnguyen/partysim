// The invite trailer's HTML layer. Its cards come from trailer/timeline.ts, which trailer/recorder.ts also draws, so the export matches the screen.
import { useEffect, useMemo, useRef, useState } from 'react'
import { useToy } from '../state/store'
import { CINE_BAR, IRIS_CENTER, TRAILER_TOTAL, activeCards, buildCards, cardFontPx, cardPose, fitCard, iris, linePose, lineRole, lineStyle, vignetteScale, type Card } from '../trailer/timeline'
import { recordSupported, trailerTime, useTrailer } from '../trailer/store'
import { pickMime, startRecorder } from '../trailer/recorder'
import { endTrailerCues, tickTrailerCues } from '../audio/trailer'
import { isGuestBoot, useInvite } from './inviteLink'
import { firstOf } from './guestKit'
import { partyDb } from '../party/db'
import { Save } from './icons'
import { cssVars } from './cssVars'
import { DUR_ARRIVE, DUR_STAGE } from './motion'
import { useDoor } from '../state/door'
import './cinematic.css'

/** --dur-stage (the bars' exit) plus a frame, so the layer unmounts after they are gone */
const UNMOUNT_MS = DUR_STAGE + 60
/** --dur-arrive: how long the closed iris holds black before the HUD dissolves back in (a finished take only) */
const HOLD_MS = DUR_ARRIVE
/** the skip and save pills fade after this long without the pointer moving; the film is the frame, not the player */
const PILL_IDLE_MS = 2400

/**
 * The invite trailer's HTML layer: letterbox, the breathing vignette, film grain and the title cards, all timed off
 * the trailer clock the camera flies on. The cards come from the party itself: its date and start, and its two
 * headline events. Every size, colour and pose is sampled from trailer/timeline.ts so the MP4 draws the same frame.
 */
export function Cinematic() {
  const on = useToy((s) => s.cinematic)
  const setCinematic = useToy((s) => s.setCinematic)
  const reduced = useToy((s) => s.reducedMotion)
  const doorPhase = useDoor((s) => s.phase)
  const take = useTrailer((s) => s.take)
  const record = useTrailer((s) => s.record)
  const recording = useTrailer((s) => s.recording)
  const play = useTrailer((s) => s.play)
  const [t, setT] = useState(0)
  const [entered, setEntered] = useState(false)
  const [shown, setShown] = useState(false)
  const [idle, setIdle] = useState(false)
  const [ended, setEnded] = useState(false)
  const finished = useRef(false)

  // the cards are read once per take, so an edit mid-trailer cannot reshuffle them.
  // the name comes from the invite preview in stage 3, or the guest record on the guest page; '' = no name card
  const cards = useMemo<Card[]>(() => {
    const p = useToy.getState().party
    const to = isGuestBoot() ? (partyDb.me() ?? '') : (useInvite.getState().to ?? firstOf(p.guestNames[0] ?? ''))
    return buildCards({ date: p.date, startMin: p.startMin, events: p.events, to })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [take])

  useEffect(() => {
    if (on) {
      setShown(true)
      setEnded(false)
      return
    }
    setEntered(false)
    // let the bars slide back out (after the hold on black, when the take ran to its end) before unmounting
    const done = finished.current
    setEnded(done)
    const id = setTimeout(() => setShown(false), UNMOUNT_MS + (done ? HOLD_MS : 0))
    return () => clearTimeout(id)
  }, [on])

  // the pills step back once the pointer rests; a move brings them back
  useEffect(() => {
    if (!on) return
    setIdle(false)
    let id = setTimeout(() => setIdle(true), PILL_IDLE_MS)
    const move = () => {
      setIdle(false)
      clearTimeout(id)
      id = setTimeout(() => setIdle(true), PILL_IDLE_MS)
    }
    window.addEventListener('pointermove', move)
    return () => {
      clearTimeout(id)
      window.removeEventListener('pointermove', move)
    }
  }, [on, take])

  useEffect(() => {
    if (!on) return
    finished.current = false
    let raf = 0
    const tick = () => {
      const el = trailerTime()
      setT(el)
      tickTrailerCues(el, cards)
      if (el >= TRAILER_TOTAL) {
        finished.current = true
        // a preview that plays out from the night lands on what it previewed: the guests' page and its link (stage 3).
        // A skip stays put, and a saved take stays by its download pill. Read before the session ends and clears `record`
        const toInvite = !useTrailer.getState().record && !isGuestBoot() && useToy.getState().stage === 'plan'
        setCinematic(false)
        if (toInvite) useToy.getState().setStage('invite')
      } else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const id = requestAnimationFrame(() => setEntered(true))
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setCinematic(false)
    window.addEventListener('keydown', key)
    return () => {
      cancelAnimationFrame(raf)
      cancelAnimationFrame(id)
      window.removeEventListener('keydown', key)
      endTrailerCues()
    }
  }, [on, take, cards, setCinematic])

  // record mode: the take is drawn to a 1280×720 canvas and encoded; a finished take downloads, a skipped one is dropped
  useEffect(() => {
    if (!on || !record) return
    const rec = startRecorder({ cards, reduced, time: trailerTime })
    if (!rec) return
    useTrailer.setState({ recording: true })
    return () => {
      const save = finished.current
      useTrailer.setState({ recording: false })
      void rec.stop(save).then((name) => name && useTrailer.setState({ saved: name }))
    }
  }, [on, record, take, cards, reduced])

  if (!on && !shown) return null
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440
  const canSave = recordSupported && !!pickMime()
  // the iris: a dark layer with a clear pocket, in px of the viewport's half-diagonal (the recorder draws the same)
  const ir = iris(t, reduced)
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900
  const half = Math.hypot(vw, vh) / 2
  const irisBg =
    ir.clear > 0
      ? `radial-gradient(circle at ${IRIS_CENTER.x * 100}% ${IRIS_CENTER.y * 100}%, transparent ${(ir.clear * half).toFixed(0)}px, ${CINE_BAR} ${((ir.clear + ir.soft) * half).toFixed(0)}px)`
      : CINE_BAR
  return (
    <div className={`cine${entered && on && doorPhase !== 'opening' ? ' in' : ''}${on ? '' : ' out'}${reduced ? ' still' : ''}${idle ? ' idle' : ''}${ended ? ' ended' : ''}`} data-testid="cinematic" onClick={() => setCinematic(false)}>
      <div className="cine__vignette" style={{ transform: `scale(${vignetteScale(t, reduced).toFixed(4)})` }} />
      <div className="cine__grain" aria-hidden="true" />
      <div className="cine__bar top" />
      <div className="cine__bar bottom" />
      {ir.alpha > 0.002 && <div className="cine__iris" aria-hidden="true" style={{ opacity: ir.alpha, background: irisBg }} />}
      {activeCards(cards, t).map((c) => {
          const s = t - c.at
          const p = cardPose(c, s, reduced)
          const fc = fitCard(c, vw)
          const fit = (fc.px / cardFontPx(c.kind, vw)) * (c.size ?? 1)
          return (
            <div
              key={`${take}-${c.id}`}
              className={`cine__card ${c.kind}${c.enter === 'rise' ? ' rise' : ''}`}
              data-card={c.id}
              style={cssVars({
                '--y': `${c.y * 100}%`,
                opacity: p.opacity,
                transform: `translate(-50%, ${-50 - p.lift * 100}%) scale(${p.scale})`,
                filter: p.blur > 0.3 ? `blur(${p.blur.toFixed(2)}px)` : undefined,
              })}
            >
              {fc.lines.map((line, i) => {
                const role = lineRole(c, i)
                const st = lineStyle(c.kind, role, vw)
                const lp = linePose(c, s, i, reduced)
                // a tracked line carries its spacing after the last glyph; half of it shifts the line back onto the axis
                const tracking = st.tracking + lp.tracking
                return (
                  <span
                    key={i}
                    className={`${role}${lp.dy > 0.001 ? ' rising' : ''}`}
                    style={{
                      fontSize: st.px * fit,
                      fontWeight: st.weight,
                      lineHeight: st.lineHeight,
                      letterSpacing: `${tracking.toFixed(3)}em`,
                      textTransform: st.upper ? 'uppercase' : undefined,
                      color: st.color,
                      opacity: lp.opacity,
                    }}
                  >
                    <span
                      style={{
                        transform: lp.dy || tracking > 0.001 ? `translate(${(tracking / 2).toFixed(3)}em, ${lp.dy.toFixed(3)}em)` : undefined,
                        filter: lp.blur > 0.3 ? `blur(${lp.blur.toFixed(2)}px)` : undefined,
                      }}
                    >
                      {line}
                    </span>
                  </span>
                )
              })}
            </div>
          )
        })}
      {recording ? (
        <div className="cine__rec" data-testid="trailer-recording" aria-live="polite">
          <i aria-hidden="true" /> Recording · {Math.min(TRAILER_TOTAL, Math.floor(t))} s
        </div>
      ) : (
        canSave && (
          <button className="cine__save" data-testid="trailer-save" onClick={(e) => { e.stopPropagation(); play(true) }}>
            <Save /> Save trailer
          </button>
        )
      )}
      <button className="cine__skip" onClick={(e) => { e.stopPropagation(); setCinematic(false) }}>
        {recording ? 'Stop' : isGuestBoot() ? 'Skip trailer' : 'Skip preview'}
      </button>
    </div>
  )
}
