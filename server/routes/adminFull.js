import { Router } from 'express';
import * as XLSX from 'xlsx';
import { getDatabase } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { hashPassword, normalizeUserId } from '../utils/security.js';
import { broadcastFacultyStatusUpdate } from '../utils/realtime.js';
import { syncDocumentToFirestore } from '../services/firebase.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const ALLOWED_FACULTY_STATUSES = new Set([
  'available',
  'not_available',
  'in_class',
  'temporarily_away',
]);

// =========================================================================
// 1. REAL-DATABASE ANALYTICS DASHBOARD
// =========================================================================

// GET /api/admin-panel/analytics
router.get('/analytics', (_req, res) => {
  const db = getDatabase();

  const totalStudents = db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'student' AND is_active = 1`)
    .get().c;
  const totalFaculty = db
    .prepare(`SELECT COUNT(*) AS c FROM users WHERE role = 'faculty' AND is_active = 1`)
    .get().c;
  const totalDepartments = db
    .prepare(`SELECT COUNT(*) AS c FROM departments WHERE is_active = 1`)
    .get().c;
  const totalLocations = db
    .prepare(`SELECT COUNT(*) AS c FROM campus_locations WHERE is_active = 1`)
    .get().c;

  // Faculty cabin availability counts (live from DB)
  const cabinRows = db
    .prepare(
      `SELECT fp.availability_status, COUNT(*) AS count
       FROM faculty_profiles fp
       INNER JOIN users u ON u.id = fp.user_id
       WHERE u.role = 'faculty' AND u.is_active = 1
       GROUP BY fp.availability_status`
    )
    .all();

  const cabinMap = { available: 0, not_available: 0, in_class: 0, temporarily_away: 0 };
  for (const r of cabinRows) {
    if (cabinMap[r.availability_status] !== undefined) cabinMap[r.availability_status] = r.count;
  }

  return res.status(200).json({
    kpis: {
      totalStudents,
      totalFaculty,
      totalDepartments,
      totalCampusLocations: totalLocations,
      facultyAvailableNow: cabinMap.available,
      facultyNotAvailableNow:
        cabinMap.not_available + cabinMap.in_class + cabinMap.temporarily_away,
    },
    charts: {
      facultyCabinStatus: [
        { label: 'Available', count: cabinMap.available, color: '#16A34A' },
        { label: 'In Class', count: cabinMap.in_class, color: '#EAB308' },
        { label: 'Temporarily Away', count: cabinMap.temporarily_away, color: '#F97316' },
        { label: 'Not Available', count: cabinMap.not_available, color: '#DC2626' },
      ],
    },
  });
});

// =========================================================================
// 2. STUDENT MANAGEMENT (+ Excel/CSV Bulk Import)
// =========================================================================

router.get('/students', (req, res) => {
  const db = getDatabase();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const department = typeof req.query.department === 'string' ? req.query.department : 'all';

  let rows = db
    .prepare(
      `SELECT u.id, u.external_id AS student_id, u.full_name, u.email, u.department, u.is_active,
              sp.roll_number, sp.program, sp.year_of_study, sp.semester, sp.section,
              u.created_at
       FROM users u
       INNER JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.role = 'student'
       ORDER BY u.external_id ASC`
    )
    .all();

  if (department && department !== 'all') {
    rows = rows.filter((r) => r.department === department);
  }
  if (q) {
    rows = rows.filter(
      (r) =>
        r.student_id.toLowerCase().includes(q) ||
        r.full_name.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q)
    );
  }

  return res.status(200).json({ students: rows });
});

router.post('/students', (req, res) => {
  const studentId = normalizeUserId(req.body?.studentId);
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const email =
    typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : `${studentId.toLowerCase()}@aitam.edu.in`;
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const program = typeof req.body?.program === 'string' ? req.body.program.trim() : 'B.Tech';
  const yearOfStudy = Number.parseInt(req.body?.yearOfStudy, 10) || 1;
  const semester = Number.parseInt(req.body?.semester, 10) || yearOfStudy * 2 - 1;
  const section =
    typeof req.body?.section === 'string' ? req.body.section.trim().toUpperCase() : 'A';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!studentId || !fullName || !department) {
    return res.status(400).json({ error: 'Student ID, full name, and department are required.' });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({
      error: 'Please enter a login password (6 to 128 characters) for this student.',
    });
  }

  const db = getDatabase();
  const exists = db
    .prepare(`SELECT id FROM users WHERE external_id = ? OR email = ?`)
    .get(studentId, email);
  if (exists) {
    return res.status(409).json({
      error: `Duplicate prevented: Student ID "${studentId}" or email "${email}" already exists.`,
    });
  }

  db.exec('BEGIN;');
  try {
    const info = db
      .prepare(
        `INSERT INTO users (external_id, role, password_hash, full_name, email, department, is_active)
         VALUES (?, 'student', ?, ?, ?, ?, 1)`
      )
      .run(studentId, hashPassword(password), fullName, email, department);
    const userId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO student_profiles (user_id, roll_number, program, year_of_study, semester, section, face_registration_status)
       VALUES (?, ?, ?, ?, ?, ?, 'not_registered')`
    ).run(userId, studentId, program, Math.min(4, Math.max(1, yearOfStudy)), Math.min(8, Math.max(1, semester)), section);
    db.exec('COMMIT;');
    syncDocumentToFirestore('students', studentId, {
      studentId,
      fullName,
      department,
      program,
      yearOfStudy: Math.min(4, Math.max(1, yearOfStudy)),
      semester: Math.min(8, Math.max(1, semester)),
      section,
      isActive: true,
    });
    return res.status(201).json({ id: userId, studentId });
  } catch (err) {
    db.exec('ROLLBACK;');
    return res.status(500).json({ error: 'Failed to create student account.' });
  }
});

router.put('/students/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const db = getDatabase();
  const user = db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'student'`).get(id);
  if (!user) return res.status(404).json({ error: 'Student not found.' });

  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : user.full_name;
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : user.email;
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : user.department;
  const isActive = req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : user.is_active;
  const yearOfStudy = req.body?.yearOfStudy ? Number.parseInt(req.body.yearOfStudy, 10) : null;
  const semester = req.body?.semester ? Number.parseInt(req.body.semester, 10) : null;
  const section = typeof req.body?.section === 'string' ? req.body.section.trim().toUpperCase() : null;
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (rawPassword && (rawPassword.length < 6 || rawPassword.length > 128)) {
    return res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
  }
  const newPassword = rawPassword || null;

  const emailConflict = db.prepare(`SELECT id FROM users WHERE email = ? AND id != ?`).get(email, id);
  if (emailConflict) return res.status(409).json({ error: 'Email already used by another account.' });

  db.exec('BEGIN;');
  try {
    if (newPassword) {
      db.prepare(
        `UPDATE users SET full_name = ?, email = ?, department = ?, is_active = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(fullName, email, department, isActive, hashPassword(newPassword), id);
    } else {
      db.prepare(
        `UPDATE users SET full_name = ?, email = ?, department = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(fullName, email, department, isActive, id);
    }

    const sp = db.prepare(`SELECT * FROM student_profiles WHERE user_id = ?`).get(id);
    if (sp) {
      db.prepare(
        `UPDATE student_profiles SET year_of_study = ?, semester = ?, section = ? WHERE user_id = ?`
      ).run(yearOfStudy || sp.year_of_study, semester || sp.semester, section || sp.section, id);
    }
    db.exec('COMMIT;');
    return res.status(200).json({ message: 'Student updated.' });
  } catch (err) {
    db.exec('ROLLBACK;');
    return res.status(500).json({ error: 'Failed to update student.' });
  }
});

router.delete('/students/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const db = getDatabase();
  const hard = req.query.hard === '1';
  if (hard) {
    db.prepare(`DELETE FROM users WHERE id = ? AND role = 'student'`).run(id);
    return res.status(200).json({ message: 'Student deleted.' });
  }
  db.prepare(`UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ? AND role = 'student'`).run(id);
  return res.status(200).json({ message: 'Student deactivated.' });
});

// POST /api/admin-panel/students/import — Bulk import from base64 Excel (.xlsx) or CSV
router.post('/students/import', (req, res) => {
  const base64Data = typeof req.body?.fileBase64 === 'string' ? req.body.fileBase64 : '';
  if (!base64Data) {
    return res.status(400).json({ error: 'No Excel/CSV file data provided.' });
  }

  let rows = [];
  try {
    const clean = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(clean, 'base64');
    const wb = XLSX.read(buffer, { type: 'buffer' });
    const firstSheet = wb.SheetNames[0];
    rows = XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { defval: '' });
  } catch {
    return res.status(400).json({ error: 'Unable to parse uploaded Excel or CSV file.' });
  }

  const db = getDatabase();
  const findDup = db.prepare(`SELECT id FROM users WHERE external_id = ? OR email = ?`);
  const insertUser = db.prepare(
    `INSERT INTO users (external_id, role, password_hash, full_name, email, department, is_active)
     VALUES (?, 'student', ?, ?, ?, ?, 1)`
  );
  const insertSp = db.prepare(
    `INSERT INTO student_profiles (user_id, roll_number, program, year_of_study, semester, section, face_registration_status)
     VALUES (?, ?, ?, ?, ?, ?, 'not_registered')`
  );

  let imported = 0;
  let skipped = 0;
  const errors = [];

  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i];
    const studentId = normalizeUserId(String(r.student_id || r.StudentID || r['Student ID'] || ''));
    const fullName = String(r.full_name || r.name || r.Name || r['Student Name'] || '').trim();
    const department = String(r.department || r.Department || '').trim();
    const email = String(r.email || r.Email || `${studentId.toLowerCase()}@aitam.edu.in`).trim().toLowerCase();
    const year = Math.min(4, Math.max(1, Number.parseInt(r.year || r.Year || 1, 10) || 1));
    const semester = Math.min(8, Math.max(1, Number.parseInt(r.semester || r.Semester || year * 2 - 1, 10) || 1));
    const section = String(r.section || r.Section || 'A').trim().toUpperCase().slice(0, 4);
    const password = String(r.password || r.Password || 'Student@123');

    if (!studentId || !fullName || !department) {
      skipped += 1;
      errors.push(`Row ${i + 2}: missing student_id, full_name, or department`);
      continue;
    }
    if (findDup.get(studentId, email)) {
      skipped += 1;
      errors.push(`Row ${i + 2}: duplicate ${studentId}`);
      continue;
    }

    try {
      const info = insertUser.run(studentId, hashPassword(password), fullName, email, department);
      insertSp.run(Number(info.lastInsertRowid), studentId, 'B.Tech', year, semester, section);
      imported += 1;
    } catch (err) {
      skipped += 1;
      errors.push(`Row ${i + 2}: ${err.message}`);
    }
  }

  return res.status(200).json({ imported, skipped, total: rows.length, errors: errors.slice(0, 10) });
});

// =========================================================================
// 3. FACULTY MANAGEMENT (+ Audited Admin Cabin Override)
// =========================================================================

router.get('/faculty', (req, res) => {
  const db = getDatabase();
  const rows = db
    .prepare(
      `SELECT u.id, u.external_id AS faculty_id, u.full_name, u.email, u.department, u.is_active,
              fp.designation, fp.cabin_number, fp.building, fp.floor, fp.cabin_location_code,
              fp.availability_status, fp.status_note, fp.expected_return_time, fp.status_updated_at
       FROM users u
       INNER JOIN faculty_profiles fp ON fp.user_id = u.id
       WHERE u.role = 'faculty'
       ORDER BY u.external_id ASC`
    )
    .all();

  const courses = db
    .prepare(`SELECT * FROM faculty_courses WHERE is_active = 1`)
    .all();
  const coursesByFac = new Map();
  for (const c of courses) {
    if (!coursesByFac.has(c.faculty_user_id)) coursesByFac.set(c.faculty_user_id, []);
    coursesByFac.get(c.faculty_user_id).push(c);
  }

  return res.status(200).json({
    faculty: rows.map((r) => ({ ...r, assignedCourses: coursesByFac.get(r.id) || [] })),
  });
});

router.post('/faculty', (req, res) => {
  const facultyId = normalizeUserId(req.body?.facultyId);
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const email =
    typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim().toLowerCase()
      : `${facultyId.toLowerCase()}@aitam.edu.in`;
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const designation = typeof req.body?.designation === 'string' ? req.body.designation.trim() : 'Assistant Professor';
  const cabinNumber = typeof req.body?.cabinNumber === 'string' ? req.body.cabinNumber.trim() : 'TBA';
  const building = typeof req.body?.building === 'string' ? req.body.building.trim() : 'Academic Block B';
  const floor = typeof req.body?.floor === 'string' ? req.body.floor.trim() : '1st Floor';
  const cabinLocationCode = typeof req.body?.cabinLocationCode === 'string' ? req.body.cabinLocationCode.trim() : null;
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!facultyId || !fullName || !department) {
    return res.status(400).json({ error: 'Faculty ID, full name, and department are required.' });
  }
  if (password.length < 6 || password.length > 128) {
    return res.status(400).json({
      error: 'Please enter a login password (6 to 128 characters) for this faculty member.',
    });
  }

  const db = getDatabase();
  const exists = db
    .prepare(`SELECT id FROM users WHERE external_id = ? OR email = ?`)
    .get(facultyId, email);
  if (exists) {
    return res.status(409).json({
      error: `Duplicate prevented: Faculty ID "${facultyId}" or email already exists.`,
    });
  }

  db.exec('BEGIN;');
  try {
    const info = db
      .prepare(
        `INSERT INTO users (external_id, role, password_hash, full_name, email, department, is_active)
         VALUES (?, 'faculty', ?, ?, ?, ?, 1)`
      )
      .run(facultyId, hashPassword(password), fullName, email, department);
    const userId = Number(info.lastInsertRowid);
    db.prepare(
      `INSERT INTO faculty_profiles (user_id, designation, cabin_number, building, floor, cabin_location_code, availability_status, status_updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'not_available', ?)`
    ).run(userId, designation, cabinNumber, building, floor, cabinLocationCode || null, new Date().toISOString());
    db.exec('COMMIT;');
    syncDocumentToFirestore('faculty', facultyId, {
      facultyId,
      fullName,
      department,
      designation,
      cabinNumber,
      building,
      floor,
      availabilityStatus: 'not_available',
      isActive: true,
    });
    return res.status(201).json({ id: userId, facultyId });
  } catch {
    db.exec('ROLLBACK;');
    return res.status(500).json({ error: 'Failed to create faculty account.' });
  }
});

router.put('/faculty/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const db = getDatabase();
  const user = db.prepare(`SELECT * FROM users WHERE id = ? AND role = 'faculty'`).get(id);
  if (!user) return res.status(404).json({ error: 'Faculty not found.' });

  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : user.full_name;
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : user.email;
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : user.department;
  const isActive = req.body?.isActive !== undefined ? (req.body.isActive ? 1 : 0) : user.is_active;
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
  if (rawPassword && (rawPassword.length < 6 || rawPassword.length > 128)) {
    return res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
  }
  const newPassword = rawPassword || null;

  const emailConflict = db.prepare(`SELECT id FROM users WHERE email = ? AND id != ?`).get(email, id);
  if (emailConflict) return res.status(409).json({ error: 'Email already used by another account.' });

  db.exec('BEGIN;');
  try {
    if (newPassword) {
      db.prepare(
        `UPDATE users SET full_name = ?, email = ?, department = ?, is_active = ?, password_hash = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(fullName, email, department, isActive, hashPassword(newPassword), id);
    } else {
      db.prepare(
        `UPDATE users SET full_name = ?, email = ?, department = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(fullName, email, department, isActive, id);
    }

    const fp = db.prepare(`SELECT * FROM faculty_profiles WHERE user_id = ?`).get(id);
    if (fp) {
      db.prepare(
        `UPDATE faculty_profiles
         SET designation = ?, cabin_number = ?, building = ?, floor = ?, cabin_location_code = ?
         WHERE user_id = ?`
      ).run(
        req.body?.designation || fp.designation,
        req.body?.cabinNumber || fp.cabin_number,
        req.body?.building || fp.building,
        req.body?.floor || fp.floor,
        req.body?.cabinLocationCode !== undefined ? req.body.cabinLocationCode || null : fp.cabin_location_code,
        id
      );
    }
    db.exec('COMMIT;');
    return res.status(200).json({ message: 'Faculty profile updated.' });
  } catch {
    db.exec('ROLLBACK;');
    return res.status(500).json({ error: 'Failed to update faculty profile.' });
  }
});

router.delete('/faculty/:id', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const db = getDatabase();
  db.prepare(`UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ? AND role = 'faculty'`).run(id);
  return res.status(200).json({ message: 'Faculty account deactivated.' });
});

// Authorized administrative cabin status override (requires explicit reason & audit record!)
router.post('/faculty/:id/override-status', (req, res) => {
  const id = Number.parseInt(req.params.id, 10);
  const status = typeof req.body?.availabilityStatus === 'string' ? req.body.availabilityStatus.trim() : '';
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';

  if (!ALLOWED_FACULTY_STATUSES.has(status)) {
    return res.status(400).json({ error: 'Invalid status value.' });
  }
  if (reason.length < 5) {
    return res.status(400).json({
      error: 'An explicit administrative reason (min 5 characters) is required to override faculty status.',
    });
  }

  const db = getDatabase();
  const nowIso = new Date().toISOString();
  db.prepare(
    `UPDATE faculty_profiles
     SET availability_status = ?, status_note = ?, status_updated_at = ?
     WHERE user_id = ?`
  ).run(status, `Admin override: ${reason}`, nowIso, id);

  db.prepare(
    `INSERT INTO attendance_audit_logs (actor_user_id, actor_role, event_type, details, ip_address)
     VALUES (?, 'admin', 'ADMIN_CABIN_STATUS_OVERRIDE', ?, ?)`
  ).run(req.user.id, JSON.stringify({ facultyUserId: id, status, reason }), req.ip || null);

  const row = db
    .prepare(
      `SELECT u.id AS user_id, u.external_id AS faculty_id, u.full_name AS faculty_name,
              u.email, u.department, fp.designation, fp.cabin_number, fp.building,
              fp.floor, fp.cabin_location_code, fp.availability_status, fp.status_note,
              fp.expected_return_time, fp.status_updated_at
       FROM users u INNER JOIN faculty_profiles fp ON fp.user_id = u.id WHERE u.id = ?`
    )
    .get(id);

  if (row) {
    broadcastFacultyStatusUpdate({
      userId: row.user_id,
      facultyId: row.faculty_id,
      facultyName: row.faculty_name,
      email: row.email,
      department: row.department,
      designation: row.designation,
      cabinNumber: row.cabin_number,
      building: row.building,
      floor: row.floor,
      cabinLocationCode: row.cabin_location_code || null,
      availabilityStatus: row.availability_status,
      statusNote: row.status_note || '',
      expectedReturnTime: row.expected_return_time || '',
      lastUpdated: row.status_updated_at,
    });
  }

  return res.status(200).json({ message: 'Faculty status overridden and audited.' });
});

// =========================================================================
// 4. DEPARTMENT & ACADEMIC MANAGEMENT
// =========================================================================

router.get('/academics', (_req, res) => {
  const db = getDatabase();
  return res.status(200).json({
    departments: db.prepare(`SELECT * FROM departments ORDER BY code ASC`).all(),
    academicYears: db.prepare(`SELECT * FROM academic_years ORDER BY label DESC`).all(),
    semesters: db.prepare(`SELECT * FROM semesters ORDER BY number ASC`).all(),
    sections: db.prepare(`SELECT * FROM sections ORDER BY name ASC`).all(),
    subjects: db.prepare(`SELECT * FROM subjects ORDER BY department ASC, code ASC`).all(),
    classrooms: db.prepare(`SELECT * FROM classrooms ORDER BY room_code ASC`).all(),
    courses: db
      .prepare(
        `SELECT fc.*, u.full_name AS faculty_name, u.external_id AS faculty_id
         FROM faculty_courses fc
         INNER JOIN users u ON u.id = fc.faculty_user_id
         ORDER BY fc.department ASC, fc.subject ASC`
      )
      .all(),
  });
});

router.post('/departments', (req, res) => {
  const code = normalizeUserId(req.body?.code);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const building = typeof req.body?.building === 'string' ? req.body.building.trim() : '';
  const hodName = typeof req.body?.hodName === 'string' ? req.body.hodName.trim() : '';
  if (!code || !name) return res.status(400).json({ error: 'Code and name are required.' });
  try {
    getDatabase()
      .prepare(`INSERT INTO departments (code, name, building, hod_name, is_active) VALUES (?, ?, ?, ?, 1)`)
      .run(code, name, building, hodName);
    return res.status(201).json({ message: 'Department created.' });
  } catch {
    return res.status(409).json({ error: 'Department code or name already exists.' });
  }
});

router.delete('/departments/:id', (req, res) => {
  getDatabase().prepare(`DELETE FROM departments WHERE id = ?`).run(Number(req.params.id));
  return res.status(200).json({ message: 'Department removed.' });
});

router.post('/subjects', (req, res) => {
  const code = normalizeUserId(req.body?.code);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const yearOfStudy = Number.parseInt(req.body?.yearOfStudy, 10) || 1;
  const semester = Number.parseInt(req.body?.semester, 10) || 1;
  if (!code || !name || !department) return res.status(400).json({ error: 'All fields required.' });
  try {
    getDatabase()
      .prepare(`INSERT INTO subjects (code, name, department, year_of_study, semester, is_active) VALUES (?, ?, ?, ?, ?, 1)`)
      .run(code, name, department, yearOfStudy, semester);
    return res.status(201).json({ message: 'Subject created.' });
  } catch {
    return res.status(409).json({ error: 'Subject code already exists.' });
  }
});

router.delete('/subjects/:id', (req, res) => {
  getDatabase().prepare(`DELETE FROM subjects WHERE id = ?`).run(Number(req.params.id));
  return res.status(200).json({ message: 'Subject removed.' });
});

router.post('/classrooms', (req, res) => {
  const roomCode = normalizeUserId(req.body?.roomCode);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const building = typeof req.body?.building === 'string' ? req.body.building.trim() : '';
  const floor = typeof req.body?.floor === 'string' ? req.body.floor.trim() : 'Ground Floor';
  const capacity = Number.parseInt(req.body?.capacity, 10) || 60;
  const locationCode = typeof req.body?.locationCode === 'string' ? req.body.locationCode.trim() : null;
  if (!roomCode || !name || !building) return res.status(400).json({ error: 'Room code, name, and building required.' });
  try {
    getDatabase()
      .prepare(`INSERT INTO classrooms (room_code, name, building, floor, capacity, location_code) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(roomCode, name, building, floor, capacity, locationCode || null);
    return res.status(201).json({ message: 'Classroom created.' });
  } catch {
    return res.status(409).json({ error: 'Room code already exists.' });
  }
});

router.delete('/classrooms/:id', (req, res) => {
  getDatabase().prepare(`DELETE FROM classrooms WHERE id = ?`).run(Number(req.params.id));
  return res.status(200).json({ message: 'Classroom removed.' });
});

router.post('/academic-years', (req, res) => {
  const label = typeof req.body?.label === 'string' ? req.body.label.trim() : '';
  if (!label) return res.status(400).json({ error: 'Academic year label required (e.g. 2027-28).' });
  try {
    getDatabase().prepare(`INSERT INTO academic_years (label, is_current, is_active) VALUES (?, 0, 1)`).run(label);
    return res.status(201).json({ message: 'Academic year added.' });
  } catch {
    return res.status(409).json({ error: 'Academic year already exists.' });
  }
});

router.post('/courses', (req, res) => {
  const facultyUserId = Number.parseInt(req.body?.facultyUserId, 10);
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const department = typeof req.body?.department === 'string' ? req.body.department.trim() : '';
  const yearOfStudy = Number.parseInt(req.body?.yearOfStudy, 10) || 1;
  const section = typeof req.body?.section === 'string' ? req.body.section.trim().toUpperCase() : 'A';
  const classLabel =
    typeof req.body?.classLabel === 'string' && req.body.classLabel.trim()
      ? req.body.classLabel.trim()
      : `${department.split(' ')[0]} ${yearOfStudy}-${section}`;

  if (!Number.isInteger(facultyUserId) || !subject || !department) {
    return res.status(400).json({ error: 'Faculty, subject, and department are required.' });
  }
  try {
    getDatabase()
      .prepare(
        `INSERT INTO faculty_courses (faculty_user_id, subject, department, year_of_study, section, class_label, is_active)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
      .run(facultyUserId, subject, department, yearOfStudy, section, classLabel);
    return res.status(201).json({ message: 'Faculty subject assignment added.' });
  } catch {
    return res.status(409).json({ error: 'This exact faculty-subject-class assignment already exists.' });
  }
});

router.delete('/courses/:id', (req, res) => {
  getDatabase().prepare(`DELETE FROM faculty_courses WHERE id = ?`).run(Number(req.params.id));
  return res.status(200).json({ message: 'Assignment removed.' });
});

// =========================================================================
// 5. SYSTEM SETTINGS
// =========================================================================

router.get('/settings', (_req, res) => {
  const db = getDatabase();
  const rows = db.prepare(`SELECT key, value FROM system_settings`).all();
  const settings = {};
  for (const r of rows) settings[r.key] = r.value;
  return res.status(200).json({
    settings,
  });
});

router.put('/settings', (req, res) => {
  const db = getDatabase();
  const allowedKeys = new Set([
    'faculty_logout_set_offline',
    'institution_name',
    'active_academic_year',
  ]);

  const stmt = db.prepare(
    `INSERT INTO system_settings (key, value, updated_at)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
  );

  for (const [k, v] of Object.entries(req.body || {})) {
    if (!allowedKeys.has(k)) continue;
    stmt.run(k, String(v).trim().slice(0, 120));
  }

  return res.status(200).json({ message: 'System settings saved.' });
});

export default router;
