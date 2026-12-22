/**
 * Lightweight in-memory login rate limiter keyed by IP + role + normalized user ID.
 * Protects development/Phase 1 deployments from brute-force attempts without external deps.
 */
const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_ATTEMPTS = 10;

const attemptsStore = new Map();

function pruneOldEntries(now) {
  for (const [key, entry] of attemptsStore.entries()) {
    if (now - entry.windowStart > WINDOW_MS) {
      attemptsStore.delete(key);
    }
  }
}

export function createLoginRateLimiter(role) {
  return (req, res, next) => {
    const now = Date.now();
    if (attemptsStore.size > 500) {
      pruneOldEntries(now);
    }

    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const rawId =
      typeof req.body?.studentId === 'string'
        ? req.body.studentId
        : typeof req.body?.facultyId === 'string'
          ? req.body.facultyId
          : typeof req.body?.adminId === 'string'
            ? req.body.adminId
            : '';
    const key = `${role}:${ip}:${rawId.trim().toUpperCase()}`;

    const entry = attemptsStore.get(key);
    if (!entry || now - entry.windowStart > WINDOW_MS) {
      req.rateLimitKey = key;
      return next();
    }

    if (entry.count >= MAX_ATTEMPTS) {
      const retryAfterSec = Math.ceil((entry.windowStart + WINDOW_MS - now) / 1000);
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: 'Too many failed login attempts. Please wait a few minutes and try again.',
      });
    }

    req.rateLimitKey = key;
    return next();
  };
}

export function recordFailedAttempt(key) {
  if (!key) return;
  const now = Date.now();
  const entry = attemptsStore.get(key);
  if (!entry || now - entry.windowStart > WINDOW_MS) {
    attemptsStore.set(key, { count: 1, windowStart: now });
    return;
  }
  entry.count += 1;
}

export function clearFailedAttempts(key) {
  if (!key) return;
  attemptsStore.delete(key);
}
