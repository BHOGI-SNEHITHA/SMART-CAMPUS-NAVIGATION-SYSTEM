/**
 * Web Crypto salted SHA-256 password hashing for Firestore-direct mode.
 * Never stores plaintext passwords in Cloud Firestore.
 */
function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function randomSaltHex(bytes = 16) {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return toHex(arr);
}

async function sha256Hex(input) {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return toHex(digest);
}

export async function hashPasswordBrowser(password) {
  const salt = randomSaltHex(16);
  const hash = await sha256Hex(`${salt}:${password}`);
  return `sha256:${salt}:${hash}`;
}

export async function verifyPasswordBrowser(password, stored) {
  if (!stored || typeof stored !== 'string' || !stored.startsWith('sha256:')) {
    return false;
  }
  const [, salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${password}`);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) {
    diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}
