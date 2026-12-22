import crypto from 'node:crypto';
import { config } from '../config.js';

/**
 * Hashes a plaintext password using scrypt with a random 16-byte per-user salt.
 * Stored format: scrypt:<saltHex>:<derivedKeyHex>
 */
export function hashPassword(password) {
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('Password must be a non-empty string.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derivedKey = crypto.scryptSync(password, salt, config.scryptKeyLen).toString('hex');
  return `scrypt:${salt}:${derivedKey}`;
}

/**
 * Verifies a plaintext password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password, storedHash) {
  if (typeof password !== 'string' || typeof storedHash !== 'string') {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') {
    return false;
  }
  const [, salt, originalHex] = parts;
  if (!salt || !originalHex) {
    return false;
  }
  try {
    const originalBuf = Buffer.from(originalHex, 'hex');
    const candidateBuf = crypto.scryptSync(password, salt, originalBuf.length);
    if (originalBuf.length !== candidateBuf.length) {
      return false;
    }
    return crypto.timingSafeEqual(originalBuf, candidateBuf);
  } catch {
    return false;
  }
}

/**
 * Generates an opaque 32-byte cryptographically random session token.
 */
export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

/**
 * Computes a SHA-256 hex digest of a session token so raw tokens are never stored in SQLite.
 */
export function hashSessionToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Normalizes Student ID or Faculty ID for consistent lookups.
 */
export function normalizeUserId(value) {
  if (typeof value !== 'string') return '';
  return value.trim().toUpperCase();
}
