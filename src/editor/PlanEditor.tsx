// The editable SVG plan: rooms, walls by confidence, openings, wall handles.
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import type { Confidence, ZoneKind } from '../layout/types'
import type { HousePlan, PlanOpening, Side } from '../layout/plan'
import { useEditor, useWorking, useWorkingLayout, type Trace } from './editorStore'
import { addOpening, edgeGroup, moveEdge, moveOpening } from './ops'
import { levelRooms, openingAbs, planOffset, planSegments, snap, type PlanSeg } from './geom'
import { KindGlyph, TICK_PATH, fitLabel } from './glyphs'
import { cssVars } from '../ui/cssVars'

/* yard zones as pencil hatching on the cream sheet (a drafted plan, not a painted one): lawn and beds are hatched in
   plum, paving lighter and wider, the street a flat pencil shade. Pitch and ink are in screen px, see `hatch`. */
const ZONE_HATCH: Record<ZoneKind, { pitch: number; ink: number } | null> = {
  lawn: { pitch: 7, ink: 0.1 },
  bed: { pitch: 5, ink: 0.16 },
  path: { pitch: 9, ink: 0.06 },
  patio: { pitch: 9, ink: 0.06 },
  street: null,
  court: { pitch: 9, ink: 0.06 },
}
const HATCHED = (Object.keys(ZONE_HATCH) as ZoneKind[]).filter((k) => ZONE_HATCH[k])
const PAD = 1.5
/** the ink and the sheet: tokens from editor.css, set through style so SVG takes them in every browser */
const INK = 'var(--pen)'
const PAPER = 'var(--paper-dim)'
const HALO = 'var(--paper-dim-hi)'
const PUMPKIN = 'var(--pumpkin)'
/** the selected room and a confirmed tick: gold is a state the owner set, orange stays for live hands-on (handles, drags, flags) */
const GOLD = 'var(--sun)'
const LABEL_MAX = 13.5
const LABEL_MIN = 10
const RANK: Record<Confidence, number> = { unknown: 0, estimated: 1, observed: 2, confirmed: 3 }
/** which way an opening's room lies from its wall line */
const INTO: Record<Side, number> = { n: 1, s: -1, w: 1, e: -1 }

type Drag =
  | { kind: 'edge'; seg: PlanSeg; start: HousePlan; p0: number; anchor: string; minus: boolean }
  | { kind: 'opening'; id: string; start: HousePlan }
  | { kind: 'trace'; x0: number; y0: number; shift: { x: number; y: number } }

/** where the tracing paper lies in plan metres: the picture's frame after the owner's shift and scale (about its centre) */
function traceRect(t: Trace) {
  const { underlay: u, shift, scale } = t
  const w0 = u.widthPx / u.pxPerMeter
  const h0 = u.heightPx / u.pxPerMeter
  const cx = -u.originPx.x / u.pxPerMeter + w0 / 2 + shift.x
  const cy = -u.originPx.y / u.pxPerMeter + h0 / 2 + shift.y
  const w = w0 * scale
  const h = h0 * scale
  return { x: cx - w / 2, y: cy - h / 2, w, h }
}

export function PlanEditor() {
  const plan = useWorking()
  const level = useEditor((s) => s.level)
  const layout = useWorkingLayout()
  const selection = useEditor((s) => s.selection)
  const tool = useEditor((s) => s.tool)
  const flagged = useEditor((s) => s.flagged)
  const trace = useEditor((s) => s.trace)
  const paper = trace?.shown && level === 0 ? traceRect(trace) : null
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<Drag | null>(null)
  const [hover, setHover] = useState<{ id: string; u: number } | null>(null)
  const [dragLine, setDragLine] = useState<{ axis: 'h' | 'v'; c: number; a: number; b: number } | null>(null)
  const [ppm, setPpm] = useState(40)

  const rooms = useMemo(() => levelRooms(plan, level), [plan, level])
  const ground = useMemo(() => levelRooms(plan, 0), [plan])
  const segs = useMemo(() => planSegments(rooms, level), [rooms, level])
  const byId = useMemo(() => new Map(plan.rooms.map((r) => [r.id, r])), [plan])

  // view: the ground footprint (and this storey) plus a band of yard, widened to show the whole tracing paper; pan/zoom
  // not needed
  const box = useMemo(() => {
    const rs = [...ground, ...rooms]
    if (!rs.length && !paper) return { x: -5, y: -5, w: 10, h: 10, bottom: 5 }
    const xs = [...rs.map((r) => r.x), ...rs.map((r) => r.x + r.w)]
    const ys = [...rs.map((r) => r.y), ...rs.map((r) => r.y + r.d)]
    const bottom = ys.length ? Math.max(...ys) : 5
    if (paper) {
      xs.push(paper.x, paper.x + paper.w)
      ys.push(paper.y, paper.y + paper.h)
    }
    const x0 = Math.min(...xs)
    const y0 = Math.min(...ys)
    const x1 = Math.max(...xs)
    const y1 = Math.max(...ys)
    return { x: x0 - PAD, y: y0 - PAD, w: x1 - x0 + PAD * 2, h: y1 - y0 + PAD * 2 + 0.6, bottom: Math.max(bottom, y1) }
  }, [ground, rooms, paper])

  useEffect(() => {
    const el = svgRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const r = el.getBoundingClientRect()
      if (r.width && r.height) setPpm(Math.min(r.width / box.w, r.height / box.h))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [box.w, box.h])

  const px = (n: number) => n / ppm
  const toPlan = (e: { clientX: number; clientY: number }): [number, number] => {
    const svg = svgRef.current!
    const m = svg.getScreenCTM()
    if (!m) return [0, 0]
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
    return [p.x, p.y]
  }

  const { ox, oy } = planOffset(plan)
  const s = useEditor.getState

  /* ---------- pointer ---------- */
  const onEdgeDown = (seg: PlanSeg) => (e: RPointerEvent) => {
    e.stopPropagation()
    const [x, y] = toPlan(e)
    const u = seg.axis === 'h' ? x : y
    if (tool === 'addDoor') {
      const r = addOpening(plan, seg, u)
      if ('error' in r) return s().say(r.error)
      s().commit(r.plan)
      s().setTool('select')
      s().select({ kind: 'opening', id: r.id! })
      return
    }
    const g = edgeGroup(plan, seg)
    const anchor = (g.minus[0] ?? g.plus[0]).id
    drag.current = { kind: 'edge', seg, start: plan, p0: seg.axis === 'h' ? y : x, anchor, minus: !!g.minus[0] }
    svgRef.current?.setPointerCapture(e.pointerId)
    setDragLine({ axis: seg.axis, c: seg.c, a: g.a, b: g.b })
  }

  const onOpeningDown = (o: PlanOpening) => (e: RPointerEvent) => {
    e.stopPropagation()
    s().select({ kind: 'opening', id: o.id })
    if (tool !== 'select') return
    drag.current = { kind: 'opening', id: o.id, start: plan }
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  /** the trace tool: dragging anywhere on the sheet slides the picture under the plan */
  const onSheetDown = (e: RPointerEvent) => {
    s().select(null)
    if (tool !== 'trace' || !trace) return
    const [x, y] = toPlan(e)
    drag.current = { kind: 'trace', x0: x, y0: y, shift: trace.shift }
    svgRef.current?.setPointerCapture(e.pointerId)
  }

  const onMove = (e: RPointerEvent) => {
    const d = drag.current
    if (!d) return
    const [x, y] = toPlan(e)
    if (d.kind === 'trace') {
      s().nudgeTrace({ shift: { x: d.shift.x + x - d.x0, y: d.shift.y + y - d.y0 } })
      return
    }
    if (d.kind === 'edge') {
      const next = moveEdge(d.start, d.seg, snap(d.seg.c + (d.seg.axis === 'h' ? y : x) - d.p0))
      s().preview(next)
      const r = next.rooms.find((q) => q.id === d.anchor)!
      const c = d.seg.axis === 'h' ? (d.minus ? r.y + r.d : r.y) : d.minus ? r.x + r.w : r.x
      setDragLine((l) => (l ? { ...l, c } : l))
    } else {
      const o = d.start.openings.find((q) => q.id === d.id)
      const owner = o && byId.get(o.room)
      if (!o || !owner) return
      const axis = o.side === 'n' || o.side === 's' ? 'h' : 'v'
      s().preview(moveOpening(d.start, d.id, axis === 'h' ? x : y))
    }
  }

  const onUp = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    if (d.kind !== 'trace') s().settle(d.start)
    setDragLine(null)
  }

  /* ---------- openings on this storey, with absolute positions ---------- */
  const openings = useMemo(
    () =>
      plan.openings.flatMap((o) => {
        const r = byId.get(o.room)
        return r && r.level === level ? [{ o, r, ...openingAbs(r, o) }] : []
      }),
    [plan, byId, level],
  )

  const wallConf = (seg: PlanSeg): Confidence => {
    let c: Confidence = 'confirmed'
    for (const id of [...seg.minus, ...seg.plus]) {
      const k = byId.get(id)?.confidence ?? 'estimated'
      if (RANK[k] < RANK[c]) c = k
    }
    return c
  }

  const selRoom = selection?.kind === 'room' ? selection.id : null
  const selOpening = selection?.kind === 'opening' ? selection.id : null
  const hitW = Math.max(0.42, px(22))
  const zones = level === 0 ? (layout.site?.zones ?? []) : []

  return (
    <svg
      ref={svgRef}
      className={`ed-plan${tool === 'addDoor' ? ' ed-plan--door' : ''}${tool === 'trace' ? ' ed-plan--trace' : ''}`}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      onPointerDown={onSheetDown}
      style={cssVars({ '--u': `${px(1)}px` })}
      data-testid="editor-plan"
    >
      <defs>
        <pattern id="ed-grid" width="1" height="1" patternUnits="userSpaceOnUse" x={0} y={0}>
          <path d="M1 0H0V1" fill="none" style={{ stroke: 'var(--paper-grid)' }} strokeWidth={px(1)} />
        </pattern>
        <pattern id="ed-grid-major" width="5" height="5" patternUnits="userSpaceOnUse" x={0} y={0}>
          <path d="M5 0H0V5" fill="none" style={{ stroke: 'var(--paper-grid-major)' }} strokeWidth={px(1)} />
        </pattern>
        {HATCHED.map((k) => {
          const h = ZONE_HATCH[k]!
          const w = px(h.pitch)
          return (
            <pattern key={k} id={`ed-hatch-${k}`} width={w} height={w} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1={0} y1={0} x2={0} y2={w} style={{ stroke: INK }} strokeOpacity={h.ink} strokeWidth={px(1)} />
            </pattern>
          )
        })}
      </defs>
      {zones.map((z) =>
        ZONE_HATCH[z.kind] ? (
          <rect key={z.id} x={z.x - ox} y={z.y - oy} width={z.w} height={z.d} fill={`url(#ed-hatch-${z.kind})`} />
        ) : (
          <rect key={z.id} x={z.x - ox} y={z.y - oy} width={z.w} height={z.d} style={{ fill: INK }} fillOpacity={0.1} />
        ),
      )}
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#ed-grid)" pointerEvents="none" />
      <rect x={box.x} y={box.y} width={box.w} height={box.h} fill="url(#ed-grid-major)" pointerEvents="none" />

      {/* the tracing paper: the uploaded picture printed into the sheet (multiply, so white paper disappears and
          the drawing's ink stays), with a hairline frame so its edge reads while it is being moved */}
      {paper && trace && (
        <g className="ed-trace" style={{ opacity: trace.opacity }} pointerEvents="none" data-testid="editor-trace">
          <image href={trace.underlay.src} x={paper.x} y={paper.y} width={paper.w} height={paper.h} preserveAspectRatio="none" style={{ mixBlendMode: 'multiply' }} />
          {tool === 'trace' && <rect x={paper.x} y={paper.y} width={paper.w} height={paper.h} fill="none" style={{ stroke: PUMPKIN }} strokeWidth={px(1.5)} strokeDasharray={`${px(6)} ${px(5)}`} />}
        </g>
      )}

      {level > 0 &&
        ground.map((r) => (
          <rect key={`g-${r.id}`} x={r.x} y={r.y} width={r.w} height={r.d} fill="none" style={{ stroke: INK }} strokeOpacity={0.3} strokeWidth={px(1)} strokeDasharray={`${px(4)} ${px(4)}`} />
        ))}

      {/* rooms */}
      {rooms.map((r) => (
        <rect
          key={r.id}
          className={`ed-room${r.id === selRoom ? ' is-sel' : ''}`}
          x={r.x}
          y={r.y}
          width={r.w}
          height={r.d}
          style={{ fill: r.id === selRoom ? GOLD : INK, stroke: r.id === selRoom ? GOLD : 'none' }}
          fillOpacity={r.id === selRoom ? 0.32 : 0.05}
          strokeWidth={px(2)}
          strokeOpacity={0.85}
          rx={px(2)}
          onPointerDown={(e) => {
            // under the trace tool a room is part of the sheet: the drag slides the paper
            if (tool === 'trace') return
            e.stopPropagation()
            if (tool === 'select') s().select({ kind: 'room', id: r.id })
          }}
          data-testid={`editor-room-${r.id}`}
        />
      ))}

      {/* walls, broken around their openings; dash = how sure we are */}
      {segs.map((seg) => {
        const conf = wallConf(seg)
        const on = openings.filter((p) => p.axis === seg.axis && Math.abs(p.c - seg.c) < 0.01 && p.u > seg.a && p.u < seg.b).sort((p, q) => p.u - q.u)
        const pieces: [number, number][] = []
        let cur = seg.a
        for (const p of on) {
          const a = p.u - p.o.width / 2
          if (a > cur) pieces.push([cur, a])
          cur = Math.max(cur, p.u + p.o.width / 2)
        }
        if (cur < seg.b) pieces.push([cur, seg.b])
        const dash = conf === 'estimated' ? `${px(9)} ${px(6)}` : conf === 'unknown' ? `0.001 ${px(7)}` : undefined
        const w = conf === 'unknown' ? px(4) : px(seg.exterior ? 6 : 4.5)
        return pieces.map(([a, b], i) => {
          const [x1, y1, x2, y2] = seg.axis === 'h' ? [a, seg.c, b, seg.c] : [seg.c, a, seg.c, b]
          return (
            <line key={`${seg.id}-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} style={{ stroke: INK }} strokeWidth={w} strokeDasharray={dash} strokeLinecap={dash ? 'round' : 'square'} pointerEvents="none" />
          )
        })
      })}

      {/* room labels: each name fitted to its room (smaller, then two lines), the kind's mark above, the size below */}
      {rooms.map((r) => {
        const cx = r.x + r.w / 2
        const cy = r.y + r.d / 2
        const small = Math.min(r.w, r.d) * ppm < 95
        const { lines, ...fit } = fitLabel(r.name, r.w * ppm, LABEL_MAX, LABEL_MIN)
        const fs = px(fit.fs)
        const two = lines.length > 1
        // a second line pushes the mark up and the size down by half a line
        const lift = two ? fs * 0.62 : 0
        const sel = r.id === selRoom
        // the seal sits after the first line; where that would land on the wall or a door swing it goes above the
        // name instead, beside the kind's mark
        const after = cx + lines[0].length * fs * 0.29 + px(3)
        const sealAbove = after > r.x + r.w - px(15)
        const sealX = sealAbove ? cx + px(10) : after
        const sealY = sealAbove ? cy - px(18) - lift - px(6.5) : cy - px(6.5) - lift
        return (
          <g key={`l-${r.id}`} pointerEvents="none" className="ed-label" style={{ color: sel ? 'var(--plum)' : INK }}>
            {!small && (
              <g opacity={sel ? 1 : 0.7}>
                <KindGlyph kind={r.kind} x={cx} y={cy - px(18) - lift} size={px(15)} />
              </g>
            )}
            <text x={cx} y={cy} fontSize={fs} textAnchor="middle" dominantBaseline="central" style={{ fill: sel ? 'var(--plum)' : INK, stroke: HALO }} fontWeight={800} strokeOpacity={0.85} strokeWidth={px(3)} strokeLinejoin="round" paintOrder="stroke">
              {two
                ? lines.map((line, j) => (
                    <tspan key={j} x={cx} dy={j === 0 ? -lift : fs * 1.24}>
                      {line}
                    </tspan>
                  ))
                : lines[0]}
            </text>
            {r.confidence === 'confirmed' && (
              <svg x={sealX} y={sealY} width={px(13)} height={px(13)} viewBox="0 0 12 12" overflow="visible">
                <circle cx="6" cy="6" r="6.5" style={{ fill: GOLD }} />
                <path d={TICK_PATH} fill="none" style={{ stroke: INK }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 .2) scale(.78) translate(1.7 1.5)" />
              </svg>
            )}
            {Math.min(r.w, r.d) * ppm >= 60 && (
              <text x={cx} y={cy + px(16) + lift} fontSize={px(10.5)} textAnchor="middle" dominantBaseline="central" style={{ fill: INK, stroke: HALO }} fillOpacity={0.62} strokeOpacity={0.8} fontWeight={700} strokeWidth={px(2.5)} strokeLinejoin="round" paintOrder="stroke">
                {`${r.w.toFixed(1)} × ${r.d.toFixed(1)} m`}
              </text>
            )}
          </g>
        )
      })}

      {flagged?.roomId && byId.get(flagged.roomId)?.level === level && (() => {
        const r = byId.get(flagged.roomId)!
        return <rect x={r.x + px(3)} y={r.y + px(3)} width={r.w - px(6)} height={r.d - px(6)} fill="none" style={{ stroke: PUMPKIN }} strokeWidth={px(2.5)} pointerEvents="none" rx={px(4)} />
      })()}

      {/* wall hit lines + handles (drawn last so they sit on top) */}
      {segs.map((seg) => {
        const [x1, y1, x2, y2] = seg.axis === 'h' ? [seg.a, seg.c, seg.b, seg.c] : [seg.c, seg.a, seg.c, seg.b]
        const hot = hover?.id === seg.id || (!!selRoom && [...seg.minus, ...seg.plus].includes(selRoom) && tool === 'select')
        const mid = (seg.a + seg.b) / 2
        const hu = tool === 'addDoor' && hover?.id === seg.id ? hover.u : mid
        const [hx, hy] = seg.axis === 'h' ? [hu, seg.c] : [seg.c, hu]
        const L = px(tool === 'addDoor' ? 24 : 26)
        const T = px(tool === 'addDoor' ? 8 : 9)
        return (
          <g key={`h-${seg.id}`}>
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="transparent"
              strokeWidth={hitW}
              className="ed-hit"
              pointerEvents={tool === 'trace' ? 'none' : undefined}
              style={{ cursor: tool === 'addDoor' ? 'copy' : seg.axis === 'h' ? 'ns-resize' : 'ew-resize' }}
              onPointerDown={onEdgeDown(seg)}
              onPointerMove={(e) => {
                if (drag.current) return
                const [x, y] = toPlan(e)
                setHover({ id: seg.id, u: seg.axis === 'h' ? x : y })
              }}
              onPointerLeave={() => setHover((h) => (h?.id === seg.id ? null : h))}
              data-testid={`editor-edge-${seg.id}`}
            />
            {hot && !dragLine && (
              <rect
                key={`${seg.id}-${tool}`}
                className="ed-handle"
                x={hx - (seg.axis === 'h' ? L : T) / 2}
                y={hy - (seg.axis === 'h' ? T : L) / 2}
                width={seg.axis === 'h' ? L : T}
                height={seg.axis === 'h' ? T : L}
                rx={T / 2}
                style={{ fill: tool === 'addDoor' ? INK : PUMPKIN }}
                pointerEvents="none"
              />
            )}
          </g>
        )
      })}

      {/* openings: after the wall hit lines so a door is tapped before the wall under it */}
      {openings.map(({ o, axis, c, u }) => {
        const w = o.width
        const into = INTO[o.side]
        const sel = o.id === selOpening || flagged?.openingId === o.id
        const col = sel ? GOLD : INK
        const P = (along: number, across: number): [number, number] => (axis === 'h' ? [along, c + across] : [c + across, along])
        const h0 = u - w / 2
        const [hx, hy] = P(h0, 0)
        const [lx, ly] = P(h0, into * w)
        const [ex, ey] = P(u + w / 2, 0)
        const sweep = axis === 'h' ? (into < 0 ? 1 : 0) : into > 0 ? 1 : 0
        const out = -into
        const [gx, gy] = P(u, out * px(16))
        const [rx, ry, rw, rh] = axis === 'h' ? [h0, c - hitW / 2, w, hitW] : [c - hitW / 2, h0, hitW, w]
        return (
          <g key={o.id} className="ed-opening">
            {o.kind === 'door' && (
              <>
                <line x1={hx} y1={hy} x2={lx} y2={ly} style={{ stroke: col }} strokeWidth={px(1.5)} strokeOpacity={0.8} />
                <path d={`M${lx} ${ly}A${w} ${w} 0 0 ${sweep} ${ex} ${ey}`} fill="none" style={{ stroke: col }} strokeWidth={px(1.2)} strokeOpacity={0.55} strokeDasharray={`${px(3)} ${px(3)}`} />
              </>
            )}
            {o.kind === 'arch' && (() => {
              const [mx, my] = P(u, into * w * 0.28)
              return <path d={`M${hx} ${hy}Q${mx * 2 - (hx + ex) / 2} ${my * 2 - (hy + ey) / 2} ${ex} ${ey}`} fill="none" style={{ stroke: col }} strokeWidth={px(1.5)} strokeOpacity={0.75} />
            })()}
            {o.kind === 'window' &&
              [-1, 1].map((k) => {
                const [ax, ay] = P(h0, k * px(3))
                const [bx, by] = P(u + w / 2, k * px(3))
                return <line key={k} x1={ax} y1={ay} x2={bx} y2={by} style={{ stroke: col }} strokeWidth={px(1.3)} />
              })}
            {o.front && (
              <g transform={`translate(${gx} ${gy}) scale(${px(13) / 42})`} pointerEvents="none">
                <path d="M-15 21V-4C-15-12.3-8.3-19 0-19s15 6.7 15 15v25H-15z" style={{ fill: sel ? GOLD : INK }} />
                <circle cx="5.5" cy="5" r="2" style={{ fill: PAPER }} />
              </g>
            )}
            {o.back && (
              <text x={gx} y={gy} fontSize={px(11)} textAnchor="middle" dominantBaseline="central" style={{ fill: sel ? GOLD : INK }} fillOpacity={sel ? 1 : 0.7} fontWeight={800} pointerEvents="none">
                back
              </text>
            )}
            {flagged?.openingId === o.id && <circle cx={axis === 'h' ? u : c} cy={axis === 'h' ? c : u} r={w / 2 + px(8)} fill="none" style={{ stroke: PUMPKIN }} strokeWidth={px(2)} />}
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              style={{ fill: sel ? GOLD : 'transparent', cursor: tool === 'select' ? (axis === 'h' ? 'ew-resize' : 'ns-resize') : 'pointer' }}
              fillOpacity={sel ? 0.16 : 1}
              rx={px(6)}
              className="ed-hit ed-hit--opening"
              pointerEvents={tool === 'trace' ? 'none' : undefined}
              onPointerDown={onOpeningDown(o)}
              data-testid={`editor-opening-${o.id}`}
            />
          </g>
        )
      })}

      {dragLine && (
        <line
          x1={dragLine.axis === 'h' ? dragLine.a : dragLine.c}
          y1={dragLine.axis === 'h' ? dragLine.c : dragLine.a}
          x2={dragLine.axis === 'h' ? dragLine.b : dragLine.c}
          y2={dragLine.axis === 'h' ? dragLine.c : dragLine.b}
          style={{ stroke: PUMPKIN }}
          strokeWidth={px(4)}
          strokeLinecap="round"
          pointerEvents="none"
        />
      )}

      {level === 0 && (
        <text x={box.x + box.w / 2} y={box.bottom + PAD + 0.1} fontSize={px(11.5)} textAnchor="middle" dominantBaseline="central" style={{ fill: INK }} fillOpacity={0.55} fontWeight={800} letterSpacing={px(1.2)} pointerEvents="none">
          {'street ↓'}
        </text>
      )}
      {!rooms.length && (
        <text x={box.x + box.w / 2} y={box.y + box.h / 2} fontSize={px(13)} textAnchor="middle" style={{ fill: INK }} fillOpacity={0.6} fontWeight={700}>
          No rooms on this floor yet
        </text>
      )}
    </svg>
  )
}
