import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'

// The shared party record. See .kiro/specs/shared-party-record/design.md.
export default defineSchema({
  docs: defineTable({
    partyId: v.string(),
    collection: v.string(), // 'replies' | 'comments' | 'potluck' | 'polls' | 'contest' | 'votes' | 'signups'
    docId: v.string(), // the client-side id (newDocId) so optimistic docs match server docs
    at: v.string(), // ISO time
    by: v.string(),
    body: v.any(), // the rest of the Doc; validated per collection in the mutation
  })
    .index('by_party_collection', ['partyId', 'collection'])
    .index('by_party_doc', ['partyId', 'collection', 'docId']),

  seeds: defineTable({ partyId: v.string() }).index('by_party', ['partyId']),

  // The host's house and night, so a guest's phone shows the real party. See "The house and the night" in design.md.
  // Daily read quota for the floor plan reader. One row per UTC day (YYYY-MM-DD).
  // See convex/planReaderQuota.ts for the atomic reservation logic.
  planReadDays: defineTable({
    day: v.string(), // YYYY-MM-DD UTC
    attempts: v.number(),
  }).index('by_day', ['day']),

  // Daily call quota for Jack the co-host (convex/cohostQuota.ts). One row per UTC day.
  cohostDays: defineTable({
    day: v.string(), // YYYY-MM-DD UTC
    calls: v.number(),
  }).index('by_day', ['day']),

  parties: defineTable({
    partyId: v.string(),
    house: v.union(v.object({ sample: v.string() }), v.object({ plan: v.any() })),
    night: v.object({
      date: v.string(),
      startMin: v.number(),
      target: v.number(),
      events: v.any(),
      attraction: v.object({ x: v.number(), y: v.number(), yaw: v.number() }),
      // the host's timed cues; optional, so rows saved before cues still load
      cues: v.optional(v.any()),
    }),
    decor: v.object({
      lookId: v.union(v.string(), v.null()),
      decorLevel: v.number(),
      props: v.any(),
      yardProps: v.any(),
      budget: v.number(),
      // each room's light by room id; optional, so rows saved before rooms had lights still load
      roomSettings: v.optional(v.record(v.string(), v.object({ light: v.union(v.literal('bright'), v.literal('cozy'), v.literal('dark')) }))),
      // the host's rearrangement of the house; optional, absent when the house is as built
      arrangement: v.optional(v.any()),
    }),
    updatedAt: v.number(),
  }).index('by_party', ['partyId']),

  // The owner's house, the default before a visitor loads their own (convex/homeHouse.ts). One row.
  homeHouse: defineTable({ plan: v.any(), updatedAt: v.number() }),
})
