import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Router } from 'express';
import { config } from '../config.js';
import { getDatabase } from '../db/connection.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  checkFirebaseStatus,
  syncDocumentToFirestore,
  firebaseConfig,
} from '../services/firebase.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

const REDACTED_COLUMNS = new Set(['password_hash', 'token_hash']);

function getAllowedTables(db) {
  return db
    .prepare(
      `SELECT name FROM sqlite_master
       WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
       ORDER BY name ASC`
    )
    .all()
    .map((r) => r.name);
}

function redactRow(row) {
  const safe = {};
  for (const [k, v] of Object.entries(row)) {
    safe[k] = REDACTED_COLUMNS.has(k) && v !== null && v !== undefined ? '[REDACTED]' : v;
  }
  return safe;
}

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function timestampSlug() {
  return new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
}

// GET /api/admin-panel/database/overview
router.get('/overview', (_req, res) => {
  const db = getDatabase();
  const tableNames = getAllowedTables(db);

  let totalRows = 0;
  const tables = tableNames.map((name) => {
    const rowCount = db.prepare(`SELECT COUNT(*) AS c FROM "${name}"`).get().c;
    const columns = db.prepare(`PRAGMA table_info("${name}")`).all().map((col) => ({
      name: col.name,
      type: col.type || 'TEXT',
      notNull: Boolean(col.notnull),
      primaryKey: Boolean(col.pk),
      defaultValue: col.dflt_value,
      redacted: REDACTED_COLUMNS.has(col.name),
    }));
    totalRows += rowCount;
    return {
      name,
      rowCount,
      columnCount: columns.length,
      columns,
    };
  });

  let sizeBytes = 0;
  try {
    sizeBytes = fs.statSync(config.dbPath).size;
    const walPath = `${config.dbPath}-wal`;
    if (fs.existsSync(walPath)) {
      sizeBytes += fs.statSync(walPath).size;
    }
  } catch {
    sizeBytes = 0;
  }

  const journalMode = db.prepare('PRAGMA journal_mode').get()?.journal_mode || 'unknown';
  const sqliteVersion = db.prepare('SELECT sqlite_version() AS v').get()?.v || 'unknown';

  return res.status(200).json({
    engine: 'SQLite (node:sqlite)',
    sqliteVersion,
    fileName: path.basename(config.dbPath),
    sizeBytes,
    journalMode: String(journalMode).toUpperCase(),
    totalTables: tables.length,
    totalRows,
    tables,
  });
});

// GET /api/admin-panel/database/tables/:table?page=1&limit=25&q=...
router.get('/tables/:table', (req, res) => {
  const db = getDatabase();
  const allowed = new Set(getAllowedTables(db));
  const table = String(req.params.table || '');

  if (!allowed.has(table)) {
    return res.status(404).json({ error: 'Table not found in database.' });
  }

  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(5, Number.parseInt(req.query.limit, 10) || 25));
  const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const columns = db.prepare(`PRAGMA table_info("${table}")`).all().map((col) => ({
    name: col.name,
    type: col.type || 'TEXT',
    notNull: Boolean(col.notnull),
    primaryKey: Boolean(col.pk),
    defaultValue: col.dflt_value,
    redacted: REDACTED_COLUMNS.has(col.name),
  }));

  const pkCol = columns.find((c) => c.primaryKey)?.name || columns[0]?.name || 'rowid';
  const orderSql = `ORDER BY "${pkCol}" DESC`;

  if (!q) {
    const total = db.prepare(`SELECT COUNT(*) AS c FROM "${table}"`).get().c;
    const offset = (page - 1) * limit;
    const rows = db
      .prepare(`SELECT * FROM "${table}" ${orderSql} LIMIT ? OFFSET ?`)
      .all(limit, offset)
      .map(redactRow);

    return res.status(200).json({
      table,
      columns,
      rows,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  // Search across non-redacted column values
  const allRows = db.prepare(`SELECT * FROM "${table}" ${orderSql}`).all().map(redactRow);
  const filtered = allRows.filter((row) =>
    Object.entries(row).some(
      ([k, v]) => !REDACTED_COLUMNS.has(k) && v !== null && v !== undefined && String(v).toLowerCase().includes(q)
    )
  );
  const total = filtered.length;
  const offset = (page - 1) * limit;
  const rows = filtered.slice(offset, offset + limit);

  return res.status(200).json({
    table,
    columns,
    rows,
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
});

// GET /api/admin-panel/database/tables/:table/export?format=csv|json
router.get('/tables/:table/export', (req, res) => {
  const db = getDatabase();
  const allowed = new Set(getAllowedTables(db));
  const table = String(req.params.table || '');
  const format = String(req.query.format || 'csv').toLowerCase();

  if (!allowed.has(table)) {
    return res.status(404).json({ error: 'Table not found in database.' });
  }
  if (format !== 'csv' && format !== 'json') {
    return res.status(400).json({ error: 'Format must be csv or json.' });
  }

  const columns = db.prepare(`PRAGMA table_info("${table}")`).all().map((c) => c.name);
  const rows = db.prepare(`SELECT * FROM "${table}"`).all().map(redactRow);
  const fileBase = `${table}_${timestampSlug()}`;

  if (format === 'json') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.json"`);
    return res.status(200).send(JSON.stringify({ table, exportedAt: new Date().toISOString(), rows }, null, 2));
  }

  const lines = [columns.map(csvCell).join(',')];
  for (const row of rows) {
    lines.push(columns.map((col) => csvCell(row[col])).join(','));
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${fileBase}.csv"`);
  return res.status(200).send(lines.join('\r\n'));
});

// GET /api/admin-panel/database/backup — consistent WAL-safe SQLite snapshot download
router.get('/backup', (_req, res) => {
  const db = getDatabase();
  const tempPath = path.join(os.tmpdir(), `aitam_backup_${crypto.randomUUID()}.db`);
  const downloadName = `aitam_campus_backup_${timestampSlug()}.db`;

  try {
    const escaped = tempPath.replaceAll("'", "''");
    db.exec(`VACUUM INTO '${escaped}';`);
  } catch {
    try {
      db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
      fs.copyFileSync(config.dbPath, tempPath);
    } catch {
      return res.status(500).json({ error: 'Failed to create database backup snapshot.' });
    }
  }

  return res.download(tempPath, downloadName, (err) => {
    fs.unlink(tempPath, () => {});
    if (err && !res.headersSent) {
      res.status(500).json({ error: 'Failed to stream backup file.' });
    }
  });
});

// GET /api/admin-panel/database/firebase/status
router.get('/firebase/status', async (_req, res) => {
  const status = await checkFirebaseStatus();
  return res.status(200).json(status);
});

// POST /api/admin-panel/database/firebase/sync — pushes safe campus collections to Cloud Firestore
router.post('/firebase/sync', async (_req, res) => {
  const status = await checkFirebaseStatus();
  if (!status.connected) {
    return res.status(503).json({
      error: `Firestore sync unavailable (${status.status}): ${status.message}`,
      firebase: status,
    });
  }

  const db = getDatabase();
  const counts = {};

  const students = db
    .prepare(
      `SELECT u.external_id AS studentId, u.full_name AS fullName, u.department, u.is_active AS isActive,
              sp.program, sp.year_of_study AS yearOfStudy, sp.semester, sp.section, u.created_at AS createdAt
       FROM users u INNER JOIN student_profiles sp ON sp.user_id = u.id
       WHERE u.role = 'student'`
    )
    .all();
  counts.students = 0;
  for (const s of students) {
    const r = await syncDocumentToFirestore('students', s.studentId, s);
    if (r.ok) counts.students += 1;
  }

  const faculty = db
    .prepare(
      `SELECT u.external_id AS facultyId, u.full_name AS fullName, u.department, u.is_active AS isActive,
              fp.designation, fp.cabin_number AS cabinNumber, fp.building, fp.floor,
              fp.availability_status AS availabilityStatus, fp.status_note AS statusNote,
              fp.expected_return_time AS expectedReturnTime, fp.status_updated_at AS lastUpdated
       FROM users u INNER JOIN faculty_profiles fp ON fp.user_id = u.id
       WHERE u.role = 'faculty'`
    )
    .all();
  counts.faculty = 0;
  for (const f of faculty) {
    const r = await syncDocumentToFirestore('faculty', f.facultyId, f);
    if (r.ok) counts.faculty += 1;
  }

  const locations = db.prepare(`SELECT * FROM campus_locations WHERE is_active = 1`).all();
  counts.campus_locations = 0;
  for (const l of locations) {
    const r = await syncDocumentToFirestore('campus_locations', l.code, {
      code: l.code,
      name: l.name,
      shortName: l.short_name,
      category: l.category,
      building: l.building,
      floor: l.floor,
      description: l.description,
      mapX: l.map_x,
      mapY: l.map_y,
      isActive: Boolean(l.is_active),
    });
    if (r.ok) counts.campus_locations += 1;
  }

  const edges = db.prepare(`SELECT * FROM campus_edges`).all();
  counts.campus_edges = 0;
  for (const e of edges) {
    const r = await syncDocumentToFirestore('campus_edges', e.id, {
      fromLocationId: e.from_location_id,
      toLocationId: e.to_location_id,
      distanceMeters: e.distance_meters,
      pathNotes: e.path_notes,
      isBidirectional: Boolean(e.is_bidirectional),
    });
    if (r.ok) counts.campus_edges += 1;
  }

  const departments = db.prepare(`SELECT * FROM departments WHERE is_active = 1`).all();
  counts.departments = 0;
  for (const d of departments) {
    const r = await syncDocumentToFirestore('departments', d.code, {
      code: d.code,
      name: d.name,
      building: d.building,
      hodName: d.hod_name,
    });
    if (r.ok) counts.departments += 1;
  }

  return res.status(200).json({
    projectId: firebaseConfig.projectId,
    syncedAt: new Date().toISOString(),
    counts,
  });
});

export default router;
