import { defineHandler } from 'void'
import { db, sql } from 'void/db'
import { entries } from '../../../../db/schema'
import { apiError, serialize } from '../../../../src/records'

export const POST = defineHandler(async (context) => {
  const id = context.req.param('id')
  const matchesId = sql`${entries.id} = ${id}`
  const updated = await db
    .update(entries)
    .set({ endedAtMs: sql`max(${Date.now()}, ${entries.startedAtMs} + 1)` })
    .where(sql`${matchesId} AND ${entries.endedAtMs} IS NULL`)
    .returning()
    .get()
  const row = updated ?? (await db.select().from(entries).where(matchesId).get())
  if (!row) return context.json(apiError('NOT_FOUND', '記録が見つかりません。'), 404)
  return context.json({ entry: serialize(row) })
})
