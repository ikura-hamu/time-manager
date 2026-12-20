import { defineHandler } from 'void'
import { parseDay } from '../../../src/model'
import { apiError, report } from '../../../src/records'

export const GET = defineHandler(async (context) => {
  const date = context.req.query('date') ?? ''
  if (parseDay(date) === null)
    return context.json(apiError('INVALID_DATE', '有効な日付を選択してください。'), 400)
  return context.json(await report(date, false))
})
