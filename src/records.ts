import { db, sql } from 'void/db'
import { entries, entryHistory, events } from '../db/schema'
import { overlap, parseDay, shiftDay, weekStart, type Entry } from './model'

const iso = (value: number | null) => (value === null ? null : new Date(value).toISOString())

export function serialize(row: typeof entries.$inferSelect): Entry {
  return {
    id: row.id,
    eventId: row.eventId,
    startedAt: new Date(row.startedAtMs).toISOString(),
    endedAt: row.endedAtMs === null ? null : new Date(row.endedAtMs).toISOString(),
  }
}

export const activeEntry = () =>
  db
    .select()
    .from(entries)
    .where(sql`${entries.endedAtMs} IS NULL`)
    .get()

export function apiError(code: string, message: string) {
  return { error: { code, message } }
}

export function timestamp(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value)
  )
    return null
  const ms = Date.parse(value)
  if (!Number.isFinite(ms)) return null
  const canonical = value.includes('.') ? value : value.replace('Z', '.000Z')
  return new Date(ms).toISOString() === canonical ? ms : null
}

export async function report(date: string, weekly: boolean) {
  const first = weekly ? weekStart(date) : date
  const last = shiftDay(first, weekly ? 7 : 1)
  const from = parseDay(first)!
  const to = parseDay(last)!
  const now = Date.now()
  const rows = await db
    .select({ entry: entries, name: events.name })
    .from(entries)
    .innerJoin(events, sql`${events.id} = ${entries.eventId}`)
    .where(sql`${entries.startedAtMs} < ${to}
      AND (${entries.endedAtMs} > ${from} OR (${entries.endedAtMs} IS NULL AND ${now} >= ${from}))`)
    .orderBy(entries.startedAtMs, entries.id)
  const totals = new Map<string, { eventId: string; eventName: string; durationMs: number }>()
  for (const { entry, name } of rows) {
    if (entry.endedAtMs === null) continue
    const durationMs = overlap(entry.startedAtMs, entry.endedAtMs, from, to)
    const current = totals.get(entry.eventId)?.durationMs ?? 0
    totals.set(entry.eventId, {
      eventId: entry.eventId,
      eventName: name,
      durationMs: current + durationMs,
    })
  }
  const sorted = [...totals.values()].sort((left, right) => right.durationMs - left.durationMs)
  if (weekly) return { weekStart: first, weekEndExclusive: last, totals: sorted }
  const history = rows.length
    ? await db
        .select()
        .from(entryHistory)
        .where(
          sql`${entryHistory.entryId} IN (SELECT value FROM json_each(${JSON.stringify(rows.map(({ entry }) => entry.id))}))`,
        )
        .orderBy(entryHistory.id)
    : []
  const byEntry = new Map<string, typeof history>()
  for (const change of history) {
    if (!byEntry.has(change.entryId)) byEntry.set(change.entryId, [])
    byEntry.get(change.entryId)!.push(change)
  }
  return {
    date,
    totals: sorted,
    entries: rows.map(({ entry }) => ({
      ...serialize(entry),
      history: (byEntry.get(entry.id) ?? []).map((change) => ({
        id: change.id,
        action: change.action,
        actor: change.clientId ? 'mcp' : 'owner',
        clientId: change.clientId,
        at: new Date(change.atMs).toISOString(),
        previousStartedAt: iso(change.previousStart),
        previousEndedAt: iso(change.previousEnd),
        startedAt: new Date(change.started).toISOString(),
        endedAt: iso(change.ended),
      })),
      visibleStartedAt: new Date(Math.max(entry.startedAtMs, from)).toISOString(),
      visibleEndedAt:
        entry.endedAtMs === null && now < to
          ? null
          : new Date(Math.min(entry.endedAtMs ?? now, to)).toISOString(),
    })),
  }
}

export function listEvents() {
  return db
    .select({ id: events.id, name: events.name })
    .from(events)
    .orderBy(sql`${events.sortOrder} IS NULL`, events.sortOrder, events.name, events.id)
}

export async function startTimer(eventId: string, actorClientId: string | null) {
  const event = await db
    .select({ id: events.id })
    .from(events)
    .where(sql`${events.id} = ${eventId}`)
    .get()
  if (!event) return { error: 'NOT_FOUND' } as const
  const startedAtMs = sql<number>`max(${Date.now()},
    coalesce((SELECT max(ended_at_ms) FROM time_entries), 0))`
  const row = await db
    .insert(entries)
    .values({ id: crypto.randomUUID(), eventId, startedAtMs, actorClientId })
    .onConflictDoNothing()
    .returning()
    .get()
  if (!row) return { error: 'ALREADY_ACTIVE' } as const
  return { entry: serialize(row) }
}

export async function stopTimer(id: string, actorClientId: string | null) {
  const matchesId = sql`${entries.id} = ${id}`
  const updated = await db
    .update(entries)
    .set({ endedAtMs: sql`max(${Date.now()}, ${entries.startedAtMs} + 1)`, actorClientId })
    .where(sql`${matchesId} AND ${entries.endedAtMs} IS NULL`)
    .returning()
    .get()
  const row = updated ?? (await db.select().from(entries).where(matchesId).get())
  return row ? serialize(row) : null
}
