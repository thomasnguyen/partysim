// Atomic UTC-day quota for Jack the co-host: at most DAY_CAP model calls per UTC day across the deployment.
// Requests refused before the call (too long, proxy off) never take a slot; failed model calls do, since they may
// still have used inference. Same shape as planReaderQuota.ts.
import { v } from 'convex/values'
import { internalMutation } from './_generated/server'

export const DAY_CAP = 300

const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10)

/** reserve one call for today: true when granted, false once the day's DAY_CAP are spent */
export const reserve = internalMutation({
  args: { now: v.number() },
  handler: async (ctx, { now }): Promise<boolean> => {
    const day = utcDay(now)
    const row = await ctx.db
      .query('cohostDays')
      .withIndex('by_day', (q) => q.eq('day', day))
      .unique()
    if (row !== null && row.calls >= DAY_CAP) return false
    if (row === null) await ctx.db.insert('cohostDays', { day, calls: 1 })
    else await ctx.db.patch(row._id, { calls: row.calls + 1 })
    return true
  },
})
