// analyze: whatever night it reads, Flow's advice has a valid shape, and with no World it says the flow is even.
import * as fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { analyze, type InsightActionId, type InsightResult } from '../../src/insight/analyze'
import { layouts } from '../../src/layout/samples'
import { property } from '../shared/fcConfig'
import { newNight, nightSpec, steppedNight, stepTo } from './arbitraries'

const KINDS: readonly InsightResult['kind'][] = ['jam', 'loud', 'dark']
const ACTION_IDS: readonly InsightActionId[] = ['pathlights', 'move-bar', 'open-front', 'prop-gate', 'move-speaker', 'cozy-room', 'move-food', 'add-food', 'add-bar']

const finite = (...ns: number[]) => ns.every((n) => Number.isFinite(n))

/** what is wrong with a result's shape, or null when it is valid: the kind, the severity, the action id and the field that id needs */
function shapeProblem(r: InsightResult): string | null {
  if (!KINDS.includes(r.kind)) return `kind ${String(r.kind)} is not jam, loud or dark`
  if (typeof r.severity !== 'number' || !(r.severity >= 0 && r.severity <= 1)) return `severity ${String(r.severity)} is not in 0..1`
  const { id, spot, move, room } = r.action
  if (id !== null && !ACTION_IDS.includes(id)) return `action.id ${String(id)} is not one of the nine`
  if (id === 'pathlights' && !(spot && finite(spot.x, spot.y, spot.yaw, spot.length))) return 'pathlights has no spot'
  if (id === 'move-speaker' && !(move && move.id !== '' && finite(move.x, move.y))) return 'move-speaker has no move'
  if (id === 'cozy-room' && !(room && room.id !== '')) return 'cozy-room has no room'
  return null
}

describe('analyze', () => {
  it('says the flow is even, with no severity and no action, when it is given no World', () => {
    const r = analyze(null, 20 * 60)
    expect(r.severity).toBe(0)
    expect(r.action.id).toBeNull()
    expect(shapeProblem(r)).toBeNull()
  })

  it('says the flow is even for a world nobody has fed to the flow field', () => {
    const r = analyze(newNight(layouts[0], 7, 30), 20 * 60)
    expect(r.severity).toBe(0)
    expect(r.action.id).toBeNull()
  })

  it('advises a cozy light for a dark room nobody has talked in, half an hour into the night', () => {
    const layout = layouts[0]
    const lights = Object.fromEntries(layout.rooms.map((r) => [r.id, { light: 'dark' as const }]))
    const world = newNight(layout, 7, 50, [], lights)
    stepTo(world, 40)
    const r = analyze(world, 20 * 60)
    expect(r.kind).toBe('dark')
    expect(r.action.id).toBe('cozy-room')
    expect(layout.rooms.map((x) => x.id)).toContain(r.action.room?.id)
  })

  property(
    'property: analyze — the advice has a valid kind, severity, action and the field its action needs',
    fc.property(fc.oneof(fc.constant(null), nightSpec), fc.integer({ min: 0, max: 24 * 60 - 1 }), (spec, startMin) => {
      const r = spec === null ? analyze(null, startMin) : analyze(steppedNight(spec), startMin)
      expect(shapeProblem(r), JSON.stringify(spec)).toBeNull()
      if (spec === null) {
        expect(r.severity).toBe(0)
        expect(r.action.id).toBeNull()
      }
    }),
    60,
  )
})
