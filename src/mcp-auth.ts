import type { McpOptions } from '@better-auth/mcp'
import type { DBAdapter } from 'better-auth'

export const mcpScopes = ['read', 'timer', 'offline_access']

export function mcpOAuthOptions(origin: string): McpOptions {
  const resource = origin + '/mcp'
  return {
    loginPage: '/mcp-login',
    consentPage: '/mcp-consent',
    scopes: mcpScopes,
    grantTypes: ['authorization_code', 'refresh_token'],
    resource,
    refreshTokenReuseInterval: 0,
    storeTokens: 'hashed',
    accessTokenExpiresIn: 900,
    resources: [{ identifier: resource, allowedScopes: mcpScopes }],
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    clientRegistrationRequirePKCE: true,
    clientRegistrationDefaultApplicationType: 'infer',
  }
}

// JWT signatures remain valid after disconnect. Check the client on every request.
export async function resolveMcpAccess(
  adapter: Pick<DBAdapter, 'findOne'>,
  claims: { sub?: unknown; client_id?: unknown; scope?: unknown },
  ownerId: string,
) {
  if (claims.sub !== ownerId || typeof claims.client_id !== 'string') return null
  const client = await adapter.findOne<{ disabled?: boolean }>({
    model: 'oauthClient',
    where: [{ field: 'clientId', value: claims.client_id }],
  })
  if (!client || client.disabled) return null
  return {
    clientId: claims.client_id,
    scopes: typeof claims.scope === 'string' ? claims.scope.split(' ') : [],
  }
}
