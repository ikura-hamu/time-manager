import { defineHandler } from 'void'
import { db, sql } from 'void/db'
import { entries, events } from '../../../db/schema'
import { apiError, serialize } from '../../../src/records'

export const POST = defineHandler(async (context) => {
  const body = await context.req.json().catch(() => null)
  const eventId: unknown = body?.eventId
  if (typeof eventId !== 'string' || !eventId) {
    return context.json(apiError('INVALID_EVENT', 'イベントを選択してください。'), 400)
  }
  const event = await db
    .select({ id: events.id })
    .from(events)
    .where(sql`${events.id} = ${eventId}`)
    .get()
  if (!event) return context.json(apiError('NOT_FOUND', 'イベントが見つかりません。'), 404)
  const startedAtMs = sql<number>`max(
    ${Date.now()},
    coalesce((SELECT max(ended_at_ms) FROM time_entries), 0)
  )`
  const row = await db
    .insert(entries)
    .values({ id: crypto.randomUUID(), eventId, startedAtMs })
    .onConflictDoNothing()
    .returning()
    .get()
  if (!row)
    return context.json(
      apiError('ALREADY_ACTIVE', 'いまの計測を終了してから開始してください。'),
      409,
    )
  return context.json({ entry: serialize(row) }, 201)
})
