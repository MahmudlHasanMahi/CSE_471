export const ACCESS_COOKIE = 'bazar_access_token';
export const REFRESH_COOKIE = 'bazar_refresh_token';

const DEFAULT_REFRESH_MAX_AGE = 30 * 24 * 60 * 60;

function cookieOptions() {
  return {
    httpOnly: true,
    secure:
      process.env.COOKIE_SECURE === 'true' ||
      process.env.NODE_ENV === 'production',
    sameSite: process.env.COOKIE_SAME_SITE || 'lax',
    path: '/',
  };
}

export function parseCookies(request) {
  const header = request.headers?.cookie;
  if (!header) return {};

  return header.split(';').reduce((cookies, part) => {
    const separator = part.indexOf('=');
    if (separator < 0) return cookies;

    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!name) return cookies;

    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
    return cookies;
  }, {});
}

export function readCookie(request, name) {
  return parseCookies(request)[name] ?? null;
}

export function setAuthCookies(response, session) {
  const options = cookieOptions();

  response.cookie(ACCESS_COOKIE, session.accessToken, {
    ...options,
    maxAge: session.expiresIn * 1000,
  });

  response.cookie(REFRESH_COOKIE, session.refreshToken, {
    ...options,
    maxAge:
      (session.refreshExpiresIn ?? DEFAULT_REFRESH_MAX_AGE) * 1000,
  });
}

export function clearAuthCookies(response) {
  const options = cookieOptions();
  response.clearCookie(ACCESS_COOKIE, options);
  response.clearCookie(REFRESH_COOKIE, options);
}
