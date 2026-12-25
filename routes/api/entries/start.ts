import { defineHandler } from 'void'
import { apiError, startTimer } from '../../../src/records'

export const POST = defineHandler(async (context) => {
  const body = await context.req.json().catch(() => null)
  const eventId: unknown = body?.eventId
  if (typeof eventId !== 'string' || !eventId) {
    return context.json(apiError('INVALID_EVENT', 'イベントを選択してください。'), 400)
  }
  const result = await startTimer(eventId, null)
  if (result.error === 'NOT_FOUND') {
    return context.json(apiError(result.error, 'イベントが見つかりません。'), 404)
  }
  if (result.error === 'ALREADY_ACTIVE') {
    return context.json(apiError(result.error, 'いまの計測を終了してから開始してください。'), 409)
  }
  return context.json({ entry: result.entry }, 201)
})
