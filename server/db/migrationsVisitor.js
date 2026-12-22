/**
 * Safe, idempotent migration for the VISITOR module:
 *  - Creates `visitors` and `visitor_audit_logs` tables (no permanent user account required)
 *  - Upgrades `sessions` table so `role` supports 'visitor' with nullable `user_id` + `visitor_id` FK
 * Zero data loss for existing Student, Faculty, and Admin tables/sessions.
 */
export function runVisitorMigrations(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS visitors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pass_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
      full_name TEXT NOT NULL,
      mobile_number TEXT NOT NULL,
      email TEXT,
      purpose TEXT NOT NULL,
      person_to_meet TEXT NOT NULL,
      department TEXT NOT NULL,
      visit_date TEXT NOT NULL,
      approval_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected', 'expired')),
      approved_by_user_id INTEGER,
      approved_at TEXT,
      rejection_reason TEXT,
      check_in_at TEXT,
      check_out_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (approved_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS visitor_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      visitor_db_id INTEGER,
      pass_id TEXT,
      actor_user_id INTEGER,
      actor_role TEXT,
      event_type TEXT NOT NULL,
      details TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (visitor_db_id) REFERENCES visitors(id) ON DELETE SET NULL,
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_visitors_status ON visitors(approval_status);
    CREATE INDEX IF NOT EXISTS idx_visitors_mobile ON visitors(mobile_number);
    CREATE INDEX IF NOT EXISTS idx_visitors_date ON visitors(visit_date);
  `);

  const sessTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sessions'`)
    .get();

  if (sessTable?.sql && !sessTable.sql.includes("'visitor'")) {
    console.log('[db] Upgrading sessions table to support temporary Visitor sessions...');
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE sessions_new (
          token_hash TEXT PRIMARY KEY,
          user_id INTEGER,
          visitor_id INTEGER,
          role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin', 'visitor')),
          expires_at TEXT NOT NULL,
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
          user_agent TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (visitor_id) REFERENCES visitors(id) ON DELETE CASCADE
        );

        INSERT INTO sessions_new (token_hash, user_id, visitor_id, role, expires_at, created_at, last_seen_at, user_agent)
        SELECT token_hash, user_id, NULL, role, expires_at, created_at, last_seen_at, user_agent
        FROM sessions;

        DROP TABLE sessions;
        ALTER TABLE sessions_new RENAME TO sessions;
        CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_visitor_id ON sessions(visitor_id);
        CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
      `);
      db.exec('COMMIT;');
      console.log('[db] sessions table upgraded cleanly for visitor role.');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}
