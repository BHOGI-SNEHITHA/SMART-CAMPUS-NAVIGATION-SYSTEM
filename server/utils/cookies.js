/**
 * Minimal, strict cookie parser for Express requests.
 */
export function parseCookies(cookieHeader) {
  const cookies = Object.create(null);
  if (!cookieHeader || typeof cookieHeader !== 'string') {
    return cookies;
  }

  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawValue = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawValue);
    } catch {
      cookies[key] = rawValue;
    }
  }

  return cookies;
}

/**
 * Sets an HttpOnly session cookie with safe defaults.
 */
export function setSessionCookie(res, name, value, { maxAgeSeconds, secure }) {
  res.cookie(name, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(secure),
    path: '/',
    maxAge: maxAgeSeconds * 1000,
  });
}

/**
 * Clears the session cookie.
 */
export function clearSessionCookie(res, name, { secure }) {
  res.clearCookie(name, {
    httpOnly: true,
    sameSite: 'lax',
    secure: Boolean(secure),
    path: '/',
  });
}
