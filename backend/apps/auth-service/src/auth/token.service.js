import { Injectable } from '@nestjs/common';
import { createHash, randomUUID, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';

const ISSUER = 'auth-service';

function requireSecret(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not configured`);
  }
  return value;
}

function ttlSeconds(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

@Injectable()
export class TokenService {
  get accessTtlSeconds() {
    return ttlSeconds('JWT_ACCESS_TTL_SECONDS', 15 * 60);
  }

  get refreshTtlSeconds() {
    return ttlSeconds('JWT_REFRESH_TTL_SECONDS', 30 * 24 * 60 * 60);
  }

  signAccessToken(user) {
    return jwt.sign(
      {
        sub: user.id,
        email: user.email,
        role: user.role?.name ?? user.role,
        status: user.status,
        type: 'access',
      },
      requireSecret('JWT_ACCESS_SECRET'),
      {
        algorithm: 'HS256',
        issuer: ISSUER,
        expiresIn: this.accessTtlSeconds,
        jwtid: randomUUID(),
      },
    );
  }

  signRefreshToken({ userId, familyId, tokenId }) {
    return jwt.sign(
      {
        sub: userId,
        familyId,
        type: 'refresh',
      },
      requireSecret('JWT_REFRESH_SECRET'),
      {
        algorithm: 'HS256',
        issuer: ISSUER,
        expiresIn: this.refreshTtlSeconds,
        jwtid: tokenId,
      },
    );
  }

  verifyAccessToken(token) {
    const payload = jwt.verify(token, requireSecret('JWT_ACCESS_SECRET'), {
      algorithms: ['HS256'],
      issuer: ISSUER,
    });
    if (payload.type !== 'access' || !payload.sub) {
      throw new jwt.JsonWebTokenError('Invalid access token');
    }
    return payload;
  }

  verifyRefreshToken(token) {
    const payload = jwt.verify(token, requireSecret('JWT_REFRESH_SECRET'), {
      algorithms: ['HS256'],
      issuer: ISSUER,
    });
    if (
      payload.type !== 'refresh' ||
      !payload.sub ||
      !payload.familyId ||
      !payload.jti
    ) {
      throw new jwt.JsonWebTokenError('Invalid refresh token');
    }
    return payload;
  }

  hashToken(token) {
    return createHash('sha256').update(token).digest('hex');
  }

  hashesMatch(left, right) {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  refreshExpiryDate() {
    return new Date(Date.now() + this.refreshTtlSeconds * 1000);
  }

  newTokenId() {
    return randomUUID();
  }
}
