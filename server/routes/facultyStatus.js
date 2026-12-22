import { Router } from 'express';
import { getDatabase } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  subscribeFacultyStatus,
  broadcastFacultyStatusUpdate,
} from '../utils/realtime.js';
import { syncDocumentToFirestore } from '../services/firebase.js';

const router = Router();

export const ALLOWED_AVAILABILITY_STATUSES = new Set([
  'available',
  'not_available',
  'in_class',
  'temporarily_away',
]);

function mapFacultyCardRow(row) {
  return {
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
    lastUpdated: row.status_updated_at || null,
  };
}

function getInstitutionLogoutOfflineSetting(db) {
  const row = db
    .prepare(`SELECT value FROM system_settings WHERE key = 'faculty_logout_set_offline'`)
    .get();
  if (!row) return false;
  return row.value === 'true';
}

// GET /api/faculty-status/stream — Real-time Server-Sent Events stream
router.get('/stream', requireAuth, (req, res) => {
  return subscribeFacultyStatus(req, res);
});

// GET /api/faculty-status/directory?q=&department=&status=
router.get('/directory', requireAuth, (req, res) => {
  const db = getDatabase();
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
  const department =
    typeof req.query.department === 'string' ? req.query.department.trim().toLowerCase() : '';
  const status =
    typeof req.query.status === 'string' ? req.query.status.trim().toLowerCase() : '';

  const rows = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.external_id AS faculty_id,
         u.full_name AS faculty_name,
         u.email,
         u.department,
         fp.designation,
         fp.cabin_number,
         fp.building,
         fp.floor,
         fp.cabin_location_code,
         fp.availability_status,
         fp.status_note,
         fp.expected_return_time,
         fp.status_updated_at
       FROM users u
       INNER JOIN faculty_profiles fp ON fp.user_id = u.id
       WHERE u.role = 'faculty' AND u.is_active = 1
       ORDER BY u.full_name ASC`
    )
    .all()
    .map(mapFacultyCardRow);

  const departments = Array.from(new Set(rows.map((r) => r.department))).sort();

  const filtered = rows.filter((fac) => {
    if (department && department !== 'all' && fac.department.toLowerCase() !== department) {
      return false;
    }
    if (status && status !== 'all' && fac.availabilityStatus !== status) {
      return false;
    }
    if (!q) return true;
    return (
      fac.facultyName.toLowerCase().includes(q) ||
      fac.facultyId.toLowerCase().includes(q) ||
      fac.department.toLowerCase().includes(q) ||
      fac.cabinNumber.toLowerCase().includes(q) ||
      fac.building.toLowerCase().includes(q)
    );
  });

  return res.status(200).json({
    faculty: filtered,
    departments,
    autoOfflineOnLogout: getInstitutionLogoutOfflineSetting(db),
  });
});

// GET /api/faculty-status/me — Faculty only: read own cabin profile
router.get('/me', requireAuth, requireRole('faculty'), (req, res) => {
  const db = getDatabase();
  const row = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.external_id AS faculty_id,
         u.full_name AS faculty_name,
         u.email,
         u.department,
         fp.designation,
         fp.cabin_number,
         fp.building,
         fp.floor,
         fp.cabin_location_code,
         fp.availability_status,
         fp.status_note,
         fp.expected_return_time,
         fp.status_updated_at
       FROM users u
       INNER JOIN faculty_profiles fp ON fp.user_id = u.id
       WHERE u.id = ?`
    )
    .get(req.user.id);

  if (!row) {
    return res.status(404).json({ error: 'Faculty profile not found.' });
  }

  return res.status(200).json({
    faculty: mapFacultyCardRow(row),
    autoOfflineOnLogout: getInstitutionLogoutOfflineSetting(db),
  });
});

// PUT /api/faculty-status/me — Faculty only: update OWN availability status only
router.put('/me', requireAuth, requireRole('faculty'), (req, res) => {
  const status =
    typeof req.body?.availabilityStatus === 'string'
      ? req.body.availabilityStatus.trim().toLowerCase()
      : '';

  if (!ALLOWED_AVAILABILITY_STATUSES.has(status)) {
    return res.status(400).json({
      error: 'Invalid status. Choose Available, Not Available, In Class, or Temporarily Away.',
    });
  }

  const expectedReturnTime =
    typeof req.body?.expectedReturnTime === 'string'
      ? req.body.expectedReturnTime.trim().slice(0, 60)
      : '';
  const statusNote =
    typeof req.body?.statusNote === 'string'
      ? req.body.statusNote.trim().slice(0, 180)
      : '';

  const db = getDatabase();
  const updatedAtIso = new Date().toISOString();

  // Strictly scopes UPDATE to req.user.id from verified HttpOnly session cookie
  db.prepare(
    `UPDATE faculty_profiles
     SET availability_status = ?,
         expected_return_time = ?,
         status_note = ?,
         status_updated_at = ?
     WHERE user_id = ?`
  ).run(
    status,
    status === 'available' ? null : expectedReturnTime || null,
    statusNote || null,
    updatedAtIso,
    req.user.id
  );

  const row = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.external_id AS faculty_id,
         u.full_name AS faculty_name,
         u.email,
         u.department,
         fp.designation,
         fp.cabin_number,
         fp.building,
         fp.floor,
         fp.cabin_location_code,
         fp.availability_status,
         fp.status_note,
         fp.expected_return_time,
         fp.status_updated_at
       FROM users u
       INNER JOIN faculty_profiles fp ON fp.user_id = u.id
       WHERE u.id = ?`
    )
    .get(req.user.id);

  const updated = mapFacultyCardRow(row);
  broadcastFacultyStatusUpdate(updated);
  syncDocumentToFirestore('faculty', updated.facultyId, {
    facultyId: updated.facultyId,
    fullName: updated.facultyName,
    department: updated.department,
    designation: updated.designation,
    cabinNumber: updated.cabinNumber,
    building: updated.building,
    floor: updated.floor,
    availabilityStatus: updated.availabilityStatus,
    statusNote: updated.statusNote,
    expectedReturnTime: updated.expectedReturnTime,
    lastUpdated: updated.lastUpdated,
  });

  return res.status(200).json({ faculty: updated });
});

// PUT /api/faculty-status/settings/logout-offline — Admin only: configure institution rule
router.put(
  '/settings/logout-offline',
  requireAuth,
  requireRole('admin'),
  (req, res) => {
    const enabled = Boolean(req.body?.enabled);
    const db = getDatabase();
    db.prepare(
      `INSERT INTO system_settings (key, value, updated_at)
       VALUES ('faculty_logout_set_offline', ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(enabled ? 'true' : 'false');

    return res.status(200).json({ autoOfflineOnLogout: enabled });
  }
);

export default router;
