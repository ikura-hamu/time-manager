import { sql } from 'void/db'
import {
  check,
  index,
  integer,
  sqliteTable,
  sqliteTrigger,
  text,
  uniqueIndex,
} from 'void/schema-d1'

export const events = sqliteTable(
  'events',
  {
    id: text().primaryKey().notNull(),
    name: text().notNull(),
    sortOrder: integer('sort_order'),
  },
  (table) => [check('events_name_not_empty', sql`length(trim(${table.name})) > 0`)],
)

export const entries = sqliteTable(
  'time_entries',
  {
    id: text().primaryKey().notNull(),
    eventId: text('event_id')
      .notNull()
      .references(() => events.id),
    startedAtMs: integer('started_at_ms').notNull(),
    endedAtMs: integer('ended_at_ms'),
    actorClientId: text('actor_client_id'),
  },
  (table) => [
    check(
      'time_entries_ordered',
      sql`${table.endedAtMs} IS NULL OR ${table.endedAtMs} > ${table.startedAtMs}`,
    ),
    uniqueIndex('time_entries_one_active')
      .on(sql`(1)`)
      .where(sql`${table.endedAtMs} IS NULL`),
    index('time_entries_started_at').on(table.startedAtMs),
  ],
)

export const entryHistory = sqliteTable(
  'entry_history',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    entryId: text('entry_id')
      .notNull()
      .references(() => entries.id),
    action: text({ enum: ['start', 'stop', 'edit'] }).notNull(),
    clientId: text('client_id'),
    atMs: integer('at_ms').notNull(),
    previousStart: integer('previous_start'),
    previousEnd: integer('previous_end'),
    started: integer().notNull(),
    ended: integer(),
  },
  (table) => [index('entry_history_entry').on(table.entryId)],
)

export const recordStart = sqliteTrigger('record_entry_start', {
  on: entries,
  timing: 'after',
  event: 'insert',
  run: ({ NEW }) => sql`INSERT INTO entry_history
    (entry_id, action, client_id, at_ms, started, ended)
    VALUES (${NEW.id}, 'start', ${NEW.actorClientId}, CAST(unixepoch('subsec') * 1000 AS INTEGER),
      ${NEW.startedAtMs}, ${NEW.endedAtMs})`,
})

export const recordChange = sqliteTrigger('record_entry_change', {
  on: entries,
  timing: 'after',
  event: 'update',
  of: [entries.startedAtMs, entries.endedAtMs],
  run: ({ NEW, OLD }) => sql`INSERT INTO entry_history
    (entry_id, action, client_id, at_ms, previous_start, previous_end, started, ended)
    SELECT ${NEW.id}, CASE WHEN ${OLD.endedAtMs} IS NULL THEN 'stop' ELSE 'edit' END,
      ${NEW.actorClientId}, CAST(unixepoch('subsec') * 1000 AS INTEGER),
      ${OLD.startedAtMs}, ${OLD.endedAtMs}, ${NEW.startedAtMs}, ${NEW.endedAtMs}
    WHERE ${NEW.startedAtMs} IS NOT ${OLD.startedAtMs} OR ${NEW.endedAtMs} IS NOT ${OLD.endedAtMs}`,
})
