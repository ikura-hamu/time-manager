import { db, sql } from 'void/db'
import { entries, events } from '../db/schema'
import { overlap, parseDay, shiftDay, weekStart, type Entry } from './model'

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
  return {
    date,
    totals: sorted,
    entries: rows.map(({ entry }) => ({
      ...serialize(entry),
      visibleStartedAt: new Date(Math.max(entry.startedAtMs, from)).toISOString(),
      visibleEndedAt:
        entry.endedAtMs === null && now < to
          ? null
          : new Date(Math.min(entry.endedAtMs ?? now, to)).toISOString(),
    })),
  }
}
