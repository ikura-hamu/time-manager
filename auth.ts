import { mcp } from '@better-auth/mcp'
import { jwt } from 'better-auth/plugins/jwt'
import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { defineAuth } from 'void/auth'
import { mcpOAuthOptions } from './src/mcp-auth'
import { ownerId } from './src/owner'

export default defineAuth(({ defaults, request }) => {
  const options = mcpOAuthOptions(new URL(request.url).origin)
  return {
    ...defaults,
    // Only OAuth should issue tokens with the signing keys used by MCP.
    disabledPaths: [...(defaults.disabledPaths ?? []), '/token'],
    plugins: [...(defaults.plugins ?? []), jwt({ disableSettingJwtHeader: true }), mcp(options)],
    emailAndPassword: {
      ...defaults.emailAndPassword,
      enabled: true,
      disableSignUp: true,
      minPasswordLength: 12,
      password: { hash: hashPassword, verify: verifyPassword },
    },
    databaseHooks: {
      ...defaults.databaseHooks,
      session: {
        ...defaults.databaseHooks?.session,
        create: {
          ...defaults.databaseHooks?.session?.create,
          before: async (session, context) => {
            if (session.userId !== ownerId) return false
            return defaults.databaseHooks?.session?.create?.before?.(session, context)
          },
        },
      },
    },
  }
})
