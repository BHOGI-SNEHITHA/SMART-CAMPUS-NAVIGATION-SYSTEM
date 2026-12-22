/**
 * Relational schema for AITAM Smart Campus System (Phases 1–4).
 *
 * Phase 1: users, student_profiles, faculty_profiles, sessions, auth_audit_logs
 * Phase 2: campus_locations, campus_edges
 * Phase 3: system_settings, extended faculty_profiles (4 statuses, return time, cabin location code)
 * Phase 4: faculty_courses, face_templates, liveness_challenges,
 *          attendance_sessions, attendance_records, attendance_exception_requests,
 *          attendance_audit_logs
 */
export function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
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

    CREATE TABLE IF NOT EXISTS student_profiles (
      user_id INTEGER PRIMARY KEY,
      roll_number TEXT NOT NULL UNIQUE COLLATE NOCASE,
      program TEXT NOT NULL DEFAULT 'B.Tech',
      year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
      semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
      section TEXT NOT NULL,
      face_registration_status TEXT NOT NULL DEFAULT 'not_registered'
        CHECK (face_registration_status IN ('not_registered', 'pending', 'verified', 'rejected', 're_registration_requested')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS faculty_profiles (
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

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('student', 'faculty', 'admin')),
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      user_agent TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS auth_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      external_id TEXT,
      event_type TEXT NOT NULL,
      role TEXT,
      ip_address TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS campus_locations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      category TEXT NOT NULL CHECK (
        category IN ('gate', 'academic', 'library', 'canteen', 'admin', 'lab', 'parking', 'facility')
      ),
      building TEXT,
      floor TEXT NOT NULL DEFAULT 'Ground Floor',
      description TEXT,
      map_x REAL NOT NULL CHECK (map_x >= 0 AND map_x <= 1000),
      map_y REAL NOT NULL CHECK (map_y >= 0 AND map_y <= 640),
      is_qr_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_qr_enabled IN (0, 1)),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campus_edges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      from_location_id INTEGER NOT NULL,
      to_location_id INTEGER NOT NULL,
      distance_meters INTEGER NOT NULL CHECK (distance_meters > 0),
      path_notes TEXT,
      is_bidirectional INTEGER NOT NULL DEFAULT 1 CHECK (is_bidirectional IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (from_location_id, to_location_id),
      CHECK (from_location_id != to_location_id),
      FOREIGN KEY (from_location_id) REFERENCES campus_locations(id) ON DELETE CASCADE,
      FOREIGN KEY (to_location_id) REFERENCES campus_locations(id) ON DELETE CASCADE
    );

    -- Phase 3: Institution-level configurable settings
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    -- Phase 4: Authorized faculty class/subject assignments
    CREATE TABLE IF NOT EXISTS faculty_courses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_user_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      department TEXT NOT NULL,
      year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
      section TEXT NOT NULL,
      class_label TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (faculty_user_id, subject, department, year_of_study, section),
      FOREIGN KEY (faculty_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Phase 4: Encrypted 128-dim face templates (never raw images)
    CREATE TABLE IF NOT EXISTS face_templates (
      template_id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL,
      student_id TEXT NOT NULL COLLATE NOCASE,
      encrypted_face_embedding TEXT NOT NULL,
      embedding_version TEXT NOT NULL DEFAULT 'faceapi-128-v1',
      capture_angles TEXT,
      consent_given INTEGER NOT NULL CHECK (consent_given = 1),
      consent_timestamp TEXT NOT NULL,
      registration_date TEXT NOT NULL DEFAULT (datetime('now')),
      verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN ('pending', 'verified', 'rejected', 'superseded')),
      verified_by_faculty_id INTEGER,
      verified_at TEXT,
      rejection_reason TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (verified_by_faculty_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Phase 4: Server-issued single-use liveness challenge tokens
    CREATE TABLE IF NOT EXISTS liveness_challenges (
      challenge_id TEXT PRIMARY KEY,
      student_user_id INTEGER NOT NULL,
      session_id INTEGER NOT NULL,
      challenge_type TEXT NOT NULL CHECK (challenge_type IN ('blink', 'turn_left', 'turn_right')),
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    -- Phase 4: Attendance sessions controlled by authorized faculty
    CREATE TABLE IF NOT EXISTS attendance_sessions (
      session_id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_user_id INTEGER NOT NULL,
      faculty_id TEXT NOT NULL COLLATE NOCASE,
      course_id INTEGER,
      subject TEXT NOT NULL,
      class_label TEXT NOT NULL,
      department TEXT NOT NULL,
      year_of_study INTEGER NOT NULL CHECK (year_of_study BETWEEN 1 AND 4),
      section TEXT NOT NULL,
      session_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      session_status TEXT NOT NULL DEFAULT 'active'
        CHECK (session_status IN ('active', 'closed')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (faculty_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (course_id) REFERENCES faculty_courses(id) ON DELETE SET NULL
    );

    -- Phase 4: Attendance records (strict duplicate prevention via UNIQUE constraint)
    CREATE TABLE IF NOT EXISTS attendance_records (
      attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL,
      student_id TEXT NOT NULL COLLATE NOCASE,
      session_id INTEGER NOT NULL,
      subject TEXT NOT NULL,
      attendance_date TEXT NOT NULL,
      attendance_time TEXT NOT NULL,
      attendance_status TEXT NOT NULL CHECK (attendance_status IN ('PRESENT', 'ABSENT')),
      verification_result TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (student_user_id, session_id),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (session_id) REFERENCES attendance_sessions(session_id) ON DELETE CASCADE
    );

    -- Phase 4: Alternative attendance review requests for camera/verification failures
    CREATE TABLE IF NOT EXISTS attendance_exception_requests (
      request_id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_user_id INTEGER NOT NULL,
      student_id TEXT NOT NULL COLLATE NOCASE,
      session_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      student_note TEXT,
      status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected')),
      reviewed_by_faculty_id INTEGER,
      review_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT,
      UNIQUE (student_user_id, session_id),
      FOREIGN KEY (student_user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (session_id) REFERENCES attendance_sessions(session_id) ON DELETE CASCADE,
      FOREIGN KEY (reviewed_by_faculty_id) REFERENCES users(id) ON DELETE SET NULL
    );

    -- Phase 4: Full security audit log for attendance & face template events
    CREATE TABLE IF NOT EXISTS attendance_audit_logs (
      audit_id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_role TEXT,
      student_id TEXT,
      session_id INTEGER,
      event_type TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
    CREATE INDEX IF NOT EXISTS idx_audit_created_at ON auth_audit_logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_locations_category ON campus_locations(category);
    CREATE INDEX IF NOT EXISTS idx_locations_active ON campus_locations(is_active);
    CREATE INDEX IF NOT EXISTS idx_edges_from ON campus_edges(from_location_id);
    CREATE INDEX IF NOT EXISTS idx_edges_to ON campus_edges(to_location_id);
    CREATE INDEX IF NOT EXISTS idx_courses_faculty ON faculty_courses(faculty_user_id);
    CREATE INDEX IF NOT EXISTS idx_templates_student ON face_templates(student_user_id, is_active);
    CREATE INDEX IF NOT EXISTS idx_att_sessions_status ON attendance_sessions(session_status);
    CREATE INDEX IF NOT EXISTS idx_att_sessions_faculty ON attendance_sessions(faculty_user_id);
    CREATE INDEX IF NOT EXISTS idx_att_records_student ON attendance_records(student_user_id);
    CREATE INDEX IF NOT EXISTS idx_att_records_session ON attendance_records(session_id);
    CREATE INDEX IF NOT EXISTS idx_exc_session ON attendance_exception_requests(session_id, status);
    CREATE INDEX IF NOT EXISTS idx_att_audit_created ON attendance_audit_logs(created_at);
  `);
}
