/**
 * Safe, idempotent migrations to upgrade existing Phase 1/2 SQLite databases
 * to Phase 3 & Phase 4 without losing any user, profile, session, or campus map data.
 */
export function runMigrations(db) {
  // 1. Upgrade users & sessions for 'admin' role (Phase 2)
  const usersTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'`)
    .get();

  if (usersTable?.sql && !usersTable.sql.includes("'admin'")) {
    console.log('[db] Upgrading users and sessions tables to support admin role...');
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE users_new (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          external_id TEXT NOT NULL UNIQUE COLLATE NOCASE,
          role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
          password_hash TEXT NOT NULL,
          full_name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE COLLATE NOCASE,
          department TEXT NOT NULL,
          is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          updated_at TEXT NOT NULL DEFAULT (datetime('now'))
        );
        INSERT INTO users_new (id, external_id, role, password_hash, full_name, email, department, is_active, created_at, updated_at)
        SELECT id, external_id, role, password_hash, full_name, email, department, is_active, created_at, updated_at
        FROM users;
        DROP TABLE users;
        ALTER TABLE users_new RENAME TO users;
        CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
      `);

      const sessionsTable = db
        .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'sessions'`)
        .get();
      if (sessionsTable?.sql && !sessionsTable.sql.includes("'admin'")) {
        db.exec(`
          CREATE TABLE sessions_new (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
            expires_at TEXT NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
            user_agent TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
          );
          INSERT INTO sessions_new (token_hash, user_id, role, expires_at, created_at, last_seen_at, user_agent)
          SELECT token_hash, user_id, role, expires_at, created_at, last_seen_at, user_agent
          FROM sessions;
          DROP TABLE sessions;
          ALTER TABLE sessions_new RENAME TO sessions;
          CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
          CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
        `);
      }

      db.exec('COMMIT;');
      console.log('[db] Admin role migration completed cleanly.');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  // 2. Upgrade faculty_profiles for Phase 3 (4 exact statuses + return time + cabin_location_code)
  const facultyTable = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'faculty_profiles'`)
    .get();

  if (facultyTable?.sql && !facultyTable.sql.includes("'temporarily_away'")) {
    console.log('[db] Upgrading faculty_profiles for Phase 3 cabin activation...');
    const hasLocationCode = facultyTable.sql.includes('cabin_location_code');
    const hasReturnTime = facultyTable.sql.includes('expected_return_time');
    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE faculty_profiles_new (
          user_id INTEGER PRIMARY KEY,
          designation TEXT NOT NULL,
          cabin_number TEXT NOT NULL,
          building TEXT NOT NULL,
          floor TEXT NOT NULL,
          cabin_location_code TEXT,
          availability_status TEXT NOT NULL DEFAULT 'not_available'
            CHECK (availability_status IN ('available', 'not_available', 'in_class', 'temporarily_away')),
          status_note TEXT,
          expected_return_time TEXT,
          status_updated_at TEXT,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
        INSERT INTO faculty_profiles_new (
          user_id, designation, cabin_number, building, floor, cabin_location_code,
          availability_status, status_note, expected_return_time, status_updated_at
        )
        SELECT
          user_id,
          designation,
          cabin_number,
          building,
          floor,
          ${hasLocationCode ? 'cabin_location_code' : 'NULL'},
          CASE availability_status
            WHEN 'available' THEN 'available'
            WHEN 'in_class' THEN 'in_class'
            WHEN 'busy' THEN 'temporarily_away'
            ELSE 'not_available'
          END,
          status_note,
          ${hasReturnTime ? 'expected_return_time' : 'NULL'},
          COALESCE(status_updated_at, datetime('now'))
        FROM faculty_profiles;
        DROP TABLE faculty_profiles;
        ALTER TABLE faculty_profiles_new RENAME TO faculty_profiles;
      `);
      db.exec('COMMIT;');
      console.log('[db] faculty_profiles upgrade completed cleanly.');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }

  // 3. Add face_registration_status column to student_profiles if missing (Phase 4)
  const studentCols = db.prepare(`PRAGMA table_info(student_profiles)`).all();
  if (!studentCols.some((c) => c.name === 'face_registration_status')) {
    console.log('[db] Adding face_registration_status column to student_profiles...');
    db.exec(`
      ALTER TABLE student_profiles
      ADD COLUMN face_registration_status TEXT NOT NULL DEFAULT 'not_registered'
        CHECK (face_registration_status IN ('not_registered', 'pending', 'verified', 'rejected', 're_registration_requested'));
    `);
  }
}
