import { oauthProviderAuthServerMetadata } from '@better-auth/oauth-provider'
import { defineHandler } from 'void'
import { getAuth } from 'void/auth'

export const GET = defineHandler((context) =>
  oauthProviderAuthServerMetadata(getAuth(context))(context.req.raw),
)
