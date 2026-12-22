import { defineHandler } from 'void'
import { db, sql } from 'void/db'
import { events } from '../../db/schema'
import { apiError } from '../../src/records'

export const GET = defineHandler(async () => ({
  events: await db
    .select({ id: events.id, name: events.name })
    .from(events)
    .orderBy(sql`${events.sortOrder} IS NULL`, events.sortOrder, events.name, events.id),
}))

export const POST = defineHandler(async (context) => {
  const body = await context.req.json().catch(() => null)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  if (!name || name.length > 80) {
    return context.json(apiError('INVALID_NAME', 'イベント名を1〜80文字で入力してください。'), 400)
  }
  const event = { id: crypto.randomUUID(), name }
  await db.insert(events).values(event)
  return context.json({ event }, 201)
})

export const PUT = defineHandler(async (context) => {
  const body = await context.req.json().catch(() => null)
  const ids: unknown = body?.ids
  if (
    !Array.isArray(ids) ||
    ids.length === 0 ||
    ids.some((id) => typeof id !== 'string' || !id) ||
    new Set(ids).size !== ids.length
  ) {
    return context.json(apiError('INVALID_ORDER', 'イベントの並び順が無効です。'), 400)
  }

  const order = JSON.stringify(ids)
  // Write every position together only if the submitted list still matches the stored events.
  const updated = await db
    .update(events)
    .set({
      sortOrder: sql`(SELECT key FROM json_each(${order}) WHERE value = ${events.id})`,
    })
    .where(sql`(SELECT count(*) FROM ${events}) = ${ids.length}
      AND (SELECT count(*) FROM ${events}
        WHERE ${events.id} IN (SELECT value FROM json_each(${order}))) = ${ids.length}`)
    .returning({ id: events.id })
    .all()
  if (updated.length !== ids.length)
    return context.json(
      apiError('EVENTS_CHANGED', 'イベント一覧が変わりました。もう一度並べ替えてください。'),
      409,
    )
  return { ok: true }
})
