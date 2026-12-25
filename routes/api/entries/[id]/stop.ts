import { defineHandler } from 'void'
import { apiError, stopTimer } from '../../../../src/records'

export const POST = defineHandler(async (context) => {
  const entry = await stopTimer(context.req.param('id') ?? '', null)
  if (!entry) return context.json(apiError('NOT_FOUND', '記録が見つかりません。'), 404)
  return context.json({ entry })
})
