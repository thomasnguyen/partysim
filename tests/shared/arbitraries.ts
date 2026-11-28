// The generators more than one test area shares: invented room names, and short sequences of the edits a host can
// make to a plan, as plain data. Frozen after the shared-helpers task; an area-only generator goes in that area's folder.
import * as fc from 'fast-check'
import type { HousePlan, PlanOpening, PlanRoom } from '../../src/layout/plan'
import type { RoomKind } from '../../src/layout/types'
import { MIN_MARGINS } from '../../src/editor/compile'
import { levelRooms, openingAbs, planSegments, snap, type PlanSeg } from '../../src/editor/geom'
import {
  addOpening,
  addUpstairs,
  deleteBlocker,
  deleteOpening,
  deleteRoom,
  mergeCandidates,
  mergeRooms,
  moveEdge,
  moveOpening,
  patchOpening,
  patchRoom,
  setMargin,
  splitRoom,
} from '../../src/editor/ops'

/** a place to point an edit at: an index into whatever list the edit meets, wrapped, so any draw lands somewhere */
const slot = fc.integer({ min: 0, max: 99 })

/** invented room names, and now and then none: a room the host has not named yet */
const ROOM_NAMES = ['Boot room', 'Reading nook', 'Pantry', 'Sun porch', 'Cellar stairs', 'Lantern hall', 'Sewing room'] as const
const roomName = fc.oneof({ weight: 5, arbitrary: fc.constantFrom(...ROOM_NAMES) }, { weight: 1, arbitrary: fc.constant('') })

const roomKind = fc.constantFrom<RoomKind>('living', 'kitchen', 'dining', 'entry', 'hall', 'bedroom', 'bath', 'garage', 'stairs', 'other')

type OpeningPatch = Parameters<typeof patchOpening>[2]

/**
 * One edit, as data: which thing (a wrapped index), how far (small whole numbers of a quarter metre or a percent).
 * A failure prints these, not a plan. Each is an operation the editor's own panels offer.
 */
export type Edit =
  | { op: 'moveEdge'; wall: number; quarters: number }
  | { op: 'addOpening'; wall: number; percent: number }
  | { op: 'moveOpening'; opening: number; quarters: number }
  | { op: 'patchOpening'; opening: number; patch: OpeningPatch }
  | { op: 'deleteOpening'; opening: number }
  | { op: 'patchRoom'; room: number; name: string; kind: RoomKind }
  | { op: 'splitRoom'; room: number; dir: 'v' | 'h' }
  | { op: 'mergeRooms'; room: number; with: number }
  | { op: 'deleteRoom'; room: number }
  | { op: 'addUpstairs' }
  | { op: 'setMargin'; key: keyof typeof MIN_MARGINS; metres: number }

const patch = fc.oneof(
  fc.constantFrom<OpeningPatch>({ kind: 'door' }, { kind: 'arch' }, { kind: 'window' }, { front: true }, { back: true }, { front: false }, { back: false }),
  // the stepper's reach and a good way past it, so the clamp is exercised
  fc.integer({ min: 2, max: 40 }).map((tenths): OpeningPatch => ({ width: tenths / 10 })),
)

/** one edit */
export const planEdit: fc.Arbitrary<Edit> = fc.oneof(
  fc.record({ op: fc.constant('moveEdge' as const), wall: slot, quarters: fc.integer({ min: -16, max: 16 }) }),
  fc.record({ op: fc.constant('addOpening' as const), wall: slot, percent: fc.integer({ min: 0, max: 100 }) }),
  fc.record({ op: fc.constant('moveOpening' as const), opening: slot, quarters: fc.integer({ min: -16, max: 16 }) }),
  fc.record({ op: fc.constant('patchOpening' as const), opening: slot, patch }),
  fc.record({ op: fc.constant('deleteOpening' as const), opening: slot }),
  fc.record({ op: fc.constant('patchRoom' as const), room: slot, name: roomName, kind: roomKind }),
  fc.record({ op: fc.constant('splitRoom' as const), room: slot, dir: fc.constantFrom('v' as const, 'h' as const) }),
  fc.record({ op: fc.constant('mergeRooms' as const), room: slot, with: slot }),
  fc.record({ op: fc.constant('deleteRoom' as const), room: slot }),
  fc.record({ op: fc.constant('addUpstairs' as const) }),
  fc.record({
    op: fc.constant('setMargin' as const),
    key: fc.constantFrom<keyof typeof MIN_MARGINS>('west', 'east', 'back', 'front'),
    metres: fc.integer({ min: 0, max: 24 }),
  }),
)

/** 0 to 8 edits, the length Properties 11 to 13 use */
export const planEdits: fc.Arbitrary<Edit[]> = fc.array(planEdit, { minLength: 0, maxLength: 8 })

const wrap = <T>(xs: readonly T[], i: number): T | undefined => (xs.length ? xs[i % xs.length] : undefined)

/** every wall of every storey, in the order the editor draws them */
const segmentsOf = (plan: HousePlan): PlanSeg[] =>
  [...new Set(plan.rooms.map((r) => r.level))].sort((a, b) => a - b).flatMap((lv) => planSegments(levelRooms(plan, lv), lv))

/** the room an opening belongs to */
const ownerOf = (plan: HousePlan, o: PlanOpening): PlanRoom | undefined => plan.rooms.find((r) => r.id === o.room)

/**
 * Applies one edit the way the editor does: through the Plan_Ops function, and only where a panel would offer it
 * (a room that cannot be deleted without a hole is not deleted; only an outside door can be the front or back door).
 * An edit that finds nothing to act on, or that the op refuses, returns the plan it was given.
 */
export function applyEdit(plan: HousePlan, e: Edit): HousePlan {
  switch (e.op) {
    case 'moveEdge': {
      const seg = wrap(segmentsOf(plan), e.wall)
      return seg ? moveEdge(plan, seg, snap(seg.c + e.quarters / 4)) : plan
    }
    case 'addOpening': {
      const seg = wrap(segmentsOf(plan), e.wall)
      if (!seg) return plan
      const r = addOpening(plan, seg, seg.a + ((seg.b - seg.a) * e.percent) / 100)
      return 'plan' in r ? r.plan : plan
    }
    case 'moveOpening': {
      const o = wrap(plan.openings, e.opening)
      const owner = o && ownerOf(plan, o)
      return o && owner ? moveOpening(plan, o.id, openingAbs(owner, o).u + e.quarters / 4) : plan
    }
    case 'patchOpening': {
      const o = wrap(plan.openings, e.opening)
      if (!o) return plan
      const marks = e.patch.front !== undefined || e.patch.back !== undefined
      // the inspector shows Front and Back only on an outside door
      if (marks && (o.to !== 'outside' || o.kind === 'window')) return plan
      return patchOpening(plan, o.id, e.patch)
    }
    case 'deleteOpening': {
      const o = wrap(plan.openings, e.opening)
      return o ? deleteOpening(plan, o.id) : plan
    }
    case 'patchRoom': {
      const r = wrap(plan.rooms, e.room)
      return r ? patchRoom(plan, r.id, { name: e.name, kind: e.kind }) : plan
    }
    case 'splitRoom': {
      const r = wrap(plan.rooms, e.room)
      if (!r) return plan
      const out = splitRoom(plan, r.id, e.dir)
      return 'plan' in out ? out.plan : plan
    }
    case 'mergeRooms': {
      const r = wrap(plan.rooms, e.room)
      const other = r && wrap(mergeCandidates(plan, r.id), e.with)
      return r && other ? mergeRooms(plan, r.id, other.id) : plan
    }
    case 'deleteRoom': {
      const r = wrap(plan.rooms, e.room)
      return r && deleteBlocker(plan, r.id) === null ? deleteRoom(plan, r.id) : plan
    }
    case 'addUpstairs': {
      if (plan.rooms.some((r) => r.level > 0)) return plan
      const out = addUpstairs(plan)
      return 'plan' in out ? out.plan : plan
    }
    case 'setMargin':
      return setMargin(plan, e.key, e.metres)
  }
}

/** the plan after each edit in turn */
export function applyEdits(plan: HousePlan, edits: readonly Edit[]): HousePlan {
  return edits.reduce(applyEdit, plan)
}
