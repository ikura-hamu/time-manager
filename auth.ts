import { hashPassword, verifyPassword } from 'better-auth/crypto'
import { defineAuth } from 'void/auth'
import { ownerId } from './src/owner'

export default defineAuth(({ defaults }) => ({
  ...defaults,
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
}))
