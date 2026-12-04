import { Injectable, UnauthorizedException, Dependencies } from '@nestjs/common';
import { TokenService } from '../auth/token.service';
import { ACCESS_COOKIE, readCookie } from '../auth/cookies';

@Injectable()
@Dependencies(TokenService)
export class JwtAuthGuard {
  constructor(tokenService) {
    this.tokenService = tokenService;
  }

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
      request.user = this.tokenService.verifyAccessToken(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    return true;
  }
}
