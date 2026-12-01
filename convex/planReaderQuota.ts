// Atomic UTC-day quota for the floor plan reader. At most DAY_CAP valid read attempts are allowed
// per UTC calendar day across the entire deployment. Invalid requests (too large, bad size) are
// rejected before this runs and do not consume a slot. Failed and unreadable model calls do count,
// since they may still have consumed inference.
import { v } from 'convex/values'
import { internalMutation } from './_generated/server'

/** Maximum valid read attempts per UTC day. */
export const DAY_CAP = 40

/** Returns the UTC date string YYYY-MM-DD for the current time. */
function utcDay(now: number): string {
  return new Date(now).toISOString().slice(0, 10)
}

/**
 * Atomically reserve one read slot for today.
 * Returns `true` when the slot is granted; `false` when the daily cap is already reached.
 * The mutation creates the row on first use and increments it in one transaction,
 * so concurrent calls cannot race past the cap.
 */
export const reserve = internalMutation({
  args: { now: v.number() },
  handler: async (ctx, { now }): Promise<boolean> => {
    const day = utcDay(now)
    const row = await ctx.db
      .query('planReadDays')
      .withIndex('by_day', (q) => q.eq('day', day))
      .unique()
    if (row !== null && row.attempts >= DAY_CAP) return false
    if (row === null) {
      await ctx.db.insert('planReadDays', { day, attempts: 1 })
    } else {
      await ctx.db.patch(row._id, { attempts: row.attempts + 1 })
    }
    return true
  },
})
