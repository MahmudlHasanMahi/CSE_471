import { Dependencies, Injectable, UnauthorizedException } from '@nestjs/common';
import jwt from 'jsonwebtoken';

const ACCESS_COOKIE = 'bazar_access_token';

function readCookie(request, name) {
  const header = request.headers.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;

    const key = part.slice(0, separator).trim();
    if (key !== name) continue;

    const value = part.slice(separator + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }

  return null;
}

@Injectable()
@Dependencies()
export class JwtAuthGuard {
  canActivate(context) {
    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization ?? '';
    const [scheme, bearerToken] = header.split(' ');
    const token =
      (scheme === 'Bearer' && bearerToken) || readCookie(request, ACCESS_COOKIE);

    if (!token) {
      throw new UnauthorizedException('An access token is required');
    }

    try {
      const payload = jwt.verify(token, process.env.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
        issuer: 'auth-service',
      });

      if (payload.type !== 'access' || !payload.sub) {
        throw new Error('Invalid access token');
      }

      request.user = payload;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    return true;
  }
}
