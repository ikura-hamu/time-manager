import { defineHandler } from 'void'
import { getAuth } from 'void/auth'
import { ownerId } from '../../../src/owner'
import { apiError } from '../../../src/records'

export const DELETE = defineHandler(async (context) => {
  const id = context.req.param('id')
  if (!id) return context.json(apiError('NOT_FOUND', '接続が見つかりません。'), 404)
  const { adapter } = await getAuth(context).$context
  const grant = await adapter.findOne({
    model: 'oauthConsent',
    where: [
      { field: 'userId', value: ownerId },
      { field: 'clientId', value: id },
    ],
  })
  if (!grant) return context.json(apiError('NOT_FOUND', '接続が見つかりません。'), 404)
  // The MCP handler checks this flag even for previously issued JWTs.
  await adapter.update({
    model: 'oauthClient',
    where: [{ field: 'clientId', value: id }],
    update: { disabled: true },
  })
  return { ok: true }
})
