import { defineHandler } from 'void'
import { getAuth } from 'void/auth'
import { mcpScopes } from '../../../src/mcp-auth'

export const GET = defineHandler(async (context) => {
  const { issuer } = await getAuth(context).api.getOAuthServerConfig()
  return context.json({
    resource: new URL('/mcp', context.req.url).href,
    authorization_servers: [issuer],
    scopes_supported: [...mcpScopes, 'offline_access'],
    bearer_methods_supported: ['header'],
    resource_name: 'Time Manager',
  })
})
