import { sql } from 'void/db'
import { check, index, integer, sqliteTable, text, uniqueIndex } from 'void/schema-d1'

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
