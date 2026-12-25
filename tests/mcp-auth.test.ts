import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveMcpAccess } from '../src/mcp-auth.ts'
import { ownerId } from '../src/owner.ts'

test('a verified MCP token stops working immediately after disconnection', async () => {
  const claims = { sub: ownerId, client_id: 'client-1', scope: 'read timer' }
  let client: { disabled: boolean } | null = { disabled: false }
  const adapter = {
    async findOne<T>({ model, where }: { model: string; where: unknown }) {
      assert.equal(model, 'oauthClient')
      assert.deepEqual(where, [{ field: 'clientId', value: claims.client_id }])
      return client as T | null
    },
  }
  const check = (token = claims) => resolveMcpAccess(adapter, token, ownerId)
  assert.equal(await check({ ...claims, sub: 'other' }), null)
  assert.deepEqual(await check({ ...claims, scope: 'read' }), {
    clientId: 'client-1',
    scopes: ['read'],
  })
  assert.deepEqual(await check(), { clientId: 'client-1', scopes: ['read', 'timer'] })
  client.disabled = true
  assert.equal(await check(), null)
  client = null
  assert.equal(await check(), null)
})
