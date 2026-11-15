// The shared party record's eight collections. See .kiro/specs/shared-party-record/design.md.
// `body` validation here mirrors the TypeScript shapes in src/party/seed.ts and src/party/contest.ts by hand,
// since the schema's `body` column is `v.any()` (the shape differs per collection).
import { mutation, query } from './_generated/server'
import { v } from 'convex/values'

const COLLECTIONS = ['replies', 'comments', 'potluck', 'polls', 'contest', 'votes', 'signups', 'opens'] as const
type Collection = (typeof COLLECTIONS)[number]
const collectionValidator = v.union(...COLLECTIONS.map((c) => v.literal(c)))

type Body = Record<string, unknown>
const isStr = (b: Body, k: string) => typeof b[k] === 'string'

/** throws on a shape that doesn't match the collection; a thrown mutation rolls back and the client rolls back its optimistic doc */
function assertValidBody(collection: Collection, body: Body) {
  switch (collection) {
    case 'replies':
      if (!['going', 'maybe', 'cant'].includes(body.answer as string) || !isStr(body, 'costume')) throw new Error('bad reply')
      if (body.changes !== undefined && typeof body.changes !== 'number') throw new Error('bad reply')
      if (body.changedAt !== undefined && typeof body.changedAt !== 'string') throw new Error('bad reply')
      return
    case 'opens':
      // `by` and `at` are the row's own columns; an open carries nothing else, and the summary ignores any other field
      return
    case 'comments':
      if (!isStr(body, 'text')) throw new Error('bad comment')
      return
    case 'potluck':
      if (!isStr(body, 'item') || (body.claimedBy !== null && !isStr(body, 'claimedBy'))) throw new Error('bad potluck slot')
      return
    case 'polls':
      if (!isStr(body, 'q') || !Array.isArray(body.options) || !body.options.every((o) => typeof o === 'string')) throw new Error('bad poll')
      return
    case 'contest':
      if (!isStr(body, 'costume')) throw new Error('bad contest entry')
      if (body.photo !== undefined && !isStr(body, 'photo')) throw new Error('bad contest entry')
      if (body.device !== undefined && !isStr(body, 'device')) throw new Error('bad contest entry')
      return
    case 'signups':
      // `by` (the guest) is the row's own column, validated as a string by the mutation args; the body is just the event
      if (!isStr(body, 'event')) throw new Error('bad signup')
      return
    case 'votes':
      if (body.kind === 'contest') {
        if (!isStr(body, 'entryId') || !isStr(body, 'device')) throw new Error('bad vote')
      } else if (typeof body.pollId !== 'string' || typeof body.option !== 'number' || !isStr(body, 'device')) {
        throw new Error('bad vote')
      }
      return
  }
}

const findOne = (ctx: { db: any }, partyId: string, collection: Collection, docId: string) =>
  ctx.db
    .query('docs')
    .withIndex('by_party_doc', (q: any) => q.eq('partyId', partyId).eq('collection', collection).eq('docId', docId))
    .unique()

export const list = query({
  args: { partyId: v.string(), collection: collectionValidator },
  handler: async (ctx, { partyId, collection }) => {
    const rows = await ctx.db
      .query('docs')
      .withIndex('by_party_collection', (q) => q.eq('partyId', partyId).eq('collection', collection))
      .take(2000)
    const out: (Body & { id: string; at: string; by: string })[] = []
    for (const r of rows) {
      let body = r.body as Body
      if (collection === 'contest' && typeof body.photo === 'string') {
        let url: string | null = null
        try {
          url = await ctx.storage.getUrl(body.photo as any)
        } catch {
          url = null
        }
        body = { ...body, photo: url ?? undefined }
      }
      out.push({ id: r.docId, at: r.at, by: r.by, ...body })
    }
    // the index orders by (partyId, collection, _creationTime); `at` is a client-set ISO string, so sort by it explicitly
    return out.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
  },
})

export const add = mutation({
  args: { partyId: v.string(), collection: collectionValidator, docId: v.string(), at: v.string(), by: v.string(), body: v.any() },
  handler: async (ctx, { partyId, collection, docId, at, by, body }) => {
    assertValidBody(collection, body as Body)
    const existing = await findOne(ctx, partyId, collection, docId)
    if (existing) return null // idempotent: a doc with this id already exists
    await ctx.db.insert('docs', { partyId, collection, docId, at, by, body })
    return null
  },
})

export const update = mutation({
  args: { partyId: v.string(), collection: collectionValidator, docId: v.string(), patch: v.any() },
  handler: async (ctx, { partyId, collection, docId, patch }) => {
    const row = await findOne(ctx, partyId, collection, docId)
    if (!row) return null
    const { at, by, ...rest } = patch as Body
    const body = { ...(row.body as Body), ...rest }
    assertValidBody(collection, body)
    await ctx.db.patch(row._id, { body, ...(typeof at === 'string' ? { at } : {}), ...(typeof by === 'string' ? { by } : {}) })
    return null
  },
})

export const remove = mutation({
  args: { partyId: v.string(), collection: collectionValidator, docId: v.string() },
  handler: async (ctx, { partyId, collection, docId }) => {
    const row = await findOne(ctx, partyId, collection, docId)
    if (row) await ctx.db.delete(row._id)
    return null
  },
})

export const seedOnce = mutation({
  args: {
    partyId: v.string(),
    docs: v.array(v.object({ collection: collectionValidator, docId: v.string(), at: v.string(), by: v.string(), body: v.any() })),
  },
  handler: async (ctx, { partyId, docs }) => {
    const already = await ctx.db
      .query('seeds')
      .withIndex('by_party', (q) => q.eq('partyId', partyId))
      .unique()
    if (already) return null
    for (const d of docs) {
      assertValidBody(d.collection, d.body as Body)
      await ctx.db.insert('docs', { partyId, collection: d.collection, docId: d.docId, at: d.at, by: d.by, body: d.body })
    }
    await ctx.db.insert('seeds', { partyId })
    return null
  },
})

/** a signed URL the client POSTs a contest photo to; the returned storageId becomes `body.photo` */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => ctx.storage.generateUploadUrl(),
})
