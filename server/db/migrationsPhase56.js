/**
 * Safe, idempotent migrations upgrading Phase 1–4 SQLite databases
 * to support Phase 5 (Faculty Attendance Management & Corrections)
 * and Phase 6 (Admin Panel: Departments, Academics, Analytics & Audit).
 * Zero data loss across all existing tables.
 */
export function runPhase56Migrations(db) {
  // 1. Create Phase 6 academic & Phase 5 correction tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS departments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      building TEXT,
      hod_name TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS academic_years (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL UNIQUE,
      is_current INTEGER NOT NULL DEFAULT 0 CHECK (is_current IN (0, 1)),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      number INTEGER NOT NULL UNIQUE CHECK (number BETWEEN 1 AND 8),
      label TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sections (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
      semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS classrooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      building TEXT NOT NULL,
      floor TEXT NOT NULL DEFAULT 'Ground Floor',
      capacity INTEGER NOT NULL DEFAULT 60,
      location_code TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS attendance_corrections (
      correction_id INTEGER PRIMARY KEY AUTOINCREMENT,
      attendance_id INTEGER,
      session_id INTEGER NOT NULL,
      student_user_id INTEGER NOT NULL,
      student_id TEXT NOT NULL COLLATE NOCASE,
      original_status TEXT NOT NULL CHECK (original_status IN ('PRESENT', 'ABSENT')),
      corrected_status TEXT NOT NULL CHECK (corrected_status IN ('PRESENT', 'ABSENT')),
      reason TEXT NOT NULL,
      modified_by_user_id INTEGER NOT NULL,
      modified_by_id TEXT NOT NULL,
      modified_by_role TEXT NOT NULL,
      modified_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (session_id) REFERENCES attendance_sessions(session_id) ON DELETE CASCADE,
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (modified_by_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_corrections_session ON attendance_corrections(session_id);
    CREATE INDEX IF NOT EXISTS idx_corrections_student ON attendance_corrections(student_user_id);
    CREATE INDEX IF NOT EXISTS idx_subjects_dept ON subjects(department);
  `);

  // 2. Extend attendance_sessions with session_uid, semester, academic_year & cancelled/completed statuses
  const sessCols = db.prepare(`PRAGMA table_info(attendance_sessions)`).all();
  const sessDdl = db
    .prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'attendance_sessions'`)
    .get()?.sql || '';

  if (
    !sessCols.some((c) => c.name === 'session_uid') ||
    !sessDdl.includes("'cancelled'")
  ) {
    console.log('[db] Upgrading attendance_sessions for Phase 5 session lifecycle...');
    const hasUid = sessCols.some((c) => c.name === 'session_uid');
    const hasSem = sessCols.some((c) => c.name === 'semester');
    const hasYear = sessCols.some((c) => c.name === 'academic_year');

    db.exec('PRAGMA foreign_keys = OFF;');
    db.exec('BEGIN;');
    try {
      db.exec(`
        CREATE TABLE attendance_sessions_new (
          session_id INTEGER PRIMARY KEY AUTOINCREMENT,
          session_uid TEXT UNIQUE,
          faculty_user_id INTEGER NOT NULL,
          faculty_id TEXT NOT NULL COLLATE NOCASE,
          course_id INTEGER,
          subject TEXT NOT NULL,
          class_label TEXT NOT NULL,
          department TEXT NOT NULL,
          year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
          semester INTEGER NOT NULL DEFAULT 6 CHECK (semester BETWEEN 1 AND 8),
          academic_year TEXT NOT NULL DEFAULT '2026-27',
          section TEXT NOT NULL,
          session_date TEXT NOT NULL,
          start_time TEXT NOT NULL,
          end_time TEXT,
          session_status TEXT NOT NULL DEFAULT 'active'
            CHECK (session_status IN ('active', 'completed', 'closed', 'cancelled')),
          created_at TEXT NOT NULL DEFAULT (datetime('now')),
          FOREIGN KEY (faculty_user_id) REFERENCES users(id) ON DELETE CASCADE,
          FOREIGN KEY (course_id) REFERENCES faculty_courses(id) ON DELETE SET NULL
        );

        INSERT INTO attendance_sessions_new (
          session_id, session_uid, faculty_user_id, faculty_id, course_id, subject,
          class_label, department, year_of_study, semester, academic_year, section,
          session_date, start_time, end_time, session_status, created_at
        )
        SELECT
          session_id,
          ${hasUid ? "COALESCE(session_uid, 'ATT-' || session_id)" : "'ATT-' || session_id"},
          faculty_user_id, faculty_id, course_id, subject, class_label, department,
          year_of_study,
          ${hasSem ? 'COALESCE(semester, 6)' : '6'},
          ${hasYear ? "COALESCE(academic_year, '2026-27')" : "'2026-27'"},
          section, session_date, start_time, end_time,
          CASE session_status WHEN 'closed' THEN 'completed' ELSE session_status END,
          created_at
        FROM attendance_sessions;

        DROP TABLE attendance_sessions;
        ALTER TABLE attendance_sessions_new RENAME TO attendance_sessions;
        CREATE INDEX IF NOT EXISTS idx_att_sessions_status ON attendance_sessions(session_status);
        CREATE INDEX IF NOT EXISTS idx_att_sessions_faculty ON attendance_sessions(faculty_user_id);
      `);
      db.exec('COMMIT;');
      console.log('[db] attendance_sessions upgrade completed cleanly.');
    } catch (err) {
      db.exec('ROLLBACK;');
      throw err;
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
}
