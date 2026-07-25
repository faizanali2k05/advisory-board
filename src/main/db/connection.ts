/**
 * The one and only SQLite connection. Main process only.
 *
 * Why a module-level singleton: SQLite in WAL mode wants a single owning writer.
 * One window today becomes three windows tomorrow, and if each opened its own
 * connection they'd fight over write locks. Main is the natural place for the
 * singleton to live — it's the process that exists exactly once.
 */

import { join } from 'node:path'
import { app } from 'electron'
import Database from 'better-sqlite3'
import { runMigrations } from './migrations'

let db: Database.Database | null = null

export function getDb(): Database.Database {
  if (db) return db

  // userData is the OS-blessed per-user writable dir:
  //   Windows: %APPDATA%\billsmith
  //   macOS:   ~/Library/Application Support/billsmith
  //   Linux:   ~/.config/billsmith
  // Never write next to the executable — that path is read-only once installed.
  const file = join(app.getPath('userData'), 'billsmith.db')

  db = new Database(file)

  // WAL: readers don't block the writer, and writes are markedly faster.
  db.pragma('journal_mode = WAL')
  // FOREIGN KEYS ARE OFF BY DEFAULT IN SQLITE. This bites everyone once.
  db.pragma('foreign_keys = ON')
  // Wait rather than throw SQLITE_BUSY if another connection holds the lock.
  db.pragma('busy_timeout = 5000')

  runMigrations(db)

  console.log(`[db] opened ${file}`)
  return db
}

export function closeDb(): void {
  if (!db) return
  // Fold the WAL back into the main .db file so a copied/backed-up file is whole.
  try {
    db.pragma('wal_checkpoint(TRUNCATE)')
  } catch {
    // Non-fatal on shutdown.
  }
  db.close()
  db = null
}
