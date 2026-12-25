import { getOAuthProviderApi, type OAuthOptions, type Scope } from '@better-auth/oauth-provider'
import { createAuthEndpoint } from 'better-auth/api'
import { z } from 'zod'
import { ownerId } from './owner'

export const mcpScopes = ['read', 'timer'] as const

export function mcpOAuthOptions(origin: string): OAuthOptions<Scope[]> {
  const resource = origin + '/mcp'
  return {
    loginPage: '/mcp-login',
    consentPage: '/mcp-consent',
    scopes: [...mcpScopes, 'offline_access'],
    grantTypes: ['authorization_code', 'refresh_token'],
    disableJwtPlugin: true,
    storeTokens: 'hashed',
    accessTokenExpiresIn: 900,
    resources: [{ identifier: resource, allowedScopes: [...mcpScopes, 'offline_access'] }],
    clientRegistrationDefaultResources: [resource],
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    clientRegistrationRequirePKCE: true,
    clientRegistrationDefaultApplicationType: 'infer',
  }
}

export function mcpAccessPlugin(options: OAuthOptions<Scope[]>) {
  return {
    id: 'time-manager-mcp-access',
    endpoints: {
      verifyMcpToken: createAuthEndpoint(
        '/internal/verify-mcp-token',
        {
          method: 'POST',
          metadata: { SERVER_ONLY: true },
          body: z.object({ token: z.string().min(1).max(8192) }),
        },
        async (context) => {
          const provider = getOAuthProviderApi(context, options)
          // Validate provider-managed opaque access tokens against current D1 state.
          const token = await provider.requireActiveAccessToken(context.body.token)
          const audience = new URL('/mcp', context.context.baseURL).href
          if (
            token.sub !== ownerId ||
            typeof token.client_id !== 'string' ||
            token.cnf ||
            !(Array.isArray(token.aud) ? token.aud : [token.aud]).includes(audience)
          )
            return null
          return {
            clientId: token.client_id,
            scopes: typeof token.scope === 'string' ? token.scope.split(' ') : [],
          }
        },
      ),
    },
  }
}
