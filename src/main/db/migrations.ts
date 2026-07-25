/**
 * Migrations, versioned with SQLite's built-in `user_version` counter.
 *
 * No migration library needed: `user_version` is a 32-bit int stored in the
 * database header, free to read, free to write. We apply every migration whose
 * version is greater than the stored one, inside a single transaction, at startup.
 */

import type { Database } from 'better-sqlite3'

const SCHEMA_V1 = `
-- ---------------------------------------------------------------------------
-- settings: MUTABLE current state. Exactly one row, enforced by the CHECK.
-- ---------------------------------------------------------------------------
CREATE TABLE settings (
  id                INTEGER PRIMARY KEY CHECK (id = 1),
  business_name     TEXT    NOT NULL DEFAULT '',
  business_address  TEXT    NOT NULL DEFAULT '',
  business_email    TEXT    NOT NULL DEFAULT '',
  logo_data_url     TEXT,
  default_tax_rate  REAL    NOT NULL DEFAULT 0,
  invoice_prefix    TEXT    NOT NULL DEFAULT 'INV-',
  next_seq          INTEGER NOT NULL DEFAULT 1,
  currency          TEXT    NOT NULL DEFAULT 'USD',
  updated_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

INSERT INTO settings (id, business_name) VALUES (1, 'Your Business');

-- ---------------------------------------------------------------------------
-- invoices: IMMUTABLE snapshots. Deliberately denormalized — there is no
-- clients table and no line_items table to join against, because a join would
-- mean that editing data in 2027 rewrites a document sent in 2026.
-- ---------------------------------------------------------------------------
CREATE TABLE invoices (
  id                INTEGER PRIMARY KEY AUTOINCREMENT,
  seq               INTEGER NOT NULL UNIQUE,
  invoice_number    TEXT    NOT NULL UNIQUE,

  issue_date        TEXT    NOT NULL,
  due_date          TEXT,

  -- frozen business snapshot
  business_name     TEXT    NOT NULL,
  business_address  TEXT    NOT NULL DEFAULT '',
  business_email    TEXT    NOT NULL DEFAULT '',
  logo_data_url     TEXT,

  -- frozen client snapshot
  client_name       TEXT    NOT NULL,
  client_address    TEXT    NOT NULL DEFAULT '',
  client_email      TEXT    NOT NULL DEFAULT '',

  -- frozen line items, as a JSON text snapshot
  line_items_json   TEXT    NOT NULL,

  -- frozen money, integer cents
  subtotal_cents    INTEGER NOT NULL,
  tax_rate          REAL    NOT NULL,
  tax_cents         INTEGER NOT NULL,
  total_cents       INTEGER NOT NULL,
  currency          TEXT    NOT NULL,

  notes             TEXT    NOT NULL DEFAULT '',
  created_at        TEXT    NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_invoices_client_name ON invoices (client_name COLLATE NOCASE);
CREATE INDEX idx_invoices_number      ON invoices (invoice_number COLLATE NOCASE);
CREATE INDEX idx_invoices_issue_date  ON invoices (issue_date DESC, seq DESC);
`

interface Migration {
  version: number
  up: (db: Database) => void
}

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    up: (db) => db.exec(SCHEMA_V1)
  }
  // Adding a column later looks like this — note invoices are self-contained,
  // so there's no join graph to keep consistent and migrations stay trivial:
  // {
  //   version: 2,
  //   up: (db) => db.exec(`ALTER TABLE invoices ADD COLUMN paid_at TEXT`)
  // }
]

export function runMigrations(db: Database): void {
  const current = db.pragma('user_version', { simple: true }) as number
  const pending = MIGRATIONS.filter((m) => m.version > current).sort(
    (a, b) => a.version - b.version
  )

  if (pending.length === 0) {
    console.log(`[db] schema up to date (v${current})`)
    return
  }

  // One transaction for the whole batch: either the DB ends up fully migrated or
  // completely untouched. A half-migrated database is the worst outcome.
  const apply = db.transaction(() => {
    for (const migration of pending) {
      console.log(`[db] applying migration v${migration.version}`)
      migration.up(db)
      // PRAGMA can't be parameterized, hence the interpolation. The value is a
      // hardcoded integer from this file, never user input.
      db.pragma(`user_version = ${migration.version}`)
    }
  })

  apply()
  console.log(`[db] migrated v${current} -> v${pending[pending.length - 1].version}`)
}
