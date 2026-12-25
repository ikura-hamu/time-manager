import { requireMcpAuth } from '@better-auth/mcp'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { defineHandler } from 'void'
import { getAuth } from 'void/auth'
import { z } from 'zod'
import { mcpScopes, resolveMcpAccess } from '../src/mcp-auth'
import { ownerId } from '../src/owner'
import { parseDay } from '../src/model'
import { activeEntry, listEvents, report, serialize, startTimer, stopTimer } from '../src/records'

const id = z.string().min(1).max(128)
const date = z.string().refine((value) => parseDay(value) !== null, 'Use a valid YYYY-MM-DD date')
const result = (value: object) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value) }],
  structuredContent: value as Record<string, unknown>,
})
const failure = (code: string, message: string) => ({
  ...result({ code, message }),
  isError: true,
})

function createServer(access: { clientId: string; scopes: string[] }) {
  const server = new McpServer({ name: 'time-manager', version: '1.0.0' })
  if (access.scopes.includes('read')) {
    const annotations = { readOnlyHint: true, openWorldHint: false }
    server.registerTool(
      'list_events',
      { description: 'List event IDs and names', annotations },
      async () => result({ events: await listEvents() }),
    )
    server.registerTool(
      'get_active_entry',
      { description: 'Get the running timer', annotations },
      async () => {
        const entry = await activeEntry()
        return result({ entry: entry ? serialize(entry) : null })
      },
    )
    server.registerTool(
      'get_day_report',
      {
        description: 'Get the timeline and totals for a date in Asia/Tokyo',
        inputSchema: { date },
        annotations,
      },
      async ({ date }) => result(await report(date, false)),
    )
    server.registerTool(
      'get_week_report',
      {
        description: 'Get totals for the Monday-start week containing this date in Asia/Tokyo',
        inputSchema: { date },
        annotations,
      },
      async ({ date }) => result(await report(date, true)),
    )
  }
  if (access.scopes.includes('timer')) {
    server.registerTool(
      'start_timer',
      {
        description: 'Start timing an event by its ID. Only one timer can run at a time.',
        inputSchema: { eventId: id },
        annotations: { destructiveHint: false, idempotentHint: false, openWorldHint: false },
      },
      async ({ eventId }) => {
        const started = await startTimer(eventId, access.clientId)
        if (started.error === 'ALREADY_ACTIVE')
          return failure(started.error, 'A timer is already running.')
        if (started.error === 'NOT_FOUND') return failure(started.error, 'Event not found.')
        return result({ entry: started.entry })
      },
    )
    server.registerTool(
      'stop_timer',
      {
        description:
          'Stop the timer for this specific entry ID, returning its existing end time if already stopped.',
        inputSchema: { entryId: id },
        annotations: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
      },
      async ({ entryId }) => {
        const entry = await stopTimer(entryId, access.clientId)
        return entry ? result({ entry }) : failure('NOT_FOUND', 'Entry not found.')
      },
    )
  }
  return server
}

const handle = defineHandler(async (context) => {
  const request = context.req.raw
  const origin = new URL(request.url).origin
  const requestOrigin = request.headers.get('Origin')
  if (requestOrigin && requestOrigin !== origin) return new Response(null, { status: 403 })

  const auth = getAuth(context)
  return requireMcpAuth(
    auth,
    async (request, claims) => {
      const { adapter } = await auth.$context
      const access = await resolveMcpAccess(adapter, claims, ownerId)
      if (!access) {
        return new Response(null, {
          status: 401,
          headers: {
            'Cache-Control': 'no-store',
            'WWW-Authenticate': `Bearer error="invalid_token", resource_metadata="${origin}/.well-known/oauth-protected-resource/mcp"`,
          },
        })
      }
      if (request.method !== 'POST') {
        return new Response(null, {
          status: 405,
          headers: { Allow: 'POST', 'Cache-Control': 'no-store' },
        })
      }

      const server = createServer(access)
      const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true })
      await server.connect(transport)
      try {
        const response = await transport.handleRequest(request)
        response.headers.set('Cache-Control', 'no-store')
        return response
      } finally {
        await server.close()
      }
    },
    { resource: origin + '/mcp', challengeScopes: mcpScopes },
  )(request)
})

export const POST = handle
export const GET = handle
export const DELETE = handle
