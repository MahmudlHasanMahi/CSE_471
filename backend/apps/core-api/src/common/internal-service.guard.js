import {
  Dependencies,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';

function secretsMatch(expected, provided) {
  const left = Buffer.from(expected);
  const right = Buffer.from(provided);
  return left.length === right.length && timingSafeEqual(left, right);
}

@Injectable()
@Dependencies()
export class InternalServiceGuard {
  canActivate(context) {
    const expected = process.env.INTERNAL_SERVICE_SECRET;
    if (!expected) {
      throw new InternalServerErrorException(
        'INTERNAL_SERVICE_SECRET is not configured',
      );
    }

    const request = context.switchToHttp().getRequest();
    const provided = request.headers['x-internal-secret'];

    if (typeof provided !== 'string' || !secretsMatch(expected, provided)) {
      throw new UnauthorizedException('Invalid internal service credentials');
    }

    return true;
  }
}
