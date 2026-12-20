import { defineHandler } from 'void'
import { activeEntry, serialize } from '../../../src/records'

export const GET = defineHandler(async () => {
  const entry = await activeEntry()
  return { entry: entry ? serialize(entry) : null }
})
