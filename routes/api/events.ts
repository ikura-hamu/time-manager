import { defineHandler } from 'void'
import { db } from 'void/db'
import { events } from '../../db/schema'
import { apiError } from '../../src/records'

export const GET = defineHandler(async () => ({
  events: await db.select().from(events).orderBy(events.name, events.id),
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
