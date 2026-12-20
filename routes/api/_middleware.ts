import { defineMiddleware } from 'void'
import { getUser } from 'void/auth'
import { ownerId } from '../../src/owner'

export default defineMiddleware(async (context, next) => {
  context.header('Cache-Control', 'private, no-store')
  const user = await getUser()
  if (!user)
    return context.json(
      { error: { code: 'UNAUTHENTICATED', message: 'ログインしてください。' } },
      401,
    )
  if (user.id !== ownerId)
    return context.json(
      { error: { code: 'FORBIDDEN', message: 'このアプリへのアクセス権がありません。' } },
      403,
    )
  const origin = context.req.header('Origin')
  if (
    context.req.method !== 'GET' &&
    context.req.method !== 'HEAD' &&
    ((origin && origin !== new URL(context.req.url).origin) ||
      context.req.header('Sec-Fetch-Site') === 'cross-site')
  ) {
    return context.json(
      { error: { code: 'FORBIDDEN', message: 'この操作は許可されていません。' } },
      403,
    )
  }
  await next()
})
