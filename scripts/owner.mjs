import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { hashPassword } from 'better-auth/crypto'
import { ownerId } from '../src/owner.ts'

const [emailArgument, ...flags] = process.argv.slice(2)
const email = emailArgument?.trim().toLowerCase()
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  flags.length > 1 ||
  flags.some((flag) => flag !== '--remote')
) {
  console.error('Usage: pnpm run owner owner@example.com [--remote]')
  process.exit(1)
}

async function askPassword() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    if (process.stdin.isTTY)
      throw new Error('Use an interactive terminal or redirect the password from a file.')
    let piped = ''
    for await (const piece of process.stdin) piped += piece
    return piped.replace(/\r?\n$/, '')
  }
  const hidden = new Writable({
    write(_chunk, _encoding, done) {
      done()
    },
  })
  const input = createInterface({ input: process.stdin, output: hidden, terminal: true })
  input.on('SIGINT', () => process.exit(130))
  try {
    process.stdout.write('Password: ')
    const password = await input.question('')
    process.stdout.write('\nConfirm password: ')
    const confirmation = await input.question('')
    if (password !== confirmation) throw new Error('Passwords do not match.')
    return password
  } finally {
    input.close()
    process.stdout.write('\n')
  }
}

function literal(value) {
  return "'" + value.replaceAll("'", "''") + "'"
}

try {
  const password = await askPassword()
  if (password.length < 12 || password.length > 128)
    throw new Error('Enter a password of 12–128 characters.')
  const passwordHash = await hashPassword(password)
  const now = Date.now()
  const id = literal(ownerId)
  const credentialId = literal(ownerId + '-password')

  mkdirSync('.void', { recursive: true })
  const directory = mkdtempSync('.void/owner-')
  const file = directory + '/owner.sql'
  try {
    writeFileSync(
      file,
      `
      INSERT INTO "user" (id, name, email, emailVerified, createdAt, updatedAt)
      VALUES (${id}, 'Owner', ${literal(email)}, 0, ${now}, ${now})
      ON CONFLICT(id) DO UPDATE SET email = excluded.email, updatedAt = excluded.updatedAt;
      INSERT INTO "account" (id, accountId, providerId, userId, password, createdAt, updatedAt)
      VALUES (${credentialId}, ${id}, 'credential', ${id}, ${literal(passwordHash)}, ${now}, ${now})
      ON CONFLICT(id) DO UPDATE SET password = excluded.password, updatedAt = excluded.updatedAt;
      DELETE FROM "session" WHERE userId = ${id};
    `,
      { mode: 0o600 },
    )
    const result = spawnSync(
      'pnpm',
      ['exec', 'void', 'db', 'execute', '--file', file, ...flags, '--yes'],
      {
        stdio: 'ignore',
      },
    )
    if (result.status !== 0) {
      throw new Error(
        'Owner setup failed. Check that migrations are applied and that Void can access the selected database.',
      )
    }
    console.log('Owner credentials saved. Existing sessions have been revoked.')
  } finally {
    rmSync(file, { force: true })
    rmSync(directory, { recursive: true })
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
