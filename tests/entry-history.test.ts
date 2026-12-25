import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import test from 'node:test'

const migrations = new URL('../db/migrations/', import.meta.url)
const journal = JSON.parse(readFileSync(new URL('meta/_journal.json', migrations), 'utf8'))
  .entries as { tag: string }[]

test('migrating preserves historical entries and attributes each subsequent change', () => {
  const db = new DatabaseSync(':memory:')
  try {
    for (const { tag } of journal) {
      if (tag === '20261225050047_bored_black_queen') {
        db.exec(`
          INSERT INTO events (id, name) VALUES ('research', 'Research');
          INSERT INTO time_entries (id, event_id, started_at_ms, ended_at_ms)
          VALUES ('old', 'research', 10, 20);
        `)
      }
      db.exec(readFileSync(new URL(tag + '.sql', migrations), 'utf8'))
    }

    assert.equal(db.prepare("SELECT count(*) AS n FROM time_entries WHERE id = 'old'").get()?.n, 1)
    assert.equal(db.prepare('SELECT count(*) AS n FROM entry_history').get()?.n, 0)
    db.exec(`
      INSERT INTO time_entries (id, event_id, started_at_ms, actor_client_id)
      VALUES ('new', 'research', 30, 'client-1');
      INSERT OR IGNORE INTO time_entries (id, event_id, started_at_ms, actor_client_id)
      VALUES ('duplicate', 'research', 31, 'client-2');
      UPDATE time_entries SET ended_at_ms = 50, actor_client_id = 'client-1'
      WHERE id = 'new' AND ended_at_ms IS NULL;
      UPDATE time_entries SET ended_at_ms = 60, actor_client_id = 'client-2'
      WHERE id = 'new' AND ended_at_ms IS NULL;
      UPDATE time_entries SET started_at_ms = 32, ended_at_ms = 45, actor_client_id = NULL
      WHERE id = 'new';
    `)

    const changes = db
      .prepare(`
      SELECT action, client_id, previous_start, previous_end, started, ended
      FROM entry_history ORDER BY id
    `)
      .all()
    assert.deepEqual(
      changes.map((row) => Object.values(row)),
      [
        ['start', 'client-1', null, null, 30, null],
        ['stop', 'client-1', 30, null, 30, 50],
        ['edit', null, 30, 50, 32, 45],
      ],
    )
  } finally {
    db.close()
  }
})
