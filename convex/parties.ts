// The host's house and night, saved so a guest's phone shows the real party. See design.md, "The house and the night".
import { mutation, query } from './_generated/server'
import { v } from 'convex/values'

const houseValidator = v.union(v.object({ sample: v.string() }), v.object({ plan: v.any() }))
const nightValidator = v.object({
  date: v.string(),
  startMin: v.number(),
  target: v.number(),
  events: v.any(),
  attraction: v.object({ x: v.number(), y: v.number(), yaw: v.number() }),
  // the host's timed cues (src/sim/types.ts Cue); optional, so rows saved before cues still load
  cues: v.optional(v.any()),
})
const decorValidator = v.object({
  lookId: v.union(v.string(), v.null()),
  decorLevel: v.number(),
  props: v.any(),
  yardProps: v.any(),
  budget: v.number(),
  roomSettings: v.optional(v.record(v.string(), v.object({ light: v.union(v.literal('bright'), v.literal('cozy'), v.literal('dark')) }))),
  // the host's rearrangement of the house (src/layout/types.ts Arrangement); optional, absent when the house is as built
  arrangement: v.optional(v.any()),
})

export const get = query({
  args: { partyId: v.string() },
  handler: async (ctx, { partyId }) => {
    const row = await ctx.db
      .query('parties')
      .withIndex('by_party', (q) => q.eq('partyId', partyId))
      .unique()
    return row ? { house: row.house, night: row.night, decor: row.decor } : null
  },
})

const MAX_BYTES = 200_000

export const save = mutation({
  args: { partyId: v.string(), house: houseValidator, night: nightValidator, decor: decorValidator },
  handler: async (ctx, { partyId, house, night, decor }) => {
    if (JSON.stringify({ house, night, decor }).length > MAX_BYTES) throw new Error('party snapshot too large')
    const row = await ctx.db
      .query('parties')
      .withIndex('by_party', (q) => q.eq('partyId', partyId))
      .unique()
    const doc = { partyId, house, night, decor, updatedAt: Date.now() }
    if (row) await ctx.db.patch(row._id, doc)
    else await ctx.db.insert('parties', doc)
    return null
  },
})
