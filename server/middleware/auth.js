import { config } from '../config.js';
import { getDatabase } from '../db/connection.js';
import { parseCookies, clearSessionCookie } from '../utils/cookies.js';
import { hashSessionToken } from '../utils/security.js';

/**
 * Loads full sanitized user profile joined with student or faculty details.
 */
export function getUserProfileById(db, userId) {
  const user = db
    .prepare(
      `SELECT id, external_id, role, full_name, email, department, is_active, created_at
       FROM users
       WHERE id = ?`
    )
    .get(userId);

  if (!user || !user.is_active) {
    return null;
  }

  const base = {
    id: user.id,
    externalId: user.external_id,
    role: user.role,
    fullName: user.full_name,
    email: user.email,
    department: user.department,
    createdAt: user.created_at,
  };

  if (user.role === 'student') {
    const sp = db
      .prepare(
        `SELECT roll_number, program, year_of_study, semester, section
         FROM student_profiles
         WHERE user_id = ?`
      )
      .get(user.id);

    return {
      ...base,
      profile: sp
        ? {
            rollNumber: sp.roll_number,
            program: sp.program,
            yearOfStudy: sp.year_of_study,
            semester: sp.semester,
            section: sp.section,
          }
        : null,
    };
  }

  if (user.role === 'faculty') {
    const fp = db
      .prepare(
        `SELECT designation, cabin_number, building, floor, cabin_location_code,
                availability_status, status_note, expected_return_time, status_updated_at
         FROM faculty_profiles
         WHERE user_id = ?`
      )
      .get(user.id);

    return {
      ...base,
      profile: fp
        ? {
            designation: fp.designation,
            cabinNumber: fp.cabin_number,
            building: fp.building,
            floor: fp.floor,
            cabinLocationCode: fp.cabin_location_code || null,
            availabilityStatus: fp.availability_status,
            statusNote: fp.status_note,
            expectedReturnTime: fp.expected_return_time || '',
            statusUpdatedAt: fp.status_updated_at,
          }
        : null,
    };
  }

  return base;
}

/**
 * Removes expired session records from SQLite.
 */
export function pruneExpiredSessions(db) {
  db.prepare(`DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')`).run();
}

/**
 * Express middleware that verifies the HttpOnly session cookie against SQLite.
 */
export function requireAuth(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const rawToken = cookies[config.sessionCookieName];

  if (!rawToken) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }

  const db = getDatabase();
  const tokenHash = hashSessionToken(rawToken);

  const session = db
    .prepare(
      `SELECT token_hash, user_id, role, expires_at
       FROM sessions
       WHERE token_hash = ?`
    )
    .get(tokenHash);

  if (!session) {
    clearSessionCookie(res, config.sessionCookieName, { secure: config.cookieSecure });
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }

  const expiresMs = Date.parse(session.expires_at);
  if (Number.isNaN(expiresMs) || expiresMs <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    clearSessionCookie(res, config.sessionCookieName, { secure: config.cookieSecure });
    return res.status(401).json({ error: 'Your session has expired. Please log in again.' });
  }

  const user = getUserProfileById(db, session.user_id);
  if (!user || user.role !== session.role) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    clearSessionCookie(res, config.sessionCookieName, { secure: config.cookieSecure });
    return res.status(401).json({ error: 'Account is inactive or unavailable.' });
  }

  db.prepare(`UPDATE sessions SET last_seen_at = datetime('now') WHERE token_hash = ?`).run(
    tokenHash
  );

  req.user = user;
  req.sessionTokenHash = tokenHash;
  return next();
}

/**
 * Express middleware restricting access to a specific user role.
 */
export function requireRole(expectedRole) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (req.user.role !== expectedRole) {
      return res.status(403).json({
        error: `Access denied. This resource is restricted to ${expectedRole} accounts.`,
      });
    }
    return next();
  };
}
