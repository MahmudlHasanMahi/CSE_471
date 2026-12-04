import path from 'path';
import dotenv from 'dotenv';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { join, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { AppModule } from './app.module';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const PUBLIC_DIR =
  process.env.PUBLIC_DIR || resolve(__dirname, '..', '..', '..', '..', 'frontend', 'dist');
const AUTH_SERVICE_URL = (process.env.AUTH_SERVICE_URL || 'http://localhost:3001').replace(
  /\/$/,
  '',
);

function readRequestBody(request) {
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    request.on('data', (chunk) => chunks.push(chunk));
    request.on('end', () => resolveBody(Buffer.concat(chunks)));
    request.on('error', reject);
  });
}

function createAuthProxy() {
  return async (request, response) => {
    try {
      const targetPath = request.originalUrl.replace(/^\/api\/auth/, '/auth');
      const headers = {
        'content-type': request.headers['content-type'] || 'application/json',
      };

      if (request.headers.authorization) {
        headers.authorization = request.headers.authorization;
      }
      if (request.headers.cookie) {
        headers.cookie = request.headers.cookie;
      }
      if (request.headers['user-agent']) {
        headers['user-agent'] = request.headers['user-agent'];
      }

      let body;
      if (!['GET', 'HEAD'].includes(request.method)) {
        if (request.body && Object.keys(request.body).length > 0) {
          body = JSON.stringify(request.body);
        } else {
          body = await readRequestBody(request);
        }
      }

      const upstream = await fetch(`${AUTH_SERVICE_URL}${targetPath}`, {
        method: request.method,
        headers,
        body,
      });

      response.status(upstream.status);
      const contentType = upstream.headers.get('content-type');
      if (contentType) response.setHeader('content-type', contentType);

      const setCookies =
        typeof upstream.headers.getSetCookie === 'function'
          ? upstream.headers.getSetCookie()
          : [];
      if (setCookies.length > 0) {
        response.setHeader('set-cookie', setCookies);
      } else {
        const setCookie = upstream.headers.get('set-cookie');
        if (setCookie) response.setHeader('set-cookie', setCookie);
      }

      response.send(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      response.status(502).json({
        statusCode: 502,
        message: 'Auth service is unavailable',
      });
    }
  };
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({ origin: true, credentials: true });
  app.setGlobalPrefix('api');
  app.use('/api/auth', createAuthProxy());

  app.use((req, res, next) => {
    if (req.path === '/') return res.redirect('/home/');
    next();
  });

  app.useStaticAssets(PUBLIC_DIR);

  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
bootstrap();
