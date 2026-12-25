import { defineHandler } from 'void'
import { db, sql } from 'void/db'
import { entries } from '../../../db/schema'
import { apiError, serialize, timestamp } from '../../../src/records'

export const PATCH = defineHandler(async (context) => {
  const id = context.req.param('id')
  const body = await context.req.json().catch(() => null)
  const startedAtMs = timestamp(body?.startedAt)
  const endedAtMs = timestamp(body?.endedAt)
  if (
    startedAtMs === null ||
    endedAtMs === null ||
    endedAtMs <= startedAtMs ||
    endedAtMs > Date.now()
  ) {
    return context.json(
      apiError('INVALID_TIME', '開始より後で、現在以前の終了日時を入力してください。'),
      400,
    )
  }
  const matchesId = sql`${entries.id} = ${id}`
  const row = await db
    .update(entries)
    .set({ startedAtMs, endedAtMs, actorClientId: null })
    .where(sql`${matchesId} AND ${entries.endedAtMs} IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM time_entries AS other
        WHERE other.id <> ${id} AND other.started_at_ms < ${endedAtMs}
          AND (other.ended_at_ms IS NULL OR other.ended_at_ms > ${startedAtMs})
      )`)
    .returning()
    .get()
  if (row) return context.json({ entry: serialize(row) })
  const existing = await db.select().from(entries).where(matchesId).get()
  if (!existing) return context.json(apiError('NOT_FOUND', '記録が見つかりません。'), 404)
  const message =
    existing.endedAtMs === null
      ? '計測を終了してから編集してください。'
      : '別の記録と時間が重なっています。'
  return context.json(apiError('TIME_CONFLICT', message), 409)
})
