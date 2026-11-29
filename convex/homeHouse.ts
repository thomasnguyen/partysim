// The old default house (the owner's plan). The client no longer reads it: the default is src/layout/homePlan.ts. One row; only the CLI writes it:
//   npx convex run homeHouse:set "$(jq -c '{plan: .}' docs/local/house/my-house.plan.json)"
import { internalMutation, query } from './_generated/server'
import { v } from 'convex/values'

const MAX_BYTES = 200_000

export const get = query({
  args: {},
  handler: async (ctx) => {
    const row = await ctx.db.query('homeHouse').first()
    return row ? row.plan : null
  },
})

export const set = internalMutation({
  args: { plan: v.any() },
  handler: async (ctx, { plan }) => {
    if (JSON.stringify(plan).length > MAX_BYTES) throw new Error('plan too large')
    const row = await ctx.db.query('homeHouse').first()
    if (row) await ctx.db.patch(row._id, { plan, updatedAt: Date.now() })
    else await ctx.db.insert('homeHouse', { plan, updatedAt: Date.now() })
    return null
  },
})
