import 'reflect-metadata';
import dotenv from 'dotenv';
import { extname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import cookieParser from 'cookie-parser';
import jwt from 'jsonwebtoken';

if (!process.env.GEMINI_API_KEY?.trim()) {
  delete process.env.GEMINI_API_KEY;
}

dotenv.config({ path: resolve(__dirname, '../../../../.env') });

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR =
  process.env.PUBLIC_DIR || resolve(__dirname, '../../../../frontend/dist');
const AUTH_SERVICE_URL = (
  process.env.AUTH_SERVICE_URL || 'http://localhost:3001'
).replace(/\/$/, '');

const FORWARDED_HEADERS = ['authorization', 'cookie', 'user-agent'];

function readRawBody(req) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolveBody(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function getBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined;
  if (req.body && Object.keys(req.body).length > 0)
    return JSON.stringify(req.body);
  return readRawBody(req);
}

// may need replacement with ngnix serve
function createAuthProxy() {
  return async (req, res) => {
    try {
      const headers = {
        'content-type': req.headers['content-type'] || 'application/json',
      };
      for (const name of FORWARDED_HEADERS) {
        const value = req.headers[name];
        if (typeof value === 'string') headers[name] = value;
      }

      const upstream = await fetch(
        `${AUTH_SERVICE_URL}${req.originalUrl.replace(/^\/api\/auth/, '/auth')}`,
        { method: req.method, headers, body: await getBody(req) },
      );

      res.status(upstream.status);

      const contentType = upstream.headers.get('content-type');
      if (contentType) res.setHeader('content-type', contentType);

      const cookies = upstream.headers.getSetCookie();
      if (cookies.length > 0) res.setHeader('set-cookie', cookies);

      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
      res
        .status(502)
        .json({ statusCode: 502, message: 'Auth service is unavailable' });
    }
  };
}

const ACCESS_COOKIE = 'bazar_access_token';
const LOGIN_PATH = '/login/';
const PUBLIC_PATHS = ['/login', '/register'];
const ROLE_HOME_PATHS = {
  seller: '/seller/',
  member: '/community/',
  admin: '/home/',
};

function readAccessToken(request) {
  const header = request.headers.authorization ?? '';
  const [scheme, bearerToken] = header.split(' ');
  return (
    (scheme === 'Bearer' && bearerToken) ||
    request.cookies?.[ACCESS_COOKIE] ||
    null
  );
}

// returns the payload only if the token is valid and NOT expired
function verifyAccessToken(token) {
  if (!token) return null;

  try {
    const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'auth-service',
    });

    if (payload.type !== 'access' || !payload.sub) return null;
    if (!ROLE_HOME_PATHS[payload.role]) return null;
    return payload;
  } catch {
    return null;
  }
}

function readCookieValue(setCookies, name) {
  for (const cookie of setCookies) {
    const [pair] = cookie.split(';');
    const index = pair.indexOf('=');
    if (pair.slice(0, index).trim() === name) {
      return decodeURIComponent(pair.slice(index + 1));
    }
  }
  return null;
}

// Internal API
async function refreshSession(req, res) {
  if (!req.headers.cookie) return null;

  try {
    const upstream = await fetch(`${AUTH_SERVICE_URL}/auth/refresh`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: req.headers.cookie,
        'user-agent': req.headers['user-agent'] ?? '',
      },
    });
    if (!upstream.ok) return null;

    const cookies = upstream.headers.getSetCookie();
    const payload = verifyAccessToken(readCookieValue(cookies, ACCESS_COOKIE));
    if (!payload) return null;

    res.setHeader('set-cookie', cookies);
    return payload;
  } catch (error) {
    return null;
  }
}

function isSameOrChildPath(pathname, prefix) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

async function bootstrap() {
  const { AppModule } = await import('./app.module');

  const app = await NestFactory.create(AppModule);

  app.enableCors({ origin: true, credentials: true });
  app.setGlobalPrefix('api');
  app.use(cookieParser());

  app.use('/api/auth', createAuthProxy());

  app.use(async (req, res, next) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api') || extname(req.path)) return next();

    const path = req.path.toLowerCase();

    const payload =
      verifyAccessToken(readAccessToken(req)) ||
      (await refreshSession(req, res));
    const isPublicPage = PUBLIC_PATHS.some((p) => isSameOrChildPath(path, p));

    if (!payload) return isPublicPage ? next() : res.redirect(LOGIN_PATH);

    const home = ROLE_HOME_PATHS[payload.role];

    if (isSameOrChildPath(path, home.replace(/\/$/, ''))) {
      return res.sendFile(resolve(PUBLIC_DIR, home.slice(1), 'index.html'));
    }

    return res.redirect(home);
  });

  app.useStaticAssets(PUBLIC_DIR);

  await app.listen(PORT, '0.0.0.0');
}

bootstrap();
