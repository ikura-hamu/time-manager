import { defineHandler } from 'void'
import { getAuth } from 'void/auth'
import { ownerId } from '../../../src/owner'

export const GET = defineHandler(async (context) => {
  const { adapter } = await getAuth(context).$context
  const grants = await adapter.findMany<{ clientId: string; scopes: string[] }>({
    model: 'oauthConsent',
    where: [{ field: 'userId', value: ownerId }],
  })
  if (!grants.length) return { connections: [] }
  const clients = await adapter.findMany<{ clientId: string; disabled: boolean; name?: string }>({
    model: 'oauthClient',
    where: [
      {
        field: 'clientId',
        operator: 'in',
        value: [...new Set(grants.map((grant) => grant.clientId))],
      },
    ],
  })
  return {
    connections: clients
      .filter((client) => !client.disabled)
      .map((client) => ({
        id: client.clientId,
        name: client.name ?? 'MCP',
        scopes: [
          ...new Set(
            grants
              .filter((grant) => grant.clientId === client.clientId)
              .flatMap((grant) => grant.scopes),
          ),
        ],
      })),
  }
})
