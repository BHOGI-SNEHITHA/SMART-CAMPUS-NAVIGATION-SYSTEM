import { Router } from 'express';
import { config } from '../config.js';
import { getDatabase } from '../db/connection.js';
import {
  getUserProfileById,
  pruneExpiredSessions,
  requireAuth,
} from '../middleware/auth.js';
import {
  createLoginRateLimiter,
  recordFailedAttempt,
  clearFailedAttempts,
} from '../middleware/rateLimit.js';
import {
  verifyPassword,
  generateSessionToken,
  hashSessionToken,
  normalizeUserId,
} from '../utils/security.js';
import {
  parseCookies,
  setSessionCookie,
  clearSessionCookie,
} from '../utils/cookies.js';
import { broadcastFacultyStatusUpdate } from '../utils/realtime.js';

const router = Router();

function logAuthEvent(db, { userId = null, externalId = null, eventType, role, req }) {
  try {
    db.prepare(
      `INSERT INTO auth_audit_logs (user_id, external_id, event_type, role, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      userId,
      externalId,
      eventType,
      role,
      req.ip || req.socket?.remoteAddress || null,
      (req.headers['user-agent'] || '').slice(0, 250) || null
    );
  } catch {
    // Non-blocking audit logging
  }
}

function handleRoleLogin(expectedRole, idField, idLabel) {
  return (req, res) => {
    const rawId = req.body?.[idField];
    const password = req.body?.password;

    const externalId = normalizeUserId(rawId);
    if (!externalId || typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({
        error: `Please enter both your ${idLabel} and password.`,
      });
    }

    if (externalId.length > 40 || password.length > 128) {
      return res.status(400).json({
        error: 'Invalid credentials format.',
      });
    }

    const db = getDatabase();
    pruneExpiredSessions(db);

    const userRow = db
      .prepare(
        `SELECT id, external_id, role, password_hash, is_active
         FROM users
         WHERE external_id = ? AND role = ?`
      )
      .get(externalId, expectedRole);

    if (!userRow || !userRow.is_active || !verifyPassword(password, userRow.password_hash)) {
      recordFailedAttempt(req.rateLimitKey);
      logAuthEvent(db, {
        userId: userRow?.id ?? null,
        externalId,
        eventType: 'LOGIN_FAILED',
        role: expectedRole,
        req,
      });
      return res.status(401).json({
        error: `Invalid ${idLabel} or password.`,
      });
    }

    clearFailedAttempts(req.rateLimitKey);

    // Revoke any previous cookie session from this browser before issuing a fresh one
    const cookies = parseCookies(req.headers.cookie);
    const oldToken = cookies[config.sessionCookieName];
    if (oldToken) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(oldToken));
    }

    const rawToken = generateSessionToken();
    const tokenHash = hashSessionToken(rawToken);
    const ttlSeconds = config.sessionTtlHours * 3600;
    const expiresAtIso = new Date(Date.now() + ttlSeconds * 1000).toISOString();

    db.prepare(
      `INSERT INTO sessions (token_hash, user_id, role, expires_at, user_agent)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      tokenHash,
      userRow.id,
      userRow.role,
      expiresAtIso,
      (req.headers['user-agent'] || '').slice(0, 250) || null
    );

    setSessionCookie(res, config.sessionCookieName, rawToken, {
      maxAgeSeconds: ttlSeconds,
      secure: config.cookieSecure,
    });

    logAuthEvent(db, {
      userId: userRow.id,
      externalId: userRow.external_id,
      eventType: 'LOGIN_SUCCESS',
      role: userRow.role,
      req,
    });

    const user = getUserProfileById(db, userRow.id);
    return res.status(200).json({ user });
  };
}

// POST /api/auth/login — unified login for Student, Faculty, or Admin by User ID
router.post('/login', createLoginRateLimiter('portal'), (req, res) => {
  const rawId = req.body?.userId;
  const password = req.body?.password;

  const externalId = normalizeUserId(rawId);
  if (!externalId || typeof password !== 'string' || password.length === 0) {
    return res.status(400).json({
      error: 'Please enter both your User ID and password.',
    });
  }

  if (externalId.length > 40 || password.length > 128) {
    return res.status(400).json({
      error: 'Invalid credentials format.',
    });
  }

  const db = getDatabase();
  pruneExpiredSessions(db);

  const userRow = db
    .prepare(
      `SELECT id, external_id, role, password_hash, is_active
       FROM users
       WHERE external_id = ? AND role IN ('student', 'faculty', 'admin')`
    )
    .get(externalId);

  if (!userRow || !userRow.is_active || !verifyPassword(password, userRow.password_hash)) {
    recordFailedAttempt(req.rateLimitKey);
    logAuthEvent(db, {
      userId: userRow?.id ?? null,
      externalId,
      eventType: 'LOGIN_FAILED',
      role: userRow?.role || 'unknown',
      req,
    });
    return res.status(401).json({
      error: 'Invalid User ID or password.',
    });
  }

  clearFailedAttempts(req.rateLimitKey);

  const cookies = parseCookies(req.headers.cookie);
  const oldToken = cookies[config.sessionCookieName];
  if (oldToken) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashSessionToken(oldToken));
  }

  const rawToken = generateSessionToken();
  const tokenHash = hashSessionToken(rawToken);
  const ttlSeconds = config.sessionTtlHours * 3600;
  const expiresAtIso = new Date(Date.now() + ttlSeconds * 1000).toISOString();

  db.prepare(
    `INSERT INTO sessions (token_hash, user_id, role, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?)`
  ).run(
    tokenHash,
    userRow.id,
    userRow.role,
    expiresAtIso,
    (req.headers['user-agent'] || '').slice(0, 250) || null
  );

  setSessionCookie(res, config.sessionCookieName, rawToken, {
    maxAgeSeconds: ttlSeconds,
    secure: config.cookieSecure,
  });

  logAuthEvent(db, {
    userId: userRow.id,
    externalId: userRow.external_id,
    eventType: 'LOGIN_SUCCESS',
    role: userRow.role,
    req,
  });

  const user = getUserProfileById(db, userRow.id);
  return res.status(200).json({ user });
});

// POST /api/auth/student/login
router.post(
  '/student/login',
  createLoginRateLimiter('student'),
  handleRoleLogin('student', 'studentId', 'Student ID')
);

// POST /api/auth/faculty/login
router.post(
  '/faculty/login',
  createLoginRateLimiter('faculty'),
  handleRoleLogin('faculty', 'facultyId', 'Faculty ID')
);

// POST /api/auth/admin/login
router.post(
  '/admin/login',
  createLoginRateLimiter('admin'),
  handleRoleLogin('admin', 'adminId', 'Admin ID')
);

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[config.sessionCookieName];

  if (rawToken) {
    const db = getDatabase();
    const tokenHash = hashSessionToken(rawToken);
    const existing = db
      .prepare('SELECT user_id, role FROM sessions WHERE token_hash = ?')
      .get(tokenHash);

    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);

    if (existing) {
      // Auto-mark faculty Not Available on logout if configured by institution
      if (existing.role === 'faculty') {
        const setting = db
          .prepare(`SELECT value FROM system_settings WHERE key = 'faculty_logout_set_offline'`)
          .get();
        const autoOffline = setting ? setting.value === 'true' : false;
        if (autoOffline) {
          const updatedAtIso = new Date().toISOString();
          db.prepare(
            `UPDATE faculty_profiles
             SET availability_status = 'not_available',
                 expected_return_time = NULL,
                 status_updated_at = ?
             WHERE user_id = ?`
          ).run(updatedAtIso, existing.user_id);

          const row = db
            .prepare(
              `SELECT u.id AS user_id, u.external_id AS faculty_id, u.full_name AS faculty_name,
                      u.email, u.department, fp.designation, fp.cabin_number, fp.building,
                      fp.floor, fp.cabin_location_code, fp.availability_status, fp.status_note,
                      fp.expected_return_time, fp.status_updated_at
               FROM users u
               INNER JOIN faculty_profiles fp ON fp.user_id = u.id
               WHERE u.id = ?`
            )
            .get(existing.user_id);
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
        }
      }

      logAuthEvent(db, {
        userId: existing.user_id,
        eventType: 'LOGOUT',
        role: existing.role,
        req,
      });
    }
  }

  clearSessionCookie(res, config.sessionCookieName, { secure: config.cookieSecure });
  return res.status(200).json({ message: 'Logged out successfully.' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  return res.status(200).json({ user: req.user });
});

export default router;
