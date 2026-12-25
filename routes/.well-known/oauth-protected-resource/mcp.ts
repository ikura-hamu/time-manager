import { defineHandler } from 'void'
import { getAuth } from 'void/auth'

export const GET = defineHandler((context) => getAuth(context).handler(context.req.raw))
